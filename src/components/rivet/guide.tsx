import { useState } from "react";
import { Button, fieldClass } from "@/components/ui";
import { shrinkShot } from "@/components/rivet/description";
import type { CourseBoard, CourseRow, GuideCard, GuideTopic } from "@/lib/work/guide";
import type { Team } from "@/lib/work/model";
import { cn } from "@/lib/utils";

export function UserGuide({
  cards,
  courses,
  teams,
  manage,
  busy,
  onSave,
  onDelete,
  onImage,
  onDropImage,
  onText,
  onMark,
  onSend,
  onPublish,
  onTakeBack,
  onLeave,
}: {
  cards: GuideCard[];
  courses: CourseBoard;
  teams: Team[];
  manage: boolean;
  busy: boolean;
  onSave: (input: { id?: string; name: string; topics: { id?: string; title: string }[]; publish: boolean; teamIds: string[] }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onImage: (topicId: string, dataUrl: string) => Promise<void>;
  onDropImage: (id: string) => Promise<void>;
  onText: (topicId: string, body: string) => Promise<void>;
  onMark: (topicId: string, status: "started" | "done" | "") => Promise<void>;
  onSend: (cardId: string, userIds: string[]) => Promise<void>;
  onPublish: (id: string) => Promise<void>;
  onTakeBack: (cardId: string, userId: string) => Promise<void>;
  onLeave?: () => void;
}) {
  const [openId, setOpenId] = useState("");
  const [editing, setEditing] = useState<GuideCard | null | "new">(null);
  const [picture, setPicture] = useState("");
  const [sending, setSending] = useState<string | null>(null);
  const topics = cards.flatMap((card) => card.topics);
  const started = topics.filter((topic) => topic.status === "started" || topic.status === "done").length;
  const unfinished = topics.filter((topic) => topic.status === "started").length;
  const done = topics.filter((topic) => topic.status === "done").length;
  const open = cards.find((card) => card.id === openId);
  const waiting = new Set(courses.rows.filter((row) => row.status !== "done").map((row) => row.userId)).size;

  return (
    <div className="flex min-h-[calc(100dvh-11rem)] flex-col">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">User Guide</h1>
        {manage ? <Button type="button" variant="primary" onClick={() => setEditing("new")}>Add card</Button> : null}
        {manage ? <Button type="button" onClick={() => setSending("")}>Send course</Button> : null}
      </div>
      {manage ? (
        <div className={cn("mb-4 rounded-[14px] border px-4 py-3 text-sm", waiting ? "border-[#fecaca] bg-[#fff5f5] text-[#991b1b]" : "border-line bg-elev text-muted")}>
          {courses.rows.length === 0
            ? "Drafts stay hidden. Publish a card to make it available, and pick teams on the card so they are assigned when it goes live."
            : waiting
              ? `${waiting} ${waiting === 1 ? "person still needs" : "people still need"} to finish a course.`
              : "Everyone you sent a course to is finished."}
        </div>
      ) : null}
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Topics to explore" value={String(topics.length)} />
        <Stat label="Topics started" value={String(started)} />
        <Stat label="Completion" value={String(unfinished)} />
        <Stat label="Topics done" value={String(done)} />
      </div>
      {open ? (
        <CardLessons
          card={open}
          manage={manage}
          busy={busy}
          teams={teams}
          onEdit={() => setEditing(open)}
          onDelete={() => void onDelete(open.id).then(() => setOpenId(""))}
          onImage={onImage}
          onDropImage={onDropImage}
          onText={onText}
          onMark={onMark}
          onPicture={setPicture}
          onSend={() => setSending(open.id)}
          onPublish={() => void onPublish(open.id)}
        />
      ) : (
        <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => {
            const total = card.topics.length;
            const finished = card.topics.filter((topic) => topic.status === "done").length;
            const width = total ? Math.round((finished / total) * 100) : 0;
            const teamNames = card.teamIds.map((id) => teams.find((team) => team.id === id)?.name).filter(Boolean).join(", ");
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setOpenId(card.id)}
                className="shape-card flex w-full flex-col gap-3 border border-line bg-elev p-5 text-left shadow-sm hover:border-line-strong hover:shadow-md"
              >
                <span className="flex w-full items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className={cn("inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase", card.published ? "bg-accent/10 text-accent" : "bg-[#fff7e8] text-[#9a5b00]")}>
                      {!card.published ? "Draft" : card.assigned ? "Required" : "Guide"}
                    </span>
                    <span className="mt-1 block truncate text-lg font-semibold">{card.name}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-xl leading-none font-semibold tabular-nums">{total}</span>
                    <span className="mt-1 block text-xs font-medium text-muted">{total === 1 ? "topic" : "topics"}</span>
                  </span>
                </span>
                <span className="text-sm text-muted">
                  {!card.published ? "Hidden until you publish. " : ""}
                  {finished} of {total} done
                  {teamNames ? ` · ${teamNames}` : ""}
                </span>
                <span className="h-1.5 overflow-hidden rounded-full bg-subtle">
                  <span className="block h-full rounded-full bg-accent" style={{ width: `${width}%` }} />
                </span>
              </button>
            );
          })}
          {cards.length === 0 ? <p className="text-sm text-muted">No guides yet.</p> : null}
        </div>
      )}
      {manage && !open ? <CourseDesk rows={courses.rows} busy={busy} onTakeBack={onTakeBack} /> : null}
      <div className="mt-auto flex items-center justify-between gap-3 pt-8">
        {open ? <Button type="button" onClick={() => setOpenId("")}>Back</Button> : <span />}
        {onLeave ? <Button type="button" onClick={onLeave}>Close</Button> : null}
      </div>
      {editing ? (
        <CardForm
          card={editing === "new" ? null : editing}
          teams={teams}
          busy={busy}
          onClose={() => setEditing(null)}
          onSave={async (input) => {
            await onSave(input);
            setEditing(null);
          }}
        />
      ) : null}
      {sending !== null ? (
        <SendCourse
          cards={cards.filter((card) => card.published)}
          people={courses.people}
          cardId={sending}
          busy={busy}
          onClose={() => setSending(null)}
          onSend={async (cardId, userIds) => {
            await onSend(cardId, userIds);
            setSending(null);
          }}
        />
      ) : null}
      {picture ? (
        <div className="veil fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onMouseDown={() => setPicture("")}>
          <img src={picture} alt="" className="max-h-[90dvh] max-w-full" />
        </div>
      ) : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[14px] border border-line bg-elev px-4 py-3">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className="mt-1 text-2xl leading-none font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function CardLessons({
  card,
  manage,
  busy,
  teams,
  onEdit,
  onDelete,
  onImage,
  onDropImage,
  onText,
  onMark,
  onPicture,
  onSend,
  onPublish,
}: {
  card: GuideCard;
  manage: boolean;
  busy: boolean;
  teams: Team[];
  onEdit: () => void;
  onDelete: () => void;
  onImage: (topicId: string, dataUrl: string) => Promise<void>;
  onDropImage: (id: string) => Promise<void>;
  onText: (topicId: string, body: string) => Promise<void>;
  onMark: (topicId: string, status: "started" | "done" | "") => Promise<void>;
  onPicture: (src: string) => void;
  onSend: () => void;
  onPublish: () => void;
}) {
  const [openTopic, setOpenTopic] = useState("");
  const teamNames = card.teamIds.map((id) => teams.find((team) => team.id === id)?.name).filter(Boolean).join(", ");
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
        <h2 className="mr-auto text-lg font-semibold">{card.name}</h2>
        {manage ? (
          <>
            {card.published ? <Button type="button" onClick={onSend}>Send</Button> : <Button type="button" variant="primary" disabled={busy} onClick={onPublish}>Publish</Button>}
            <Button type="button" onClick={onEdit}>Edit</Button>
            <Button type="button" variant="danger" disabled={busy} onClick={onDelete}>Delete</Button>
          </>
        ) : null}
      </div>
      {!card.published && manage ? (
        <p className="mb-3 text-sm text-[#9a5b00]">
          This is a draft. Nobody else can open it until you publish.{teamNames ? ` It will be assigned to ${teamNames}.` : " Pick teams in Edit if you want them assigned when it goes live."}
        </p>
      ) : null}
      <ul className="space-y-2">
        {card.topics.map((topic, index) => {
          const open = openTopic === topic.id;
          return (
            <li key={topic.id} className="rounded-[14px] border border-line bg-elev">
              <button
                type="button"
                className="flex w-full items-center gap-3 px-4 py-3 text-left"
                onClick={() => {
                  setOpenTopic(open ? "" : topic.id);
                  if (!open && !topic.status) void onMark(topic.id, "started");
                }}
              >
                <span className="text-sm font-semibold text-muted tabular-nums">{index + 1}</span>
                <span className="min-w-0 flex-1 font-semibold">{topic.title}</span>
                <span className={cn("text-xs font-semibold", topic.status === "done" ? "text-[#16a34a]" : topic.status === "started" ? "text-[#d97706]" : "text-muted")}>
                  {topic.status === "done" ? "Done" : topic.status === "started" ? "Started" : "Not started"}
                </span>
              </button>
              {open ? (
                <TopicBody
                  topic={topic}
                  manage={manage}
                  busy={busy}
                  onText={onText}
                  onImage={onImage}
                  onDropImage={onDropImage}
                  onMark={onMark}
                  onPicture={onPicture}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function TopicBody({
  topic,
  manage,
  busy,
  onText,
  onImage,
  onDropImage,
  onMark,
  onPicture,
}: {
  topic: GuideTopic;
  manage: boolean;
  busy: boolean;
  onText: (topicId: string, body: string) => Promise<void>;
  onImage: (topicId: string, dataUrl: string) => Promise<void>;
  onDropImage: (id: string) => Promise<void>;
  onMark: (topicId: string, status: "started" | "done" | "") => Promise<void>;
  onPicture: (src: string) => void;
}) {
  const [text, setText] = useState(topic.body || "");
  return (
    <div className="border-t border-line px-4 py-3">
      {manage ? (
        <label className="block text-sm">
          Lesson
          <textarea
            className={`${fieldClass} mt-1 min-h-28 py-2`}
            value={text}
            placeholder="Write what they should do. You can add pictures under this."
            onChange={(event) => setText(event.target.value)}
          />
        </label>
      ) : (
        <p className="text-sm whitespace-pre-wrap">{topic.body || "Nothing written here yet."}</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {topic.images.map((image) => (
          <span key={image.id} className="relative">
            <button type="button" onClick={() => onPicture(image.dataUrl)}>
              <img src={image.dataUrl} alt="" className="h-28 w-40 rounded-sm border border-line object-cover" />
            </button>
            {manage ? (
              <button type="button" className="absolute top-1 right-1 rounded-sm bg-black/60 px-1.5 text-xs text-white" onClick={() => void onDropImage(image.id)}>Remove</button>
            ) : null}
          </span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {manage ? (
          <Button type="button" variant="primary" disabled={busy || text === (topic.body || "")} onClick={() => void onText(topic.id, text)}>Save text</Button>
        ) : null}
        {topic.status === "done" ? (
          <Button type="button" disabled={busy} onClick={() => void onMark(topic.id, "started")}>Not done yet</Button>
        ) : (
          <Button type="button" variant="primary" disabled={busy} onClick={() => void onMark(topic.id, "done")}>Mark done</Button>
        )}
        {manage ? (
          <label className="inline-flex h-9 cursor-pointer items-center border border-line px-3 text-sm">
            Add picture
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                void shrinkShot(file).then((dataUrl) => onImage(topic.id, dataUrl)).catch(() => undefined);
              }}
            />
          </label>
        ) : null}
      </div>
    </div>
  );
}

function CourseDesk({ rows, busy, onTakeBack }: { rows: CourseRow[]; busy: boolean; onTakeBack: (cardId: string, userId: string) => Promise<void> }) {
  const rank = { needed: 0, started: 1, done: 2 };
  const ordered = [...rows].sort((a, b) => rank[a.status] - rank[b.status] || a.name.localeCompare(b.name));
  return (
    <section className="mt-6">
      <h2 className="text-sm font-semibold">Who still needs to finish</h2>
      {rows.length === 0 ? <p className="mt-2 text-sm text-muted">Nothing sent yet.</p> : (
        <div className="mt-2 overflow-x-auto rounded-[14px] border border-line">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-3 py-2 font-medium">Person</th>
                <th className="px-3 py-2 font-medium">Course</th>
                <th className="px-3 py-2 font-medium">Progress</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium" />
              </tr>
            </thead>
            <tbody>
              {ordered.map((row) => (
                <tr key={`${row.cardId}-${row.userId}`} className="border-b border-line last:border-0">
                  <td className="px-3 py-2 font-medium">{row.name}</td>
                  <td className="px-3 py-2">{row.cardName}</td>
                  <td className="px-3 py-2 tabular-nums">{row.done} of {row.total}</td>
                  <td className={cn("px-3 py-2 text-xs font-semibold", row.status === "done" ? "text-[#16a34a]" : row.status === "started" ? "text-[#d97706]" : "text-[#dc2626]")}>
                    {row.status === "done" ? "Done" : row.status === "started" ? "In progress" : "Needs to finish"}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button type="button" className="text-xs text-muted hover:text-fg" disabled={busy} onClick={() => void onTakeBack(row.cardId, row.userId)}>Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function SendCourse({
  cards,
  people,
  cardId,
  busy,
  onClose,
  onSend,
}: {
  cards: GuideCard[];
  people: { userId: string; name: string }[];
  cardId: string;
  busy: boolean;
  onClose: () => void;
  onSend: (cardId: string, userIds: string[]) => Promise<void>;
}) {
  const [picked, setPicked] = useState(cardId && cards.some((card) => card.id === cardId) ? cardId : cards[0]?.id ?? "");
  const [who, setWho] = useState<string[]>([]);
  const [find, setFind] = useState("");
  const shown = people.filter((person) => person.name.toLowerCase().includes(find.trim().toLowerCase()));
  return (
    <div className="veil fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" onMouseDown={onClose}>
      <form
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto border border-line bg-elev p-4"
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          if (!picked) return;
          void onSend(picked, who);
        }}
      >
        <h2 className="text-lg font-semibold">Send course</h2>
        <p className="mt-1 text-sm text-muted">Only published cards can be sent. They get a notice, and you can see if they still need to finish it.</p>
        {cards.length === 0 ? <p className="mt-3 text-sm text-muted">Publish a card before sending it.</p> : (
          <label className="mt-3 block text-sm">
            Course
            <select className={`${fieldClass} mt-1`} value={picked} onChange={(event) => setPicked(event.target.value)}>
              {cards.map((card) => <option key={card.id} value={card.id}>{card.name}</option>)}
            </select>
          </label>
        )}
        <label className="mt-3 block text-sm">
          People
          <input className={`${fieldClass} mt-1`} value={find} placeholder="Find a name" onChange={(event) => setFind(event.target.value)} />
        </label>
        <div className="mt-2 max-h-48 space-y-1 overflow-y-auto">
          {shown.map((person) => (
            <label key={person.userId} className="flex items-center gap-2 px-1 py-1 text-sm">
              <input
                type="checkbox"
                checked={who.includes(person.userId)}
                onChange={(event) => setWho((current) => event.target.checked ? [...current, person.userId] : current.filter((id) => id !== person.userId))}
              />
              {person.name}
            </label>
          ))}
          {shown.length === 0 ? <p className="px-1 text-sm text-muted">No one matches.</p> : null}
        </div>
        <div className="mt-4 flex gap-2">
          <Button type="submit" variant="primary" disabled={busy || !picked || who.length === 0}>Send</Button>
          <Button type="button" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}

function CardForm({
  card,
  teams,
  busy,
  onClose,
  onSave,
}: {
  card: GuideCard | null;
  teams: Team[];
  busy: boolean;
  onClose: () => void;
  onSave: (input: { id?: string; name: string; topics: { id?: string; title: string }[]; publish: boolean; teamIds: string[] }) => Promise<void>;
}) {
  const [name, setName] = useState(card?.name ?? "");
  const [count, setCount] = useState(String(card?.topics.length || 3));
  const [titles, setTitles] = useState<string[]>(card?.topics.map((topic) => topic.title) ?? ["Topic 1", "Topic 2", "Topic 3"]);
  const [ids, setIds] = useState<string[]>(card?.topics.map((topic) => topic.id) ?? []);
  const [teamIds, setTeamIds] = useState<string[]>(card?.teamIds ?? []);
  const live = Boolean(card?.published);

  function resize(next: number) {
    const size = Math.min(30, Math.max(1, next));
    setCount(String(size));
    setTitles((current) => Array.from({ length: size }, (_, index) => current[index] || `Topic ${index + 1}`));
    setIds((current) => Array.from({ length: size }, (_, index) => current[index] || ""));
  }

  function submit(publish: boolean) {
    void onSave({
      id: card?.id,
      name,
      publish,
      teamIds,
      topics: titles.map((title, index) => ({ id: ids[index] || undefined, title })),
    });
  }

  return (
    <div className="veil fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" onMouseDown={onClose}>
      <form
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto border border-line bg-elev p-4"
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          submit(live);
        }}
      >
        <h2 className="text-lg font-semibold">{card ? "Edit card" : "Add card"}</h2>
        <p className="mt-1 text-sm text-muted">A draft stays hidden. Publish is what makes it available. Teams you check are assigned at that moment.</p>
        <label className="mt-3 block text-sm">
          Name
          <input className={`${fieldClass} mt-1`} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="mt-3 block text-sm">
          How many topics
          <input className={`${fieldClass} mt-1`} inputMode="numeric" value={count} onChange={(event) => resize(Number(event.target.value.replace(/\D/g, "")) || 1)} />
        </label>
        <div className="mt-3 space-y-2">
          {titles.map((title, index) => (
            <label key={index} className="block text-sm">
              Topic {index + 1}
              <input
                className={`${fieldClass} mt-1`}
                value={title}
                onChange={(event) => setTitles((current) => current.map((item, at) => at === index ? event.target.value : item))}
              />
            </label>
          ))}
        </div>
        <div className="mt-3">
          <p className="text-sm font-medium">Assign to teams</p>
          <div className="mt-1 max-h-36 space-y-1 overflow-y-auto">
            {teams.map((team) => (
              <label key={team.id} className="flex items-center gap-2 px-1 py-1 text-sm">
                <input
                  type="checkbox"
                  checked={teamIds.includes(team.id)}
                  onChange={(event) => setTeamIds((current) => event.target.checked ? [...current, team.id] : current.filter((id) => id !== team.id))}
                />
                {team.name}
                <span className="text-xs text-muted">{team.userIds.length}</span>
              </label>
            ))}
            {teams.length === 0 ? <p className="text-sm text-muted">No teams yet. Create one under People, then come back.</p> : null}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {live ? (
            <Button type="submit" variant="primary" disabled={busy || name.trim().length < 2}>Save</Button>
          ) : (
            <Button type="button" disabled={busy || name.trim().length < 2} onClick={() => submit(false)}>Save draft</Button>
          )}
          <Button type="button" variant="primary" disabled={busy || name.trim().length < 2} onClick={() => submit(true)}>{live ? "Save and assign teams" : "Publish"}</Button>
          {live ? <Button type="button" disabled={busy || name.trim().length < 2} onClick={() => submit(false)}>Unpublish</Button> : null}
          <Button type="button" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}
