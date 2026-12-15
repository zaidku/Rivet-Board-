import { getSql } from "@/lib/db";
import { ensurePortalSuite } from "@/lib/work/portal-suite.server";
import {
  WorkError,
  canAssignRole,
  accessSchema,
  canAssign,
  canComment,
  canCreate,
  canDeleteItem,
  canEdit,
  canLink,
  canLogTime,
  canManageProjects,
  canManageUsers,
  canSeeApi,
  canSeePeople,
  canMoveProject,
  canRecordResult,
  isActive,
  commentSchema,
  editCommentSchema,
  dropCommentSchema,
  labelOf,
  parseOrThrow,
  createItemSchema,
  createProjectSchema,
  projectStatesSchema,
  assignRowSchema,
  moveRowSchema,
  nodeSchema,
  copyNodeSchema,
  moveNodeSchema,
  ownerSchema,
  projectAccessSchema,
  renameNodeSchema,
  renameProjectSchema,
  renameStatusSchema,
  renameTableSchema,
  rowSchema,
  statusSchema,
  tableSchema,
  linkSchema,
  memberSchema,
  patchItemSchema,
  patchStepSchema,
  resultSchema,
  roleChangeSchema,
  runSchema,
  KINDS,
  STATES,
  TIERS,
  stepResultSchema,
  stepSchema,
  loginNameSchema,
  nameSchema,
  identitySchema,
  mailSchema,
  ownPasswordSchema,
  passwordSchema,
  privilegeSchema,
  projectRolesSchema,
  workRolesSchema,
  tokenSchema,
  lookupNameSchema,
  securitySchema,
  recoverSchema,
  timeSchema,
  emptyInfo,
  type ActivityRow,
  FIRST_PASSWORD,
  passwordIssue,
  passwordMark,
  type AssignRole,
  type Board,
  type Comment,
  type Item,
  type LinkRow,
  type Member,
  type Notice,
  type NodeKind,
  type Project,
  type ProjectNode,
  type ProjectVisibility,
  type ProjectIcon,
  PROJECT_TYPES,
  type ResultCount,
  type Role,
  type StateId,
  type TableRow,
  type TableStatus,
  type TestResult,
  type TestStep,
  type TimeEntry,
  type WorkEvent,
  type WorkTable,
  type WikiBundle,
  type WikiComment,
  type WikiPage,
  type WikiSpace,
} from "@/lib/work/model";

const ITEM_SELECT = `
  select
    w.id,
    w.num,
    w.project_id as "projectId",
    p.code as "projectCode",
    w.kind,
    w.title,
    w.body,
    w.state,
    w.priority,
    coalesce(w.tier, '') as tier,
    w.severity,
    w.area,
    w.external_ref as "externalRef",
    w.source,
    coalesce(w.source_name, '') as "sourceName",
    w.steps,
    w.expected,
    coalesce(w.assignee_id, '') as "assigneeId",
    coalesce(u.name, '') as "assigneeName",
    coalesce((select a.user_id from item_assignments a where a.item_id = w.id and a.slot = 'reviewer' order by a.user_id limit 1), '') as "reviewerId",
    coalesce((select u2.name from item_assignments a join "user" u2 on u2.id = a.user_id where a.item_id = w.id and a.slot = 'reviewer' order by a.user_id limit 1), '') as "reviewerName",
    coalesce((select a.user_id from item_assignments a where a.item_id = w.id and a.slot = 'developer' order by a.user_id limit 1), '') as "developerId",
    coalesce((select u2.name from item_assignments a join "user" u2 on u2.id = a.user_id where a.item_id = w.id and a.slot = 'developer' order by a.user_id limit 1), '') as "developerName",
    coalesce((select a.user_id from item_assignments a where a.item_id = w.id and a.slot = 'qa' order by a.user_id limit 1), '') as "qaId",
    coalesce((select u2.name from item_assignments a join "user" u2 on u2.id = a.user_id where a.item_id = w.id and a.slot = 'qa' order by a.user_id limit 1), '') as "qaName",
    coalesce((select string_agg(t.tag, ',' order by t.tag) from item_tags t where t.item_id = w.id), '') as tags,
    coalesce((
      select json_agg(json_build_object('slot', a.slot, 'userId', a.user_id, 'name', coalesce(u2.name, '')))
      from item_assignments a
      left join "user" u2 on u2.id = a.user_id
      where a.item_id = w.id
    ), '[]'::json) as assignments,
    coalesce((select string_agg(r.role_id, ',' order by r.role_id) from item_roles r where r.item_id = w.id), '') as "roleIds",
    coalesce(w.info, '{}'::jsonb) as info,
    coalesce((select sum(t.minutes) from work_time t where t.item_id = w.id), 0)::int as "spentMinutes",
    coalesce((select t.remain_minutes from work_time t where t.item_id = w.id order by t.created_at desc limit 1), 0)::int as "remainMinutes",
    to_char(w.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "createdAt",
    to_char(w.updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "updatedAt"
  from work_items w
  join projects p on p.id = w.project_id
  left join "user" u on u.id = w.assignee_id
`;

const MEMBER_SELECT = `
  select
    m.user_id as "userId",
    u.name,
    u.email,
    m.role,
    coalesce(m.username, '') as username,
    coalesce(m.disabled, false) as disabled,
    coalesce(m.must_change_password, false) as "mustChangePassword",
    coalesce(m.can_people, false) as "canPeople",
    coalesce(m.can_api, false) as "canApi",
    coalesce(m.can_edit, false) as "canEditItems",
    coalesce(m.can_delete, false) as "canDeleteItems",
    coalesce(m.reset_requested, false) as "resetRequested",
    coalesce(m.space_id, '') as "spaceId",
    coalesce(m.active_space_id, '') as "activeSpaceId",
    coalesce(m.avatar, '') as avatar,
    coalesce(m.notify_email, '') as "notifyEmail",
    coalesce(to_char(m.password_changed_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), '') as "passwordChangedAt",
    coalesce((floor(extract(epoch from m.last_seen) * 1000))::bigint::text, '') as "lastSeen"
  from members m
  join "user" u on u.id = m.user_id
`;

function shapeItem(row: Item & { tags: string | string[] | null; info?: unknown; assignments?: unknown; roleIds?: string | string[] | null }): Item {
  const raw = row.tags;
  const tags = Array.isArray(raw)
    ? raw
    : String(raw ?? "")
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean);
  const source = typeof row.info === "string" ? safeJson(row.info) : row.info;
  const info = source && typeof source === "object" ? (source as Partial<Item["info"]>) : {};
  const fields = Array.isArray(info.fields)
    ? info.fields.filter((field) => field && typeof field.name === "string").map((field) => ({
        id: String(field.id || crypto.randomUUID()),
        name: String(field.name),
        value: String(field.value ?? ""),
      }))
    : [];
  const assignmentSource = typeof row.assignments === "string" ? safeJson(row.assignments) : row.assignments;
  const assignments = Array.isArray(assignmentSource)
    ? assignmentSource.flatMap((entry) => {
        if (!entry || typeof entry !== "object") return [];
        const slot = String((entry as { slot?: string }).slot ?? "");
        const userId = String((entry as { userId?: string }).userId ?? "");
        if (!slot || !userId) return [];
        return [{ slot, userId, name: String((entry as { name?: string }).name ?? "") }];
      })
    : [];
  const rawRoles = row.roleIds;
  const roleIds = Array.isArray(rawRoles)
    ? rawRoles
    : String(rawRoles ?? "")
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean);
  return {
    ...row,
    tags,
    assignments,
    roleIds,
    info: {
      ...emptyInfo,
      businessValue: String(info.businessValue ?? ""),
      startDate: String(info.startDate ?? ""),
      completionDate: String(info.completionDate ?? ""),
      plannedStart: String(info.plannedStart ?? ""),
      plannedEnd: String(info.plannedEnd ?? ""),
      productVersion: String(info.productVersion ?? ""),
      creatorId: String(info.creatorId ?? ""),
      fields,
    },
    spentMinutes: Number(row.spentMinutes) || 0,
    remainMinutes: Number(row.remainMinutes) || 0,
  };
}

function safeJson(value: string) {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return {};
  }
}

function slugName(value: string) {
  const slug = value.toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.+|\.+$/g, "");
  return slug.slice(0, 24);
}

function deny(ok: boolean, message = "You do not have permission for that") {
  if (!ok) throw new WorkError(403, message);
}

function newId(code: string) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  let suffix = "";
  for (const byte of bytes) suffix += alphabet[byte % alphabet.length];
  return `${code}-${suffix}`;
}

async function listProjectRows() {
  const sql = await getSql();
  return sql<{
    id: string;
    name: string;
    code: string;
    description: string;
    icon: string;
    ownerId: string;
    ownerName: string;
    visibility: string;
    spaceId: string;
    archived: boolean;
    states: string;
  }>`
    select
      p.id,
      p.name,
      p.code,
      p.description,
      coalesce(p.icon, 'folder') as icon,
      coalesce(p.owner_id, '') as "ownerId",
      coalesce(u.name, '') as "ownerName",
      coalesce(p.visibility, 'team') as visibility,
      coalesce(p.space_id, 'company') as "spaceId",
      coalesce(p.archived, false) as archived,
      coalesce(p.states, '') as states
    from projects p
    left join "user" u on u.id = nullif(p.owner_id, '')
    order by p.name
  `;
}

function asVisibility(value: string): ProjectVisibility {
  if (value === "hidden" || value === "locked" || value === "team") return value;
  return "team";
}

function shapeProject(
  row: {
    id: string;
    name: string;
    code: string;
    description: string;
    icon: string;
    ownerId: string;
    ownerName: string;
    visibility: string;
    spaceId: string;
    archived: boolean;
    states: string;
  },
  locked: boolean,
): Project {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    description: row.description,
    icon: asIcon(row.icon),
    ownerId: row.ownerId,
    ownerName: row.ownerName,
    visibility: asVisibility(row.visibility),
    locked,
    spaceId: row.spaceId || "company",
    archived: row.archived,
    states: row.states
      .split(",")
      .map((item) => item.trim())
      .filter((item): item is StateId => STATES.some((state) => state.id === item)),
    roleIds: [],
  };
}

export async function listProjects(): Promise<Project[]> {
  const rows = await listProjectRows();
  return rows.filter((row) => !row.archived).map((row) => shapeProject(row, false));
}

async function listGrants() {
  const sql = await getSql();
  return sql<{ projectId: string; userId: string; access: "read" | "write" }>`
    select project_id as "projectId", user_id as "userId", case when access = 'read' then 'read' else 'write' end as access
    from project_access
  `;
}

export async function listNodes(): Promise<ProjectNode[]> {
  const sql = await getSql();
  const rows = await sql<ProjectNode>`
    select
      id,
      project_id as "projectId",
      coalesce(parent_id, '') as "parentId",
      kind,
      name,
      icon,
      position,
      coalesce(entity, '') as entity,
      coalesce(state_filter, '') as "stateFilter",
      coalesce(table_id, '') as "tableId"
    from project_nodes
    order by position, name
  `;
  return rows.map((row) => ({ ...row, icon: asIcon(row.icon), kind: row.kind as NodeKind }));
}

function canOpen(me: Member, row: { ownerId: string; visibility: string }, grants: Set<string>) {
  if (me.role === "superuser") return true;
  if (row.ownerId && row.ownerId === me.userId) return true;
  if (asVisibility(row.visibility) === "team") return me.role !== "pending";
  return grants.has(me.userId);
}

async function assertWritable(userId: string, projectId: string) {
  const me = await ensureMember(userId);
  if (me.role === "superuser") return;
  const project = await projectRow(projectId);
  if (!project || (project.ownerId && project.ownerId === me.userId)) return;
  const sql = await getSql();
  const rows = await sql<{ access: string }>`
    select coalesce(access, 'write') as access from project_access
    where project_id = ${projectId} and user_id = ${userId}
    limit 1
  `;
  if (rows[0]?.access === "read") throw new WorkError(403, "You have read only access on this project");
}

export async function listItems(): Promise<Item[]> {
  const sql = await getSql();
  const rows = await sql.query<Item & { tags: string }>(`${ITEM_SELECT} order by w.num desc`);
  return rows.map(shapeItem);
}

export async function listLinks(): Promise<LinkRow[]> {
  const sql = await getSql();
  return sql<LinkRow>`
    select id, from_id as "fromId", to_id as "toId", relation
    from item_links
    order by created_at
  `;
}

export async function listCounts(): Promise<ResultCount[]> {
  const sql = await getSql();
  return sql<ResultCount>`
    select run_id as "runId", result, count(*)::int as count
    from test_results
    group by run_id, result
  `;
}

export async function listStepCounts(): Promise<{ caseId: string; count: number }[]> {
  const sql = await getSql();
  return sql<{ caseId: string; count: number }>`
    select case_id as "caseId", count(*)::int as count
    from test_steps
    group by case_id
  `;
}

export async function listMembers(): Promise<Member[]> {
  const sql = await getSql();
  const rows = await sql.query<Member>(`${MEMBER_SELECT} order by u.name`);
  const filled: Member[] = [];
  for (const row of rows) filled.push(await fillUsername(row));
  return withWorkRoles(filled);
}

export async function ensureTempSuperuser() {
  const { TEMP_SUPER_NAME, TEMP_SUPER_PASSWORD, TEMP_SUPER_USERNAME } = await import("@/lib/work/bootstrap.server");
  const sql = await getSql();
  const existing = await sql<{ userId: string; mustChange: boolean }>`
    select user_id as "userId", must_change_password as "mustChange"
    from members
    where lower(username) = ${TEMP_SUPER_USERNAME}
    limit 1
  `;
  if (existing[0]) return;
  const email = `${TEMP_SUPER_USERNAME}@users.rivet`;
  const users = await sql<{ id: string }>`select id from "user" where lower(email) = ${email} limit 1`;
  const id = users[0]?.id ?? crypto.randomUUID();
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(TEMP_SUPER_PASSWORD);
  if (!users[0]) {
    await sql`
      insert into "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt")
      values (${id}, ${TEMP_SUPER_NAME}, ${email}, false, now(), now())
    `;
  }
  const accounts = await sql<{ id: string }>`
    select id from "account" where "userId" = ${id} and "providerId" = 'credential' limit 1
  `;
  if (accounts[0]) {
    await sql`update "account" set password = ${hash}, "updatedAt" = now() where id = ${accounts[0].id}`;
  } else {
    await sql`
      insert into "account" ("id", "accountId", "providerId", "userId", "password", "createdAt", "updatedAt")
      values (${crypto.randomUUID()}, ${id}, 'credential', ${id}, ${hash}, now(), now())
    `;
  }
  await sql`
    insert into members (user_id, role, username, disabled, must_change_password)
    values (${id}, 'superuser', ${TEMP_SUPER_USERNAME}, false, true)
    on conflict (user_id) do update
      set role = 'superuser', username = ${TEMP_SUPER_USERNAME}, disabled = false,
          must_change_password = true
  `;
}

export async function hasSuperuser() {
  await ensureTempSuperuser();
  const sql = await getSql();
  const rows = await sql<{ n: number }>`select count(*)::int as n from members where role = 'superuser'`;
  return (rows[0]?.n ?? 0) > 0;
}

export async function ensureMember(userId: string): Promise<Member> {
  const sql = await getSql();
  const existing = await sql.query<Member>(`${MEMBER_SELECT} where m.user_id = $1 limit 1`, [userId]);
  const found = existing[0];
  if (found) {
    if (found.disabled) throw new WorkError(403, "This account is disabled");
    if (!found.username) return withWorkRoles([await fillUsername(found)]).then((rows) => rows[0]);
    return withWorkRoles([found]).then((rows) => rows[0]);
  }
  const superusers = await sql<{ n: number }>`select count(*)::int as n from members where role = 'superuser'`;
  const role: Role = (superusers[0]?.n ?? 0) === 0 ? "superuser" : "pending";
  await sql`
    insert into members (user_id, role) values (${userId}, ${role})
    on conflict (user_id) do nothing
  `;
  const created = await sql.query<Member>(`${MEMBER_SELECT} where m.user_id = $1 limit 1`, [userId]);
  if (!created[0]) throw new WorkError(500, "Could not open your membership");
  if (created[0].disabled) throw new WorkError(403, "This account is disabled");
  return withWorkRoles([await fillUsername(created[0])]).then((rows) => rows[0]);
}

async function withWorkRoles(members: Member[]): Promise<Member[]> {
  const sql = await getSql();
  const rows = await sql<{ userId: string; roleId: string }>`select user_id as "userId", role_id as "roleId" from member_roles`;
  return members.map((member) => ({
    ...member,
    workRoleIds: rows.filter((row) => row.userId === member.userId).map((row) => row.roleId),
  }));
}

async function fillUsername(member: Member): Promise<Member> {
  if (member.username) return member;
  const sql = await getSql();
  const fromEmail = member.email.endsWith("@users.rivet") ? member.email.split("@")[0] : "";
  let base = (fromEmail || slugName(member.name) || "user").replace(/[^a-z0-9._-]/g, "");
  if (!/^[a-z]/.test(base)) base = `u${base}`;
  base = base.slice(0, 24) || "user";
  let username = base;
  for (let n = 0; n < 20; n += 1) {
    const clash = await sql<{ userId: string }>`
      select user_id as "userId" from members where lower(username) = ${username} and user_id <> ${member.userId} limit 1
    `;
    if (!clash[0]) break;
    username = `${base}${n + 2}`.slice(0, 32);
  }
  await sql`update members set username = ${username} where user_id = ${member.userId}`;
  return { ...member, username };
}

export async function listActivity(spaceId: string): Promise<ActivityRow[]> {
  const sql = await getSql();
  return sql<ActivityRow>`
    select
      e.id,
      w.id as "itemId",
      w.num,
      w.title,
      w.kind,
      p.code as "projectCode",
      e.text,
      coalesce(u.name, case when e.user_id = 'api' then 'Portal' else '' end) as name,
      coalesce(m.avatar, '') as avatar,
      to_char(e.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "createdAt"
    from work_events e
    join work_items w on w.id = e.item_id
    join projects p on p.id = w.project_id
    left join "user" u on u.id = e.user_id
    left join members m on m.user_id = e.user_id
    where p.space_id = ${spaceId}
    order by e.created_at desc
    limit 300
  `;
}

export async function listEvents(itemId: string): Promise<WorkEvent[]> {
  const sql = await getSql();
  return sql<WorkEvent>`
    select
      e.id,
      e.item_id as "itemId",
      e.text,
      coalesce(e.before_text, '') as "beforeText",
      coalesce(e.after_text, '') as "afterText",
      coalesce(e.user_id, '') as "userId",
      coalesce(u.name, case when e.user_id = 'api' then 'Portal' else '' end) as name,
      coalesce(m.avatar, '') as avatar,
      to_char(e.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "createdAt"
    from work_events e
    left join "user" u on u.id = e.user_id
    left join members m on m.user_id = e.user_id
    where e.item_id = ${itemId}
    order by e.created_at desc
  `;
}

export async function listTokens(): Promise<ApiToken[]> {
  const sql = await getSql();
  return sql`
    select
      token,
      label,
      case when scope = 'read' then 'read' else 'write' end as scope,
      coalesce(to_char(expires_at at time zone 'UTC', 'YYYY-MM-DD'), '') as "expiresAt",
      coalesce(revoked, false) as revoked
    from api_keys
    order by created_at desc
  `;
}

export async function getApiKey(): Promise<string> {
  const tokens = await listTokens();
  return tokens.find((token) => !token.revoked && token.scope === "write")?.token ?? tokens.find((token) => !token.revoked)?.token ?? "";
}

export async function listBoard(userId: string): Promise<Board> {
  await ensureTempSuperuser();
  const me = await ensureMember(userId);
  if (me.role !== "superuser") {
    const mark = passwordMark(me);
    if (mark === "fresh" || mark === "due") {
      me.mustChangePassword = true;
      await remindPassword(me.userId, me.userId, true);
    }
  }
  const sql = await getSql();
  await sql`update members set last_seen = now() where user_id = ${userId}`;
  await fillOpenRoles();
  await sql`
    update members m
    set last_seen = s.seen
    from (
      select "userId" as user_id, max("updatedAt") as seen
      from "session"
      group by "userId"
    ) s
    where m.user_id = s.user_id and (m.last_seen is null or m.last_seen < s.seen)
  `;
  const spaceId = me.role === "superuser" ? me.activeSpaceId || "company" : me.spaceId || "company";
  const spaces = await listSpaces();
  const space = spaces.find((item) => item.id === spaceId) ?? spaces[0];
  if (space?.licensedUntil && me.role !== "superuser" && space.licensedUntil < new Date().toISOString().slice(0, 10)) {
    throw new WorkError(402, "The company license has ended");
  }
  if (space?.archived && me.role !== "superuser") throw new WorkError(403, "This company is archived");
  try {
    await ensurePortalSuite(spaceId);
  } catch (error) {
    console.error("Portal test suite was not created", error);
  }
  const projectRows = (await listProjectRows()).filter((row) => (row.spaceId || "company") === spaceId && !row.archived);
  const archived = me.role === "superuser"
    ? (await listProjectRows()).filter((row) => (row.spaceId || "company") === spaceId && row.archived).map((row) => ({ id: row.id, name: row.name }))
    : [];
  const [items, links, members, counts, stepCounts, notices, tokens, tables, statuses, rows, nodes, grants, minutes, teams, roles] = await Promise.all([
    listItems(),
    listLinks(),
    listMembers(),
    listCounts(),
    listStepCounts(),
    listNotices(userId),
    listTokens(),
    listTables(),
    listStatuses(),
    listRows(),
    listNodes(),
    listGrants(),
    listMinutes(),
    listTeams(),
    listAssignRoles(spaceId),
  ]);
  const grantMap = new Map<string, Set<string>>();
  for (const grant of grants) {
    const set = grantMap.get(grant.projectId) ?? new Set<string>();
    set.add(grant.userId);
    grantMap.set(grant.projectId, set);
  }
  const projects = projectRows.flatMap((row) => {
    const open = canOpen(me, row, grantMap.get(row.id) ?? new Set());
    if (open) return [shapeProject(row, false)];
    if (asVisibility(row.visibility) === "hidden") return [];
    return [shapeProject(row, true)];
  });
  const projectRoleRows = await (await getSql())<{ projectId: string; roleId: string }>`select project_id as "projectId", role_id as "roleId" from project_roles`;
  for (const project of projects) {
    project.roleIds = projectRoleRows.filter((row) => row.projectId === project.id).map((row) => row.roleId);
  }
  const mine = new Set(me.workRoleIds ?? []);
  const grantedIds = new Set(grants.filter((grant) => grant.userId === me.userId).map((grant) => grant.projectId));
  const assignedProjectIds = new Set(
    items
      .filter((item) => item.assigneeId === me.userId || (item.assignments ?? []).some((row) => row.userId === me.userId))
      .map((item) => item.projectId),
  );
  const visibleProjects = me.role === "superuser" || me.role === "admin"
    ? projects
    : projects.filter((project) => {
        if (project.ownerId === me.userId || grantedIds.has(project.id)) return true;
        if (project.locked) return false;
        if (assignedProjectIds.has(project.id)) return true;
        return project.roleIds.some((id) => mine.has(id));
      });
  const openIds = new Set(visibleProjects.filter((project) => !project.locked).map((project) => project.id));
  const visibleItems = items.filter((item) => {
    if (!openIds.has(item.projectId)) return false;
    if (me.role === "superuser" || me.role === "admin") return true;
    if (grantedIds.has(item.projectId)) return true;
    const project = visibleProjects.find((row) => row.id === item.projectId);
    if (project?.ownerId === me.userId) return true;
    const assigned = item.assigneeId === me.userId || (item.assignments ?? []).some((row) => row.userId === me.userId);
    return assigned || item.roleIds.some((id) => mine.has(id));
  });
  const visibleIds = new Set(visibleItems.map((item) => item.id));
  return {
    projects: visibleProjects,
    items: visibleItems,
    links,
    members: members.filter((member) => member.role === "superuser" || (member.spaceId || "company") === spaceId),
    counts,
    stepCounts,
    tables: tables.filter((table) => openIds.has(table.projectId)),
    statuses: statuses.filter((status) => tables.some((table) => openIds.has(table.projectId) && table.id === status.tableId)),
    rows: rows.filter((row) => tables.some((table) => openIds.has(table.projectId) && table.id === row.tableId)),
    nodes: nodes.filter((node) => openIds.has(node.projectId)),
    minutes: minutes.filter((row) => openIds.has(row.projectId)),
    grants: grants.filter((grant) => {
      const project = visibleProjects.find((item) => item.id === grant.projectId);
      if (!project || project.locked) return false;
      if (canManageProjects(me.role) || canSeePeople(me)) return true;
      return canGovern(me, project) || me.userId === grant.userId;
    }),
    teams,
    roles,
    space: space ?? { id: spaceId, name: "Company", seats: 25, licensedUntil: "", used: 0, adminName: "", owner: false, archived: false, people: [] },
    spaces: me.role === "superuser" ? spaces : [],
    archived,
    me,
    notices,
    tokens: canSeeApi(me) ? tokens : [],
    apiKey: canSeeApi(me) ? (tokens.find((token) => !token.revoked && token.scope === "write")?.token ?? "") : "",
    workflows: await listWorkflows(spaceId),
    unread: await listUnread(userId, spaceId),
    activity: (await listActivity(spaceId)).filter((row) => visibleIds.has(row.itemId)),
  };
}

async function listUnread(userId: string, spaceId: string) {
  const sql = await getSql();
  return sql<{ fromId: string; count: number }>`
    select from_id as "fromId", count(*)::int as count
    from direct_messages
    where to_id = ${userId} and space_id = ${spaceId} and read_at is null
    group by from_id
  `;
}

export async function listWorkflows(spaceId: string) {
  const sql = await getSql();
  const rows = await sql<{ kind: string; id: string; name: string; final: boolean }>`
    select kind, id, name, coalesce(final, false) as final
    from workflow_states
    where space_id = ${spaceId}
    order by kind, position
  `;
  const workflows: { kind: (typeof KINDS)[number]["id"]; states: { id: string; name: string; final: boolean }[] }[] = [];
  for (const row of rows) {
    const kind = KINDS.find((item) => item.id === row.kind)?.id;
    if (!kind) continue;
    let flow = workflows.find((item) => item.kind === kind);
    if (!flow) {
      flow = { kind, states: [] };
      workflows.push(flow);
    }
    flow.states.push({ id: row.id, name: row.name, final: row.final });
  }
  return workflows;
}

export async function saveWorkflow(input: { kind: string; states: { id: string; name: string; final: boolean }[] }, actor: string) {
  const me = await ensureMember(actor);
  deny(canManageProjects(me.role), "Only an admin can change a workflow");
  const kind = KINDS.find((item) => item.id === input.kind)?.id;
  if (!kind) throw new WorkError(400, "Pick an item type");
  const states = input.states.map((state) => ({
    id: state.id.trim().toLowerCase(),
    name: state.name.trim().slice(0, 40),
    final: Boolean(state.final),
  })).filter((state) => state.name.length > 0);
  if (states.length < 1 || states.length > 12) throw new WorkError(400, "A workflow needs 1 to 12 states");
  if (states.some((state) => !/^[a-z][a-z0-9_]{0,39}$/.test(state.id))) throw new WorkError(400, "A state id is not valid");
  if (new Set(states.map((state) => state.id)).size !== states.length) throw new WorkError(400, "State ids must be unique");
  if (!states.some((state) => state.final)) states[states.length - 1].final = true;
  if (states.filter((state) => state.final).length > 1) {
    let marked = false;
    for (const state of states) {
      if (state.final && !marked) marked = true;
      else state.final = false;
    }
  }
  const spaceId = me.role === "superuser" ? me.activeSpaceId || "company" : me.spaceId || "company";
  const sql = await getSql();
  const existing = await sql<{ id: string }>`select id from workflow_states where space_id = ${spaceId} and kind = ${kind}`;
  const keep = new Set(states.map((state) => state.id));
  const fallback = states[0].id;
  for (const row of existing) {
    if (keep.has(row.id)) continue;
    await sql`
      update work_items set state = ${fallback}
      where kind = ${kind} and state = ${row.id}
        and project_id in (select id from projects where coalesce(nullif(space_id, ''), 'company') = ${spaceId})
    `;
  }
  await sql`delete from workflow_states where space_id = ${spaceId} and kind = ${kind}`;
  for (let index = 0; index < states.length; index += 1) {
    const state = states[index];
    await sql`
      insert into workflow_states (space_id, kind, id, name, position, final)
      values (${spaceId}, ${kind}, ${state.id}, ${state.name}, ${index}, ${state.final})
    `;
  }
  return listBoard(actor);
}

export async function listThread(withId: string, actor: string) {
  const me = await ensureMember(actor);
  const spaceId = me.role === "superuser" ? me.activeSpaceId || "company" : me.spaceId || "company";
  const sql = await getSql();
  await sql`
    update direct_messages set read_at = now()
    where space_id = ${spaceId} and from_id = ${withId} and to_id = ${me.userId} and read_at is null
  `;
  const messages = await sql<{ id: string; fromId: string; toId: string; body: string; createdAt: string; fromName: string }>`
    select m.id, m.from_id as "fromId", m.to_id as "toId", m.body,
      to_char(m.created_at, 'YYYY-MM-DD HH24:MI') as "createdAt",
      coalesce(u.name, '') as "fromName"
    from direct_messages m
    left join "user" u on u.id = m.from_id
    where m.space_id = ${spaceId}
      and ((m.from_id = ${me.userId} and m.to_id = ${withId}) or (m.from_id = ${withId} and m.to_id = ${me.userId}))
    order by m.created_at
    limit 200
  `;
  return { messages, unread: await listUnread(me.userId, spaceId) };
}

export async function sendMessage(input: { toId: string; body: string }, actor: string) {
  const me = await ensureMember(actor);
  const body = input.body.trim().slice(0, 2000);
  if (body.length < 1) throw new WorkError(400, "Write a message");
  if (input.toId === me.userId) throw new WorkError(400, "You cannot message yourself");
  const spaceId = me.role === "superuser" ? me.activeSpaceId || "company" : me.spaceId || "company";
  const sql = await getSql();
  const person = await sql<{ id: string }>`
    select user_id as id from members
    where user_id = ${input.toId}
      and coalesce(nullif(space_id, ''), 'company') = ${spaceId}
      and coalesce(disabled, false) = false
    limit 1
  `;
  if (!person[0] && me.role === "superuser") {
    const any = await sql<{ id: string }>`select user_id as id from members where user_id = ${input.toId} and coalesce(disabled, false) = false limit 1`;
    if (!any[0]) throw new WorkError(404, "That person is not in this company");
  } else if (!person[0]) throw new WorkError(404, "That person is not in this company");
  await sql`
    insert into direct_messages (id, space_id, from_id, to_id, body)
    values (${crypto.randomUUID()}, ${spaceId}, ${me.userId}, ${input.toId}, ${body})
  `;
  return listThread(input.toId, actor);
}

export function readApiKey(request: Request) {
  const header = request.headers.get("x-api-key")?.trim();
  if (header) return header;
  const auth = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(auth);
  if (match?.[1]?.trim()) return match[1].trim();
  const url = new URL(request.url);
  return url.searchParams.get("X-Api-Key")?.trim() || url.searchParams.get("api_key")?.trim() || "";
}

export async function assertApiKey(request: Request, mode: "read" | "write" = "read") {
  const token = readApiKey(request);
  if (!token) throw new WorkError(401, "Send the API key in the X-Api-Key header, Authorization: Bearer, or the X-Api-Key query parameter");
  const sql = await getSql();
  const rows = await sql<{ scope: string; expiresAt: string | null; revoked: boolean; label: string }>`
    select
      coalesce(scope, 'write') as scope,
      expires_at as "expiresAt",
      coalesce(revoked, false) as revoked,
      coalesce(label, '') as label
    from api_keys
    where token = ${token}
    limit 1
  `;
  const row = rows[0];
  if (!row || row.revoked) throw new WorkError(401, "API key was not recognized");
  if (row.expiresAt && new Date(row.expiresAt).getTime() < Date.now()) throw new WorkError(401, "API key has expired");
  if (mode === "write" && row.scope !== "write") throw new WorkError(403, "This key is read only");
  return row.label.trim() || "API";
}

async function listMinutes() {
  const sql = await getSql();
  return sql<{ projectId: string; minutes: number }>`
    select w.project_id as "projectId", coalesce(sum(t.minutes), 0)::int as minutes
    from work_items w
    left join work_time t on t.item_id = w.id
    group by w.project_id
  `;
}

async function projectByCode(code: string) {
  const rows = await listProjectRows();
  const row = rows.find((item) => item.code === code);
  return row ? shapeProject(row, false) : null;
}

async function resolveProjectCode(nameOrCode: string) {
  const rows = (await listProjectRows()).filter((row) => !row.archived);
  const raw = nameOrCode.trim();
  if (!raw) {
    if (rows.length === 1) return rows[0].code;
    throw new WorkError(400, "Send project as the project name or code");
  }
  const byCode = rows.find((row) => row.code.toLowerCase() === raw.toLowerCase());
  if (byCode) return byCode.code;
  const byName = rows.filter((row) => row.name.trim().toLowerCase() === raw.toLowerCase());
  if (byName.length === 1) return byName[0].code;
  if (byName.length > 1) throw new WorkError(400, `More than one project is named ${raw}. Send the project code.`);
  throw new WorkError(400, `Unknown project ${raw}. Use the project name or code.`);
}

export function prepareCreateInput(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  const raw = input as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  const description = text(raw.description);
  const body = text(raw.body) || description;
  const severity = text(raw.severity).toLowerCase();
  const priority = text(raw.priority).toLowerCase();
  const portal: Record<string, { priority: string; severity: string }> = {
    low: { priority: "low", severity: "minor" },
    medium: { priority: "medium", severity: "major" },
    high: { priority: "high", severity: "major" },
    critical: { priority: "critical", severity: "critical" },
    blocker: { priority: "critical", severity: "blocker" },
    minor: { priority: "low", severity: "minor" },
    major: { priority: "high", severity: "major" },
  };
  const mapped = portal[severity];
  const knownSeverity = ["blocker", "critical", "major", "minor"].includes(severity);
  const knownPriority = ["critical", "high", "medium", "low"].includes(priority);
  return {
    ...raw,
    project: text(raw.project) || text(raw.projectName) || text(raw.project_name),
    kind: text(raw.kind) || "bug",
    title: text(raw.title),
    body: body.slice(0, 4000),
    priority: knownPriority ? priority : mapped?.priority,
    severity: knownSeverity ? severity : mapped?.severity,
  };
}

async function addEvent(itemId: string, text: string, userId = "", beforeText = "", afterText = "") {
  const sql = await getSql();
  await sql`
    insert into work_events (id, item_id, text, user_id, before_text, after_text)
    values (${crypto.randomUUID()}, ${itemId}, ${text}, ${userId}, ${beforeText}, ${afterText})
  `;
}

async function personName(id: string) {
  if (!id) return "Nobody";
  const sql = await getSql();
  const rows = await sql<{ name: string }>`select name from "user" where id = ${id} limit 1`;
  return rows[0]?.name || "Someone";
}

async function itemByKey(key: string) {
  const clean = key.trim().replace(/^#/, "");
  const sql = await getSql();
  const rows = await sql.query<Item & { tags: string }>(`${ITEM_SELECT} where w.id = $1 or w.num::text = $1 limit 1`, [clean]);
  return rows[0] ? shapeItem(rows[0]) : null;
}

async function checkAssignee(assigneeId: string) {
  if (!assigneeId) return;
  const sql = await getSql();
  const rows = await sql<{ role: Role; disabled: boolean }>`
    select role, disabled from members where user_id = ${assigneeId} limit 1
  `;
  if (!rows[0] || rows[0].role === "pending" || rows[0].disabled) {
    throw new WorkError(400, "Assign someone who can sign in");
  }
}

export async function getItem(key: string, userId?: string) {
  const item = await itemByKey(key);
  if (!item) throw new WorkError(404, "No item with that id");
  if (userId) {
    const me = await ensureMember(userId);
    const project = (await listProjectRows()).find((row) => row.id === item.projectId);
    if (project) {
      const allowed = new Set((await listGrants()).filter((grant) => grant.projectId === project.id).map((grant) => grant.userId));
      if (!canOpen(me, project, allowed)) throw new WorkError(403, "You do not have access to this item");
    }
  }
  const [events, results, comments, time, steps, shots, files] = await Promise.all([
    listEvents(item.id),
    resultsFor(item.id),
    listComments(item.id),
    listTime(item.id),
    listSteps(item.id),
    listShots(item.id),
    listFiles(item.id),
  ]);
  return { item, events, results, comments, time, steps, shots, files };
}

async function replaceTags(itemId: string, tags: string[]) {
  const sql = await getSql();
  const clean = [...new Set(tags.map((tag) => tag.trim().toLowerCase().replace(/\s+/g, "-")).filter(Boolean))].slice(0, 12);
  await sql`delete from item_tags where item_id = ${itemId}`;
  for (const tag of clean) {
    await sql`insert into item_tags (item_id, tag) values (${itemId}, ${tag}) on conflict do nothing`;
  }
}

async function listFiles(itemId: string) {
  const sql = await getSql();
  return sql<{ id: string; name: string; size: number; mime: string }>`
    select id, name, size, mime
    from item_files
    where item_id = ${itemId} and ready = true
    order by created_at
  `;
}

async function listShots(itemId: string) {
  const sql = await getSql();
  return sql<{ id: string; name: string; dataUrl: string }>`
    select id, name, data_url as "dataUrl"
    from item_shots
    where item_id = ${itemId}
    order by created_at
  `;
}

export async function addShot(itemId: string, dataUrl: string, actor: string) {
  const me = await ensureMember(actor);
  const item = await itemByKey(itemId);
  if (!item) throw new WorkError(404, "No item with that id");
  deny(canEdit(me, item.kind));
  if (!dataUrl.startsWith("data:image/jpeg") || dataUrl.length > 120000) {
    throw new WorkError(400, "Screenshot is too large. It is stored as a small JPEG.");
  }
  const sql = await getSql();
  const count = await sql<{ n: number }>`select count(*)::int as n from item_shots where item_id = ${item.id}`;
  if ((count[0]?.n ?? 0) >= 3) throw new WorkError(400, "Three screenshots is the limit on a ticket");
  const id = crypto.randomUUID();
  await sql`
    insert into item_shots (id, item_id, name, data_url)
    values (${id}, ${item.id}, ${"screenshot.jpg"}, ${dataUrl})
  `;
  return listShots(item.id);
}

export async function addApiShot(itemId: string, dataUrl: string) {
  if (!/^data:image\/jpeg;base64,/.test(dataUrl) || dataUrl.length > 120000) return false;
  const item = await itemByKey(itemId);
  if (!item) return false;
  const sql = await getSql();
  const count = await sql<{ n: number }>`select count(*)::int as n from item_shots where item_id = ${item.id}`;
  if ((count[0]?.n ?? 0) >= 3) return false;
  await sql`
    insert into item_shots (id, item_id, name, data_url)
    values (${crypto.randomUUID()}, ${item.id}, ${"screenshot.jpg"}, ${dataUrl})
  `;
  return true;
}

export async function removeShot(shotId: string, actor: string) {
  const me = await ensureMember(actor);
  const sql = await getSql();
  const rows = await sql<{ itemId: string }>`select item_id as "itemId" from item_shots where id = ${shotId} limit 1`;
  if (!rows[0]) throw new WorkError(404, "No screenshot");
  const item = await itemByKey(rows[0].itemId);
  if (!item) throw new WorkError(404, "No item with that id");
  deny(canEdit(me, item.kind));
  await sql`delete from item_shots where id = ${shotId}`;
  return listShots(item.id);
}

async function notify(userId: string, itemId: string, text: string, detail = "") {
  const sql = await getSql();
  await sql`
    insert into notifications (id, user_id, item_id, text, detail)
    values (${crypto.randomUUID()}, ${userId}, ${itemId}, ${text}, ${detail.slice(0, 500)})
  `;
  void mailNotice(userId, text, detail).catch((error) => {
    console.error("Notification email failed", error instanceof Error ? error.message : error);
  });
}

async function mailNotice(userId: string, text: string, detail: string) {
  const box = await readMailbox();
  if (!box?.enabled || !box.host || !box.fromEmail) return;
  const sql = await getSql();
  const rows = await sql<{ email: string }>`
    select coalesce(nullif(m.notify_email, ''), u.email) as email
    from members m
    join "user" u on u.id = m.user_id
    where m.user_id = ${userId}
    limit 1
  `;
  const to = rows[0]?.email ?? "";
  if (!to || to.endsWith("@users.rivet")) return;
  const { sendMailbox } = await import("@/lib/work/mail.server");
  await sendMailbox(box, to, text.slice(0, 140), `${text}\n\n${detail}`.trim());
}

async function readMailbox() {
  const sql = await getSql();
  const rows = await sql<{
    enabled: boolean;
    fromName: string;
    fromEmail: string;
    host: string;
    port: number;
    username: string;
    password: string;
    replyTo: string;
  }>`
    select
      enabled,
      from_name as "fromName",
      from_email as "fromEmail",
      host,
      port,
      username,
      password,
      coalesce(reply_to, '') as "replyTo"
    from mail_settings
    where id = 'default'
    limit 1
  `;
  return rows[0] ?? null;
}

function mentionedIds(body: string, people: Member[]) {
  const ids = new Set<string>();
  for (const match of body.matchAll(/@\[([^\]]+)\]\(([^)]+)\)/g)) ids.add(match[2]);
  const names = new Set<string>();
  for (const match of body.matchAll(/@([a-zA-Z][a-zA-Z0-9._-]*)/g)) names.add(match[1].toLowerCase());
  for (const person of people) {
    if (person.disabled) continue;
    const named = person.username ? names.has(person.username.toLowerCase()) : false;
    if (ids.has(person.userId) || named) ids.add(person.userId);
  }
  return ids;
}

async function notifyMentions(body: string, me: Member, item: { id: string; num: number; title: string }, skip: Set<string> = new Set()) {
  const people = await listMembers();
  const ids = mentionedIds(body, people);
  for (const person of people) {
    if (!ids.has(person.userId) || skip.has(person.userId)) continue;
    await notify(person.userId, item.id, `${me.name} mentioned you on #${item.num} ${item.title}`, body);
  }
}

export async function listNotices(userId: string): Promise<Notice[]> {
  const sql = await getSql();
  return sql<Notice>`
    select
      n.id,
      coalesce(n.item_id, '') as "itemId",
      coalesce(w.num, 0) as "itemNum",
      coalesce(w.title, '') as title,
      coalesce(w.kind, 'task') as kind,
      coalesce(p.code, '') as "projectCode",
      n.text,
      coalesce(n.detail, '') as detail,
      (n.read_at is not null) as read,
      to_char(n.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "createdAt"
    from notifications n
    left join work_items w on w.id = n.item_id
    left join projects p on p.id = w.project_id
    where n.user_id = ${userId}
    order by n.created_at desc
    limit 30
  `;
}

export async function markNotice(id: string, userId: string) {
  const me = await ensureMember(userId);
  const sql = await getSql();
  await sql`
    update notifications set read_at = now()
    where id = ${id} and user_id = ${me.userId} and read_at is null
  `;
}

export async function markAllNotices(userId: string) {
  const me = await ensureMember(userId);
  const sql = await getSql();
  await sql`update notifications set read_at = now() where user_id = ${me.userId} and read_at is null`;
}

async function listComments(itemId: string): Promise<Comment[]> {
  const sql = await getSql();
  return sql<Comment>`
    select
      c.id,
      c.item_id as "itemId",
      c.user_id as "userId",
      coalesce(u.name, '') as name,
      coalesce(m.username, '') as username,
      c.body,
      to_char(c.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "createdAt"
    from work_comments c
    left join "user" u on u.id = c.user_id
    left join members m on m.user_id = c.user_id
    where c.item_id = ${itemId}
    order by c.created_at
  `;
}

async function listTime(itemId: string): Promise<TimeEntry[]> {
  const sql = await getSql();
  return sql<TimeEntry>`
    select
      t.id,
      t.item_id as "itemId",
      t.user_id as "userId",
      coalesce(u.name, '') as name,
      t.minutes,
      coalesce(t.remain_minutes, 0) as "remainMinutes",
      coalesce(t.role, '') as role,
      t.note,
      to_char(t.spent_on, 'YYYY-MM-DD') as "spentOn"
    from work_time t
    left join "user" u on u.id = t.user_id
    where t.item_id = ${itemId}
    order by t.spent_on desc, t.created_at desc
  `;
}

export async function addComment(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(canComment(me.role));
  const data = parseOrThrow(commentSchema, input);
  const item = await itemByKey(data.itemId);
  if (!item) throw new WorkError(404, "No item with that id");
  await assertWritable(userId, item.projectId);
  const sql = await getSql();
  await sql`
    insert into work_comments (id, item_id, user_id, body)
    values (${crypto.randomUUID()}, ${item.id}, ${me.userId}, ${data.body})
  `;
  await notifyMentions(data.body, me, item);
  await addEvent(item.id, "Comment added", me.userId, "", plainComment(data.body));
  return listComments(item.id);
}

function plainComment(body: string) {
  return body.replace(/@\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\s+/g, " ").trim().slice(0, 500);
}

export async function updateComment(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(canComment(me.role));
  const data = parseOrThrow(editCommentSchema, input);
  const sql = await getSql();
  const rows = await sql<{ id: string; itemId: string; userId: string; body: string }>`
    select id, item_id as "itemId", user_id as "userId", body from work_comments where id = ${data.id} limit 1
  `;
  const row = rows[0];
  if (!row) throw new WorkError(404, "No comment with that id");
  if (row.userId !== me.userId && me.role !== "superuser") throw new WorkError(403, "You can only edit your own comment");
  if (row.body === data.body) return listComments(row.itemId);
  await sql`update work_comments set body = ${data.body} where id = ${row.id}`;
  const people = await listMembers();
  const item = await itemByKey(row.itemId);
  if (item) await notifyMentions(data.body, me, item, mentionedIds(row.body, people));
  await addEvent(row.itemId, "Comment edited", me.userId, plainComment(row.body), plainComment(data.body));
  return listComments(row.itemId);
}

export async function deleteComment(id: string, userId: string) {
  const me = await ensureMember(userId);
  deny(canComment(me.role));
  const sql = await getSql();
  const rows = await sql<{ id: string; itemId: string; body: string }>`
    select id, item_id as "itemId", body from work_comments where id = ${id} limit 1
  `;
  const row = rows[0];
  if (!row) throw new WorkError(404, "No comment with that id");
  await sql`delete from work_comments where id = ${row.id}`;
  await addEvent(row.itemId, "Comment deleted", me.userId, plainComment(row.body), "");
  return listComments(row.itemId);
}

export async function addTime(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(canLogTime(me.role));
  const data = parseOrThrow(timeSchema, input);
  const item = await itemByKey(data.itemId);
  if (!item) throw new WorkError(404, "No item with that id");
  const sql = await getSql();
  await sql`
    insert into work_time (id, item_id, user_id, minutes, remain_minutes, role, note, spent_on)
    values (
      ${crypto.randomUUID()},
      ${item.id},
      ${me.userId},
      ${data.minutes},
      ${data.remainMinutes},
      ${data.role},
      ${data.note},
      ${data.spentOn}
    )
  `;
  const spent = data.minutes ? `${Math.round((data.minutes / 60) * 100) / 100}h` : "0h";
  await addEvent(item.id, "Time added", me.userId, "", `${spent} · ${data.role}`);
  return listTime(item.id);
}

async function listSteps(caseId: string): Promise<TestStep[]> {
  const sql = await getSql();
  return sql<TestStep>`
    select id, case_id as "caseId", position, action, expected
    from test_steps
    where case_id = ${caseId}
    order by position
  `;
}

async function resultsFor(runId: string): Promise<TestResult[]> {
  const sql = await getSql();
  const cases = await sql<Omit<TestResult, "steps">>`
    with recursive walk as (
      select child.to_id as id, child.from_id as parent_id
      from item_links run
      join item_links child on child.from_id = (case when run.from_id = ${runId} then run.to_id else run.from_id end) and child.relation = 'parent'
      where (run.from_id = ${runId} or run.to_id = ${runId}) and run.relation = 'runs'
      union all
      select next.to_id, next.from_id
      from item_links next
      join walk on walk.id = next.from_id
      where next.relation = 'parent'
    )
    select
      c.id as "caseId",
      c.num,
      c.title,
      coalesce(parent.title, '') as "planTitle",
      coalesce(r.result, 'untested') as result,
      coalesce(r.note, '') as note
    from walk
    join work_items c on c.id = walk.id and c.kind = 'test_case'
    left join work_items parent on parent.id = walk.parent_id
    left join test_results r on r.run_id = ${runId} and r.case_id = c.id
    order by parent.num, c.num
  `;
  const marks = await sql<TestStep & { result: TestResult["result"]; note: string }>`
    with recursive walk as (
      select child.to_id as id
      from item_links run
      join item_links child on child.from_id = (case when run.from_id = ${runId} then run.to_id else run.from_id end) and child.relation = 'parent'
      where (run.from_id = ${runId} or run.to_id = ${runId}) and run.relation = 'runs'
      union all
      select next.to_id
      from item_links next
      join walk on walk.id = next.from_id
      where next.relation = 'parent'
    )
    select
      s.id,
      s.case_id as "caseId",
      s.position,
      s.action,
      s.expected,
      coalesce(sr.result, 'untested') as result,
      coalesce(sr.note, '') as note
    from test_steps s
    join walk on walk.id = s.case_id
    left join step_results sr on sr.step_id = s.id and sr.run_id = ${runId}
    order by s.position
  `;
  return cases.map((row) => ({ ...row, steps: marks.filter((step) => step.caseId === row.caseId) }));
}

export async function createProject(input: unknown, actor: string) {
  if (actor !== "api") {
    const me = await ensureMember(actor);
    deny(canManageProjects(me.role));
  }
  const data = parseOrThrow(createProjectSchema, input);
  const sql = await getSql();
  const letters = data.name.toUpperCase().replace(/[^A-Z0-9]/g, "");
  let stem = letters.slice(0, 10);
  if (!/^[A-Z]/.test(stem)) stem = `P${stem}`.slice(0, 10);
  if (stem.length < 2) stem = "PR";
  const requested = /^[A-Z][A-Z0-9]{1,11}$/.test(data.code) ? data.code : "";
  let code = requested || stem;
  for (let n = 2; await projectByCode(code); n += 1) {
    if (requested) throw new WorkError(409, `Project ${requested} already exists`);
    const suffix = String(n);
    code = `${stem.slice(0, 12 - suffix.length)}${suffix}`;
    if (n > 40) throw new WorkError(409, "Could not name this project");
  }
  const id = `proj-${code.toLowerCase()}`;
  const ownerId = actor === "api" ? "" : actor;
  const me = actor === "api" ? null : await ensureMember(actor);
  const spaceId = me ? (me.role === "superuser" ? me.activeSpaceId || "company" : me.spaceId || "company") : "company";
  await sql`
    insert into projects (id, name, code, description, icon, owner_id, visibility, space_id)
    values (${id}, ${data.name}, ${code}, ${data.description}, ${data.icon}, ${ownerId}, ${data.visibility}, ${spaceId})
  `;
  if (ownerId) {
    await sql`
      insert into project_access (project_id, user_id)
      values (${id}, ${ownerId})
      on conflict do nothing
    `;
  }
  const created = await projectByCode(code);
  if (!created) throw new WorkError(500, "Project did not save");
  const views = PROJECT_TYPES[data.icon].views;
  for (let index = 0; index < views.length; index += 1) {
    const view = views[index];
    await sql`
      insert into project_nodes (id, project_id, parent_id, kind, name, icon, position, entity, state_filter)
      values (
        ${crypto.randomUUID()},
        ${id},
        null,
        ${view.kind},
        ${view.name},
        ${NODE_ICON[view.kind]},
        ${index + 1},
        ${view.entity},
        ''
      )
    `;
  }
  return created;
}

function asIcon(value: string): ProjectIcon {
  const icons = ["folder", "bug", "users", "briefcase", "flag", "search", "list", "chart", "layers", "star"] as const;
  return icons.includes(value as ProjectIcon) ? (value as ProjectIcon) : "folder";
}

export async function listTables(): Promise<WorkTable[]> {
  const sql = await getSql();
  const rows = await sql<WorkTable>`
    select id, project_id as "projectId", name, icon, position
    from project_tables
    order by position, name
  `;
  return rows.map((row) => ({ ...row, icon: asIcon(row.icon) }));
}

export async function listStatuses(): Promise<TableStatus[]> {
  const sql = await getSql();
  return sql<TableStatus>`
    select id, table_id as "tableId", name, position
    from table_statuses
    order by position, name
  `;
}

export async function listRows(): Promise<TableRow[]> {
  const sql = await getSql();
  return sql<TableRow>`
    select
      r.id,
      r.table_id as "tableId",
      r.status_id as "statusId",
      coalesce(w.title, r.title) as title,
      coalesce(nullif(w.body, ''), r.detail) as detail,
      coalesce(nullif(w.assignee_id, ''), nullif(r.owner_id, ''), '') as "ownerId",
      coalesce(u.name, '') as "ownerName",
      r.position,
      coalesce(r.item_id, '') as "itemId",
      coalesce(w.num, 0) as "itemNum"
    from table_rows r
    left join work_items w on w.id = r.item_id
    left join "user" u on u.id = coalesce(nullif(w.assignee_id, ''), nullif(r.owner_id, ''))
    order by r.position, r.created_at
  `;
}

export async function renameProject(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(canManageProjects(me.role), "Only an admin can rename a project");
  const data = parseOrThrow(renameProjectSchema, input);
  const sql = await getSql();
  const found = await sql<{ id: string }>`select id from projects where id = ${data.id} limit 1`;
  if (!found[0]) throw new WorkError(404, "No project with that id");
  if (data.icon) {
    await sql`update projects set name = ${data.name}, icon = ${data.icon} where id = ${data.id}`;
  } else {
    await sql`update projects set name = ${data.name} where id = ${data.id}`;
  }
}

const NODE_ICON: Record<NodeKind, ProjectIcon> = {
  folder: "folder",
  dashboard: "chart",
  view: "search",
  report: "chart",
  list: "list",
  table: "layers",
  board: "flag",
  bugs: "bug",
  tests: "search",
};

function canEditProject(me: Member, row: { ownerId: string; visibility: string }) {
  if (me.role === "superuser") return true;
  if (row.ownerId && row.ownerId === me.userId) return true;
  if (!row.ownerId && canManageProjects(me.role)) return true;
  if (asVisibility(row.visibility) === "team" && canManageProjects(me.role)) return true;
  return false;
}

function canGovern(me: Member, row: { ownerId: string }) {
  return me.role === "superuser" || (Boolean(row.ownerId) && row.ownerId === me.userId);
}

async function projectRow(id: string) {
  const rows = await listProjectRows();
  return rows.find((row) => row.id === id) ?? null;
}

export async function setProjectStates(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  const data = parseOrThrow(projectStatesSchema, input);
  const project = await projectRow(data.projectId);
  if (!project) throw new WorkError(404, "No project with that id");
  deny(canGovern(me, project), "Only the owner or a super user can change the view");
  const unique = [...new Set(data.states)];
  const sql = await getSql();
  await sql`update projects set states = ${unique.join(",")} where id = ${project.id}`;
}

export async function createNode(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  const data = parseOrThrow(nodeSchema, input);
  const project = await projectRow(data.projectId);
  if (!project) throw new WorkError(404, "No project with that id");
  deny(canEditProject(me, project), "You cannot add to this project");
  const sql = await getSql();
  if (data.parentId) {
    const parent = await sql<{ kind: string; projectId: string }>`
      select kind, project_id as "projectId" from project_nodes where id = ${data.parentId} limit 1
    `;
    if (!parent[0] || parent[0].projectId !== project.id || parent[0].kind !== "folder") {
      throw new WorkError(400, "That folder is not in this project");
    }
  }
  let tableId = "";
  if (data.kind === "table") {
    tableId = await createTable({ projectId: project.id, name: data.name, icon: "layers" }, userId);
  }
  const count = await sql<{ n: number }>`
    select count(*)::int as n from project_nodes
    where project_id = ${project.id} and coalesce(parent_id, '') = ${data.parentId}
  `;
  const id = crypto.randomUUID();
  await sql`
    insert into project_nodes (id, project_id, parent_id, kind, name, icon, position, entity, state_filter, table_id)
    values (
      ${id},
      ${project.id},
      ${data.parentId || null},
      ${data.kind},
      ${data.name},
      ${NODE_ICON[data.kind]},
      ${(count[0]?.n ?? 0) + 1},
      ${data.entity},
      ${data.stateFilter},
      ${tableId || null}
    )
  `;
  return { id, tableId };
}

export async function renameNode(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  const data = parseOrThrow(renameNodeSchema, input);
  const sql = await getSql();
  const rows = await sql<{ projectId: string; tableId: string }>`
    select project_id as "projectId", coalesce(table_id, '') as "tableId" from project_nodes where id = ${data.id} limit 1
  `;
  if (!rows[0]) throw new WorkError(404, "No item with that id");
  const project = await projectRow(rows[0].projectId);
  if (!project) throw new WorkError(404, "No project with that id");
  deny(canEditProject(me, project), "You cannot rename this");
  await sql`update project_nodes set name = ${data.name} where id = ${data.id}`;
  if (rows[0].tableId) await sql`update project_tables set name = ${data.name} where id = ${rows[0].tableId}`;
}

export async function deleteNode(id: string, userId: string) {
  const me = await ensureMember(userId);
  const sql = await getSql();
  const rows = await sql<{ projectId: string }>`select project_id as "projectId" from project_nodes where id = ${id} limit 1`;
  if (!rows[0]) throw new WorkError(404, "No item with that id");
  const project = await projectRow(rows[0].projectId);
  if (!project) throw new WorkError(404, "No project with that id");
  deny(canEditProject(me, project), "You cannot delete this");
  const tables = await sql<{ tableId: string }>`
    with recursive walk as (
      select id, coalesce(table_id, '') as "tableId" from project_nodes where id = ${id}
      union all
      select n.id, coalesce(n.table_id, '') as "tableId"
      from project_nodes n
      join walk on n.parent_id = walk.id
    )
    select "tableId" from walk where "tableId" <> ''
  `;
  await sql`delete from project_nodes where id = ${id}`;
  for (const table of tables) await sql`delete from project_tables where id = ${table.tableId}`;
}

export async function copyNode(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  const data = parseOrThrow(copyNodeSchema, input);
  const sql = await getSql();
  const rows = await sql<{ id: string; projectId: string; parentId: string; kind: NodeKind; name: string; icon: string; entity: string; stateFilter: string; tableId: string }>`
    select id, project_id as "projectId", coalesce(parent_id, '') as "parentId", kind, name, icon,
      coalesce(entity, '') as entity, coalesce(state_filter, '') as "stateFilter", coalesce(table_id, '') as "tableId"
    from project_nodes where id = ${data.id} limit 1
  `;
  const source = rows[0];
  if (!source) throw new WorkError(404, "No item with that id");
  const from = await projectRow(source.projectId);
  const to = await projectRow(data.projectId);
  if (!from || !to) throw new WorkError(404, "No project with that id");
  deny(canEditProject(me, from), "You cannot copy this");
  deny(canEditProject(me, to), "You cannot add to that project");
  const same = from.id === to.id;
  async function place(node: typeof source, parentId: string) {
    let tableId = "";
    const name = same ? `${node.name} copy`.slice(0, 60) : node.name;
    if (node.kind === "table") {
      tableId = await createTable({ projectId: to.id, name, icon: "layers" }, userId);
    }
    const count = await sql<{ n: number }>`
      select count(*)::int as n from project_nodes
      where project_id = ${to.id} and coalesce(parent_id, '') = ${parentId}
    `;
    const id = crypto.randomUUID();
    await sql`
      insert into project_nodes (id, project_id, parent_id, kind, name, icon, position, entity, state_filter, table_id)
      values (
        ${id},
        ${to.id},
        ${parentId || null},
        ${node.kind},
        ${name},
        ${node.icon},
        ${(count[0]?.n ?? 0) + 1},
        ${node.entity},
        ${node.stateFilter},
        ${tableId || null}
      )
    `;
    if (node.kind === "folder") {
      const children = await sql<typeof source>`
        select id, project_id as "projectId", coalesce(parent_id, '') as "parentId", kind, name, icon,
          coalesce(entity, '') as entity, coalesce(state_filter, '') as "stateFilter", coalesce(table_id, '') as "tableId"
        from project_nodes where parent_id = ${node.id} order by position
      `;
      for (const child of children) await place(child, id);
    }
    return id;
  }
  return place(source, same ? source.parentId : "");
}

export async function moveNode(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(me.role === "superuser", "Only the super user can drag items");
  const data = parseOrThrow(moveNodeSchema, input);
  const sql = await getSql();
  const rows = await sql<{ id: string; projectId: string; kind: string }>`
    select id, project_id as "projectId", kind from project_nodes where id = ${data.id} limit 1
  `;
  const node = rows[0];
  if (!node) throw new WorkError(404, "No item with that id");
  const project = await projectRow(data.projectId);
  if (!project) throw new WorkError(404, "No project with that id");
  const parentId = data.parentId || "";
  if (parentId === node.id) throw new WorkError(400, "An item cannot move into itself");
  if (parentId) {
    const parent = await sql<{ id: string; kind: string; projectId: string }>`
      select id, kind, project_id as "projectId" from project_nodes where id = ${parentId} limit 1
    `;
    if (!parent[0] || parent[0].projectId !== project.id || parent[0].kind !== "folder") throw new WorkError(400, "Drop it on a folder");
    const loop = await sql<{ id: string }>`
      with recursive kids as (
        select id from project_nodes where id = ${node.id}
        union all
        select n.id from project_nodes n join kids k on n.parent_id = k.id
      )
      select id from kids where id = ${parentId} limit 1
    `;
    if (loop[0]) throw new WorkError(400, "An item cannot move into one of its own children");
  }
  const count = await sql<{ n: number }>`
    select count(*)::int as n from project_nodes
    where project_id = ${project.id} and coalesce(parent_id, '') = ${parentId} and id <> ${node.id}
  `;
  await sql`
    update project_nodes
    set parent_id = ${parentId || null}, project_id = ${project.id}, position = ${(count[0]?.n ?? 0) + 1}
    where id = ${node.id}
  `;
  if (node.projectId !== project.id) {
    await sql`
      with recursive kids as (
        select id from project_nodes where parent_id = ${node.id}
        union all
        select n.id from project_nodes n join kids k on n.parent_id = k.id
      )
      update project_nodes set project_id = ${project.id}
      where id in (select id from kids)
    `;
  }
}

export async function saveAccess(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  const data = parseOrThrow(projectAccessSchema, input);
  const project = await projectRow(data.projectId);
  if (!project) throw new WorkError(404, "No project with that id");
  deny(canGovern(me, project), "Only the owner or a super user can change access");
  const sql = await getSql();
  await sql`update projects set visibility = ${data.visibility} where id = ${project.id}`;
  await sql`delete from project_access where project_id = ${project.id}`;
  const grants = new Map(data.grants.map((grant) => [grant.userId, grant.access]));
  if (project.ownerId) grants.set(project.ownerId, "write");
  for (const [id, access] of grants) {
    await sql`insert into project_access (project_id, user_id, access) values (${project.id}, ${id}, ${access})`;
  }
}

export async function saveOwner(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  const data = parseOrThrow(ownerSchema, input);
  const project = await projectRow(data.projectId);
  if (!project) throw new WorkError(404, "No project with that id");
  deny(canGovern(me, project), "Only the owner or a super user can change the owner");
  await checkAssignee(data.ownerId);
  const sql = await getSql();
  await sql`update projects set owner_id = ${data.ownerId} where id = ${project.id}`;
  await sql`
    insert into project_access (project_id, user_id)
    values (${project.id}, ${data.ownerId})
    on conflict do nothing
  `;
}

async function listTeams() {
  const sql = await getSql();
  const teams = await sql<{ id: string; name: string }>`select id, name from teams order by name`;
  const members = await sql<Record<string, string>>`select team_id, user_id from team_members`;
  return teams.map((team) => ({
    id: team.id,
    name: team.name,
    userIds: members
      .filter((member) => (member.team_id ?? member.teamId) === team.id)
      .map((member) => member.user_id ?? member.userId)
      .filter((id): id is string => Boolean(id)),
  }));
}

async function attachSpaceRoles(itemId: string, projectId: string) {
  const sql = await getSql();
  const spaces = await sql<{ id: string }>`select coalesce(nullif(space_id, ''), 'company') as id from projects where id = ${projectId} limit 1`;
  const roles = await listAssignRoles(spaces[0]?.id ?? "company");
  for (const role of roles) {
    await sql`insert into item_roles (item_id, role_id) values (${itemId}, ${role.id}) on conflict do nothing`;
  }
}

async function fillOpenRoles() {
  const sql = await getSql();
  const spaces = await sql<{ id: string }>`select distinct coalesce(nullif(space_id, ''), 'company') as id from projects`;
  for (const space of spaces) await listAssignRoles(space.id);
  await sql`
    insert into item_roles (item_id, role_id)
    select w.id, r.id
    from work_items w
    join projects p on p.id = w.project_id
    join assignment_roles r on r.space_id = coalesce(nullif(p.space_id, ''), 'company')
    where w.state not in ('done', 'declined', 'duplicate')
      and not exists (select 1 from item_roles existing where existing.item_id = w.id)
    on conflict do nothing
  `;
}

async function listAssignRoles(spaceId: string): Promise<AssignRole[]> {
  const sql = await getSql();
  const rows = await sql<AssignRole>`select id, name from assignment_roles where space_id = ${spaceId} order by position, name`;
  if (rows.length > 0) return rows;
  await sql`
    insert into assignment_roles (id, space_id, name, position) values
      ('reviewer', ${spaceId}, 'Code Reviewer', 1),
      ('developer', ${spaceId}, 'Developer', 2),
      ('qa', ${spaceId}, 'QA Engineer', 3)
    on conflict (space_id, id) do nothing
  `;
  return sql<AssignRole>`select id, name from assignment_roles where space_id = ${spaceId} order by position, name`;
}

export async function createAssignRole(input: { name: string }, userId: string) {
  const me = await ensureMember(userId);
  deny(canManageProjects(me.role), "Only an admin can add an assignment role");
  const name = input.name.trim().slice(0, 40);
  if (name.length < 2) throw new WorkError(400, "Name the role");
  const spaceId = me.role === "superuser" ? me.activeSpaceId || "company" : me.spaceId || "company";
  const sql = await getSql();
  const next = await sql<{ n: number }>`select coalesce(max(position), 0) + 1 as n from assignment_roles where space_id = ${spaceId}`;
  const id = `role-${crypto.randomUUID().slice(0, 8)}`;
  await sql`insert into assignment_roles (id, space_id, name, position) values (${id}, ${spaceId}, ${name}, ${Number(next[0]?.n ?? 1)})`;
  return listBoard(userId);
}

export async function renameAssignRole(input: { id: string; name: string }, userId: string) {
  const me = await ensureMember(userId);
  deny(canManageProjects(me.role), "Only an admin can rename an assignment role");
  const name = input.name.trim().slice(0, 40);
  if (name.length < 2) throw new WorkError(400, "Name the role");
  const spaceId = me.role === "superuser" ? me.activeSpaceId || "company" : me.spaceId || "company";
  const sql = await getSql();
  const rows = await sql<{ id: string }>`update assignment_roles set name = ${name} where id = ${input.id} and space_id = ${spaceId} returning id`;
  if (!rows[0]) throw new WorkError(404, "That role does not exist");
  return listBoard(userId);
}

export async function deleteAssignRole(id: string, userId: string) {
  const me = await ensureMember(userId);
  deny(canManageProjects(me.role), "Only an admin can remove an assignment role");
  const spaceId = me.role === "superuser" ? me.activeSpaceId || "company" : me.spaceId || "company";
  const sql = await getSql();
  await sql`delete from item_assignments where slot = ${id}`;
  await sql`delete from assignment_roles where id = ${id} and space_id = ${spaceId}`;
  return listBoard(userId);
}

async function listSpaces() {
  const sql = await getSql();
  const rows = await sql<{ id: string; name: string; seats: number; licensedUntil: string | null; archived: boolean }>`
    select id, name, seats, to_char(licensed_until, 'YYYY-MM-DD') as "licensedUntil", coalesce(archived, false) as archived
    from spaces
    order by name
  `;
  const counts = await sql<{ spaceId: string; n: number }>`
    select coalesce(space_id, 'company') as "spaceId", count(*)::int as n
    from members
    where role <> 'superuser' and coalesce(disabled, false) = false
    group by coalesce(space_id, 'company')
  `;
  const admins = await sql<{ spaceId: string; name: string }>`
    select coalesce(m.space_id, 'company') as "spaceId", u.name
    from members m
    join "user" u on u.id = m.user_id
    where m.role = 'admin'
    order by u.name
  `;
  const people = await sql<{ userId: string; name: string; username: string; role: string; disabled: boolean; spaceId: string }>`
    select m.user_id as "userId", coalesce(u.name, '') as name, coalesce(m.username, '') as username, m.role,
      coalesce(m.disabled, false) as disabled, coalesce(nullif(m.space_id, ''), 'company') as "spaceId"
    from members m
    left join "user" u on u.id = m.user_id
    order by u.name
  `;
  const home = await sql<{ id: string }>`
    select coalesce(nullif(space_id, ''), 'company') as id from members where role = 'superuser' limit 1
  `;
  let homeId = home[0]?.id ?? "company";
  if (!rows.some((row) => row.id === homeId)) {
    const named = rows.find((row) => row.name.trim().toLowerCase() === "links technologies") ?? rows.find((row) => !row.archived);
    if (named) {
      await sql`update members set space_id = ${named.id} where role = 'superuser'`;
      homeId = named.id;
    }
  }
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    seats: row.seats,
    licensedUntil: row.licensedUntil ?? "",
    used: counts.find((count) => count.spaceId === row.id)?.n ?? 0,
    adminName: admins.find((admin) => admin.spaceId === row.id)?.name ?? "",
    owner: row.id === homeId,
    archived: row.archived,
    people: people.filter((person) => person.spaceId === row.id && (row.id === homeId || person.role !== "superuser")),
  }));
}

async function assertSeat(spaceId: string) {
  const spaces = await listSpaces();
  const space = spaces.find((item) => item.id === spaceId);
  if (!space) throw new WorkError(404, "No space with that id");
  if (space.used >= space.seats) throw new WorkError(402, "This license has no open seats");
}

export async function setAvatar(dataUrl: string, userId: string, actor: string) {
  const me = await ensureMember(actor);
  if (userId !== me.userId) deny(me.role === "superuser", "Only a super user can change another picture");
  if (!dataUrl.startsWith("data:image/") || dataUrl.length > 180000) throw new WorkError(400, "Use a smaller image");
  const sql = await getSql();
  await sql`update members set avatar = ${dataUrl} where user_id = ${userId}`;
}

export async function deleteUser(targetId: string, actor: string) {
  const me = await ensureMember(actor);
  deny(me.role === "superuser", "Only the platform owner can delete a user");
  if (targetId === me.userId) throw new WorkError(400, "You cannot delete yourself");
  const sql = await getSql();
  const target = await sql<{ role: Role }>`select role from members where user_id = ${targetId} limit 1`;
  if (!target[0]) throw new WorkError(404, "No user with that id");
  if (target[0].role === "superuser") throw new WorkError(400, "The platform owner cannot be deleted");
  const owned = await sql<{ n: number }>`select count(*)::int as n from projects where owner_id = ${targetId} and coalesce(archived, false) = false`;
  if ((owned[0]?.n ?? 0) > 0) throw new WorkError(400, "Move the projects they own before deleting them");
  await sql`update work_items set assignee_id = null where assignee_id = ${targetId}`;
  await sql`delete from item_assignments where user_id = ${targetId}`;
  await sql`delete from project_access where user_id = ${targetId}`;
  await sql`delete from team_members where user_id = ${targetId}`;
  await sql`delete from notifications where user_id = ${targetId}`;
  await sql`delete from "user" where id = ${targetId}`;
}

export async function archiveProject(projectId: string, archived: boolean, actor: string) {
  const me = await ensureMember(actor);
  deny(me.role === "superuser", "Only the platform owner can archive a project");
  const sql = await getSql();
  await sql`update projects set archived = ${archived} where id = ${projectId}`;
}

export async function saveSpaceSettings(input: { id: string; name: string; seats: number; licensedUntil: string }, actor: string) {
  const me = await ensureMember(actor);
  deny(me.role === "superuser", "Only the platform owner can change a company license");
  const name = input.name.trim().slice(0, 80);
  if (name.length < 2) throw new WorkError(400, "Name the company");
  if (!Number.isInteger(input.seats) || input.seats < 1 || input.seats > 500) throw new WorkError(400, "Seats must be between 1 and 500");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.licensedUntil)) throw new WorkError(400, "Set a license end date");
  const sql = await getSql();
  const used = await sql<{ n: number }>`
    select count(*)::int as n from members
    where coalesce(nullif(space_id, ''), 'company') = ${input.id}
      and role <> 'superuser' and coalesce(disabled, false) = false
  `;
  if (input.seats < (used[0]?.n ?? 0)) throw new WorkError(400, "Seats cannot be lower than the people already in this company");
  const rows = await sql<{ id: string }>`
    update spaces set name = ${name}, seats = ${input.seats}, licensed_until = ${input.licensedUntil}
    where id = ${input.id}
    returning id
  `;
  if (!rows[0]) throw new WorkError(404, "No space with that id");
  return listBoard(actor);
}

async function platformCompany(actor: string, spaceId: string) {
  const me = await ensureMember(actor);
  deny(me.role === "superuser", "Only the platform company can change another company");
  const sql = await getSql();
  const home = await sql<{ id: string }>`select coalesce(nullif(space_id, ''), 'company') as id from members where role = 'superuser' limit 1`;
  const homeId = home[0]?.id ?? "company";
  if (spaceId === homeId) throw new WorkError(400, "The platform company stays");
  const found = await sql<{ id: string }>`select id from spaces where id = ${spaceId} limit 1`;
  if (!found[0]) throw new WorkError(404, "No company with that id");
  return { me, sql, homeId };
}

export async function setSpaceArchived(id: string, archived: boolean, actor: string) {
  const { me, sql, homeId } = await platformCompany(actor, id);
  await sql`update spaces set archived = ${archived} where id = ${id}`;
  if (archived && me.activeSpaceId === id) {
    await sql`update members set active_space_id = ${homeId} where user_id = ${me.userId}`;
  }
  return listBoard(actor);
}

export async function deleteSpace(id: string, actor: string) {
  const { me, sql, homeId } = await platformCompany(actor, id);
  if (me.activeSpaceId === id) {
    await sql`update members set active_space_id = ${homeId} where user_id = ${me.userId}`;
  }
  const stored = await sql<{ key: string }>`
    select f.object_key as key
    from item_files f
    join work_items i on i.id = f.item_id
    join projects p on p.id = i.project_id
    where coalesce(nullif(p.space_id, ''), 'company') = ${id}
  `;
  const { forgetObjects } = await import("@/lib/work/r2.server");
  await forgetObjects(stored.map((row) => row.key));
  await sql`
    delete from work_events where item_id in (
      select i.id from work_items i
      join projects p on p.id = i.project_id
      where coalesce(nullif(p.space_id, ''), 'company') = ${id}
    )
  `;
  await sql`
    delete from work_items where project_id in (
      select id from projects where coalesce(nullif(space_id, ''), 'company') = ${id}
    )
  `;
  await sql`delete from projects where coalesce(nullif(space_id, ''), 'company') = ${id}`;
  await sql`delete from wiki_spaces where tenant_id = ${id}`;
  await sql`delete from assignment_roles where space_id = ${id}`;
  await sql`delete from workflow_states where space_id = ${id}`;
  await sql`delete from direct_messages where space_id = ${id}`;
  const users = await sql<{ id: string }>`
    select user_id as id from members
    where coalesce(nullif(space_id, ''), 'company') = ${id} and role <> 'superuser'
  `;
  for (const user of users) {
    await sql`update work_items set assignee_id = null where assignee_id = ${user.id}`;
    await sql`delete from item_assignments where user_id = ${user.id}`;
    await sql`delete from project_access where user_id = ${user.id}`;
    await sql`delete from team_members where user_id = ${user.id}`;
    await sql`delete from notifications where user_id = ${user.id}`;
    await sql`delete from members where user_id = ${user.id}`;
    await sql`delete from "user" where id = ${user.id}`;
  }
  const removed = await sql<{ id: string }>`delete from spaces where id = ${id} returning id`;
  if (!removed[0]) throw new WorkError(404, "No company with that id");
  return listBoard(actor);
}

export async function renameSpace(input: { id: string; name: string }, actor: string) {
  const me = await ensureMember(actor);
  deny(me.role === "superuser", "Only the platform owner can rename a company");
  const name = input.name.trim().slice(0, 80);
  if (name.length < 2) throw new WorkError(400, "Name the company");
  const sql = await getSql();
  const rows = await sql<{ id: string }>`update spaces set name = ${name} where id = ${input.id} returning id`;
  if (!rows[0]) throw new WorkError(404, "No space with that id");
  return listBoard(actor);
}

export async function makePlatformCompany(spaceId: string, actor: string) {
  const me = await ensureMember(actor);
  deny(me.role === "superuser", "Only the platform owner can choose the platform company");
  const sql = await getSql();
  const found = await sql<{ id: string; archived: boolean }>`
    select id, coalesce(archived, false) as archived from spaces where id = ${spaceId} limit 1
  `;
  if (!found[0]) throw new WorkError(404, "No company with that id");
  if (found[0].archived) throw new WorkError(400, "Retrieve this company before making it the platform company");
  await sql`update members set space_id = ${spaceId} where role = 'superuser'`;
  return listBoard(actor);
}

export async function switchSpace(spaceId: string, actor: string) {
  const me = await ensureMember(actor);
  deny(me.role === "superuser", "Only the platform owner can switch spaces");
  const sql = await getSql();
  const rows = await sql<{ id: string }>`select id from spaces where id = ${spaceId} limit 1`;
  if (!rows[0]) throw new WorkError(404, "No space with that id");
  await sql`update members set active_space_id = ${spaceId} where user_id = ${me.userId}`;
}

export async function createSpace(
  input: { name: string; seats: number; licensedUntil: string; adminUserId: string; adminName: string; adminUsername: string; adminPassword: string },
  actor: string,
) {
  const me = await ensureMember(actor);
  deny(me.role === "superuser", "Only the platform owner can create a space");
  const name = input.name.trim();
  if (name.length < 2) throw new WorkError(400, "Name the space");
  if (input.seats < 1 || input.seats > 500) throw new WorkError(400, "Seats must be between 1 and 500");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.licensedUntil)) throw new WorkError(400, "Set a license end date");
  const sql = await getSql();
  const id = `space-${crypto.randomUUID().slice(0, 8)}`;
  await sql`
    insert into spaces (id, name, seats, licensed_until)
    values (${id}, ${name.slice(0, 80)}, ${input.seats}, ${input.licensedUntil})
  `;
  if (input.adminUserId) {
    const target = await sql<{ role: Role }>`select role from members where user_id = ${input.adminUserId} limit 1`;
    if (!target[0] || target[0].role === "superuser") throw new WorkError(400, "Pick a user who is not the platform owner");
    await sql`update members set space_id = ${id}, role = 'admin' where user_id = ${input.adminUserId}`;
  } else if (input.adminUsername.trim()) {
    const username = input.adminUsername.trim().toLowerCase();
    const taken = await sql<{ id: string }>`select user_id as id from members where lower(username) = ${username} limit 1`;
    if (taken[0]) throw new WorkError(409, "That user name is already taken");
    if (input.adminPassword.length < 8 || input.adminName.trim().length < 2) throw new WorkError(400, "The admin needs a name and a password of 8 characters");
    const weak = passwordIssue(input.adminPassword);
    if (weak) throw new WorkError(400, weak);
    const { hashPassword } = await import("better-auth/crypto");
    const userId = crypto.randomUUID();
    const hash = await hashPassword(input.adminPassword);
    await sql`
      insert into "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt")
      values (${userId}, ${input.adminName.trim()}, ${`${username}@users.rivet`}, false, now(), now())
    `;
    await sql`
      insert into "account" ("id", "accountId", "providerId", "userId", "password", "createdAt", "updatedAt")
      values (${crypto.randomUUID()}, ${userId}, 'credential', ${userId}, ${hash}, now(), now())
    `;
    await sql`
      insert into members (user_id, role, username, disabled, must_change_password, space_id)
      values (${userId}, 'admin', ${username}, false, true, ${id})
    `;
    await rememberPassword(sql, userId, "", hash);
  }
  await sql`update members set active_space_id = ${id} where user_id = ${me.userId}`;
}

export async function setProjectGrant(input: { projectId: string; userId: string; on: boolean }, actor: string) {
  const me = await ensureMember(actor);
  deny(canManageProjects(me.role), "Only an admin can change project access");
  const project = await projectRow(input.projectId);
  if (!project) throw new WorkError(404, "No project with that id");
  if (!input.on && project.ownerId === input.userId) throw new WorkError(400, "The owner stays on the project");
  const sql = await getSql();
  if (input.on) {
    await sql`insert into project_access (project_id, user_id) values (${project.id}, ${input.userId}) on conflict do nothing`;
  } else {
    await sql`delete from project_access where project_id = ${project.id} and user_id = ${input.userId}`;
  }
}

export async function createTeam(name: string, actor: string) {
  const me = await ensureMember(actor);
  deny(canManageUsers(me.role), "Only a super user can add a team");
  const clean = name.trim();
  if (clean.length < 2) throw new WorkError(400, "Team name is too short");
  const sql = await getSql();
  await sql`insert into teams (id, name) values (${crypto.randomUUID()}, ${clean.slice(0, 60)})`;
}

export async function setTeamMember(input: { teamId: string; userId: string; on: boolean }, actor: string) {
  const me = await ensureMember(actor);
  deny(canManageProjects(me.role), "Only an admin can change teams");
  const sql = await getSql();
  if (input.on) {
    const found = await sql<{ id: string }>`select id from teams where id = ${input.teamId} limit 1`;
    if (!found[0]) throw new WorkError(404, "No team with that id");
    await sql`
      insert into team_members (team_id, user_id)
      values (${input.teamId}, ${input.userId})
      on conflict (team_id, user_id) do nothing
    `;
  } else {
    await sql`delete from team_members where team_id = ${input.teamId} and user_id = ${input.userId}`;
  }
}

export async function createTable(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(isActive(me.role), "Sign in with an active account to add a table");
  const data = parseOrThrow(tableSchema, input);
  const sql = await getSql();
  const project = await sql<{ id: string }>`select id from projects where id = ${data.projectId} limit 1`;
  if (!project[0]) throw new WorkError(404, "No project with that id");
  const id = crypto.randomUUID();
  const count = await sql<{ n: number }>`select count(*)::int as n from project_tables where project_id = ${data.projectId}`;
  await sql`
    insert into project_tables (id, project_id, name, icon, position)
    values (${id}, ${data.projectId}, ${data.name}, ${data.icon}, ${(count[0]?.n ?? 0) + 1})
  `;
  const defaults = ["To do", "In progress", "Done"];
  for (let index = 0; index < defaults.length; index += 1) {
    await sql`
      insert into table_statuses (id, table_id, name, position)
      values (${crypto.randomUUID()}, ${id}, ${defaults[index]}, ${index + 1})
    `;
  }
  return id;
}

export async function renameTable(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(isActive(me.role));
  const data = parseOrThrow(renameTableSchema, input);
  const sql = await getSql();
  if (data.icon) {
    await sql`update project_tables set name = ${data.name}, icon = ${data.icon} where id = ${data.id}`;
  } else {
    await sql`update project_tables set name = ${data.name} where id = ${data.id}`;
  }
}

export async function createStatus(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(isActive(me.role));
  const data = parseOrThrow(statusSchema, input);
  const sql = await getSql();
  const count = await sql<{ n: number }>`select count(*)::int as n from table_statuses where table_id = ${data.tableId}`;
  const id = crypto.randomUUID();
  await sql`
    insert into table_statuses (id, table_id, name, position)
    values (${id}, ${data.tableId}, ${data.name}, ${(count[0]?.n ?? 0) + 1})
  `;
  return id;
}

export async function renameStatus(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(isActive(me.role));
  const data = parseOrThrow(renameStatusSchema, input);
  const sql = await getSql();
  await sql`update table_statuses set name = ${data.name} where id = ${data.id}`;
}

export async function createRow(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(isActive(me.role));
  const data = parseOrThrow(rowSchema, input);
  if (data.title.trim().length < 3) throw new WorkError(400, "Ticket title needs at least 3 characters");
  const sql = await getSql();
  const tables = await sql<{ projectId: string; code: string }>`
    select t.project_id as "projectId", p.code
    from project_tables t
    join projects p on p.id = t.project_id
    where t.id = ${data.tableId}
    limit 1
  `;
  if (!tables[0]) throw new WorkError(404, "No table with that id");
  const statuses = await sql<{ id: string }>`
    select id from table_statuses where table_id = ${data.tableId} order by position limit 1
  `;
  const statusId = data.statusId || statuses[0]?.id;
  if (!statusId) throw new WorkError(400, "Add a status before adding a ticket");
  const filed = await createItem(
    {
      project: tables[0].code,
      kind: "task",
      title: data.title,
      body: data.detail,
      state: "new",
      priority: "medium",
      severity: "major",
      area: "",
      externalRef: "",
      steps: "",
      expected: "",
      assigneeId: data.ownerId,
      parentNum: null,
    },
    "board",
    userId,
  );
  const count = await sql<{ n: number }>`select count(*)::int as n from table_rows where table_id = ${data.tableId}`;
  const id = crypto.randomUUID();
  await sql`
    insert into table_rows (id, table_id, status_id, title, detail, owner_id, position, item_id)
    values (${id}, ${data.tableId}, ${statusId}, ${data.title}, ${data.detail}, ${data.ownerId}, ${(count[0]?.n ?? 0) + 1}, ${filed.item.id})
  `;
  return filed.item.id;
}

export async function ensureRowTicket(rowId: string, userId: string) {
  const me = await ensureMember(userId);
  deny(isActive(me.role));
  const sql = await getSql();
  const rows = await sql<{ itemId: string; title: string; detail: string; ownerId: string; code: string }>`
    select
      coalesce(r.item_id, '') as "itemId",
      r.title,
      r.detail,
      coalesce(r.owner_id, '') as "ownerId",
      p.code
    from table_rows r
    join project_tables t on t.id = r.table_id
    join projects p on p.id = t.project_id
    where r.id = ${rowId}
    limit 1
  `;
  const row = rows[0];
  if (!row) throw new WorkError(404, "No row with that id");
  if (row.itemId) return row.itemId;
  const title = row.title.trim().length >= 3 ? row.title : `${row.title} ticket`;
  const filed = await createItem(
    {
      project: row.code,
      kind: "task",
      title,
      body: row.detail,
      state: "new",
      priority: "medium",
      severity: "major",
      area: "",
      externalRef: "",
      steps: "",
      expected: "",
      assigneeId: row.ownerId,
      parentNum: null,
    },
    "board",
    userId,
  );
  await sql`update table_rows set item_id = ${filed.item.id} where id = ${rowId}`;
  return filed.item.id;
}

export async function assignRow(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(isActive(me.role));
  const data = parseOrThrow(assignRowSchema, input);
  const sql = await getSql();
  const rows = await sql<{ itemId: string }>`
    select coalesce(item_id, '') as "itemId" from table_rows where id = ${data.rowId} limit 1
  `;
  if (!rows[0]) throw new WorkError(404, "No row with that id");
  await sql`update table_rows set owner_id = ${data.ownerId} where id = ${data.rowId}`;
  if (rows[0].itemId) await updateItem(rows[0].itemId, { assigneeId: data.ownerId }, "board", userId);
}

export async function moveRow(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(isActive(me.role));
  const data = parseOrThrow(moveRowSchema, input);
  const sql = await getSql();
  const row = await sql<{ tableId: string }>`select table_id as "tableId" from table_rows where id = ${data.rowId} limit 1`;
  if (!row[0]) throw new WorkError(404, "No row with that id");
  const status = await sql<{ id: string }>`
    select id from table_statuses where id = ${data.statusId} and table_id = ${row[0].tableId} limit 1
  `;
  if (!status[0]) throw new WorkError(400, "That status is not on this table");
  await sql`update table_rows set status_id = ${data.statusId} where id = ${data.rowId}`;
}

async function insertLink(fromId: string, toId: string, relation: string) {
  if (fromId === toId) throw new WorkError(400, "An item cannot link to itself");
  const sql = await getSql();
  const clash = await sql<{ id: string }>`
    select id from item_links
    where from_id = ${fromId} and to_id = ${toId} and relation = ${relation}
    limit 1
  `;
  if (clash[0]) return;
  await sql`
    insert into item_links (id, from_id, to_id, relation)
    values (${crypto.randomUUID()}, ${fromId}, ${toId}, ${relation})
  `;
}

async function seedRun(runId: string, planId: string) {
  const sql = await getSql();
  const seen = new Set<string>();
  const cases: string[] = [];
  async function walk(id: string) {
    if (seen.has(id)) return;
    seen.add(id);
    const children = await sql<{ id: string; kind: string }>`
      select w.id, w.kind
      from item_links l
      join work_items w on w.id = l.to_id
      where l.from_id = ${id} and l.relation = 'parent'
    `;
    for (const child of children) {
      if (child.kind === "test_case") cases.push(child.id);
      if (child.kind === "test_plan") await walk(child.id);
    }
  }
  await walk(planId);
  for (const caseId of cases) {
    await sql`
      insert into test_results (id, run_id, case_id, result)
      values (${crypto.randomUUID()}, ${runId}, ${caseId}, 'untested')
      on conflict (run_id, case_id) do nothing
    `;
  }
}

export async function createItem(input: unknown, source: "board" | "api", userId?: string, sourceName = "") {
  const data = parseOrThrow(createItemSchema, source === "api" ? prepareCreateInput(input) : input);
  if (source === "api" && data.kind !== "bug") {
    throw new WorkError(403, "The portal key can file bugs. Create other types on the board.");
  }
  if (source === "board") {
    if (!userId) throw new WorkError(401, "Sign in first");
    const me = await ensureMember(userId);
    deny(canCreate(me.role, data.kind));
  }
  await checkAssignee(data.assigneeId);
  const projectCode = source === "api" ? await resolveProjectCode(data.project) : data.project.trim().toUpperCase();
  const project = await projectByCode(projectCode);
  if (!project) throw new WorkError(400, `Unknown project ${data.project}`);
  if (source === "board" && userId) await assertWritable(userId, project.id);
  const sql = await getSql();

  if (data.externalRef) {
    const existing = await sql<{ id: string }>`
      select id from work_items
      where project_id = ${project.id} and external_ref = ${data.externalRef}
      limit 1
    `;
    const found = existing[0];
    if (found) {
      const current = await itemByKey(found.id);
      if (current && source === "board" && userId) {
        const me = await ensureMember(userId);
        deny(canEdit(me, current.kind));
      }
      await sql`
        update work_items set
          kind = ${data.kind},
          title = ${data.title},
          body = ${data.body},
          state = ${data.state},
          priority = ${data.priority},
          severity = ${data.severity},
          area = ${data.area},
          steps = ${data.steps},
          expected = ${data.expected},
          assignee_id = ${data.assigneeId || null},
          source = ${source},
          updated_at = now()
        where id = ${found.id}
      `;
      await addEvent(found.id, source === "api" ? "Updated from the portal" : "Updated on the board", userId || "api");
      const item = await itemByKey(found.id);
      if (!item) throw new WorkError(500, "Item did not save");
      return { item, created: false as const };
    }
  }

  let id = "";
  for (let attempt = 0; attempt < 4; attempt += 1) {
    id = newId(project.code);
    const clash = await sql<{ id: string }>`select id from work_items where id = ${id} limit 1`;
    if (!clash[0]) break;
    id = "";
  }
  if (!id) throw new WorkError(500, "Could not assign an id");

  await sql`
    insert into work_items (
      id, project_id, kind, title, body, state, priority, severity, owner, area,
      external_ref, source, source_name, steps, expected, assignee_id
    ) values (
      ${id}, ${project.id}, ${data.kind}, ${data.title}, ${data.body}, ${data.state},
      ${data.priority}, ${data.severity}, 'unassigned', ${data.area}, ${data.externalRef},
      ${source}, ${source === "api" ? sourceName.slice(0, 40) : ""}, ${data.steps}, ${data.expected}, ${data.assigneeId || null}
    )
  `;
  const from = sourceName.trim() || "the portal";
  await addEvent(id, source === "api" ? `Filed from ${from}` : "Filed on the board", userId || "api");
  if (data.assigneeId) {
    await sql`
      insert into item_assignments (item_id, slot, user_id)
      values (${id}, 'developer', ${data.assigneeId})
      on conflict (item_id, slot, user_id) do nothing
    `;
  }
  for (const roleId of data.roleIds) {
    await sql`insert into item_roles (item_id, role_id) values (${id}, ${roleId}) on conflict do nothing`;
  }
  if (data.roleIds.length === 0) await attachSpaceRoles(id, project.id);

  if (data.parentNum) {
    const parent = await itemByKey(String(data.parentNum));
    if (!parent) throw new WorkError(400, "No item with that parent number");
    if (data.kind === "test_run") {
      await insertLink(id, parent.id, "runs");
      await seedRun(id, parent.id);
    } else {
      await insertLink(parent.id, id, "parent");
    }
  }

  const item = await itemByKey(id);
  if (!item) throw new WorkError(500, "Item did not save");
  return { item, created: true as const };
}

export async function updateItem(key: string, input: unknown, source: "board" | "api", userId?: string) {
  const patch = parseOrThrow(patchItemSchema, input);
  const current = await itemByKey(key);
  if (!current) throw new WorkError(404, "No item with that id");
  if (source === "api" && current.kind !== "bug") {
    throw new WorkError(403, "The portal key can update bugs only");
  }
  if (source === "board") {
    if (current.kind === "test_run") throw new WorkError(400, "A test run cannot be changed after it is created");
    if (!userId) throw new WorkError(401, "Sign in first");
    const me = await ensureMember(userId);
    const moving = patch.project != null && patch.project !== current.projectCode;
    const assigning = patch.slot != null || (patch.assigneeId !== undefined && patch.assigneeId !== current.assigneeId);
    const keys = Object.keys(patch).filter((key) => patch[key as keyof typeof patch] !== undefined);
    const onlyAssign = keys.length > 0 && keys.every((key) => key === "assigneeId" || key === "slot");
  if (moving) deny(canMoveProject(me.role), "Only an admin can move a ticket to another project");
    if (assigning) deny(canEdit(me), "You cannot change this ticket");
    if (!onlyAssign && !moving) deny(canEdit(me, patch.kind ?? current.kind));
    if (moving && keys.some((key) => key !== "project" && key !== "assigneeId" && key !== "slot")) {
      deny(canEdit(me, patch.kind ?? current.kind));
    }
    if (patch.roleIds) throw new WorkError(400, "Roles are set when the ticket is created");
    await assertWritable(userId, current.projectId);
  }
  if (patch.state && (current.kind === "test_case" || current.kind === "test_plan")) {
    const allowed = new Set(["new", "progress", "hold", "done"]);
    if (!allowed.has(patch.state)) throw new WorkError(400, "That state is not used on test plans or test cases");
  }
  if (patch.assigneeId !== undefined) await checkAssignee(patch.assigneeId);
  let projectId = current.projectId;
  if (patch.project && patch.project !== current.projectCode) {
    const project = await projectByCode(patch.project);
    if (!project) throw new WorkError(400, `Unknown project ${patch.project}`);
    projectId = project.id;
  }
  const next = {
    ...current,
    ...patch,
    projectId,
    assigneeId: patch.assigneeId !== undefined ? patch.assigneeId : current.assigneeId,
    tags: patch.tags ?? current.tags,
  };
  const sql = await getSql();
  await sql`
    update work_items set
      project_id = ${projectId},
      kind = ${next.kind},
      title = ${next.title},
      body = ${next.body},
      state = ${next.state},
      priority = ${next.priority},
      tier = ${next.tier || ""},
      severity = ${next.severity},
      area = ${next.area},
      steps = ${next.steps},
      expected = ${next.expected},
      assignee_id = ${patch.slot ? current.assigneeId || null : next.assigneeId || null},
      info = ${patch.info ? JSON.stringify({ ...current.info, ...patch.info, fields: patch.info.fields ?? current.info.fields }) : JSON.stringify(current.info)}::jsonb,
      updated_at = now()
    where id = ${current.id}
  `;
  if (patch.slot) {
    if (!["developer", "reviewer", "qa"].includes(patch.slot)) {
      const named = await sql<{ id: string }>`select id from assignment_roles where id = ${patch.slot} limit 1`;
      if (!named[0]) throw new WorkError(400, "That category does not exist");
    }
    if (patch.unassign && patch.assigneeId) {
      await sql`delete from item_assignments where item_id = ${current.id} and slot = ${patch.slot} and user_id = ${patch.assigneeId}`;
    } else if (patch.assigneeId) {
      await checkAssignee(patch.assigneeId);
      await sql`
        insert into item_assignments (item_id, slot, user_id)
        values (${current.id}, ${patch.slot}, ${patch.assigneeId})
        on conflict (item_id, slot, user_id) do nothing
      `;
    }
    const rows = await sql<{ slot: string; userId: string }>`
      select slot, user_id as "userId" from item_assignments where item_id = ${current.id}
    `;
    const primary =
      rows.find((row) => row.slot === "developer")?.userId ??
      rows.find((row) => row.slot === "reviewer")?.userId ??
      rows.find((row) => row.slot === "qa")?.userId ??
      rows[0]?.userId ??
      null;
    await sql`update work_items set assignee_id = ${primary} where id = ${current.id}`;
  }
  if (patch.tags) await replaceTags(current.id, patch.tags);
  if (patch.roleIds) throw new WorkError(400, "Roles are set when the ticket is created");
  const actor = userId || (source === "api" ? "api" : "");
  const changes: Array<[string, string, string]> = [];
  if (patch.state && patch.state !== current.state) changes.push(["State changed", labelOf(STATES, current.state), labelOf(STATES, patch.state)]);
  if (patch.project && patch.project !== current.projectCode) changes.push(["Project changed", current.projectCode, patch.project]);
  if (patch.title && patch.title !== current.title) changes.push(["Title changed", current.title, patch.title]);
  if (patch.priority && patch.priority !== current.priority) changes.push(["Priority changed", current.priority, patch.priority]);
  if (patch.tier !== undefined && patch.tier !== (current.tier || "")) {
    const tierName = (id: string) => TIERS.find((tier) => tier.id === id)?.label ?? "No value";
    changes.push(["PR changed", tierName(current.tier || ""), tierName(patch.tier)]);
  }
  if (patch.severity && patch.severity !== current.severity) changes.push(["Severity changed", current.severity, patch.severity]);
  if (patch.kind && patch.kind !== current.kind) changes.push(["Entity changed", current.kind, patch.kind]);
  if (patch.body !== undefined && patch.body !== current.body) changes.push(["Description changed", "", ""]);
  if (patch.tags && patch.tags.join("\u0000") !== current.tags.join("\u0000")) changes.push(["Tags changed", current.tags.join(", ") || "None", patch.tags.join(", ") || "None"]);
  if (patch.slot) {
    const builtin: Record<string, string> = { reviewer: "Code Reviewer", developer: "Developer", qa: "QA Engineer" };
    let slotLabel = builtin[patch.slot] ?? "";
    if (!slotLabel) {
      const named = await sql<{ name: string }>`select name from assignment_roles where id = ${patch.slot} limit 1`;
      if (!named[0]) throw new WorkError(400, "That category does not exist");
      slotLabel = named[0].name;
    }
    const beforePeople = current.assignments.filter((row) => row.slot === patch.slot);
    const before = beforePeople.map((row) => row.name).filter(Boolean).join(", ") || "Nobody";
    let after = before;
    if (patch.unassign && patch.assigneeId) {
      after = beforePeople.filter((row) => row.userId !== patch.assigneeId).map((row) => row.name).filter(Boolean).join(", ") || "Nobody";
    } else if (patch.assigneeId && !beforePeople.some((row) => row.userId === patch.assigneeId)) {
      const name = await personName(patch.assigneeId);
      after = [...beforePeople.map((row) => row.name), name].filter(Boolean).join(", ");
    }
    changes.push([`${slotLabel} changed`, before, after]);
    if (patch.assigneeId && !patch.unassign && patch.assigneeId !== userId && !beforePeople.some((row) => row.userId === patch.assigneeId)) {
      await notify(patch.assigneeId, current.id, `You were assigned as ${slotLabel} on #${current.num} ${current.title}`);
    }
  } else if (patch.assigneeId !== undefined && patch.assigneeId !== current.assigneeId) {
    changes.push(["Assignee changed", current.assigneeName || "Nobody", patch.assigneeId ? await personName(patch.assigneeId) : "Nobody"]);
    if (patch.assigneeId && patch.assigneeId !== userId) {
      await notify(patch.assigneeId, current.id, `You were assigned #${current.num} ${current.title}`);
    }
  }
  if (patch.area !== undefined && patch.area !== current.area) changes.push(["Area changed", current.area || "None", patch.area || "None"]);
  if (patch.info) changes.push(["Info updated", "", ""]);
  if (changes.length === 0) changes.push(["Details updated", "", ""]);
  for (const [text, beforeText, afterText] of changes) await addEvent(current.id, text, actor, beforeText, afterText);
  const item = await itemByKey(current.id);
  if (!item) throw new WorkError(500, "Item did not save");
  return item;
}

export async function addLink(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(canLink(me.role));
  const data = parseOrThrow(linkSchema, input);
  const from = await itemByKey(data.from);
  const to = await itemByKey(data.to);
  if (!from || !to) throw new WorkError(404, "Both items need to exist");
  await insertLink(from.id, to.id, data.relation);
  if (data.relation === "runs" && from.kind === "test_run") await seedRun(from.id, to.id);
  await addEvent(from.id, `Linked #${from.num} ${data.relation} #${to.num}`, me.userId);
}

export async function removeLink(id: string, userId: string) {
  const me = await ensureMember(userId);
  deny(canLink(me.role));
  const sql = await getSql();
  await sql`delete from item_links where id = ${id}`;
}

export async function setResult(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(canRecordResult(me.role));
  const data = parseOrThrow(resultSchema, input);
  const run = await itemByKey(data.runId);
  if (!run || run.kind !== "test_run") throw new WorkError(400, "Results belong on a test run");
  const sql = await getSql();
  await sql`
    insert into test_results (id, run_id, case_id, result, note)
    values (${crypto.randomUUID()}, ${run.id}, ${data.caseId}, ${data.result}, ${data.note})
    on conflict (run_id, case_id) do update
      set result = ${data.result}, note = ${data.note}, updated_at = now()
  `;
  await addEvent(run.id, "Case result changed", me.userId, "", data.result);
  return resultsFor(run.id);
}

export async function addStep(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(canEdit(me, "test_case"));
  const data = parseOrThrow(stepSchema, input);
  const item = await itemByKey(data.caseId);
  if (!item || item.kind !== "test_case") throw new WorkError(400, "Steps belong on a test case");
  const sql = await getSql();
  const count = await sql<{ n: number }>`select count(*)::int as n from test_steps where case_id = ${item.id}`;
  await sql`
    insert into test_steps (id, case_id, position, action, expected)
    values (${crypto.randomUUID()}, ${item.id}, ${(count[0]?.n ?? 0) + 1}, ${data.action}, ${data.expected})
  `;
  await addEvent(item.id, "Step added", me.userId, "", data.action);
  return listSteps(item.id);
}

export async function updateStep(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(canEdit(me, "test_case"));
  const data = parseOrThrow(patchStepSchema, input);
  const sql = await getSql();
  const rows = await sql<{ caseId: string }>`select case_id as "caseId" from test_steps where id = ${data.id} limit 1`;
  if (!rows[0]) throw new WorkError(404, "No step with that id");
  await sql`update test_steps set action = ${data.action}, expected = ${data.expected} where id = ${data.id}`;
  return listSteps(rows[0].caseId);
}

export async function removeStep(id: string, userId: string) {
  const me = await ensureMember(userId);
  deny(canEdit(me, "test_case"));
  const sql = await getSql();
  const rows = await sql<{ caseId: string }>`select case_id as "caseId" from test_steps where id = ${id} limit 1`;
  if (!rows[0]) throw new WorkError(404, "No step with that id");
  await sql`delete from test_steps where id = ${id}`;
  return listSteps(rows[0].caseId);
}

export async function setStepResult(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(canRecordResult(me.role));
  const data = parseOrThrow(stepResultSchema, input);
  const run = await itemByKey(data.runId);
  if (!run || run.kind !== "test_run") throw new WorkError(400, "Results belong on a test run");
  const sql = await getSql();
  const step = await sql<{ id: string; caseId: string }>`
    select id, case_id as "caseId" from test_steps where id = ${data.stepId} limit 1
  `;
  if (!step[0]) throw new WorkError(404, "No step with that id");
  if (data.result !== "untested" && data.result !== "passed" && data.result !== "failed") {
    throw new WorkError(400, "A step is Pass, Fail, or Not Run");
  }
  await sql`
    insert into step_results (id, run_id, step_id, result)
    values (${crypto.randomUUID()}, ${run.id}, ${step[0].id}, ${data.result})
    on conflict (run_id, step_id) do update set result = ${data.result}
  `;
  await addEvent(run.id, "Step result changed", me.userId, "", data.result);
  return resultsFor(run.id);
}

export async function createRun(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(canCreate(me.role, "test_run"));
  const data = parseOrThrow(runSchema, input);
  const plan = await itemByKey(data.planId);
  if (!plan || plan.kind !== "test_plan") throw new WorkError(400, "A run starts from a test plan");
  const sql = await getSql();
  let id = "";
  for (let attempt = 0; attempt < 4; attempt += 1) {
    id = newId(plan.projectCode);
    const clash = await sql<{ id: string }>`select id from work_items where id = ${id} limit 1`;
    if (!clash[0]) break;
    id = "";
  }
  if (!id) throw new WorkError(500, "Could not assign an id");
  const title = `Run · ${plan.title}`.slice(0, 140);
  await sql`
    insert into work_items (
      id, project_id, kind, title, body, state, priority, severity, owner, area, external_ref, source, steps, expected
    ) values (
      ${id}, ${plan.projectId}, 'test_run', ${title}, ${`Execution of #${plan.num} ${plan.title}`},
      'testing', 'medium', 'major', 'unassigned', ${plan.area}, '', 'board', '', ''
    )
  `;
  await insertLink(id, plan.id, "runs");
  await seedRun(id, plan.id);
  await addEvent(id, `Run opened from #${plan.num}`, me.userId);
  const item = await itemByKey(id);
  if (!item) throw new WorkError(500, "Run did not save");
  return item;
}

export async function createMember(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  const data = parseOrThrow(memberSchema, input);
  deny(canSeePeople(me), "Only a super user can add people");
  deny(canAssignRole(me.role, "pending", data.role), "You cannot assign that role");
  const weak = passwordIssue(data.password);
  if (weak) throw new WorkError(400, weak);
  const email = `${data.username}@users.rivet`;
  const { hashPassword } = await import("better-auth/crypto");
  const sql = await getSql();
  const existing = await sql<{ id: string }>`
    select user_id as id from members where lower(username) = ${data.username} limit 1
  `;
  if (existing[0]) throw new WorkError(409, "That user name is already taken");
  const spaceId = me.role === "superuser" ? me.activeSpaceId || "company" : me.spaceId || "company";
  await assertSeat(spaceId);
  const id = crypto.randomUUID();
  const hash = await hashPassword(data.password);
  await sql`
    insert into "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt")
    values (${id}, ${data.name}, ${email}, false, now(), now())
  `;
  await sql`
    insert into "account" ("id", "accountId", "providerId", "userId", "password", "createdAt", "updatedAt")
    values (${crypto.randomUUID()}, ${id}, 'credential', ${id}, ${hash}, now(), now())
  `;
  await sql`
    insert into members (user_id, role, username, disabled, must_change_password, space_id)
    values (${id}, ${data.role}, ${data.username}, false, true, ${spaceId})
  `;
  await rememberPassword(sql, id, "", hash);
  return listMembers();
}

export async function setAccess(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(canSeePeople(me), "Only a super user can change login access");
  const data = parseOrThrow(accessSchema, input);
  if (data.userId === me.userId) throw new WorkError(400, "You cannot disable your own login");
  const sql = await getSql();
  const target = await sql<{ role: Role }>`select role from members where user_id = ${data.userId} limit 1`;
  if (!target[0]) throw new WorkError(404, "No user with that id");
  if (target[0].role === "superuser") throw new WorkError(400, "The super user stays enabled");
  await sql`update members set disabled = ${data.disabled} where user_id = ${data.userId}`;
  await tellAccountChanged(data.userId, data.disabled ? "Your Rivet Board login was disabled." : "Your Rivet Board login was enabled.");
  return listMembers();
}

async function guardPassword(userId: string, password: string, own: boolean) {
  const weak = passwordIssue(password);
  if (weak) throw new WorkError(400, weak);
  if (own && password === FIRST_PASSWORD) throw new WorkError(400, "Choose a password that is not the first one");
  const sql = await getSql();
  const { verifyPassword } = await import("better-auth/crypto");
  const current = await sql<{ password: string }>`
    select coalesce(password, '') as password from "account" where "userId" = ${userId} and "providerId" = 'credential' limit 1
  `;
  const past = await sql<{ password: string }>`
    select password from password_history where user_id = ${userId} order by created_at desc limit 5
  `;
  const hashes = [...new Set([current[0]?.password ?? "", ...past.map((row) => row.password)].filter(Boolean))];
  for (const hash of hashes) {
    if (await verifyPassword({ hash, password })) throw new WorkError(400, "That password was used in the last 5. Pick a new one");
  }
}

async function rememberPassword(sql: Awaited<ReturnType<typeof getSql>>, userId: string, previousHash: string, nextHash: string) {
  const latest = await sql<{ password: string }>`
    select password from password_history where user_id = ${userId} order by created_at desc limit 1
  `;
  if (previousHash && latest[0]?.password !== previousHash) {
    await sql`insert into password_history (id, user_id, password) values (${crypto.randomUUID()}, ${userId}, ${previousHash})`;
  }
  await sql`insert into password_history (id, user_id, password) values (${crypto.randomUUID()}, ${userId}, ${nextHash})`;
  await sql`
    delete from password_history
    where user_id = ${userId}
      and id not in (
        select id from password_history where user_id = ${userId} order by created_at desc limit 5
      )
    `;
}

const PASSWORD_NOTICE = "Your password needs to be changed";
const PASSWORD_CHANGED = "Your password has been updated";

export async function remindPassword(targetId: string, actor: string, quiet = false) {
  const me = await ensureMember(actor);
  if (targetId !== me.userId) deny(me.role === "superuser", "Only a super user can send that reminder");
  const sql = await getSql();
  const rows = await sql.query<Member>(`${MEMBER_SELECT} where m.user_id = $1 limit 1`, [targetId]);
  const target = rows[0];
  if (!target) throw new WorkError(404, "No user with that id");
  const mark = passwordMark(target);
  if (mark !== "fresh" && mark !== "due") {
    if (quiet) return;
    throw new WorkError(400, "That password does not need a change");
  }
  if (quiet) {
    const recent = await sql<{ id: string }>`
      select id from notifications
      where user_id = ${targetId} and text = ${PASSWORD_NOTICE} and created_at > now() - interval '7 days'
      limit 1
    `;
    if (recent[0]) return;
  }
  const detail = mark === "due"
    ? "Your password is older than 90 days. Change it before you continue."
    : "You are still using the first password. Change it before you continue.";
  await sql`
    insert into notifications (id, user_id, item_id, text, detail)
    values (${crypto.randomUUID()}, ${targetId}, null, ${PASSWORD_NOTICE}, ${detail})
  `;
  void mailNotice(targetId, PASSWORD_NOTICE, detail).catch((error) => {
    console.error("Password reminder email failed", error instanceof Error ? error.message : error);
  });
}

async function clearPasswordNotice(userId: string) {
  const sql = await getSql();
  await sql`
    update notifications set read_at = now()
    where user_id = ${userId} and text = ${PASSWORD_NOTICE} and read_at is null
  `;
}

async function tellAccountChanged(userId: string, what: string) {
  const detail = `${what} If you did not make this change, contact administration immediately.`;
  const sql = await getSql();
  await sql`
    insert into notifications (id, user_id, item_id, text, detail)
    values (${crypto.randomUUID()}, ${userId}, null, ${"Your account was changed"}, ${detail})
  `;
  void mailNotice(userId, "Your Rivet Board account was changed", detail).catch((error) => {
    console.error("Account change email failed", error instanceof Error ? error.message : error);
  });
}

async function tellPasswordChanged(userId: string) {
  const detail = "Your Rivet Board password has been updated. If you did not make this change, contact administration immediately.";
  const sql = await getSql();
  await sql`
    insert into notifications (id, user_id, item_id, text, detail)
    values (${crypto.randomUUID()}, ${userId}, null, ${PASSWORD_CHANGED}, ${detail})
  `;
  void mailNotice(userId, PASSWORD_CHANGED, detail).catch((error) => {
    console.error("Password change email failed", error instanceof Error ? error.message : error);
  });
}

export async function changeOwnPassword(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  const data = parseOrThrow(ownPasswordSchema, input);
  if (data.password !== data.confirm) throw new WorkError(400, "Those passwords do not match");
  const { TEMP_SUPER_PASSWORD } = await import("@/lib/work/bootstrap.server");
  if (data.password === TEMP_SUPER_PASSWORD) throw new WorkError(400, "Choose a different password than the temporary one");
  if (me.role !== "superuser") await guardPassword(me.userId, data.password, true);
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(data.password);
  const sql = await getSql();
  const rows = await sql<{ id: string; password: string }>`
    select id, coalesce(password, '') as password from "account" where "userId" = ${me.userId} and "providerId" = 'credential' limit 1
  `;
  if (!rows[0]) throw new WorkError(400, "This account has no password to change");
  await sql`update "account" set password = ${hash}, "updatedAt" = now() where id = ${rows[0].id}`;
  if (me.role === "superuser") {
    await sql`update members set must_change_password = false where user_id = ${me.userId}`;
  } else {
    await rememberPassword(sql, me.userId, rows[0].password, hash);
    await sql`update members set must_change_password = false, password_changed_at = now() where user_id = ${me.userId}`;
    await clearPasswordNotice(me.userId);
  }
  await tellPasswordChanged(me.userId);
}

export async function resetPassword(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(canSeePeople(me), "Only a super user can set a password");
  const data = parseOrThrow(passwordSchema, input);
  const sql = await getSql();
  const target = await sql<{ role: Role }>`select role from members where user_id = ${data.userId} limit 1`;
  if (!target[0]) throw new WorkError(404, "No user with that id");
  if (target[0].role !== "superuser") await guardPassword(data.userId, data.password, false);
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(data.password);
  const rows = await sql<{ id: string; password: string }>`
    select id, coalesce(password, '') as password from "account" where "userId" = ${data.userId} and "providerId" = 'credential' limit 1
  `;
  if (!rows[0]) throw new WorkError(400, "That person signs in another way");
  await sql`update "account" set password = ${hash}, "updatedAt" = now() where id = ${rows[0].id}`;
  if (target[0].role === "superuser") {
    await sql`update members set reset_requested = false where user_id = ${data.userId}`;
  } else {
    await rememberPassword(sql, data.userId, rows[0].password, hash);
    await sql`update members set reset_requested = false, must_change_password = true, password_changed_at = null where user_id = ${data.userId}`;
  }
  await tellPasswordChanged(data.userId);
}

export async function deleteItem(key: string, userId: string) {
  const me = await ensureMember(userId);
  const item = await itemByKey(key);
  if (!item) throw new WorkError(404, "No item with that id");
  if (item.kind === "test_run") throw new WorkError(400, "A test run cannot be changed after it is created");
  deny(canDeleteItem(me), "You cannot delete tickets");
  await assertWritable(userId, item.projectId);
  const sql = await getSql();
  const stored = await sql<{ key: string }>`select object_key as key from item_files where item_id = ${item.id}`;
  const { forgetObjects } = await import("@/lib/work/r2.server");
  await forgetObjects(stored.map((row) => row.key));
  await sql`delete from table_rows where item_id = ${item.id}`;
  await sql`delete from work_events where item_id = ${item.id}`;
  await sql`delete from work_items where id = ${item.id}`;
}

export async function deleteRow(rowId: string, userId: string) {
  const me = await ensureMember(userId);
  deny(isActive(me.role));
  const sql = await getSql();
  const rows = await sql<{ itemId: string }>`
    select coalesce(item_id, '') as "itemId" from table_rows where id = ${rowId} limit 1
  `;
  if (!rows[0]) throw new WorkError(404, "No row with that id");
  if (rows[0].itemId) {
    await deleteItem(rows[0].itemId, userId);
    return;
  }
  await sql`delete from table_rows where id = ${rowId}`;
}

export type SystemCheck = { name: string; ok: boolean; detail: string; index: number; total: number; names: string[] };

export async function systemCheck(userId: string, step: number): Promise<SystemCheck> {
  const me = await ensureMember(userId);
  deny(me.role === "superuser", "Only the platform owner can run a system check");
  const sql = await getSql();
  const checks: { name: string; run: () => Promise<SystemCheck> }[] = [
    {
      name: "Database",
      run: async () => {
        await sql`select 1`;
        const rows = await sql<{ n: number }>`select count(*)::int as n from work_items`;
        return done("Database", true, `Connected · ${rows[0]?.n ?? 0} items`);
      },
    },
    { name: "Items missing a project", run: () => probe("Items missing a project", sql`select count(*)::int as n from work_items w left join projects p on p.id = w.project_id where p.id is null`, "Every item has a project") },
    { name: "Duplicate item numbers", run: () => probe("Duplicate item numbers", sql`select count(*)::int as n from (select num from work_items group by num having count(*) > 1) d`, "Numbers are unique") },
    { name: "Assignments to missing people", run: () => probe("Assignments to missing people", sql`select count(*)::int as n from item_assignments a left join "user" u on u.id = a.user_id where u.id is null`, "Every assignment has a person") },
    { name: "Comments on missing items", run: () => probe("Comments on missing items", sql`select count(*)::int as n from work_comments c left join work_items w on w.id = c.item_id where w.id is null`, "Comments stay on real items") },
    { name: "Time logs on missing items", run: () => probe("Time logs on missing items", sql`select count(*)::int as n from work_time t left join work_items w on w.id = t.item_id where w.id is null`, "Time stays on real items") },
    { name: "Access rows with no project", run: () => probe("Access rows with no project", sql`select count(*)::int as n from project_access g left join projects p on p.id = g.project_id where p.id is null`, "Access points at real projects") },
    { name: "People with no login", run: () => probe("People with no login", sql`select count(*)::int as n from members m left join "user" u on u.id = m.user_id where u.id is null`, "Every person can sign in") },
    { name: "People in a missing space", run: () => probe("People in a missing space", sql`select count(*)::int as n from members m left join spaces s on s.id = m.space_id where m.role <> 'superuser' and s.id is null`, "Every person is in a space") },
    { name: "Projects in a missing space", run: () => probe("Projects in a missing space", sql`select count(*)::int as n from projects p left join spaces s on s.id = p.space_id where s.id is null`, "Every project is in a space") },
    {
      name: "Links that cross spaces",
      run: () => probe("Links that cross spaces", sql`
        select count(*)::int as n
        from item_links l
        join work_items a on a.id = l.from_id
        join work_items b on b.id = l.to_id
        join projects pa on pa.id = a.project_id
        join projects pb on pb.id = b.project_id
        where coalesce(pa.space_id, 'company') <> coalesce(pb.space_id, 'company')
      `, "Links stay inside one space"),
    },
    { name: "Expired API keys still active", run: () => probe("Expired API keys still active", sql`select count(*)::int as n from api_keys where revoked = false and expires_at is not null and expires_at < now()`, "No expired key is still live") },
    { name: "Open sessions past expiry", run: () => probe("Open sessions past expiry", sql`select count(*)::int as n from "session" where "expiresAt" < now()`, "No leftover sessions") },
  ];
  function done(name: string, ok: boolean, detail: string): SystemCheck {
    return { name, ok, detail, index: step, total: checks.length, names: checks.map((item) => item.name) };
  }
  async function probe(name: string, query: Promise<{ n: number }[]>, clear: string) {
    const rows = await query;
    const n = Number(rows[0]?.n ?? 0);
    return done(name, n === 0, n === 0 ? clear : `${n} found`);
  }
  const current = checks[step];
  if (!current) throw new WorkError(400, "That check does not exist");
  try {
    return await current.run();
  } catch (error) {
    return done(current.name, false, error instanceof Error ? error.message : "Check failed");
  }
}

export async function renameMe(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  const data = parseOrThrow(nameSchema, input);
  const sql = await getSql();
  await sql`update "user" set name = ${data.name}, "updatedAt" = now() where id = ${me.userId}`;
}

export async function saveIdentity(input: unknown, actorId: string) {
  const me = await ensureMember(actorId);
  const data = parseOrThrow(identitySchema, input);
  const sql = await getSql();
  const target = await sql<{ username: string; name: string; notify: string }>`
    select coalesce(m.username, '') as username, coalesce(u.name, '') as name, coalesce(m.notify_email, '') as notify
    from members m
    join "user" u on u.id = m.user_id
    where m.user_id = ${data.userId}
    limit 1
  `;
  if (!target[0]) throw new WorkError(404, "No user with that id");
  if (data.userId !== me.userId && me.role !== "superuser") throw new WorkError(403, "Only a super user can change another person");
  await sql`update "user" set name = ${data.name}, "updatedAt" = now() where id = ${data.userId}`;
  if (data.username && data.username !== target[0].username) {
    if (me.role !== "superuser") throw new WorkError(403, "Only a super user can change a user name");
    const taken = await sql<{ id: string }>`select user_id as id from members where lower(username) = ${data.username} and user_id <> ${data.userId} limit 1`;
    if (taken[0]) throw new WorkError(400, "That user name is already used");
    await sql`update members set username = ${data.username} where user_id = ${data.userId}`;
  }
  if (data.notifyEmail !== undefined) {
    const email = data.notifyEmail.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new WorkError(400, "That notification email is not valid");
    await sql`update members set notify_email = ${email} where user_id = ${data.userId}`;
  }
  const changes: string[] = [];
  if (data.name !== target[0].name) changes.push("display name");
  if (data.username && data.username !== target[0].username) changes.push("user name");
  if (data.notifyEmail !== undefined && data.notifyEmail.trim() !== target[0].notify) changes.push("notification email");
  if (changes.length) await tellAccountChanged(data.userId, `Your Rivet Board ${changes.join(", ")} was updated.`);
}

export async function mailSettings(userId: string) {
  const me = await ensureMember(userId);
  deny(me.role === "superuser", "Only a super user can open mail");
  const box = await readMailbox();
  return {
    enabled: box?.enabled ?? false,
    fromName: box?.fromName ?? "Rivet Board",
    fromEmail: box?.fromEmail ?? "",
    host: box?.host ?? "",
    port: box?.port ?? 587,
    username: box?.username ?? "",
    replyTo: box?.replyTo ?? "",
    hasPassword: Boolean(box?.password),
  };
}

export async function saveMail(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(me.role === "superuser", "Only a super user can change mail");
  const data = parseOrThrow(mailSchema, input);
  if (data.fromEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.fromEmail)) throw new WorkError(400, "The from address is not valid");
  const replyTo = data.replyTo?.trim() ?? "";
  if (replyTo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyTo)) throw new WorkError(400, "The reply address is not valid");
  const sql = await getSql();
  const current = await readMailbox();
  const password = data.password?.trim() ? data.password : current?.password ?? "";
  await sql`
    insert into mail_settings (id, enabled, from_name, from_email, host, port, username, password, reply_to)
    values ('default', ${data.enabled}, ${data.fromName || "Rivet Board"}, ${data.fromEmail}, ${data.host}, ${data.port}, ${data.username}, ${password}, ${replyTo})
    on conflict (id) do update set
      enabled = excluded.enabled,
      from_name = excluded.from_name,
      from_email = excluded.from_email,
      host = excluded.host,
      port = excluded.port,
      username = excluded.username,
      password = excluded.password,
      reply_to = excluded.reply_to
  `;
  if (data.testTo) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.testTo)) throw new WorkError(400, "The test address is not valid");
    const { sendMailbox } = await import("@/lib/work/mail.server");
    const box = await readMailbox();
    if (!box) throw new WorkError(400, "Mail is not saved");
    await sendMailbox(box, data.testTo, "Rivet Board test", "This mailbox can send notifications from Rivet Board.");
  }
}

export async function storageSettings(userId: string) {
  const me = await ensureMember(userId);
  deny(me.role === "superuser", "Only a super user can open storage");
  const sql = await getSql();
  const rows = await sql<{ accountId: string; bucket: string; accessKey: string; secretKey: string }>`
    select account_id as "accountId", bucket, access_key as "accessKey", secret_key as "secretKey"
    from storage_settings where id = 'default' limit 1
  `;
  const row = rows[0];
  return {
    accountId: row?.accountId ?? "",
    bucket: row?.bucket || "rivet",
    accessKey: row?.accessKey ?? "",
    hasSecret: Boolean(row?.secretKey),
  };
}

export async function saveStorage(input: { accountId: string; bucket: string; accessKey: string; secretKey?: string }, userId: string) {
  const me = await ensureMember(userId);
  deny(me.role === "superuser", "Only a super user can change storage");
  const accountId = input.accountId.trim();
  const bucket = input.bucket.trim() || "rivet";
  const accessKey = input.accessKey.trim();
  if (!accountId || !accessKey) throw new WorkError(400, "Account id and access key are required");
  const sql = await getSql();
  const current = await sql<{ secretKey: string }>`select secret_key as "secretKey" from storage_settings where id = 'default' limit 1`;
  const secret = input.secretKey?.trim() ? input.secretKey.trim() : current[0]?.secretKey ?? "";
  if (!secret) throw new WorkError(400, "Paste the secret key once");
  await sql`
    insert into storage_settings (id, account_id, bucket, access_key, secret_key)
    values ('default', ${accountId}, ${bucket}, ${accessKey}, ${secret})
    on conflict (id) do update set
      account_id = excluded.account_id,
      bucket = excluded.bucket,
      access_key = excluded.access_key,
      secret_key = excluded.secret_key
  `;
}

export async function emailForUsername(input: unknown) {
  await ensureTempSuperuser();
  const data = parseOrThrow(loginNameSchema, input);
  const sql = await getSql();
  const rows = await sql<{ email: string; disabled: boolean; role: string; archived: boolean }>`
    select u.email, m.disabled, m.role, coalesce(s.archived, false) as archived
    from members m
    join "user" u on u.id = m.user_id
    left join spaces s on s.id = coalesce(nullif(m.space_id, ''), 'company')
    where lower(m.username) = ${data.username}
    limit 1
  `;
  if (!rows[0] || rows[0].disabled) throw new WorkError(401, "Check the user and password");
  if (rows[0].archived && rows[0].role !== "superuser") throw new WorkError(403, "This company is archived");
  return { email: rows[0].email };
}

export async function setRole(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(canSeePeople(me), "Only a super user can change roles");
  const data = parseOrThrow(roleChangeSchema, input);
  const sql = await getSql();
  const target = await sql<{ role: Role }>`select role from members where user_id = ${data.userId} limit 1`;
  if (!target[0]) throw new WorkError(404, "No user with that id");
  deny(canAssignRole(me.role, target[0].role, data.role), "You cannot assign that role");
  if (target[0].role === "superuser" && data.role !== "superuser") {
    const rows = await sql<{ n: number }>`select count(*)::int as n from members where role = 'superuser'`;
    if ((rows[0]?.n ?? 0) <= 1) throw new WorkError(400, "Keep at least one super user");
  }
  if (data.role === "superuser") {
    const home = await sql<{ id: string }>`select coalesce(nullif(space_id, ''), 'company') as id from members where role = 'superuser' limit 1`;
    const where = await sql<{ id: string }>`select coalesce(nullif(space_id, ''), 'company') as id from members where user_id = ${data.userId} limit 1`;
    if ((where[0]?.id ?? "") !== (home[0]?.id ?? "company")) throw new WorkError(400, "Super user is only for the platform company");
  }
  await sql`update members set role = ${data.role} where user_id = ${data.userId}`;
  if (target[0].role !== data.role) await tellAccountChanged(data.userId, "Your Rivet Board role was updated.");
  return listMembers();
}

export async function setPrivilege(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(me.role === "superuser", "Only a super user can grant People or API");
  const data = parseOrThrow(privilegeSchema, input);
  if (data.userId === me.userId) throw new WorkError(400, "You already have this access");
  const sql = await getSql();
  const target = await sql<{ role: Role }>`select role from members where user_id = ${data.userId} limit 1`;
  if (!target[0]) throw new WorkError(404, "No user with that id");
  if (target[0].role === "superuser") throw new WorkError(400, "A super user already has this access");
  await sql`
    update members set can_people = ${data.canPeople}, can_api = ${data.canApi}, can_edit = ${data.canEditItems}, can_delete = ${data.canDeleteItems}
    where user_id = ${data.userId}
  `;
  await tellAccountChanged(data.userId, "Your Rivet Board permissions were updated.");
}

export async function setMemberWork(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(me.role === "superuser", "Only the super user can set who sees which work");
  const data = parseOrThrow(workRolesSchema, input);
  const sql = await getSql();
  await sql`delete from member_roles where user_id = ${data.userId}`;
  for (const roleId of data.roleIds) {
    await sql`insert into member_roles (user_id, role_id) values (${data.userId}, ${roleId}) on conflict do nothing`;
  }
  await tellAccountChanged(data.userId, "The work you can see in Rivet Board was updated.");
  return listBoard(userId);
}

export async function setProjectRoles(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(me.role === "superuser", "Only the super user can set who sees a project");
  const data = parseOrThrow(projectRolesSchema, input);
  const sql = await getSql();
  await sql`delete from project_roles where project_id = ${data.projectId}`;
  for (const roleId of data.roleIds) {
    await sql`insert into project_roles (project_id, role_id) values (${data.projectId}, ${roleId}) on conflict do nothing`;
  }
  return listBoard(userId);
}

export async function createToken(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  deny(canSeeApi(me), "Only a super user can create a key");
  const data = parseOrThrow(tokenSchema, input);
  const sql = await getSql();
  const live = await sql<{ n: number }>`select count(*)::int as n from api_keys where coalesce(revoked, false) = false`;
  if ((live[0]?.n ?? 0) >= 8) throw new WorkError(400, "Eight keys is the limit. Revoke one to make another.");
  const taken = await sql<{ token: string }>`
    select token from api_keys
    where lower(label) = lower(${data.label}) and coalesce(revoked, false) = false
    limit 1
  `;
  if (taken[0]) throw new WorkError(400, "A live key already uses that name. Revoke it or pick another name.");
  const token = `rv_${crypto.randomUUID().replace(/-/g, "")}`;
  const expires = new Date(Date.now() + data.days * 24 * 60 * 60 * 1000).toISOString();
  await sql`
    insert into api_keys (token, label, scope, expires_at)
    values (${token}, ${data.label}, ${data.scope}, ${expires})
  `;
  return token;
}

export async function revokeToken(token: string, userId: string) {
  const me = await ensureMember(userId);
  deny(canSeeApi(me), "Only a super user can revoke a key");
  const sql = await getSql();
  await sql`update api_keys set revoked = true where token = ${token}`;
}

export async function sendUsername(input: unknown) {
  const data = parseOrThrow(lookupNameSchema, input);
  const sql = await getSql();
  const rows = await sql<{ username: string; notify: string; email: string }>`
    select coalesce(m.username, '') as username, coalesce(m.notify_email, '') as notify, u.email
    from members m
    join "user" u on u.id = m.user_id
    where lower(u.name) = ${data.name.toLowerCase()}
      and coalesce(m.disabled, false) = false
      and coalesce(m.username, '') <> ''
  `;
  if (!rows.length) throw new WorkError(404, "No account uses that name");
  let sent = 0;
  for (const row of rows) {
    const to = inboxOf(row.notify, row.email);
    if (!to) continue;
    await mailPerson(to, "Your Rivet Board user name", `Your user name is ${row.username}.\n\nDo not reply to this email.`);
    sent += 1;
  }
  if (!sent) throw new WorkError(400, "That account has no email set. A super user has to help.");
}

export async function requestReset(input: unknown, origin: string) {
  const data = parseOrThrow(loginNameSchema, input);
  const sql = await getSql();
  const rows = await sql<{ id: string; notify: string; email: string; n: number }>`
    select
      m.user_id as id,
      coalesce(m.notify_email, '') as notify,
      u.email,
      (select count(*)::int from security_answers s where s.user_id = m.user_id) as n
    from members m
    join "user" u on u.id = m.user_id
    where lower(m.username) = ${data.username} and coalesce(m.disabled, false) = false
    limit 1
  `;
  if (!rows[0]) throw new WorkError(404, "No account uses that user name");
  const to = inboxOf(rows[0].notify, rows[0].email);
  if (!to) throw new WorkError(400, "That account has no email set. A super user has to help.");
  if ((rows[0].n ?? 0) < 3) throw new WorkError(400, "Set the three security questions while signed in before a reset can be emailed.");
  const token = `${crypto.randomUUID().replace(/-/g, "")}${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;
  const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  await sql`insert into password_resets (token, user_id, expires_at) values (${token}, ${rows[0].id}, ${expires})`;
  await sql`update members set reset_requested = true where user_id = ${rows[0].id}`;
  const link = `${origin.replace(/\/$/, "")}/?reset=${token}`;
  await mailPerson(to, "Reset your Rivet Board password", `Open this link within one hour. It will ask your three security questions, in order.\n\n${link}\n\nDo not reply to this email.`);
}

export async function recoveryQuestions(token: string) {
  const row = await openReset(token);
  const sql = await getSql();
  const questions = await sql<{ question: string }>`
    select question from security_answers where user_id = ${row.userId} order by position
  `;
  if (questions.length !== 3) throw new WorkError(400, "Security questions are not set");
  return questions.map((item) => item.question);
}

export async function finishReset(input: unknown) {
  const data = parseOrThrow(recoverSchema, input);
  if (data.password !== data.confirm) throw new WorkError(400, "The passwords do not match");
  const row = await openReset(data.token);
  const sql = await getSql();
  const saved = await sql<{ answerHash: string }>`
    select answer_hash as "answerHash" from security_answers where user_id = ${row.userId} order by position
  `;
  const { verifyPassword, hashPassword } = await import("better-auth/crypto");
  for (let i = 0; i < 3; i += 1) {
    const ok = await verifyPassword({ hash: saved[i]?.answerHash ?? "", password: normAnswer(data.answers[i] ?? "") });
    if (!ok) throw new WorkError(400, "Those answers do not match");
  }
  const who = await sql<{ role: Role }>`select role from members where user_id = ${row.userId} limit 1`;
  if (who[0]?.role !== "superuser") await guardPassword(row.userId, data.password, true);
  const hash = await hashPassword(data.password);
  const account = await sql<{ id: string; password: string }>`
    select id, coalesce(password, '') as password from "account" where "userId" = ${row.userId} and "providerId" = 'credential' limit 1
  `;
  if (!account[0]) throw new WorkError(400, "This account has no password to change");
  await sql`update "account" set password = ${hash}, "updatedAt" = now() where id = ${account[0].id}`;
  await sql`update password_resets set used = true where token = ${data.token}`;
  if (who[0]?.role === "superuser") {
    await sql`update members set reset_requested = false, must_change_password = false where user_id = ${row.userId}`;
  } else {
    await rememberPassword(sql, row.userId, account[0].password, hash);
    await sql`update members set reset_requested = false, must_change_password = false, password_changed_at = now() where user_id = ${row.userId}`;
    await clearPasswordNotice(row.userId);
  }
  await tellPasswordChanged(row.userId);
}

export async function mySecurity(userId: string) {
  await ensureMember(userId);
  const sql = await getSql();
  const rows = await sql<{ question: string }>`
    select question from security_answers where user_id = ${userId} order by position
  `;
  return rows.map((row) => row.question);
}

export async function saveSecurity(input: unknown, userId: string) {
  const me = await ensureMember(userId);
  const data = parseOrThrow(securitySchema, input);
  const { hashPassword } = await import("better-auth/crypto");
  const sql = await getSql();
  await sql`delete from security_answers where user_id = ${me.userId}`;
  for (let i = 0; i < data.questions.length; i += 1) {
    const row = data.questions[i];
    const hash = await hashPassword(normAnswer(row.answer));
    await sql`
      insert into security_answers (user_id, position, question, answer_hash)
      values (${me.userId}, ${i + 1}, ${row.question}, ${hash})
    `;
  }
}

function inboxOf(notify: string, login: string) {
  const email = notify.trim() || (login.endsWith("@users.rivet") ? "" : login.trim());
  return email.includes("@") && !email.endsWith("@users.rivet") ? email : "";
}

function normAnswer(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

async function mailPerson(to: string, subject: string, text: string) {
  const box = await readMailbox();
  if (!box?.enabled || !box.host || !box.fromEmail) throw new WorkError(400, "Email is not turned on yet. A super user has to set the mailbox.");
  const { sendMailbox } = await import("@/lib/work/mail.server");
  await sendMailbox(box, to, subject, text);
}

async function openReset(token: string) {
  const sql = await getSql();
  const rows = await sql<{ userId: string; expiresAt: string | Date; used: boolean }>`
    select user_id as "userId", expires_at as "expiresAt", coalesce(used, false) as used
    from password_resets
    where token = ${token}
    limit 1
  `;
  const row = rows[0];
  if (!row || row.used) throw new WorkError(400, "That reset link is no longer good");
  if (new Date(row.expiresAt).getTime() < Date.now()) throw new WorkError(400, "That reset link has expired");
  return row;
}

export async function filterItems(query: {
  project?: string;
  kind?: string;
  state?: string;
  q?: string;
}) {
  const rows = await listItems();
  const project = query.project?.trim().toUpperCase() ?? "";
  const kind = query.kind?.trim() ?? "";
  const state = query.state?.trim() ?? "";
  const q = query.q?.trim().toLowerCase() ?? "";
  return rows.filter((item) => {
    if (project && item.projectCode !== project) return false;
    if (kind && item.kind !== kind) return false;
    if (state && item.state !== state) return false;
    if (!q) return true;
    const hay = [String(item.num), item.id, item.title, item.body, item.area, item.externalRef, item.projectCode]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

function companyOf(me: Member) {
  if (me.role === "superuser") return me.activeSpaceId || "company";
  return me.spaceId || "company";
}

function wikiSee(me: Member, row: { createdBy: string; visibility: string }, grant?: "read" | "write") {
  if (me.role === "superuser" || canManageProjects(me.role) || row.createdBy === me.userId) {
    return { see: true, open: true, write: true, manage: true };
  }
  const visibility = row.visibility === "hidden" || row.visibility === "locked" ? row.visibility : "team";
  if (me.role === "pending") return { see: false, open: false, write: false, manage: false };
  if (visibility === "team") return { see: true, open: true, write: grant !== "read", manage: false };
  if (!grant) {
    return visibility === "locked"
      ? { see: true, open: false, write: false, manage: false }
      : { see: false, open: false, write: false, manage: false };
  }
  return { see: true, open: true, write: grant === "write", manage: false };
}

export async function listWiki(actor: string): Promise<WikiBundle> {
  const me = await ensureMember(actor);
  const sql = await getSql();
  const tenant = companyOf(me);
  const rawSpaces = await sql<{ id: string; name: string; key: string; description: string; visibility: string; createdBy: string }>`
    select id, name, key, description, coalesce(visibility, 'team') as visibility, coalesce(created_by, '') as "createdBy"
    from wiki_spaces where tenant_id = ${tenant} order by name
  `;
  const grants = await sql<{ wikiId: string; userId: string; access: string }>`
    select a.wiki_id as "wikiId", a.user_id as "userId", coalesce(a.access, 'write') as access
    from wiki_access a
    join wiki_spaces s on s.id = a.wiki_id
    where s.tenant_id = ${tenant}
  `;
  const spaces: WikiSpace[] = rawSpaces.flatMap((row) => {
    const mine = grants.find((grant) => grant.wikiId === row.id && grant.userId === me.userId);
    const access = mine?.access === "read" ? "read" as const : mine ? "write" as const : undefined;
    const rights = wikiSee(me, row, access);
    if (!rights.see) return [];
    const visibility = row.visibility === "hidden" || row.visibility === "locked" ? row.visibility : "team";
    return [{
      id: row.id,
      name: row.name,
      key: row.key,
      description: row.description,
      visibility,
      open: rights.open,
      canWrite: rights.write,
      canManage: rights.manage,
      grants: rights.manage ? grants.filter((grant) => grant.wikiId === row.id).map((grant) => ({ userId: grant.userId, access: grant.access === "read" ? "read" as const : "write" as const })) : [],
    }];
  });
  const openIds = new Set(spaces.filter((space) => space.open).map((space) => space.id));
  const writeIds = new Set(spaces.filter((space) => space.canWrite).map((space) => space.id));
  const pages = await sql<WikiPage>`
    select p.id, p.wiki_id as "spaceId", p.parent_id as "parentId", p.kind, p.title,
      p.body, coalesce(p.published_body, '') as "publishedBody", coalesce(p.published, false) as published, p.position,
      to_char(p.updated_at, 'YYYY-MM-DD HH24:MI') as "updatedAt", p.updated_by as "updatedBy"
    from wiki_pages p
    join wiki_spaces s on s.id = p.wiki_id
    where s.tenant_id = ${tenant}
    order by p.position, p.title
  `;
  const visiblePages = pages.filter((page) => openIds.has(page.spaceId)).map((page) => (
    writeIds.has(page.spaceId) ? page : { ...page, body: page.publishedBody }
  ));
  const pageIds = new Set(visiblePages.map((page) => page.id));
  const comments = await sql<WikiComment>`
    select c.id, c.page_id as "pageId", c.user_id as "userId", coalesce(u.name, 'User') as name, c.body,
      to_char(c.created_at, 'YYYY-MM-DD HH24:MI') as "createdAt"
    from wiki_comments c
    join wiki_pages p on p.id = c.page_id
    join wiki_spaces s on s.id = p.wiki_id
    left join "user" u on u.id = c.user_id
    where s.tenant_id = ${tenant}
    order by c.created_at
  `;
  const people = await sql<{ userId: string; name: string; username: string }>`
    select m.user_id as "userId", coalesce(u.name, '') as name, coalesce(m.username, '') as username
    from members m
    left join "user" u on u.id = m.user_id
    where coalesce(nullif(m.space_id, ''), 'company') = ${tenant}
      and m.user_id <> ${me.userId}
      and m.role <> 'superuser'
      and coalesce(m.disabled, false) = false
    order by u.name
  `;
  const stars = await sql<{ id: string }>`select page_id as id from wiki_stars where user_id = ${me.userId}`;
  const recent = await sql<{ id: string }>`select page_id as id from wiki_recent where user_id = ${me.userId} order by seen_at desc limit 10`;
  return {
    spaces,
    pages: visiblePages,
    comments: comments.filter((comment) => pageIds.has(comment.pageId)),
    canManage: canManageProjects(me.role),
    people,
    stars: stars.map((row) => row.id).filter((id) => pageIds.has(id)),
    recent: recent.map((row) => row.id).filter((id) => pageIds.has(id)),
  };
}

export async function starWikiPage(input: { id: string; starred: boolean }, actor: string) {
  const me = await ensureMember(actor);
  const sql = await getSql();
  const owned = await sql<{ wikiId: string }>`select wiki_id as "wikiId" from wiki_pages where id = ${input.id} limit 1`;
  if (!owned[0]) throw new WorkError(404, "No page with that id");
  const { rights } = await wikiSpaceFor(owned[0].wikiId, me);
  deny(rights.open, "You cannot open this space");
  if (input.starred) await sql`insert into wiki_stars (user_id, page_id) values (${me.userId}, ${input.id}) on conflict do nothing`;
  else await sql`delete from wiki_stars where user_id = ${me.userId} and page_id = ${input.id}`;
  return listWiki(actor);
}

export async function seeWikiPage(id: string, actor: string) {
  const me = await ensureMember(actor);
  const sql = await getSql();
  const owned = await sql<{ wikiId: string; kind: string }>`select wiki_id as "wikiId", kind from wiki_pages where id = ${id} limit 1`;
  if (!owned[0] || owned[0].kind !== "page") return listWiki(actor);
  const { rights } = await wikiSpaceFor(owned[0].wikiId, me);
  if (!rights.open) return listWiki(actor);
  await sql`
    insert into wiki_recent (user_id, page_id) values (${me.userId}, ${id})
    on conflict (user_id, page_id) do update set seen_at = now()
  `;
  await sql`
    delete from wiki_recent
    where user_id = ${me.userId}
      and page_id not in (
        select page_id from wiki_recent where user_id = ${me.userId} order by seen_at desc limit 10
      )
  `;
  return listWiki(actor);
}

async function wikiSpaceFor(id: string, me: Member) {
  const sql = await getSql();
  const rows = await sql<{ id: string; createdBy: string; visibility: string }>`
    select id, coalesce(created_by, '') as "createdBy", coalesce(visibility, 'team') as visibility
    from wiki_spaces where id = ${id} and tenant_id = ${companyOf(me)} limit 1
  `;
  const row = rows[0];
  if (!row) throw new WorkError(404, "No docs space with that id");
  const grant = await sql<{ access: string }>`select coalesce(access, 'write') as access from wiki_access where wiki_id = ${id} and user_id = ${me.userId} limit 1`;
  const access = grant[0]?.access === "read" ? "read" as const : grant[0] ? "write" as const : undefined;
  return { row, rights: wikiSee(me, row, access) };
}

export async function createWikiSpace(input: { name: string; key: string; description: string }, actor: string) {
  const me = await ensureMember(actor);
  deny(canManageProjects(me.role), "Only an admin can create a docs space");
  const name = input.name.trim().slice(0, 80);
  const key = input.key.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12);
  if (name.length < 2 || key.length < 2) throw new WorkError(400, "A space needs a name and a short key");
  const sql = await getSql();
  const id = crypto.randomUUID();
  try {
    await sql`
      insert into wiki_spaces (id, tenant_id, name, key, description, created_by)
      values (${id}, ${companyOf(me)}, ${name}, ${key}, ${input.description.trim().slice(0, 240)}, ${me.userId})
    `;
  } catch {
    throw new WorkError(409, "That space key is already used");
  }
  return listWiki(actor);
}

export async function createWikiPage(input: { spaceId: string; parentId: string; kind: "page" | "folder" | "project"; title: string }, actor: string) {
  const me = await ensureMember(actor);
  deny(isActive(me.role), "Your account cannot create pages yet");
  const title = input.title.trim().slice(0, 140);
  if (title.length < 2) throw new WorkError(400, "Name it");
  if (input.kind !== "page" && input.kind !== "folder" && input.kind !== "project") throw new WorkError(400, "Pick a page, a folder, or a project");
  const sql = await getSql();
  const { rights } = await wikiSpaceFor(input.spaceId, me);
  deny(rights.write, "You can read this space, not change it");
  let parentKind = "";
  if (input.parentId) {
    const parent = await sql<{ id: string; kind: string }>`select id, kind from wiki_pages where id = ${input.parentId} and wiki_id = ${input.spaceId} limit 1`;
    if (!parent[0]) throw new WorkError(404, "That parent is not in this space");
    parentKind = parent[0].kind;
  }
  if (input.kind === "project" && input.parentId) throw new WorkError(400, "A project belongs to the space");
  if (input.kind === "page" && parentKind !== "folder" && parentKind !== "page") throw new WorkError(400, "A page belongs to a folder or another page");
  if (input.kind === "folder" && parentKind && parentKind !== "folder" && parentKind !== "project") throw new WorkError(400, "A folder belongs to the space, a project, or another folder");
  const next = await sql<{ n: number }>`select coalesce(max(position), 0)::int + 1 as n from wiki_pages where wiki_id = ${input.spaceId} and parent_id = ${input.parentId || ""}`;
  const id = crypto.randomUUID();
  await sql`
    insert into wiki_pages (id, wiki_id, parent_id, kind, title, position, created_by, updated_by)
    values (${id}, ${input.spaceId}, ${input.parentId || ""}, ${input.kind}, ${title}, ${next[0]?.n ?? 1}, ${me.userId}, ${me.name})
  `;
  return { id, wiki: await listWiki(actor) };
}

export async function moveWikiPage(input: { id: string; parentId: string }, actor: string) {
  const me = await ensureMember(actor);
  const sql = await getSql();
  const row = await sql<{ wikiId: string; kind: string }>`select wiki_id as "wikiId", kind from wiki_pages where id = ${input.id} limit 1`;
  if (!row[0]) throw new WorkError(404, "No page with that id");
  const { rights } = await wikiSpaceFor(row[0].wikiId, me);
  deny(rights.write, "You can read this space, not change it");
  const parentId = input.parentId || "";
  if (parentId === input.id) throw new WorkError(400, "A page cannot move into itself");
  let parentKind = "";
  if (parentId) {
    const parent = await sql<{ id: string; kind: string }>`select id, kind from wiki_pages where id = ${parentId} and wiki_id = ${row[0].wikiId} limit 1`;
    if (!parent[0]) throw new WorkError(404, "That place is not in this space");
    parentKind = parent[0].kind;
    const loop = await sql<{ id: string }>`
      with recursive kids as (
        select id from wiki_pages where id = ${input.id}
        union all
        select p.id from wiki_pages p join kids k on p.parent_id = k.id
      )
      select id from kids where id = ${parentId} limit 1
    `;
    if (loop[0]) throw new WorkError(400, "A page cannot move into one of its own children");
  }
  if (row[0].kind === "project" && parentId) throw new WorkError(400, "A project stays at the top of the space");
  if (row[0].kind === "page" && parentKind !== "folder" && parentKind !== "page") throw new WorkError(400, "Move a page under a folder or another page");
  if (row[0].kind === "folder" && parentKind && parentKind !== "folder" && parentKind !== "project") throw new WorkError(400, "Move a folder under the space, a project, or another folder");
  const next = await sql<{ n: number }>`select coalesce(max(position), 0)::int + 1 as n from wiki_pages where wiki_id = ${row[0].wikiId} and parent_id = ${parentId}`;
  await sql`update wiki_pages set parent_id = ${parentId}, position = ${next[0]?.n ?? 1}, updated_by = ${me.name}, updated_at = now() where id = ${input.id}`;
  return listWiki(actor);
}

export async function saveWikiPage(input: { id: string; title: string; body: string }, actor: string) {
  const me = await ensureMember(actor);
  const title = input.title.trim().slice(0, 140);
  if (title.length < 2) throw new WorkError(400, "Name the page");
  const sql = await getSql();
  const found = await sql<{ wikiId: string }>`select wiki_id as "wikiId" from wiki_pages where id = ${input.id} limit 1`;
  if (!found[0]) throw new WorkError(404, "No page with that id");
  const { rights } = await wikiSpaceFor(found[0].wikiId, me);
  deny(rights.write, "You can read this space, not change it");
  const rows = await sql<{ id: string }>`
    update wiki_pages
    set title = ${title}, body = ${input.body.slice(0, 200000)}, updated_by = ${me.name}, updated_at = now()
    where id = ${input.id}
    returning id
  `;
  if (!rows[0]) throw new WorkError(404, "No page with that id");
  return listWiki(actor);
}

export async function publishWikiPage(input: { id: string; title: string; body: string }, actor: string) {
  const me = await ensureMember(actor);
  const title = input.title.trim().slice(0, 140);
  if (title.length < 2) throw new WorkError(400, "Name the page");
  const sql = await getSql();
  const found = await sql<{ wikiId: string }>`select wiki_id as "wikiId" from wiki_pages where id = ${input.id} limit 1`;
  if (!found[0]) throw new WorkError(404, "No page with that id");
  const { rights } = await wikiSpaceFor(found[0].wikiId, me);
  deny(rights.write, "You can read this space, not change it");
  const body = input.body.slice(0, 200000);
  await sql`
    update wiki_pages
    set title = ${title}, body = ${body}, published_body = ${body}, published = true, updated_by = ${me.name}, updated_at = now()
    where id = ${input.id}
  `;
  return listWiki(actor);
}

export async function saveWikiAccess(input: { spaceId: string; visibility: "team" | "locked" | "hidden"; grants: { userId: string; access: "read" | "write" }[] }, actor: string) {
  const me = await ensureMember(actor);
  const { rights } = await wikiSpaceFor(input.spaceId, me);
  deny(rights.manage, "Only the owner of this space can change access");
  if (input.visibility !== "team" && input.visibility !== "locked" && input.visibility !== "hidden") throw new WorkError(400, "Pick how this space is shared");
  const sql = await getSql();
  await sql`update wiki_spaces set visibility = ${input.visibility} where id = ${input.spaceId}`;
  await sql`delete from wiki_access where wiki_id = ${input.spaceId}`;
  for (const grant of input.grants) {
    if (grant.userId === me.userId) continue;
    const access = grant.access === "read" ? "read" : "write";
    await sql`insert into wiki_access (wiki_id, user_id, access) values (${input.spaceId}, ${grant.userId}, ${access}) on conflict (wiki_id, user_id) do update set access = ${access}`;
  }
  return listWiki(actor);
}

export async function renameWikiSpace(input: { id: string; name: string; description?: string }, actor: string) {
  const me = await ensureMember(actor);
  const name = input.name.trim().slice(0, 80);
  if (name.length < 2) throw new WorkError(400, "Name the space");
  const { rights } = await wikiSpaceFor(input.id, me);
  deny(rights.manage, "Only the owner of this space can rename it");
  const sql = await getSql();
  const description = (input.description ?? "").trim().slice(0, 240);
  const rows = input.description === undefined
    ? await sql<{ id: string }>`update wiki_spaces set name = ${name} where id = ${input.id} returning id`
    : await sql<{ id: string }>`update wiki_spaces set name = ${name}, description = ${description} where id = ${input.id} returning id`;
  if (!rows[0]) throw new WorkError(404, "No space with that id");
  return listWiki(actor);
}

export async function removeWikiSpace(id: string, actor: string) {
  const me = await ensureMember(actor);
  const { rights } = await wikiSpaceFor(id, me);
  deny(rights.manage, "Only the owner of this space can delete it");
  const sql = await getSql();
  await sql`delete from wiki_spaces where id = ${id}`;
  return listWiki(actor);
}

export async function removeWikiPage(id: string, actor: string) {
  const me = await ensureMember(actor);
  const sql = await getSql();
  const owned = await sql<{ wikiId: string }>`
    select wiki_id as "wikiId" from wiki_pages where id = ${id} limit 1
  `;
  if (!owned[0]) throw new WorkError(404, "No page with that id");
  const { rights } = await wikiSpaceFor(owned[0].wikiId, me);
  deny(rights.manage, "Only the owner of this space can delete a page");
  await sql`
    with recursive tree as (
      select id from wiki_pages where id = ${id}
      union all
      select p.id from wiki_pages p join tree t on p.parent_id = t.id
    )
    delete from wiki_pages where id in (select id from tree)
  `;
  return listWiki(actor);
}

export async function postWikiComment(input: { pageId: string; body: string }, actor: string) {
  const me = await ensureMember(actor);
  deny(isActive(me.role), "Your account cannot comment yet");
  const body = input.body.trim().slice(0, 4000);
  if (body.length < 1) throw new WorkError(400, "Write a comment");
  const sql = await getSql();
  const page = await sql<{ wikiId: string }>`select wiki_id as "wikiId" from wiki_pages where id = ${input.pageId} limit 1`;
  if (!page[0]) throw new WorkError(404, "No page with that id");
  const { rights } = await wikiSpaceFor(page[0].wikiId, me);
  deny(rights.open, "You cannot open this space");
  await sql`insert into wiki_comments (id, page_id, user_id, body) values (${crypto.randomUUID()}, ${input.pageId}, ${me.userId}, ${body})`;
  return listWiki(actor);
}

