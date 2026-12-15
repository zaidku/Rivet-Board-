import { z } from "zod";

export class WorkError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const KINDS = [
  { id: "portfolio_epic", label: "Portfolio Epic", color: "#6b4c9a" },
  { id: "epic", label: "Epic", color: "#3e5166" },
  { id: "process", label: "Low Business Process", color: "#2f6f4e" },
  { id: "feature", label: "Feature", color: "#5d8c2a" },
  { id: "functionality", label: "User Functionality", color: "#3a78b4" },
  { id: "component", label: "Component", color: "#8d5a24" },
  { id: "story", label: "User Story", color: "#3a78b4" },
  { id: "task", label: "Task", color: "#8d5a24" },
  { id: "bug", label: "Bug", color: "#d23b3b" },
  { id: "request", label: "Request", color: "#c47a12" },
  { id: "test_case", label: "Test Case", color: "#2f7a78" },
  { id: "test_plan", label: "Test Plan", color: "#5c4d8a" },
  { id: "test_run", label: "Test Run", color: "#2f6f4e" },
  { id: "block", label: "Block", color: "#c43b3b" },
  { id: "impediment", label: "Impediment", color: "#c43b3b" },
  { id: "dev_cycle", label: "Dev Cycle", color: "#3e5166" },
  { id: "release", label: "Release", color: "#5c4d8a" },
  { id: "iteration", label: "Iteration", color: "#2f7a78" },
  { id: "sprint", label: "Sprint", color: "#3a78b4" },
  { id: "team_iteration", label: "Team Iteration", color: "#5d8c2a" },
  { id: "team_sprint", label: "Team Sprint", color: "#2f6f4e" },
  { id: "build", label: "Build", color: "#8a5a12" },
  { id: "milestone", label: "Milestone", color: "#6a9a2e" },
  { id: "deployment", label: "Deployment", color: "#3e5166" },
  { id: "incident", label: "Incident", color: "#d23b3b" },
  { id: "product", label: "Product", color: "#5d8c2a" },
] as const;

export const STATES = [
  { id: "new", label: "0. New" },
  { id: "planned", label: "1.1 Planned" },
  { id: "reopen", label: "1.2 Reopen" },
  { id: "progress", label: "2. In Progress" },
  { id: "hold", label: "3. On Hold" },
  { id: "review", label: "4.1 Code Review" },
  { id: "review_fix", label: "4.2 Code Review Fix" },
  { id: "dev_done", label: "5.1 Dev Complete" },
  { id: "testing", label: "5.2 In Testing" },
  { id: "declined", label: "6. Declined" },
  { id: "duplicate", label: "6.1 Close as duplicate" },
  { id: "done", label: "7. Done" },
] as const;

const TEST_FLOW = ["new", "progress", "hold", "done"] as const;

export function statesFor(kind: Kind) {
  if (kind === "test_case" || kind === "test_plan") return STATES.filter((state) => (TEST_FLOW as readonly string[]).includes(state.id));
  return [...STATES];
}

export const PRIORITIES = [
  { id: "critical", label: "Critical" },
  { id: "high", label: "High" },
  { id: "medium", label: "Medium" },
  { id: "low", label: "Low" },
] as const;

export const TIERS = [
  { id: "pr0", label: "PR0" },
  { id: "pr1", label: "PR1" },
  { id: "pr2", label: "PR2" },
  { id: "pr3", label: "PR3" },
] as const;

export const SEVERITIES = [
  { id: "blocker", label: "Blocker" },
  { id: "critical", label: "Critical" },
  { id: "major", label: "Major" },
  { id: "minor", label: "Minor" },
] as const;

export const ROLES = [
  { id: "superuser", label: "Super user" },
  { id: "admin", label: "Admin" },
  { id: "administrator", label: "Office staff" },
  { id: "dev", label: "Dev" },
  { id: "qa", label: "QA engineer" },
  { id: "tester", label: "Tester" },
  { id: "pending", label: "Unassigned" },
] as const;

export const RELATIONS = [
  { id: "parent", label: "Parent of" },
  { id: "blocks", label: "Blocks" },
  { id: "relates", label: "Relates to" },
  { id: "covers", label: "Covers" },
  { id: "runs", label: "Runs" },
  { id: "duplicate", label: "Duplicate" },
] as const;

export const RESULTS = [
  { id: "untested", label: "Untested" },
  { id: "passed", label: "Passed" },
  { id: "failed", label: "Failed" },
  { id: "skipped", label: "Skip" },
  { id: "hold", label: "On hold" },
  { id: "blocked", label: "Blocked" },
] as const;

export const PROJECT_ICONS = ["folder", "bug", "users", "briefcase", "flag", "search", "list", "chart", "layers", "star"] as const;

export type Kind = (typeof KINDS)[number]["id"];
export type StateId = (typeof STATES)[number]["id"];
export type Priority = (typeof PRIORITIES)[number]["id"];
export type Tier = "" | (typeof TIERS)[number]["id"];
export type Severity = (typeof SEVERITIES)[number]["id"];
export type Role = (typeof ROLES)[number]["id"];
export type Relation = (typeof RELATIONS)[number]["id"];
export type ResultId = (typeof RESULTS)[number]["id"];
export type ProjectIcon = (typeof PROJECT_ICONS)[number];

const kindIds = KINDS.map((item) => item.id) as [Kind, ...Kind[]];
const stateIds = STATES.map((item) => item.id) as [StateId, ...StateId[]];
const priorityIds = PRIORITIES.map((item) => item.id) as [Priority, ...Priority[]];
const severityIds = SEVERITIES.map((item) => item.id) as [Severity, ...Severity[]];
const roleIds = ROLES.map((item) => item.id) as [Role, ...Role[]];
const relationIds = RELATIONS.map((item) => item.id) as [Relation, ...Relation[]];
const resultIds = RESULTS.map((item) => item.id) as [ResultId, ...ResultId[]];

const legacyState: Record<string, StateId> = { inbox: "new", open: "planned" };

const stateSchema = z.preprocess((value) => {
  if (typeof value === "string" && value in legacyState) return legacyState[value];
  return value;
}, z.string().regex(/^[a-z][a-z0-9_]{0,39}$/));

export type ProjectVisibility = "team" | "locked" | "hidden";

export type Project = {
  id: string;
  name: string;
  code: string;
  description: string;
  icon: ProjectIcon;
  ownerId: string;
  ownerName: string;
  visibility: ProjectVisibility;
  locked: boolean;
  spaceId: string;
  archived: boolean;
  states: StateId[];
  roleIds: string[];
};

export const NODE_KINDS = ["folder", "dashboard", "view", "report", "list", "table", "board", "bugs", "tests"] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

export const PROJECT_TYPES: Record<ProjectIcon, { label: string; hint: string; views: { kind: NodeKind; name: string; entity: string }[] }> = {
  folder: { label: "General", hint: "Starts with all work. Add anything later.", views: [{ kind: "board", name: "All work", entity: "" }, { kind: "list", name: "List", entity: "" }] },
  bug: { label: "Bugs", hint: "Starts with bugs only. Add another view if you need more.", views: [{ kind: "bugs", name: "Bugs", entity: "bug" }, { kind: "list", name: "Bug list", entity: "bug" }] },
  users: { label: "People", hint: "Starts with requests and tasks.", views: [{ kind: "list", name: "Requests", entity: "request" }, { kind: "board", name: "Tasks", entity: "task" }] },
  briefcase: { label: "Work", hint: "Starts with features, stories, and tasks.", views: [{ kind: "board", name: "Features", entity: "feature" }, { kind: "list", name: "User stories", entity: "story" }, { kind: "list", name: "Tasks", entity: "task" }] },
  flag: { label: "Release", hint: "Starts with releases and milestones.", views: [{ kind: "list", name: "Releases", entity: "release" }, { kind: "list", name: "Milestones", entity: "milestone" }] },
  search: { label: "Search", hint: "Starts with one search view of everything.", views: [{ kind: "view", name: "Search", entity: "" }] },
  list: { label: "List", hint: "Starts with one list.", views: [{ kind: "list", name: "List", entity: "" }] },
  chart: { label: "Charts", hint: "Starts with a chart and a report.", views: [{ kind: "dashboard", name: "Chart", entity: "" }, { kind: "report", name: "Report", entity: "" }] },
  layers: { label: "Layers", hint: "Starts with epics, features, and stories.", views: [{ kind: "list", name: "Epics", entity: "epic" }, { kind: "list", name: "Features", entity: "feature" }, { kind: "list", name: "User stories", entity: "story" }] },
  star: { label: "Starred", hint: "Starts with a board and a list.", views: [{ kind: "board", name: "Highlights", entity: "" }, { kind: "list", name: "List", entity: "" }] },
};

export type ProjectNode = {
  id: string;
  projectId: string;
  parentId: string;
  kind: NodeKind;
  name: string;
  icon: ProjectIcon;
  position: number;
  entity: string;
  stateFilter: string;
  tableId: string;
};

export type Item = {
  id: string;
  num: number;
  projectId: string;
  projectCode: string;
  kind: Kind;
  title: string;
  body: string;
  state: string;
  priority: Priority;
  tier: Tier;
  severity: Severity;
  area: string;
  externalRef: string;
  source: "board" | "api";
  sourceName: string;
  steps: string;
  expected: string;
  assigneeId: string;
  assigneeName: string;
  reviewerId: string;
  reviewerName: string;
  developerId: string;
  developerName: string;
  qaId: string;
  qaName: string;
  tags: string[];
  assignments: { slot: string; userId: string; name: string }[];
  roleIds: string[];
  info: ItemInfo;
  spentMinutes: number;
  remainMinutes: number;
  createdAt: string;
  updatedAt: string;
};

export type ItemInfo = {
  businessValue: string;
  startDate: string;
  completionDate: string;
  plannedStart: string;
  plannedEnd: string;
  productVersion: string;
  creatorId: string;
  fields: { id: string; name: string; value: string }[];
};

export const emptyInfo: ItemInfo = {
  businessValue: "",
  startDate: "",
  completionDate: "",
  plannedStart: "",
  plannedEnd: "",
  productVersion: "",
  creatorId: "",
  fields: [],
};

export type Shot = {
  id: string;
  name: string;
  dataUrl: string;
};

export type TicketFile = {
  id: string;
  name: string;
  size: number;
  mime: string;
};

export type WorkEvent = {
  id: string;
  itemId: string;
  text: string;
  beforeText: string;
  afterText: string;
  userId: string;
  name: string;
  avatar: string;
  createdAt: string;
};

export type ActivityRow = {
  id: string;
  itemId: string;
  num: number;
  title: string;
  kind: string;
  projectCode: string;
  text: string;
  name: string;
  avatar: string;
  createdAt: string;
};

export type Member = {
  userId: string;
  name: string;
  email: string;
  role: Role;
  username: string;
  disabled: boolean;
  mustChangePassword: boolean;
  canPeople: boolean;
  canApi: boolean;
  canEditItems: boolean;
  canDeleteItems: boolean;
  workRoleIds: string[];
  resetRequested: boolean;
  spaceId: string;
  activeSpaceId: string;
  avatar: string;
  notifyEmail: string;
  lastSeen: string;
  passwordChangedAt: string;
};

export type ApiToken = {
  token: string;
  label: string;
  scope: "read" | "write";
  expiresAt: string;
  revoked: boolean;
};

export type WikiSpace = {
  id: string;
  name: string;
  key: string;
  description: string;
  visibility: "team" | "locked" | "hidden";
  open: boolean;
  canWrite: boolean;
  canManage: boolean;
  grants: { userId: string; access: "read" | "write" }[];
};
export type WikiPage = {
  id: string;
  spaceId: string;
  parentId: string;
  kind: "page" | "folder" | "project";
  title: string;
  body: string;
  publishedBody: string;
  published: boolean;
  position: number;
  updatedAt: string;
  updatedBy: string;
};
export type WikiComment = { id: string; pageId: string; userId: string; name: string; body: string; createdAt: string };
export type WikiBundle = {
  spaces: WikiSpace[];
  pages: WikiPage[];
  comments: WikiComment[];
  canManage: boolean;
  people: { userId: string; name: string; username: string }[];
  stars: string[];
  recent: string[];
};

export type Comment = {
  id: string;
  itemId: string;
  userId: string;
  name: string;
  username: string;
  body: string;
  createdAt: string;
};

export type TimeEntry = {
  id: string;
  itemId: string;
  userId: string;
  name: string;
  minutes: number;
  remainMinutes: number;
  role: string;
  note: string;
  spentOn: string;
};

export type Notice = {
  id: string;
  itemId: string;
  itemNum: number;
  title: string;
  kind: Kind;
  projectCode: string;
  text: string;
  detail: string;
  read: boolean;
  createdAt: string;
};

export type LinkRow = {
  id: string;
  fromId: string;
  toId: string;
  relation: Relation;
};

export type TestStep = {
  id: string;
  caseId: string;
  position: number;
  action: string;
  expected: string;
};

export type TestResult = {
  caseId: string;
  num: number;
  title: string;
  planTitle: string;
  result: ResultId;
  note: string;
  steps: Array<TestStep & { result: ResultId; note: string }>;
};

export type ResultCount = {
  runId: string;
  result: ResultId;
  count: number;
};

export type WorkTable = {
  id: string;
  projectId: string;
  name: string;
  icon: ProjectIcon;
  position: number;
};

export type TableStatus = {
  id: string;
  tableId: string;
  name: string;
  position: number;
};

export type TableRow = {
  id: string;
  tableId: string;
  statusId: string;
  title: string;
  detail: string;
  ownerId: string;
  ownerName: string;
  position: number;
  itemId: string;
  itemNum: number;
};

export type AssignRole = { id: string; name: string };

export type Team = {
  id: string;
  name: string;
  userIds: string[];
};

export type Space = {
  id: string;
  name: string;
  seats: number;
  licensedUntil: string;
  used: number;
  adminName: string;
  owner: boolean;
  archived: boolean;
  people: { userId: string; name: string; username: string; role: string; disabled: boolean }[];
};

export type Board = {
  projects: Project[];
  items: Item[];
  links: LinkRow[];
  members: Member[];
  counts: ResultCount[];
  stepCounts: { caseId: string; count: number }[];
  tables: WorkTable[];
  statuses: TableStatus[];
  rows: TableRow[];
  nodes: ProjectNode[];
  minutes: { projectId: string; minutes: number }[];
  grants: { projectId: string; userId: string; access: "read" | "write" }[];
  teams: Team[];
  roles: AssignRole[];
  space: Space;
  spaces: Space[];
  archived: { id: string; name: string }[];
  me: Member;
  notices: Notice[];
  apiKey: string;
  tokens: ApiToken[];
  workflows: Workflow[];
  unread: { fromId: string; count: number }[];
  activity: ActivityRow[];
};

export type FlowState = { id: string; name: string; final: boolean };
export type Workflow = { kind: Kind; states: FlowState[] };

export function flowOf(kind: Kind, workflows: Workflow[] = []) {
  const found = workflows.find((row) => row.kind === kind);
  if (found && found.states.length) return found.states.map((state) => ({ id: state.id, label: state.name, final: state.final }));
  return statesFor(kind).map((state) => ({ id: state.id, label: state.label, final: state.id === "done" }));
}

export const FIRST_PASSWORD = "New@2026";
export const PASSWORD_DAYS = 90;

export function passwordIssue(password: string) {
  if (password.length < 8) return "Password needs at least 8 characters";
  if (!/[A-Z]/.test(password)) return "Password needs a capital letter";
  if (!/\d/.test(password)) return "Password needs a number";
  if (!/[^A-Za-z0-9]/.test(password)) return "Password needs a symbol";
  return "";
}

export type PasswordMark = "" | "good" | "due" | "fresh" | "off";

export function passwordMark(member: { role: string; disabled: boolean; mustChangePassword: boolean; passwordChangedAt?: string }): PasswordMark {
  if (member.role === "superuser") return "";
  if (member.disabled) return "off";
  if (member.mustChangePassword || !member.passwordChangedAt) return "fresh";
  const then = new Date(member.passwordChangedAt).getTime();
  if (!Number.isFinite(then) || Date.now() - then >= PASSWORD_DAYS * 24 * 60 * 60 * 1000) return "due";
  return "good";
}

export function presenceOf(lastSeen: string) {
  if (!lastSeen) return { online: false, label: "Has not signed in" };
  const numeric = Number(lastSeen);
  const then = Number.isFinite(numeric) && numeric > 1e11 ? numeric : new Date(lastSeen).getTime();
  if (Number.isNaN(then)) return { online: false, label: "Offline" };
  const secs = Date.now() - then;
  if (secs < 3 * 60 * 1000) return { online: true, label: "Online" };
  const mins = Math.max(1, Math.round(secs / 60000));
  if (mins < 60) return { online: false, label: `Last active ${mins} min ago` };
  const hours = Math.round(mins / 60);
  if (hours < 24) return { online: false, label: `Last active ${hours} hour${hours === 1 ? "" : "s"} ago` };
  const days = Math.round(hours / 24);
  return { online: false, label: `Last active ${days} day${days === 1 ? "" : "s"} ago` };
}

export function labelOf<T extends string>(rows: readonly { id: T; label: string }[], id: T) {
  return rows.find((row) => row.id === id)?.label ?? id;
}

export function canManageUsers(role: Role) {
  return role === "superuser";
}

export function canSeePeople(member: { role: Role; canPeople: boolean }) {
  return member.role === "superuser" || member.canPeople;
}

export function canSeeApi(member: { role: Role; canApi: boolean }) {
  return member.role === "superuser" || member.canApi;
}

export function canManageProjects(role: Role) {
  return role === "superuser" || role === "admin";
}

export function canMoveProject(role: Role) {
  return role === "superuser" || role === "admin";
}

export function isActive(role: Role) {
  return role !== "pending";
}

export function canCreate(role: Role, _kind: Kind) {
  return isActive(role);
}

export function canEdit(member: { role: Role; canEditItems?: boolean }, _kind?: Kind) {
  return member.role === "superuser" || Boolean(member.canEditItems);
}

export function canDeleteItem(member: { role: Role; canDeleteItems?: boolean }) {
  return member.role === "superuser" || Boolean(member.canDeleteItems);
}

export function canAssign(role: Role) {
  return isActive(role);
}

export function canComment(role: Role) {
  return isActive(role);
}

export function canLink(role: Role) {
  return isActive(role);
}

export function canLogTime(role: Role) {
  return isActive(role);
}

export function canRecordResult(role: Role) {
  return isActive(role);
}

export function canAssignRole(actor: Role, from: Role, to: Role) {
  if (actor === "superuser") return true;
  if (actor !== "admin") return false;
  if (from === "superuser" || to === "superuser" || from === "admin" || to === "admin") return false;
  return true;
}

export function parseOrThrow<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new WorkError(400, parsed.error.issues[0]?.message ?? "Check that and try again");
  return parsed.data;
}

const optionalNum = z.preprocess((value) => {
  if (value == null || value === "") return undefined;
  return typeof value === "number" ? value : Number(value);
}, z.number().int().positive().optional());

export const createItemSchema = z.object({
  project: z.string().trim().max(80).default(""),
  kind: z.enum(kindIds).default("bug"),
  title: z.string().trim().min(3, "Title is too short").max(140),
  body: z.string().trim().max(20000).default(""),
  state: stateSchema.default("new"),
  priority: z.enum(priorityIds).default("medium"),
  severity: z.enum(severityIds).default("major"),
  area: z.string().trim().max(40).default(""),
  externalRef: z.string().trim().max(80).default(""),
  steps: z.string().trim().max(4000).default(""),
  expected: z.string().trim().max(2000).default(""),
  assigneeId: z.string().trim().max(80).default(""),
  roleIds: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  parentNum: optionalNum,
});

export const patchItemSchema = z
  .object({
    title: z.string().trim().min(3).max(140).optional(),
    body: z.string().trim().max(20000).optional(),
    kind: z.enum(kindIds).optional(),
    state: stateSchema.optional(),
    priority: z.enum(priorityIds).optional(),
    tier: z.enum(["", "pr0", "pr1", "pr2", "pr3"]).optional(),
    severity: z.enum(severityIds).optional(),
    area: z.string().trim().max(40).optional(),
    steps: z.string().trim().max(4000).optional(),
    expected: z.string().trim().max(2000).optional(),
    assigneeId: z.string().trim().max(80).optional(),
    slot: z.string().trim().min(1).max(40).optional(),
    unassign: z.boolean().optional(),
    roleIds: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
    project: z.string().trim().min(2).max(12).optional(),
    tags: z.array(z.string().trim().min(1).max(24)).max(12).optional(),
    info: z
      .object({
        businessValue: z.string().trim().max(120).optional(),
        startDate: z.string().trim().max(10).optional(),
        completionDate: z.string().trim().max(10).optional(),
        plannedStart: z.string().trim().max(10).optional(),
        plannedEnd: z.string().trim().max(10).optional(),
        productVersion: z.string().trim().max(40).optional(),
        creatorId: z.string().trim().max(80).optional(),
        fields: z
          .array(
            z.object({
              id: z.string().trim().min(1).max(40),
              name: z.string().trim().min(1).max(40),
              value: z.string().trim().max(200),
            }),
          )
          .max(20)
          .optional(),
      })
      .optional(),
  })
  .refine((value) => Object.values(value).some((entry) => entry !== undefined), { message: "Nothing to update" });

export const projectStatesSchema = z.object({
  projectId: z.string().trim().min(1),
  states: z.array(z.enum(stateIds)).min(1).max(STATES.length),
});

export const createProjectSchema = z.object({
  code: z
    .string()
    .trim()
    .max(12)
    .optional()
    .default("")
    .transform((value) => value.toUpperCase()),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(200).default(""),
  icon: z.enum(PROJECT_ICONS).default("folder"),
  visibility: z.enum(["team", "locked", "hidden"]).default("locked"),
});

export const renameProjectSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(2).max(60),
  icon: z.enum(PROJECT_ICONS).optional(),
});

export const nodeSchema = z.object({
  projectId: z.string().trim().min(1),
  parentId: z.string().trim().default(""),
  kind: z.enum(NODE_KINDS),
  name: z.string().trim().min(2).max(60),
  entity: z.string().trim().max(40).default(""),
  stateFilter: z.string().trim().max(40).default(""),
});

export const renameNodeSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(2).max(60),
});

export const copyNodeSchema = z.object({
  id: z.string().trim().min(1),
  projectId: z.string().trim().min(1),
});

export const moveNodeSchema = z.object({
  id: z.string().trim().min(1),
  projectId: z.string().trim().min(1),
  parentId: z.string().trim().default(""),
});

export const projectAccessSchema = z.object({
  projectId: z.string().trim().min(1),
  grants: z.array(z.object({
    userId: z.string().trim().min(1),
    access: z.enum(["read", "write"]),
  })).max(200),
  visibility: z.enum(["team", "locked", "hidden"]),
});

export const ownerSchema = z.object({
  projectId: z.string().trim().min(1),
  ownerId: z.string().trim().min(1),
});

export const tableSchema = z.object({
  projectId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(60),
  icon: z.enum(PROJECT_ICONS).default("list"),
});

export const renameTableSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(2).max(60),
  icon: z.enum(PROJECT_ICONS).optional(),
});

export const statusSchema = z.object({
  tableId: z.string().trim().min(1),
  name: z.string().trim().min(1).max(40),
});

export const renameStatusSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1).max(40),
});

export const rowSchema = z.object({
  tableId: z.string().trim().min(1),
  title: z.string().trim().min(1).max(140),
  detail: z.string().trim().max(2000).default(""),
  statusId: z.string().trim().optional(),
  ownerId: z.string().trim().max(80).default(""),
});

export const moveRowSchema = z.object({
  rowId: z.string().trim().min(1),
  statusId: z.string().trim().min(1),
});

export const assignRowSchema = z.object({
  rowId: z.string().trim().min(1),
  ownerId: z.string().trim().max(80).default(""),
});

export const linkSchema = z.object({
  from: z.string().trim().min(1),
  to: z.string().trim().min(1),
  relation: z.enum(relationIds),
});

export const resultSchema = z.object({
  runId: z.string().trim().min(1),
  caseId: z.string().trim().min(1),
  result: z.enum(resultIds),
  note: z.string().trim().max(500).default(""),
});

export const stepSchema = z.object({
  caseId: z.string().trim().min(1),
  action: z.string().trim().min(1).max(500),
  expected: z.string().trim().max(500).default(""),
});

export const patchStepSchema = z.object({
  id: z.string().trim().min(1),
  action: z.string().trim().min(1).max(500),
  expected: z.string().trim().max(500).default(""),
});

export const stepResultSchema = z.object({
  runId: z.string().trim().min(1),
  stepId: z.string().trim().min(1),
  result: z.enum(resultIds),
});

export const runSchema = z.object({
  planId: z.string().trim().min(1),
});

export const commentSchema = z.object({
  itemId: z.string().trim().min(1),
  body: z.string().trim().min(1).max(4000),
});

export const editCommentSchema = z.object({
  id: z.string().trim().min(1),
  body: z.string().trim().min(1).max(4000),
});

export const dropCommentSchema = z.object({
  id: z.string().trim().min(1),
});

export const timeSchema = z.object({
  itemId: z.string().trim().min(1),
  minutes: z.number().int().min(0).max(24 * 60),
  remainMinutes: z.number().int().min(0).max(100000).default(0),
  role: z.string().trim().min(1).max(40),
  note: z.string().trim().max(500).default(""),
  spentOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
});

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(32)
  .regex(/^[a-z][a-z0-9._-]*$/, "Use a short user name, starting with a letter");

export const memberSchema = z.object({
  name: z.string().trim().min(2).max(80),
  username: usernameSchema,
  password: z.string().min(8, "Password needs at least 8 characters").max(80),
  role: z.enum(roleIds),
});

export const accessSchema = z.object({
  userId: z.string().trim().min(1),
  disabled: z.boolean(),
});

export const ownPasswordSchema = z.object({
  password: z.string().min(8, "Password needs at least 8 characters").max(80),
  confirm: z.string().min(8).max(80),
});

export const passwordSchema = z.object({
  userId: z.string().trim().min(1),
  password: z.string().min(8, "Password needs at least 8 characters").max(80),
});

export const nameSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export const identitySchema = z.object({
  userId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(80),
  username: usernameSchema.optional(),
  notifyEmail: z.string().trim().max(120).optional(),
});

export const mailSchema = z.object({
  enabled: z.boolean(),
  fromName: z.string().trim().max(80),
  fromEmail: z.string().trim().max(120),
  host: z.string().trim().max(120),
  port: z.number().int().min(1).max(65535),
  username: z.string().trim().max(120),
  password: z.string().max(200).optional(),
  replyTo: z.string().trim().max(120).optional(),
  testTo: z.string().trim().max(120).optional(),
});

export const loginNameSchema = z.object({
  username: usernameSchema,
});

export const roleChangeSchema = z.object({
  userId: z.string().trim().min(1),
  role: z.enum(roleIds),
});

export const privilegeSchema = z.object({
  userId: z.string().trim().min(1),
  canPeople: z.boolean(),
  canApi: z.boolean(),
  canEditItems: z.boolean(),
  canDeleteItems: z.boolean(),
});

export const workRolesSchema = z.object({
  userId: z.string().trim().min(1),
  roleIds: z.array(z.string().trim().min(1).max(40)).max(20),
});

export const projectRolesSchema = z.object({
  projectId: z.string().trim().min(1),
  roleIds: z.array(z.string().trim().min(1).max(40)).max(20),
});

export const tokenSchema = z.object({
  label: z.string().trim().min(2).max(40),
  scope: z.enum(["read", "write"]),
  days: z.number().int().min(2, "At least 2 days").max(365, "No more than 1 year"),
});

export const lookupNameSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export const securitySchema = z.object({
  questions: z.array(z.object({
    question: z.string().trim().min(4).max(120),
    answer: z.string().trim().min(2).max(80),
  })).length(3),
});

export const recoverSchema = z.object({
  token: z.string().trim().min(10).max(80),
  answers: z.array(z.string().trim().min(1).max(80)).length(3),
  password: z.string().min(8, "Password needs at least 8 characters").max(80),
  confirm: z.string().min(8).max(80),
});

export type CreateItemInput = z.infer<typeof createItemSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type PatchItemInput = z.infer<typeof patchItemSchema>;
