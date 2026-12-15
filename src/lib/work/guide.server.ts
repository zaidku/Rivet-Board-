import { getSql } from "@/lib/db";
import { WorkError, type Member } from "@/lib/work/model";
import type { CourseBoard, CourseRow, GuideCard, GuideTopic } from "@/lib/work/guide";
import { ensureMember } from "@/lib/work/store.server";

function spaceOf(me: Member) {
  if (me.role === "superuser") return me.activeSpaceId || me.spaceId || "company";
  return me.spaceId || "company";
}

function deny(ok: boolean, message: string) {
  if (!ok) throw new WorkError(403, message);
}

export async function listGuide(userId: string): Promise<GuideCard[]> {
  const me = await ensureMember(userId);
  const sql = await getSql();
  const spaceId = spaceOf(me);
  const cards = await sql<{ id: string; name: string; assigned: boolean; published: boolean }>`
    select id, name, published,
      exists (
        select 1 from guide_assignments a
        where a.card_id = guide_cards.id and a.user_id = ${me.userId}
      ) as assigned
    from guide_cards
    where space_id = ${spaceId}
      and (published = true or ${me.role} = 'superuser')
    order by position, name
  `;
  if (!cards.length) return [];
  const links = await sql<{ cardId: string; teamId: string }>`
    select card_id as "cardId", team_id as "teamId"
    from guide_card_teams
    where card_id in (select id from guide_cards where space_id = ${spaceId})
  `;
  const topics = await sql<{ id: string; cardId: string; title: string; body: string; status: string }>`
    select t.id, t.card_id as "cardId", t.title, coalesce(t.body, '') as body, coalesce(p.status, '') as status
    from guide_topics t
    left join guide_progress p on p.topic_id = t.id and p.user_id = ${me.userId}
    where t.card_id in (select id from guide_cards where space_id = ${spaceId})
    order by t.position, t.title
  `;
  const images = await sql<{ id: string; topicId: string; dataUrl: string }>`
    select i.id, i.topic_id as "topicId", i.data_url as "dataUrl"
    from guide_images i
    join guide_topics t on t.id = i.topic_id
    join guide_cards c on c.id = t.card_id
    where c.space_id = ${spaceId}
    order by i.position
  `;
  return cards.map((card) => ({
    id: card.id,
    name: card.name,
    assigned: Boolean(card.assigned),
    published: Boolean(card.published),
    teamIds: links.filter((link) => link.cardId === card.id).map((link) => link.teamId),
    topics: topics
      .filter((topic) => topic.cardId === card.id)
      .map((topic): GuideTopic => ({
        id: topic.id,
        title: topic.title,
        body: topic.body || "",
        status: topic.status === "done" || topic.status === "started" ? topic.status : "",
        images: images.filter((image) => image.topicId === topic.id).map((image) => ({ id: image.id, dataUrl: image.dataUrl })),
      })),
  }));
}

export async function saveGuideCard(
  input: { id?: string; name: string; topics: { id?: string; title: string }[]; publish?: boolean; teamIds?: string[] },
  actor: string,
) {
  const me = await ensureMember(actor);
  deny(me.role === "superuser", "Only a super user can change the guide");
  const name = input.name.trim().slice(0, 80);
  if (name.length < 2) throw new WorkError(400, "Name the card");
  const topics = input.topics.map((topic) => ({ id: topic.id ?? "", title: topic.title.trim().slice(0, 120) })).filter((topic) => topic.title.length > 0);
  if (!topics.length || topics.length > 30) throw new WorkError(400, "Add between 1 and 30 topics");
  const publish = Boolean(input.publish);
  const teamIds = [...new Set((input.teamIds ?? []).map((id) => id.trim()).filter(Boolean))].slice(0, 40);
  const sql = await getSql();
  const spaceId = spaceOf(me);
  let cardId = input.id ?? "";
  if (cardId) {
    const found = await sql<{ id: string }>`select id from guide_cards where id = ${cardId} and space_id = ${spaceId} limit 1`;
    if (!found[0]) throw new WorkError(404, "No card with that id");
    await sql`update guide_cards set name = ${name}, published = ${publish} where id = ${cardId}`;
  } else {
    const next = await sql<{ n: number }>`select coalesce(max(position), 0) + 1 as n from guide_cards where space_id = ${spaceId}`;
    cardId = `guide-${crypto.randomUUID().slice(0, 8)}`;
    await sql`insert into guide_cards (id, space_id, name, position, published) values (${cardId}, ${spaceId}, ${name}, ${Number(next[0]?.n ?? 1)}, ${publish})`;
  }
  const keep = new Set<string>();
  for (let index = 0; index < topics.length; index += 1) {
    const topic = topics[index];
    if (topic.id) {
      const rows = await sql<{ id: string }>`update guide_topics set title = ${topic.title}, position = ${index} where id = ${topic.id} and card_id = ${cardId} returning id`;
      if (rows[0]) {
        keep.add(rows[0].id);
        continue;
      }
    }
    const id = `topic-${crypto.randomUUID().slice(0, 8)}`;
    await sql`insert into guide_topics (id, card_id, title, position) values (${id}, ${cardId}, ${topic.title}, ${index})`;
    keep.add(id);
  }
  const existing = await sql<{ id: string }>`select id from guide_topics where card_id = ${cardId}`;
  for (const row of existing) {
    if (!keep.has(row.id)) await sql`delete from guide_topics where id = ${row.id}`;
  }
  await rememberTeams(cardId, teamIds);
  if (publish) await handToTeams(cardId, name, me.userId, spaceId);
  return listGuide(actor);
}

export async function publishGuide(cardId: string, actor: string) {
  const me = await ensureMember(actor);
  deny(me.role === "superuser", "Only a super user can publish a guide");
  const sql = await getSql();
  const spaceId = spaceOf(me);
  const cards = await sql<{ name: string }>`select name from guide_cards where id = ${cardId} and space_id = ${spaceId} limit 1`;
  if (!cards[0]) throw new WorkError(404, "No card with that id");
  const topics = await sql<{ n: number }>`select count(*)::int as n from guide_topics where card_id = ${cardId}`;
  if ((topics[0]?.n ?? 0) < 1) throw new WorkError(400, "Add at least one topic before publishing");
  await sql`update guide_cards set published = true where id = ${cardId}`;
  await handToTeams(cardId, cards[0].name, me.userId, spaceId);
  return listGuide(actor);
}

export async function saveGuideText(topicId: string, body: string, actor: string) {
  const me = await ensureMember(actor);
  deny(me.role === "superuser", "Only a super user can write the guide");
  const text = body.slice(0, 8000);
  const sql = await getSql();
  const rows = await sql<{ id: string }>`
    update guide_topics set body = ${text}
    where id = ${topicId}
      and card_id in (select id from guide_cards where space_id = ${spaceOf(me)})
    returning id
  `;
  if (!rows[0]) throw new WorkError(404, "No topic with that id");
  return listGuide(actor);
}

export async function deleteGuideCard(id: string, actor: string) {
  const me = await ensureMember(actor);
  deny(me.role === "superuser", "Only a super user can delete a guide card");
  const sql = await getSql();
  await sql`delete from guide_cards where id = ${id} and space_id = ${spaceOf(me)}`;
  return listGuide(actor);
}

export async function addGuideImage(topicId: string, dataUrl: string, actor: string) {
  const me = await ensureMember(actor);
  deny(me.role === "superuser", "Only a super user can add a picture");
  if (!dataUrl.startsWith("data:image/jpeg") || dataUrl.length > 120000) throw new WorkError(400, "Use a smaller image");
  const sql = await getSql();
  const topic = await sql<{ id: string }>`
    select t.id from guide_topics t
    join guide_cards c on c.id = t.card_id
    where t.id = ${topicId} and c.space_id = ${spaceOf(me)}
    limit 1
  `;
  if (!topic[0]) throw new WorkError(404, "No topic with that id");
  const count = await sql<{ n: number }>`select count(*)::int as n from guide_images where topic_id = ${topicId}`;
  if ((count[0]?.n ?? 0) >= 8) throw new WorkError(400, "Eight pictures is the limit on a topic");
  await sql`
    insert into guide_images (id, topic_id, data_url, position)
    values (${crypto.randomUUID()}, ${topicId}, ${dataUrl}, ${count[0]?.n ?? 0})
  `;
  return listGuide(actor);
}

export async function deleteGuideImage(id: string, actor: string) {
  const me = await ensureMember(actor);
  deny(me.role === "superuser", "Only a super user can remove a picture");
  const sql = await getSql();
  await sql`
    delete from guide_images where id = ${id} and topic_id in (
      select t.id from guide_topics t join guide_cards c on c.id = t.card_id where c.space_id = ${spaceOf(me)}
    )
  `;
  return listGuide(actor);
}

function courseStatus(done: number, started: number, total: number): CourseRow["status"] {
  if (total > 0 && done >= total) return "done";
  if (done > 0 || started > 0) return "started";
  return "needed";
}

export async function listCourses(actor: string): Promise<CourseBoard> {
  const me = await ensureMember(actor);
  const sql = await getSql();
  const spaceId = spaceOf(me);
  const rows = await sql<{ userId: string; name: string; cardId: string; cardName: string; done: number; total: number; started: number }>`
    select
      a.user_id as "userId",
      u.name,
      c.id as "cardId",
      c.name as "cardName",
      (select count(*)::int from guide_topics t where t.card_id = c.id) as total,
      (select count(*)::int from guide_progress p join guide_topics t on t.id = p.topic_id where t.card_id = c.id and p.user_id = a.user_id and p.status = 'done') as done,
      (select count(*)::int from guide_progress p join guide_topics t on t.id = p.topic_id where t.card_id = c.id and p.user_id = a.user_id and p.status = 'started') as started
    from guide_assignments a
    join guide_cards c on c.id = a.card_id
    join "user" u on u.id = a.user_id
    where c.space_id = ${spaceId}
      and c.published = true
      and (a.user_id = ${me.userId} or ${me.role} = 'superuser')
    order by u.name, c.name
  `;
  const people = me.role === "superuser"
    ? await sql<{ userId: string; name: string }>`
      select m.user_id as "userId", u.name
      from members m
      join "user" u on u.id = m.user_id
      where coalesce(m.disabled, false) = false
        and (m.space_id = ${spaceId} or m.role = 'superuser')
      order by u.name
    `
    : [];
  return {
    people,
    rows: rows.map((row) => ({
      userId: row.userId,
      name: row.name,
      cardId: row.cardId,
      cardName: row.cardName,
      done: Number(row.done ?? 0),
      total: Number(row.total ?? 0),
      status: courseStatus(Number(row.done ?? 0), Number(row.started ?? 0), Number(row.total ?? 0)),
    })),
  };
}

export async function assignCourse(cardId: string, userIds: string[], actor: string) {
  const me = await ensureMember(actor);
  deny(me.role === "superuser", "Only a super user can send a course");
  const ids = [...new Set(userIds.map((id) => id.trim()).filter(Boolean))].slice(0, 200);
  if (!ids.length) throw new WorkError(400, "Pick at least one person");
  const sql = await getSql();
  const spaceId = spaceOf(me);
  const cards = await sql<{ name: string; published: boolean }>`select name, published from guide_cards where id = ${cardId} and space_id = ${spaceId} limit 1`;
  if (!cards[0]) throw new WorkError(404, "No course with that id");
  if (!cards[0].published) throw new WorkError(400, "Publish the card before sending it");
  const topics = await sql<{ n: number }>`select count(*)::int as n from guide_topics where card_id = ${cardId}`;
  if ((topics[0]?.n ?? 0) < 1) throw new WorkError(400, "Add at least one topic before sending this course");
  let sentCount = 0;
  for (const id of ids) {
    const person = await sql<{ id: string }>`
      select user_id as id from members
      where user_id = ${id} and coalesce(disabled, false) = false
        and (space_id = ${spaceId} or role = 'superuser')
      limit 1
    `;
    if (!person[0]) continue;
    const sent = await giveCourse(cardId, id, me.userId, cards[0].name);
    if (sent) sentCount += 1;
  }
  if (!sentCount) throw new WorkError(400, "Those people already have this course, or they are not in this space");
  return listCourses(actor);
}

export async function unassignCourse(cardId: string, userId: string, actor: string) {
  const me = await ensureMember(actor);
  deny(me.role === "superuser", "Only a super user can take a course back");
  const sql = await getSql();
  await sql`
    delete from guide_assignments
    where card_id = ${cardId}
      and user_id = ${userId}
      and card_id in (select id from guide_cards where space_id = ${spaceOf(me)})
  `;
  return listCourses(actor);
}

async function rememberTeams(cardId: string, teamIds: string[]) {
  const sql = await getSql();
  await sql`delete from guide_card_teams where card_id = ${cardId}`;
  for (const teamId of teamIds) {
    const found = await sql<{ id: string }>`select id from teams where id = ${teamId} limit 1`;
    if (!found[0]) continue;
    await sql`insert into guide_card_teams (card_id, team_id) values (${cardId}, ${teamId}) on conflict do nothing`;
  }
}

async function handToTeams(cardId: string, cardName: string, actorId: string, spaceId: string) {
  const sql = await getSql();
  const people = await sql<{ id: string }>`
    select distinct tm.user_id as id
    from team_members tm
    join guide_card_teams g on g.team_id = tm.team_id
    join members m on m.user_id = tm.user_id
    where g.card_id = ${cardId}
      and coalesce(m.disabled, false) = false
      and (m.space_id = ${spaceId} or m.role = 'superuser')
  `;
  for (const person of people) await giveCourse(cardId, person.id, actorId, cardName);
}

async function giveCourse(cardId: string, userId: string, actorId: string, cardName: string) {
  const sql = await getSql();
  const already = await sql<{ id: string }>`select user_id as id from guide_assignments where card_id = ${cardId} and user_id = ${userId} limit 1`;
  if (already[0]) return false;
  await sql`
    insert into guide_assignments (card_id, user_id, assigned_by)
    values (${cardId}, ${userId}, ${actorId})
  `;
  await tellCourse(userId, cardName);
  return true;
}

async function tellCourse(userId: string, cardName: string) {
  const text = "You have a course to finish";
  const detail = `${cardName} was sent to you. Open User guide and complete every topic. If you did not expect this, contact administration.`;
  const sql = await getSql();
  await sql`
    insert into notifications (id, user_id, item_id, text, detail)
    values (${crypto.randomUUID()}, ${userId}, null, ${text}, ${detail})
  `;
  void mailCourse(userId, text, detail).catch((error) => {
    console.error("Course email failed", error instanceof Error ? error.message : error);
  });
}

async function mailCourse(userId: string, text: string, detail: string) {
  const sql = await getSql();
  const box = await sql<{ enabled: boolean; fromName: string; fromEmail: string; host: string; port: number; username: string; password: string; replyTo: string }>`
    select enabled, from_name as "fromName", from_email as "fromEmail", host, port, username, password, coalesce(reply_to, '') as "replyTo"
    from mail_settings where id = 'default' limit 1
  `;
  const mail = box[0];
  if (!mail?.enabled || !mail.host || !mail.fromEmail) return;
  const rows = await sql<{ email: string }>`
    select coalesce(nullif(m.notify_email, ''), u.email) as email
    from members m join "user" u on u.id = m.user_id
    where m.user_id = ${userId}
    limit 1
  `;
  const to = rows[0]?.email ?? "";
  if (!to || to.endsWith("@users.rivet")) return;
  const { sendMailbox } = await import("@/lib/work/mail.server");
  await sendMailbox(mail, to, text, `${text}\n\n${detail}`);
}

export async function markGuide(topicId: string, status: "started" | "done" | "", actor: string) {
  const me = await ensureMember(actor);
  const sql = await getSql();
  const topic = await sql<{ id: string }>`
    select t.id from guide_topics t
    join guide_cards c on c.id = t.card_id
    where t.id = ${topicId} and c.space_id = ${spaceOf(me)}
      and (c.published = true or ${me.role} = 'superuser')
    limit 1
  `;
  if (!topic[0]) throw new WorkError(404, "No topic with that id");
  if (!status) {
    await sql`delete from guide_progress where user_id = ${me.userId} and topic_id = ${topicId}`;
  } else {
    await sql`
      insert into guide_progress (user_id, topic_id, status)
      values (${me.userId}, ${topicId}, ${status})
      on conflict (user_id, topic_id) do update set status = ${status}
    `;
  }
  return listGuide(actor);
}
