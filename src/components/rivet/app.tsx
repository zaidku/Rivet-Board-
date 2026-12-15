import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Columns3, List as ListIcon, Settings } from "lucide-react";
import { signOut, authClient } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { ApiPanel } from "@/components/rivet/api-panel";
import { Board, EntityMark, GroupedList, List, RELATION_GROUPS } from "@/components/rivet/board";
import { SystemCheck } from "@/components/rivet/check";
import { DescriptionEditor } from "@/components/rivet/description";
import { pushFile } from "@/lib/work/upload-client";
import { DeclineReason, Detail } from "@/components/rivet/detail";
import { JiraTable } from "@/components/rivet/jira";
import { Dashboard, Denied, FolderHome, Report } from "@/components/rivet/insight";
import { UserGuide } from "@/components/rivet/guide";
import { Docs } from "@/components/rivet/docs";
import type { CourseBoard, GuideCard } from "@/lib/work/guide";
import { LoginScreen } from "@/components/rivet/login";
import { Notices } from "@/components/rivet/notices";
import { Workflows } from "@/components/rivet/workflows";
import { Messages } from "@/components/rivet/messages";
import { People } from "@/components/rivet/people";
import { Profile, SettingsPage } from "@/components/rivet/profile";
import { FileStorage, Mailbox } from "@/components/rivet/mailbox";
import { Spaces } from "@/components/rivet/spaces";
import { applyTheme, readTheme } from "@/lib/theme";
import { Sidebar } from "@/components/rivet/sidebar";
import { Tests } from "@/components/rivet/tests";
import { Button, Field, TextArea, fieldClass } from "@/components/ui";
import {
  changeComment,
  changeItem,
  changeRole,
  dropAssignRole,
  dropLink,
  fileAssignRole,
  renameAssignRole,
  fileItem,
  fileLink,
  fileNode,
  copyView,
  fileProject,
  fileRow,
  fileSpace,
  fileStatus,
  fileTeam,
  archiveProject,
  assignTableRow,
  openTableRow,
  fileTable,
  issueToken,
  inviteMember,
  loadBoard,
  markResult,
  markStep,
  moveTableRow,
  openItem,
  placeNode,
  openSpace,
  claimSpace,
  renameSpaceName,
  saveSpace,
  archiveSpace,
  removeSpace,
  postComment,
  postTime,
  readNotice,
  readAllNotices,
  removeComment,
  removeItem,
  removeUser,
  removeNode,
  revokeApiToken,
  savePrivilege,
  saveWorkRoles,
  saveProjectRoles,
  saveAvatar,
  removeTableRow,
  renameMe,
  saveIdentity,
  renameNodeName,
  renameProjectName,
  renameStatusName,
  renameTableName,
  resetPassword,
  remindPassword,
  loadGuide,
  loadCourses,
  saveGuideCard,
  dropGuideCard,
  addGuidePicture,
  dropGuidePicture,
  markGuideTopic,
  saveGuideText,
  sendCourse,
  takeCourseBack,
  publishGuideCard,
  changeOwnPassword,
  changeStep,
  dropStep,
  dropShot,
  prepareTicketFile,
  openTicketFile,
  dropTicketFile,
  saveStep,
  saveProjectAccess,
  saveProjectOwner,
  saveFlow,
  saveShot,
  setAccess,
  setGrant,
  setTeam,
  startRun,
} from "@/lib/work/fns";
import {
  KINDS,
  ROLES,
  canCreate,
  canManageProjects,
  canManageUsers,
  canSeeApi,
  canSeePeople,
  flowOf,
  labelOf,
  passwordIssue,
  STATES,
  type Board as BoardData,
  type Comment,
  type Item,
  type Kind,
  type LinkRow,
  type PatchItemInput,
  type Priority,
  type ProjectIcon,
  type Role,
  type Severity,
  type Shot,
  type TicketFile,
  type StateId,
  type TestResult,
  type TestStep,
  type TimeEntry,
  type WorkEvent,
} from "@/lib/work/model";
import { ActivityFeed } from "@/components/rivet/activity";
import { cn } from "@/lib/utils";

type View = "boards" | "bugs" | "inbox" | "mine" | "board" | "list" | "tests" | "people" | "api" | "spaces" | "jira" | "recent" | "alerts" | "activity" | "dashboard" | "report" | "denied" | "folder" | "saved";

const VIEWS: View[] = ["boards", "bugs", "inbox", "mine", "board", "list", "tests", "people", "api", "spaces", "jira", "recent", "alerts", "activity", "dashboard", "report", "denied", "folder", "saved"];

type Place = { view: View; project: string; nodeId: string | null; tableId: string | null };

function asPlace(value: unknown): Place | null {
  if (!value || typeof value !== "object") return null;
  const row = value as { view?: string; project?: string; nodeId?: string | null; tableId?: string | null };
  if (!row.view || !VIEWS.includes(row.view as View)) return null;
  return {
    view: row.view as View,
    project: row.project || "all",
    nodeId: row.nodeId || null,
    tableId: row.tableId || null,
  };
}

function readPlace(search: string): Place | null {
  const params = new URLSearchParams(search);
  return asPlace({ view: params.get("v") ?? "", project: params.get("p") ?? "all", nodeId: params.get("n"), tableId: params.get("t") });
}

function storedPlace(): Place | null {
  try {
    return asPlace(JSON.parse(window.localStorage.getItem("rivet-place") ?? "null"));
  } catch {
    return null;
  }
}

function placeQuery(place: Place) {
  const params = new URLSearchParams();
  params.set("v", place.view);
  if (place.project && place.project !== "all") params.set("p", place.project);
  if (place.nodeId) params.set("n", place.nodeId);
  if (place.tableId) params.set("t", place.tableId);
  return `?${params.toString()}`;
}

function relatedRows(items: Item[], all: Item[], links: LinkRow[], on: boolean) {
  if (!on) return items;
  const seen = new Set(items.map((item) => item.id));
  const extra: Item[] = [];
  for (const link of links) {
    const otherId = seen.has(link.fromId) ? link.toId : seen.has(link.toId) ? link.fromId : "";
    if (!otherId || seen.has(otherId)) continue;
    const other = all.find((item) => item.id === otherId);
    if (!other) continue;
    seen.add(other.id);
    extra.push(other);
  }
  return [...items, ...extra];
}

type ViewPrefs = {
  layouts?: Record<string, "board" | "list">;
  hideEmpty?: boolean;
  relations?: boolean;
  relationTypes?: string[];
  lanes?: Record<string, StateId[]>;
  jira?: "columns" | "grid";
  kind?: string;
  tag?: string;
};

function viewPrefsKey(userId: string) {
  return `rivet-view:${userId}`;
}

function readViewPrefs(userId: string): ViewPrefs {
  try {
    const saved = window.localStorage.getItem(viewPrefsKey(userId));
    if (saved) return JSON.parse(saved) as ViewPrefs;
    const layouts = JSON.parse(window.localStorage.getItem("rivet-layouts") ?? "{}") as Record<string, "board" | "list">;
    const picked = window.localStorage.getItem("rivet-relation-types");
    return {
      layouts,
      hideEmpty: window.localStorage.getItem("rivet-empty-lanes") === "hidden",
      relations: window.localStorage.getItem("rivet-relations") === "show",
      relationTypes: picked ? (JSON.parse(picked) as string[]) : undefined,
    };
  } catch {
    return {};
  }
}

export function RivetApp({ entityKey = null }: { entityKey?: string | null }) {
  const { user, isPending } = useCurrentUserState();
  if (isPending) return <div className="min-h-dvh bg-bg" />;
  if (!user) return <LoginScreen />;
  return <BoardApp entityKey={entityKey ?? null} />;
}

function BoardApp({ entityKey }: { entityKey: string | null }) {
  const [board, setBoard] = useState<BoardData | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [view, setView] = useState<View>("boards");
  const [caseBoard, setCaseBoard] = useState(false);
  const [face, setFace] = useState<"board" | "docs" | "guide">("board");
  const [project, setProject] = useState("all");
  const [kind, setKind] = useState<"all" | Kind>("all");
  const [tag, setTag] = useState("all");
  const [accountOpen, setAccountOpen] = useState(false);
  const [nameOpen, setNameOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [userPage, setUserPage] = useState<"" | "account" | "settings">("");
  const [settingsSection, setSettingsSection] = useState<"experience" | "people" | "configurations" | "workflows" | "spaces" | "guide">("experience");
  const [profileId, setProfileId] = useState<string | null>(null);
  const [declineId, setDeclineId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [events, setEvents] = useState<WorkEvent[]>([]);
  const [results, setResults] = useState<TestResult[]>([]);
  const [caseSteps, setCaseSteps] = useState<TestStep[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [time, setTime] = useState<TimeEntry[]>([]);
  const [shots, setShots] = useState<Shot[]>([]);
  const [files, setFiles] = useState<TicketFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [guideCards, setGuideCards] = useState<GuideCard[]>([]);
  const [courses, setCourses] = useState<CourseBoard>({ people: [], rows: [] });
  const [composing, setComposing] = useState(false);
  const [checking, setChecking] = useState(false);
  const [chatWith, setChatWith] = useState("");
  const [composeAssignee, setComposeAssignee] = useState("");
  const [tableId, setTableId] = useState<string | null>(null);
  const [nodeId, setNodeId] = useState<string | null>(null);
  const [jiraMode, setJiraMode] = useState<"columns" | "grid">("columns");
  const [navQuery, setNavQuery] = useState("");
  const [ticketQuery, setTicketQuery] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const [setupOpen, setSetupOpen] = useState(false);
  const [layouts, setLayouts] = useState<Record<string, "board" | "list">>({});
  const [hideEmpty, setHideEmpty] = useState(false);
  const [showRelations, setShowRelations] = useState(false);
  const [relationOn, setRelationOn] = useState<string[]>(RELATION_GROUPS.map((group) => group.id));
  const [laneStates, setLaneStates] = useState<Record<string, StateId[]>>({});
  const booted = useRef<string | null>(null);
  const showRef = useRef<(id: string) => void>(() => undefined);
  const showToken = useRef(0);
  const openRef = useRef<string | null>(null);
  const busyRef = useRef(false);
  const boardTick = useRef(0);
  const placeRef = useRef<Place>({ view: "boards", project: "all", nodeId: null, tableId: null });
  const popping = useRef(false);
  const historyMode = useRef<"replace" | "push">("replace");
  const [placeReady, setPlaceReady] = useState(false);
  const layoutKey = nodeId && (view === "saved" || view === "list" || view === "board" || view === "bugs" || view === "tests") ? `node:${nodeId}` : view;
  const layout = layouts[layoutKey] ?? (view === "saved" || view === "list" ? "list" : "board");
  const canSetup = ["board", "bugs", "mine", "inbox", "list", "saved", "jira"].includes(view) && userPage === "" && face === "board";
  placeRef.current = { view, project, nodeId, tableId };

  useLayoutEffect(() => {
    const place = readPlace(window.location.search) ?? storedPlace();
    if (place) {
      setView(place.view);
      setProject(place.project);
      setNodeId(place.nodeId);
      setTableId(place.tableId);
    }
    setPlaceReady(true);
  }, []);

  useEffect(() => {
    if (userPage !== "settings" || settingsSection !== "guide") return;
    void loadGuide().then((result) => {
      if (result.ok) setGuideCards(result.guide);
      else setError(result.error);
    });
    void loadCourses().then((result) => {
      if (result.ok) setCourses(result.courses);
    });
  }, [userPage, settingsSection]);

  useEffect(() => {
    if (view !== "people" && view !== "api" && view !== "spaces") return;
    setSettingsSection(view === "api" ? "configurations" : view);
    setUserPage("settings");
    setView("boards");
  }, [view]);

  useEffect(() => {
    if (!placeReady) return;
    const place = placeRef.current;
    window.localStorage.setItem("rivet-place", JSON.stringify(place));
    if (popping.current) {
      popping.current = false;
      return;
    }
    const keepEntity = historyMode.current === "replace" && window.location.pathname.startsWith("/entity/");
    const next = `${keepEntity ? window.location.pathname : "/"}${placeQuery(place)}`;
    const current = `${window.location.pathname}${window.location.search}`;
    if (current !== next) {
      const state = { place };
      if (historyMode.current === "push") window.history.pushState(state, "", next);
      else window.history.replaceState(state, "", next);
    }
    if (historyMode.current === "push" && openRef.current && !keepEntity) {
      setOpenId(null);
      openRef.current = null;
    }
    historyMode.current = "push";
  }, [placeReady, view, project, nodeId, tableId]);

  useEffect(() => {
    const userId = board?.me.userId;
    if (!userId) return;
    const prefs = readViewPrefs(userId);
    if (prefs.layouts) setLayouts(prefs.layouts);
    if (typeof prefs.hideEmpty === "boolean") setHideEmpty(prefs.hideEmpty);
    if (typeof prefs.relations === "boolean") setShowRelations(prefs.relations);
    if (prefs.relationTypes?.length) {
      setRelationOn(prefs.relationTypes.includes("children") || prefs.relationTypes.includes("parents") ? prefs.relationTypes : RELATION_GROUPS.map((group) => group.id));
    }
    if (prefs.lanes) setLaneStates(prefs.lanes);
    if (prefs.jira) setJiraMode(prefs.jira);
    if (prefs.kind && KINDS.some((item) => item.id === prefs.kind)) setKind(prefs.kind as Kind);
    if (prefs.kind === "all") setKind("all");
    if (prefs.tag) setTag(prefs.tag);
  }, [board?.me.userId]);

  function remember(patch: ViewPrefs) {
    const userId = board?.me.userId;
    if (!userId) return;
    const next = { ...readViewPrefs(userId), ...patch };
    window.localStorage.setItem(viewPrefsKey(userId), JSON.stringify(next));
  }

  function chooseLayout(next: "board" | "list") {
    const updated = { ...layouts, [layoutKey]: next };
    setLayouts(updated);
    remember({ layouts: updated });
  }

  async function refresh() {
    const result = await loadBoard();
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setBoard(result.board);
    setError("");
  }

  useEffect(() => {
    const saved = readTheme();
    applyTheme(saved.theme, saved.panel, saved.shape);
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const apply = () => setNarrow(media.matches);
    apply();
    media.addEventListener("change", apply);
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    void refresh();
  }, []);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useEffect(() => {
    const tick = () => {
      if (document.hidden || busyRef.current) return;
      const started = boardTick.current;
      void loadBoard().then((result) => {
        if (started !== boardTick.current) return;
        if (result.ok) setBoard(result.board);
      });
    };
    const timer = window.setInterval(tick, 8000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  const activeNode = board?.nodes.find((node) => node.id === nodeId) ?? null;
  const items = useMemo(() => {
    if (!board) return [];
    return board.items.filter((item) => {
      if (view === "inbox" && item.kind !== "bug") return false;
      if (view === "bugs" && item.kind !== "bug") return false;
      if (view === "mine" && item.assigneeId !== board.me.userId && item.reviewerId !== board.me.userId && item.developerId !== board.me.userId && item.qaId !== board.me.userId && !(item.assignments ?? []).some((row) => row.userId === board.me.userId)) return false;
      if (view !== "mine" && view !== "inbox" && project !== "all" && item.projectId !== project) return false;
      if (view === "saved" && activeNode) {
        if (item.projectId !== activeNode.projectId) return false;
        if (activeNode.entity && item.kind !== activeNode.entity) return false;
        if (activeNode.stateFilter && item.state !== activeNode.stateFilter) return false;
      }
      if ((view === "board" || view === "list") && activeNode?.entity && item.kind !== activeNode.entity) return false;
      if ((view === "board" || view === "list") && activeNode?.stateFilter && item.state !== activeNode.stateFilter) return false;
      if (view !== "bugs" && view !== "inbox" && view !== "saved" && view !== "tests" && kind !== "all" && item.kind !== kind) return false;
      if (tag !== "all" && !(item.tags ?? []).includes(tag)) return false;
      if (view === "board" && board.rows.some((row) => row.itemId === item.id)) return false;
      const q = ticketQuery.trim().toLowerCase();
      if (q && !`${item.num} ${item.title} ${item.body ?? ""} ${item.area ?? ""} ${item.assigneeName ?? ""} ${(item.tags ?? []).join(" ")}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [board, project, kind, view, tag, activeNode, ticketQuery]);

  const selected = board?.items.find((item) => item.id === openId) ?? null;
  const activeProject = board?.projects.find((item) => item.id === project) ?? null;
  const activeTable = board?.tables.find((table) => table.id === tableId) ?? null;

  async function show(id: string) {
    const token = ++showToken.current;
    const known = board?.items.find((item) => item.id === id || String(item.num) === id);
    const target = known?.id ?? id;
    if (openRef.current !== target) {
      setEvents([]);
      setResults([]);
      setCaseSteps([]);
      setComments([]);
      setTime([]);
      setShots([]);
      setFiles([]);
    }
    openRef.current = target;
    setOpenId(target);
    setRecent((prev) => [target, ...prev.filter((item) => item !== target)].slice(0, 12));
    const result = await openItem({ data: { id: target } });
    if (token !== showToken.current) return;
    if (result.ok) {
      setOpenId(result.item.id);
      openRef.current = result.item.id;
      setEvents(result.events);
      setResults(result.results);
      setCaseSteps(result.steps);
      setComments(result.comments);
      setTime(result.time);
      setShots(result.shots);
      setFiles(result.files ?? []);
      const next = `${entityPath(result.item.id)}${placeQuery(placeRef.current)}`;
      if (`${window.location.pathname}${window.location.search}` !== next) window.history.pushState({ entity: result.item.id, place: placeRef.current }, "", next);
    } else {
      setError(result.error);
      closeItem();
    }
  }

  function closeItem() {
    setOpenId(null);
    openRef.current = null;
    const next = `/${placeQuery(placeRef.current)}`;
    if (`${window.location.pathname}${window.location.search}` !== next) window.history.pushState({ place: placeRef.current }, "", next);
  }

  showRef.current = (id: string) => {
    void show(id);
  };

  useEffect(() => {
    if (!board || !entityKey || booted.current === entityKey) return;
    booted.current = entityKey;
    const found = board.items.find((item) => item.id === entityKey || String(item.num) === entityKey);
    void show(found?.id ?? entityKey);
  }, [board, entityKey]);

  useEffect(() => {
    if (!board || booted.current) return;
    const hash = /^#(\d+)$/.exec(window.location.hash);
    if (!hash) return;
    booted.current = hash[1];
    const found = board.items.find((item) => item.num === Number(hash[1]));
    void show(found?.id ?? hash[1]);
  }, [board]);

  useEffect(() => {
    function onPop() {
      popping.current = true;
      window.setTimeout(() => {
        popping.current = false;
      }, 0);
      const place = readPlace(window.location.search) ?? { view: "boards" as const, project: "all", nodeId: null, tableId: null };
      setView(place.view);
      setProject(place.project);
      setNodeId(place.nodeId);
      setTableId(place.tableId);
      const key = entityKeyFromPath(window.location.pathname);
      if (!key) {
        setOpenId(null);
        openRef.current = null;
        return;
      }
      showRef.current(key);
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  async function reloadOpen() {
    if (!openId) return;
    const result = await openItem({ data: { id: openId } });
    if (!result.ok) return;
    setEvents(result.events);
    setComments(result.comments);
  }

  async function patch(id: string, next: PatchItemInput) {
    setBusy(true);
    const result = await changeItem({ data: { id, patch: next } });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setBoard(result.board);
    setEvents(result.events);
    setResults(result.results);
    setCaseSteps(result.steps);
    setComments(result.comments);
    setTime(result.time);
    setShots(result.shots);
    setError("");
  }

  if (error === "This account is disabled") {
    return (
      <main className="grid min-h-dvh place-items-center bg-bg px-4 text-fg">
        <div className="max-w-sm text-center">
          <h1 className="text-xl font-semibold">Login disabled</h1>
          <p className="mt-2 text-sm text-muted">The super user turned this account off.</p>
          <Button
            className="mt-4"
            variant="primary"
            onClick={() => {
              void signOut().then(() => window.location.assign("/"));
            }}
          >
            Sign out
          </Button>
        </div>
      </main>
    );
  }

  if (board?.me.mustChangePassword) {
    return (
      <ForcePassword
        onSave={async (password, confirm) => {
          const result = await changeOwnPassword({ data: { password, confirm } });
          if (!result.ok) return result.error;
          setBoard(result.board);
          return "";
        }}
      />
    );
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-bg text-fg">
      {narrow && navOpen ? <button type="button" className="veil fixed inset-0 z-40 bg-black/40" aria-label="Close menu" onClick={() => setNavOpen(false)} /> : null}
      <div className={face === "docs" ? "hidden" : narrow ? `fixed inset-y-0 left-0 z-50 h-dvh transition-transform duration-200 ease-out ${navOpen ? "translate-x-0" : "pointer-events-none -translate-x-full"}` : "flex h-full shrink-0"}>
      <Sidebar
        drawer={narrow}
        projects={board?.projects ?? []}
        tables={board?.tables ?? []}
        nodes={board?.nodes ?? []}
        members={board?.members ?? []}
        grants={board?.grants ?? []}
        meId={board?.me.userId ?? ""}
        meRole={board?.me.role ?? "pending"}
        roles={board?.roles ?? []}
        items={board?.items ?? []}
        spaceName={board?.space.name ?? ""}
        platform={Boolean(board?.space.owner)}
        query={navQuery}
        onQuery={setNavQuery}
        view={view}
        projectId={project === "all" ? "" : project}
        tableId={tableId}
        nodeId={nodeId}
        noticeCount={board?.notices.filter((notice) => !notice.read).length ?? 0}
        canManage={board ? canManageProjects(board.me.role) : false}
        onArchiveProject={(id) => {
          void archiveProject({ data: { projectId: id, archived: true } }).then((result) => {
            if (!result.ok) setError(result.error);
            else setBoard(result.board);
          });
        }}
        onMyItems={() => {
          setUserPage("");
          setTableId(null);
          setNodeId(null);
          setProject("all");
          setView("mine");
          setNavOpen(false);
        }}
        onProjects={() => {
          setUserPage("");
          setTableId(null);
          setNodeId(null);
          setProject("all");
          setView("boards");
          setNavOpen(false);
        }}
        onBugs={() => {
          setUserPage("");
          setTableId(null);
          setNodeId(null);
          setView("inbox");
          setNavOpen(false);
        }}
        onRecent={() => {
          setUserPage("");
          setTableId(null);
          setNodeId(null);
          setView("recent");
          setNavOpen(false);
        }}
        onActivity={() => {
          setUserPage("");
          setTableId(null);
          setNodeId(null);
          setView("activity");
          setNavOpen(false);
        }}
        onAlerts={() => {
          setUserPage("");
          setTableId(null);
          setView("alerts");
          setNavOpen(false);
        }}
        onOpenProject={(id) => {
          setUserPage("");
          const found = board?.projects.find((item) => item.id === id);
          setProject(id);
          setTableId(null);
          setNodeId(null);
          setView(found?.locked ? "denied" : "board");
          setNavOpen(false);
        }}
        onProjectView={(id, next) => {
          setUserPage("");
          setProject(id);
          setTableId(null);
          setNodeId(null);
          setView(next);
          setNavOpen(false);
        }}
        onOpenTable={(projectId, id) => {
          setUserPage("");
          setProject(projectId);
          setTableId(id);
          setView("jira");
          setNavOpen(false);
        }}
        onOpenItem={(id) => {
          setNavOpen(false);
          void show(id);
        }}
        onRenameProject={(id, name, icon) => {
          void renameProjectName({ data: { id, name, icon } }).then((result) => {
            if (!result.ok) setError(result.error);
            else setBoard(result.board);
          });
        }}
        onRenameTable={(id, name) => {
          void renameTableName({ data: { id, name } }).then((result) => {
            if (!result.ok) setError(result.error);
            else setBoard(result.board);
          });
        }}
        onCreateProject={async (input) => {
          const result = await fileProject({ data: input });
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setBoard(result.board);
          setProject(result.project.id);
          setView("board");
          setError("");
          setNavOpen(false);
        }}
        onCreateTable={(projectId, name) => {
          void fileNode({ data: { projectId, parentId: "", kind: "table", name, entity: "", stateFilter: "" } }).then((result) => {
            if (!result.ok) setError(result.error);
            else {
              setBoard(result.board);
              setProject(projectId);
              setTableId(result.tableId || null);
              setNodeId(result.id);
              setView("jira");
              setNavOpen(false);
            }
          });
        }}
        onOpenNode={(node) => {
          setUserPage("");
          setProject(node.projectId);
          setNodeId(node.id);
          setTableId(node.tableId || null);
          if (node.kind === "table") setView("jira");
          else if (node.kind === "board") setView("board");
          else if (node.kind === "list") setView("list");
          else if (node.kind === "bugs") setView("bugs");
          else if (node.kind === "tests") setView("tests");
          else if (node.kind === "view") setView("saved");
          else if (node.kind === "dashboard") setView("dashboard");
          else if (node.kind === "report") setView("report");
          else setView("folder");
          setNavOpen(false);
        }}
        onCreateNode={async (input) => {
          const result = await fileNode({ data: input });
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setBoard(result.board);
          setError("");
          const node = result.board.nodes.find((item) => item.id === result.id);
          if (node) {
            setProject(node.projectId);
            setNodeId(node.id);
            setTableId(node.tableId || null);
            if (node.kind === "table") setView("jira");
            else if (node.kind === "board") setView("board");
            else if (node.kind === "list") setView("list");
            else if (node.kind === "bugs") setView("bugs");
            else if (node.kind === "tests") setView("tests");
            else if (node.kind === "view") setView("saved");
            else if (node.kind === "dashboard") setView("dashboard");
            else if (node.kind === "report") setView("report");
            else setView("folder");
          }
          setNavOpen(false);
        }}
        onRenameNode={(id, name) => {
          void renameNodeName({ data: { id, name } }).then((result) => {
            if (!result.ok) setError(result.error);
            else setBoard(result.board);
          });
        }}
        onDeleteNode={async (id) => {
          const result = await removeNode({ data: { id } });
          if (!result.ok) setError(result.error);
          else {
            if (nodeId === id) {
              setNodeId(null);
              setTableId(null);
              setView("board");
            }
            setBoard(result.board);
            setError("");
          }
        }}
        onCopyNode={async (id, projectId) => {
          const result = await copyView({ data: { id, projectId } });
          if (!result.ok) setError(result.error);
          else {
            setBoard(result.board);
            setError("");
          }
        }}
        onMoveNode={(id, projectId, parentId) => {
          void placeNode({ data: { id, projectId, parentId } }).then((result) => {
            if (!result.ok) setError(result.error);
            else {
              setBoard(result.board);
              setError("");
            }
          });
        }}
        onSaveAccess={async (projectId, grants, visibility) => {
          const result = await saveProjectAccess({ data: { projectId, grants, visibility } });
          if (!result.ok) setError(result.error);
          else {
            setBoard(result.board);
            setError("");
          }
        }}
        onSaveOwner={async (projectId, ownerId) => {
          const result = await saveProjectOwner({ data: { projectId, ownerId } });
          if (!result.ok) setError(result.error);
          else {
            setBoard(result.board);
            setError("");
          }
        }}
        onSaveProjectRoles={async (projectId, roleIds) => {
          const result = await saveProjectRoles({ data: { projectId, roleIds } });
          if (!result.ok) setError(result.error);
          else {
            setBoard(result.board);
            setError("");
          }
        }}
        onAdd={board && KINDS.some((item) => canCreate(board.me.role, item.id)) ? () => { setNavOpen(false); setComposing(true); } : undefined}
        onClose={() => setNavOpen(false)}
      />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className={cn("border-b border-line bg-elev px-2 py-2 md:px-4", face === "docs" && !userPage && "hidden")}>
          <div className="flex h-11 items-center gap-2">
            <button type="button" className="grid size-10 place-items-center border border-line md:hidden" aria-label="Open menu" onClick={() => setNavOpen(true)}>
              ☰
            </button>
            <div className="flex h-9 shrink-0 overflow-hidden border border-line text-sm">
              <button type="button" className={cn("px-3 font-semibold", face === "board" ? "bg-accent text-accent-fg" : "bg-elev")} onClick={() => setFace("board")}>Board</button>
              <button type="button" className={cn("border-l border-line px-3 font-semibold", face === "docs" ? "bg-accent text-accent-fg" : "bg-elev")} onClick={() => { setFace("docs"); setUserPage(""); setNavOpen(false); }}>Docs</button>
            </div>
            <h1 className="min-w-0 flex-1 truncate text-base font-semibold md:flex-none">
              {face === "docs"
                ? "Docs"
                : userPage === "account"
                ? "Account"
                : userPage === "settings"
                  ? "Settings"
                  : view === "boards"
                ? "Projects"
                : view === "mine"
                    ? "My items"
                    : view === "recent"
                      ? "My recent"
                      : view === "activity"
                        ? "Activity"
                      : view === "alerts"
                        ? "Notifications"
                        : activeNode
                          ? activeNode.name
                          : view === "bugs" || view === "inbox"
                            ? "Bugs"
                            : view === "jira"
                              ? (board?.tables.find((table) => table.id === tableId)?.name ?? "Table")
                              : activeProject
                                ? activeProject.name
                                : "All work"}
            </h1>
            <input
              className={cn("hidden h-9 min-w-0 flex-1 border border-line bg-inset px-3 text-sm md:max-w-xs", face === "docs" ? "md:hidden" : "md:block")}
              value={ticketQuery}
              placeholder="Filter tickets"
              aria-label="Filter tickets"
              onChange={(event) => setTicketQuery(event.target.value)}
            />
            <div className="relative ml-auto flex items-center gap-2">
            {board?.me.role === "superuser" ? (
              <button type="button" className="h-8 rounded-sm border border-line px-3 text-sm" onClick={() => setChecking(true)}>
                Total System Check
              </button>
            ) : null}
            {canSetup ? (
              <div className="relative">
                <button type="button" className="h-8 rounded-sm border border-line px-3 text-sm" aria-expanded={setupOpen} onClick={() => setSetupOpen((open) => !open)}>
                  Actions
                </button>
                {setupOpen ? (
                  <div className="absolute right-0 z-40 mt-1 max-h-[min(32rem,70dvh)] w-80 overflow-y-auto rounded-md border border-line bg-elev text-sm shadow-lg">
                    <p className="flex items-center gap-2 border-b border-line px-3 py-2 font-semibold"><Settings className="size-4" /> Set up view</p>
                    <p className="px-3 pt-2 text-xs text-muted">Only you see this. It does not change the view for anyone else.</p>
                    <div className="flex items-center justify-between px-3 py-2">
                      <span>View type</span>
                      {view === "jira" ? (
                        <div className="flex overflow-hidden rounded-sm border border-line">
                          <button type="button" className={`h-8 px-2 ${jiraMode === "columns" ? "bg-subtle" : ""}`} onClick={() => { setJiraMode("columns"); remember({ jira: "columns" }); }}>Board</button>
                          <button type="button" className={`h-8 border-l border-line px-2 ${jiraMode === "grid" ? "bg-subtle" : ""}`} onClick={() => { setJiraMode("grid"); remember({ jira: "grid" }); }}>Table</button>
                        </div>
                      ) : (
                        <div className="flex overflow-hidden rounded-sm border border-line">
                          <button type="button" className={`grid h-8 w-9 place-items-center ${layout === "board" ? "bg-subtle" : ""}`} aria-label="Board" title="Board" onClick={() => chooseLayout("board")}><Columns3 className="size-4" /></button>
                          <button type="button" className={`grid h-8 w-9 place-items-center border-l border-line ${layout === "list" ? "bg-subtle" : ""}`} aria-label="List" title="List" onClick={() => chooseLayout("list")}><ListIcon className="size-4" /></button>
                        </div>
                      )}
                    </div>
                    {view !== "jira" ? (
                      <>
                        <label className="block border-t border-line px-3 py-2">
                          Entity
                          <select
                            className="mt-1 h-8 w-full rounded-sm border border-line bg-elev px-2 text-sm"
                            aria-label="Entity"
                            value={view === "saved" && activeNode?.entity ? activeNode.entity : kind}
                            disabled={view === "saved"}
                            onChange={(event) => {
                              const next = event.target.value as "all" | Kind;
                              setKind(next);
                              remember({ kind: next });
                            }}
                          >
                            <option value="all">All entities</option>
                            {KINDS.filter((item) => item.id !== "test_case" && item.id !== "test_plan" && item.id !== "test_run").map((item) => (
                              <option key={item.id} value={item.id}>{item.label}</option>
                            ))}
                          </select>
                        </label>
                        <label className="block border-t border-line px-3 py-2">
                          Tag
                          <select
                            className="mt-1 h-8 w-full rounded-sm border border-line bg-elev px-2 text-sm"
                            aria-label="Tag"
                            value={tag}
                            onChange={(event) => {
                              setTag(event.target.value);
                              remember({ tag: event.target.value });
                            }}
                          >
                            <option value="all">All tags</option>
                            {[...new Set(board?.items.flatMap((item) => item.tags) ?? [])].sort().map((item) => (
                              <option key={item} value={item}>{item}</option>
                            ))}
                          </select>
                        </label>
                        <div className="border-t border-line px-3 py-2">
                          <p>Statuses</p>
                          <ul className="mt-1 max-h-40 space-y-1 overflow-auto">
                            {STATES.map((item) => {
                              const laneKey = project !== "all" ? project : view;
                              const saved = laneStates[laneKey];
                              const fallback = board?.projects.find((row) => row.id === project)?.states ?? [];
                              const shown = saved ?? (fallback.length ? fallback : STATES.map((state) => state.id));
                              return (
                                <li key={item.id}>
                                  <label className="flex items-center gap-2">
                                    <input
                                      type="checkbox"
                                      checked={shown.includes(item.id)}
                                      onChange={(event) => {
                                        const next = event.target.checked ? [...shown, item.id] : shown.filter((id) => id !== item.id);
                                        if (!next.length) return;
                                        const lanes = { ...laneStates, [laneKey]: next };
                                        setLaneStates(lanes);
                                        remember({ lanes });
                                      }}
                                    />
                                    {item.label}
                                  </label>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      </>
                    ) : null}
                    {view !== "jira" ? (
                    <div className="flex items-center justify-between border-t border-line px-3 py-2">
                      <span>Empty lanes</span>
                      <button
                        type="button"
                        className="h-7 rounded-sm border border-line px-2 text-xs"
                        onClick={() => {
                          const next = !hideEmpty;
                          setHideEmpty(next);
                          remember({ hideEmpty: next });
                        }}
                      >
                        {hideEmpty ? "Hidden" : "Visible"}
                      </button>
                    </div>
                    ) : null}
                    {view !== "jira" ? (
                    <div className="border-t border-line px-3 py-2">
                      <div className="flex items-center justify-between">
                        <span>Relations</span>
                        <button
                          type="button"
                          className="h-7 rounded-sm border border-line px-2 text-xs"
                          onClick={() => {
                            const next = !showRelations;
                            setShowRelations(next);
                            remember({ relations: next });
                          }}
                        >
                          {showRelations ? "Hide" : "Show"}
                        </button>
                      </div>
                      {showRelations ? (
                        <ul className="mt-2 space-y-1">
                          {RELATION_GROUPS.map((group) => (
                            <li key={group.id}>
                              <label className="flex items-center gap-2 text-sm">
                                <span className="text-xs" style={{ color: group.color }}>→</span>
                                <span className="flex-1">{group.label}</span>
                                <input
                                  type="checkbox"
                                  checked={relationOn.includes(group.id)}
                                  onChange={(event) => {
                                    const next = event.target.checked ? [...relationOn, group.id] : relationOn.filter((id) => id !== group.id);
                                    setRelationOn(next);
                                    remember({ relationTypes: next });
                                  }}
                                />
                              </label>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                    ) : null}
                    <button
                      type="button"
                      className="block h-9 w-full border-t border-line px-3 text-left hover:bg-subtle"
                      onClick={() => {
                        const header = "ID,Name,Entity,State,Priority,Assigned,Project";
                        const lines = items.map((item) => [item.num, item.title, item.kind, item.state, item.priority, item.assigneeName, item.projectCode].map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","));
                        const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv" });
                        const url = URL.createObjectURL(blob);
                        const link = document.createElement("a");
                        link.href = url;
                        link.download = "rivet.csv";
                        link.click();
                        URL.revokeObjectURL(url);
                        setSetupOpen(false);
                      }}
                    >
                      Export to CSV
                    </button>
                    <button
                      type="button"
                      className="block h-9 w-full border-t border-line px-3 text-left hover:bg-subtle"
                      onClick={() => {
                        void navigator.clipboard.writeText(window.location.href);
                        setSetupOpen(false);
                      }}
                    >
                      Copy link
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
            <button type="button" className="relative h-8 rounded-sm border border-line px-3 text-sm" onClick={() => setChatWith((current) => current || (board?.me.role === "superuser" ? board.members.find((member) => member.userId !== board.me.userId && !member.disabled && member.role !== "pending")?.userId : "") || "open")}>
              Messages
              {(board?.unread ?? []).reduce((sum, row) => sum + row.count, 0) > 0 ? (
                <span className="absolute -top-1.5 -right-1.5 grid min-w-4 place-items-center rounded-full bg-[#c43b3b] px-1 text-[10px] font-bold leading-4 text-white">
                  {(board?.unread ?? []).reduce((sum, row) => sum + row.count, 0)}
                </span>
              ) : null}
            </button>
            <button
              type="button"
              className="inline-flex min-h-11 items-center gap-2 px-2 text-sm font-semibold"
              aria-expanded={nameOpen}
              onClick={() => setNameOpen((value) => !value)}
            >
              {board?.me.avatar ? (
                <img src={board.me.avatar} alt="" className="size-8 rounded-full object-cover" />
              ) : (
                <span className="grid size-8 place-items-center rounded-full bg-subtle text-xs">{(board?.me.name || "A").slice(0, 1).toUpperCase()}</span>
              )}
              <span className="hidden max-w-32 truncate sm:inline">{board?.me.name || "Account"}</span>
            </button>
            {nameOpen ? (
              <>
                <button type="button" className="fixed inset-0 z-30 cursor-default" aria-label="Close menu" onClick={() => setNameOpen(false)} />
                <div className="absolute top-11 right-0 z-40 w-48 border border-line bg-elev py-1 shadow-md">
                  <button type="button" className="h-10 w-full px-3 text-left text-sm hover:bg-subtle" onClick={() => { setNameOpen(false); setUserPage("account"); setProfileId(null); }}>Account</button>
                  <button type="button" className="h-10 w-full px-3 text-left text-sm hover:bg-subtle" onClick={() => { setNameOpen(false); setSettingsSection("experience"); setUserPage("settings"); setProfileId(null); }}>Settings</button>
                  <button type="button" className="h-10 w-full px-3 text-left text-sm hover:bg-subtle" onClick={() => { setNameOpen(false); setSettingsSection("guide"); setUserPage("settings"); setProfileId(null); setFace("board"); }}>User Guide</button>
                  <button type="button" className="h-10 w-full px-3 text-left text-sm hover:bg-subtle" onClick={() => { setNameOpen(false); void signOut(); }}>Sign out</button>
                </div>
              </>
            ) : null}
            </div>
          </div>
          <input
            className={cn("mt-2 h-9 w-full border border-line bg-inset px-3 text-sm md:hidden", face === "docs" && "hidden")}
            value={ticketQuery}
            placeholder="Filter tickets"
            aria-label="Filter tickets on this phone"
            onChange={(event) => setTicketQuery(event.target.value)}
          />
        </header>
        <main className={face === "docs" && !userPage ? "min-h-0 flex-1 overflow-hidden" : "min-h-0 flex-1 overflow-auto px-3 py-3 md:px-4 md:py-4"}>
          {face === "docs" && board && !userPage ? (
            <Docs
              name={board.me.name}
              avatar={board.me.avatar}
              canArrange={board.me.role === "superuser"}
              onError={setError}
              onBoard={() => setFace("board")}
              onAccount={() => setUserPage("account")}
              onSettings={() => { setSettingsSection("experience"); setUserPage("settings"); }}
              onSignOut={() => { void signOut(); }}
            />
          ) : (
          <>
          {error ? (
            <p role="alert" className="mb-3 rounded-sm border border-line bg-elev px-3 py-3 text-sm text-bad">
              {error}
            </p>
          ) : null}
          {saved ? (
            <p role="status" className="mb-3 rounded-sm border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-3 text-sm text-[#166534]">
              {saved}
            </p>
          ) : null}
          {!board ? (
            <div className="h-80 rounded-sm border border-line bg-elev" aria-hidden />
          ) : userPage && board ? (
            userPage === "settings" ? (
              <SettingsPage
                onBack={() => setUserPage("")}
                onInstall={() => setInstallOpen(true)}
                roles={board.roles}
                manage={board.me.role === "superuser"}
                guide={
                  <UserGuide
                    cards={guideCards}
                    courses={courses}
                    teams={board.teams}
                    manage={board.me.role === "superuser"}
                    busy={busy}
                    onSave={async (input) => {
                      setBusy(true);
                      const result = await saveGuideCard({ data: input });
                      setBusy(false);
                      if (!result.ok) {
                        setError(result.error);
                        throw new Error(result.error);
                      }
                      setGuideCards(result.guide);
                      const coursesNext = await loadCourses();
                      if (coursesNext.ok) setCourses(coursesNext.courses);
                      setError("");
                    }}
                    onPublish={async (id) => {
                      setBusy(true);
                      const result = await publishGuideCard({ data: { id } });
                      setBusy(false);
                      if (!result.ok) {
                        setError(result.error);
                        throw new Error(result.error);
                      }
                      setGuideCards(result.guide);
                      const coursesNext = await loadCourses();
                      if (coursesNext.ok) setCourses(coursesNext.courses);
                      setError("");
                    }}
                    onDelete={async (id) => {
                      setBusy(true);
                      const result = await dropGuideCard({ data: { id } });
                      setBusy(false);
                      if (!result.ok) setError(result.error);
                      else {
                        setGuideCards(result.guide);
                        setError("");
                      }
                    }}
                    onImage={async (topicId, dataUrl) => {
                      setBusy(true);
                      const result = await addGuidePicture({ data: { topicId, dataUrl } });
                      setBusy(false);
                      if (!result.ok) setError(result.error);
                      else {
                        setGuideCards(result.guide);
                        setError("");
                      }
                    }}
                    onDropImage={async (id) => {
                      setBusy(true);
                      const result = await dropGuidePicture({ data: { id } });
                      setBusy(false);
                      if (!result.ok) setError(result.error);
                      else {
                        setGuideCards(result.guide);
                        setError("");
                      }
                    }}
                    onText={async (topicId, body) => {
                      setBusy(true);
                      const result = await saveGuideText({ data: { topicId, body } });
                      setBusy(false);
                      if (!result.ok) {
                        setError(result.error);
                        throw new Error(result.error);
                      }
                      setGuideCards(result.guide);
                      setError("");
                    }}
                    onMark={async (topicId, status) => {
                      const result = await markGuideTopic({ data: { topicId, status } });
                      if (!result.ok) setError(result.error);
                      else {
                        setGuideCards(result.guide);
                        const next = await loadCourses();
                        if (next.ok) setCourses(next.courses);
                      }
                    }}
                    onSend={async (cardId, userIds) => {
                      setBusy(true);
                      const result = await sendCourse({ data: { cardId, userIds } });
                      setBusy(false);
                      if (!result.ok) {
                        setError(result.error);
                        throw new Error(result.error);
                      }
                      setCourses(result.courses);
                      const next = await loadGuide();
                      if (next.ok) setGuideCards(next.guide);
                      setError("");
                    }}
                    onTakeBack={async (cardId, userId) => {
                      const result = await takeCourseBack({ data: { cardId, userId } });
                      if (!result.ok) setError(result.error);
                      else {
                        setCourses(result.courses);
                        const next = await loadGuide();
                        if (next.ok) setGuideCards(next.guide);
                        setError("");
                      }
                    }}
                    onLeave={() => setUserPage("")}
                  />
                }
                onAddRole={async (name) => {
                  const result = await fileAssignRole({ data: { name } });
                  if (!result.ok) return result.error;
                  setBoard(result.board);
                  return "";
                }}
                onRenameRole={async (id, name) => {
                  const result = await renameAssignRole({ data: { id, name } });
                  if (!result.ok) return result.error;
                  setBoard(result.board);
                  return "";
                }}
                onRemoveRole={async (id) => {
                  const result = await dropAssignRole({ data: { id } });
                  if (!result.ok) return result.error;
                  setBoard(result.board);
                  return "";
                }}
                section={settingsSection}
                onSection={setSettingsSection}
                people={canSeePeople(board.me) ? (
                <People
                  members={board.members}
                  me={board.me}
                  teams={board.teams}
                  roles={board.roles}
                  busy={busy}
                  note={saved}
                  onRole={(userId, role) => {
                    setBusy(true);
                    setSaved("");
                    void changeRole({ data: { userId, role } }).then((result) => {
                      setBusy(false);
                      if (!result.ok) setError(result.error);
                      else {
                        setBoard(result.board);
                        setError("");
                        const person = board.members.find((member) => member.userId === userId);
                        setSaved(`Role updated for ${person?.name || "that person"}. They were emailed. If they did not make this change, the email tells them to contact administration.`);
                      }
                    });
                  }}
                  onPassword={async (userId, password) => {
                  setBusy(true);
                  setSaved("");
                  const result = await resetPassword({ data: { userId, password } });
                  setBusy(false);
                  if (!result.ok) {
                    setError(result.error);
                    throw new Error(result.error);
                  }
                  setError("");
                  const person = board.members.find((member) => member.userId === userId);
                  setSaved(`Password updated for ${person?.name || "that person"}. They were emailed. If they did not make this change, the email tells them to contact administration.`);
                }}
                onRemind={(userId) => {
                  setBusy(true);
                  setSaved("");
                  void remindPassword({ data: { userId } }).then((result) => {
                    setBusy(false);
                    if (!result.ok) setError(result.error);
                    else {
                      setBoard(result.board);
                      setError("");
                      const person = board.members.find((member) => member.userId === userId);
                      setSaved(`Reminder sent to ${person?.name || "that person"}.`);
                    }
                  });
                }}
                onAccess={(userId, disabled) => {
                  setBusy(true);
                  setSaved("");
                  void setAccess({ data: { userId, disabled } }).then((result) => {
                    setBusy(false);
                    if (!result.ok) setError(result.error);
                    else {
                      setBoard(result.board);
                      setError("");
                      const person = board.members.find((member) => member.userId === userId);
                      setSaved(`${person?.name || "That person"} is ${disabled ? "disabled" : "enabled"}. They were emailed.`);
                    }
                  });
                }}
                onInvite={async (input) => {
                    setBusy(true);
                    const result = await inviteMember({ data: input });
                    setBusy(false);
                    if (!result.ok) {
                      setError(result.error);
                      throw new Error(result.error);
                    }
                    setBoard(result.board);
                    setError("");
                    setSaved(`${input.name.trim()} was added. They sign in with the user name and password you set.`);
                  }}
                  onPrivilege={(userId, canPeople, canApi, canEditItems, canDeleteItems) => {
                    setBusy(true);
                    setSaved("");
                    void savePrivilege({ data: { userId, canPeople, canApi, canEditItems, canDeleteItems } }).then((result) => {
                      setBusy(false);
                      if (!result.ok) setError(result.error);
                      else {
                        setBoard(result.board);
                        setError("");
                        const person = board.members.find((member) => member.userId === userId);
                        setSaved(`Permissions updated for ${person?.name || "that person"}. They were emailed.`);
                      }
                    });
                  }}
                  onWorkRoles={(userId, roleIds) => {
                    setBusy(true);
                    setSaved("");
                    void saveWorkRoles({ data: { userId, roleIds } }).then((result) => {
                      setBusy(false);
                      if (!result.ok) setError(result.error);
                      else {
                        setBoard(result.board);
                        setError("");
                        const person = board.members.find((member) => member.userId === userId);
                        setSaved(`Work access updated for ${person?.name || "that person"}. They were emailed.`);
                      }
                    });
                  }}
                  onOpen={(userId) => setProfileId(userId)}
                  onMessage={(userId) => { setUserPage(""); setChatWith(userId); }}
                  onCreateTeam={async (name) => {
                    setBusy(true);
                    const result = await fileTeam({ data: { name } });
                    setBusy(false);
                    if (!result.ok) setError(result.error);
                    else {
                      setBoard(result.board);
                      setError("");
                    }
                  }}
                />
                ) : undefined}
                api={canSeeApi(board.me) ? (
                <ApiPanel
                  tokens={board.tokens}
                  onCreate={async (input) => {
                    const result = await issueToken({ data: input });
                    if (!result.ok) {
                      setError(result.error);
                      return "";
                    }
                    setBoard(result.board);
                    setError("");
                    return result.token;
                  }}
                  onRevoke={async (token) => {
                    const result = await revokeApiToken({ data: { token } });
                    if (!result.ok) setError(result.error);
                    else setBoard(result.board);
                  }}
                />
                ) : undefined}
                mail={board.me.role === "superuser" ? <><Mailbox /><FileStorage /></> : undefined}
                workflows={canManageProjects(board.me.role) ? (
                  <Workflows
                    workflows={board.workflows ?? []}
                    onSave={async (kind, states) => {
                      boardTick.current += 1;
                      const result = await saveFlow({ data: { kind, states } });
                      if (!result.ok) {
                        setError(result.error);
                        return result.error;
                      }
                      setBoard(result.board);
                      setError("");
                      return "";
                    }}
                  />
                ) : undefined}
                spaces={board.me.role === "superuser" ? (
                <Spaces
                  space={board.space}
                  spaces={board.spaces}
                  archived={board.archived}
                  busy={busy}
                  onOpen={(spaceId) => {
                    void openSpace({ data: { spaceId } }).then((result) => {
                      if (!result.ok) setError(result.error);
                      else {
                        setBoard(result.board);
                        setView("boards");
                        setUserPage("");
                        setSettingsSection("experience");
                      }
                    });
                  }}
                  onClaim={async (spaceId) => {
                    const result = await claimSpace({ data: { spaceId } });
                    if (!result.ok) {
                      setError(result.error);
                      return;
                    }
                    setBoard(result.board);
                    setError("");
                  }}
                  onSave={async (input) => {
                    const result = await saveSpace({ data: input });
                    if (!result.ok) {
                      setError(result.error);
                      return;
                    }
                    setBoard(result.board);
                    setError("");
                  }}
                  onArchive={async (id, archived) => {
                    const result = await archiveSpace({ data: { id, archived } });
                    if (!result.ok) {
                      setError(result.error);
                      return;
                    }
                    setBoard(result.board);
                    setError("");
                  }}
                  onDelete={async (id) => {
                    const result = await removeSpace({ data: { id } });
                    if (!result.ok) {
                      setError(result.error);
                      return;
                    }
                    setBoard(result.board);
                    setError("");
                  }}
                  onCreate={async (input) => {
                    const result = await fileSpace({ data: input });
                    if (!result.ok) {
                      setError(result.error);
                      throw new Error(result.error);
                    }
                    setBoard(result.board);
                    setError("");
                  }}
                  onRestore={(projectId) => {
                    void archiveProject({ data: { projectId, archived: false } }).then((result) => {
                      if (!result.ok) setError(result.error);
                      else setBoard(result.board);
                    });
                  }}
                />
                ) : undefined}
              />
            ) : (
              <Profile
                embedded
                member={board.me}
                me={board.me}
                projects={board.projects}
                grants={board.grants}
                teams={board.teams}
                items={board.items}
                members={board.members}
                busy={busy}
                onClose={() => setUserPage("")}
                onRole={(role) => {
                  void changeRole({ data: { userId: board.me.userId, role } }).then((result) => {
                    if (!result.ok) setError(result.error);
                    else setBoard(result.board);
                  });
                }}
                onAccess={(disabled) => {
                  void setAccess({ data: { userId: board.me.userId, disabled } }).then((result) => {
                    if (!result.ok) setError(result.error);
                    else setBoard(result.board);
                  });
                }}
                onPassword={async (password) => {
                  const result = await resetPassword({ data: { userId: board.me.userId, password } });
                  if (!result.ok) {
                    setError(result.error);
                    throw new Error(result.error);
                  }
                  setError("");
                }}
                onGrant={(projectId, on) => {
                  void setGrant({ data: { projectId, userId: board.me.userId, on } }).then((result) => {
                    if (!result.ok) setError(result.error);
                    else setBoard(result.board);
                  });
                }}
                onTeam={(teamId, on) => {
                  const userId = board.me.userId;
                  setBoard((current) => current ? { ...current, teams: current.teams.map((team) => team.id !== teamId ? team : { ...team, userIds: on ? [...new Set([...team.userIds, userId])] : team.userIds.filter((id) => id !== userId) }) } : current);
                  setBusy(true);
                  void setTeam({ data: { teamId, userId, on } }).then((result) => {
                    setBusy(false);
                    if (!result.ok) setError(result.error);
                    else setBoard(result.board);
                  });
                }}
                onCreateTeam={async (name) => {
                  const result = await fileTeam({ data: { name } });
                  if (!result.ok) {
                    setError(result.error);
                    throw new Error(result.error);
                  }
                  setBoard(result.board);
                }}
                onAvatar={async (avatar) => {
                  const result = await saveAvatar({ data: { userId: board.me.userId, avatar } });
                  if (!result.ok) setError(result.error);
                  else setBoard(result.board);
                }}
                onDelete={async () => {
                  setUserPage("");
                }}
                onOpen={(id) => {
                  setUserPage("");
                  void show(id);
                }}
                onAdd={KINDS.some((item) => canCreate(board.me.role, item.id)) ? () => { setComposeAssignee(board.me.userId); setUserPage(""); setComposing(true); } : undefined}
                onRename={async (name, username, notifyEmail) => {
                  const result = await saveIdentity({ data: { userId: board.me.userId, name, username, notifyEmail } });
                  if (!result.ok) {
                    setError(result.error);
                    throw new Error(result.error);
                  }
                  await authClient.updateUser({ name }).catch(() => undefined);
                  setBoard(result.board);
                }}
                onOwnPassword={async (password, confirm) => {
                  const result = await changeOwnPassword({ data: { password, confirm } });
                  if (!result.ok) {
                    setError(result.error);
                    throw new Error(result.error);
                  }
                  setError("");
                }}
              />
            )
          ) : (
            <>
              {view === "boards" ? (
                <BoardPicker
                  projects={board.projects}
                  items={board.items}
                  onOpen={(id) => {
                    const found = board.projects.find((item) => item.id === id);
                    setProject(id);
                    setView(found?.locked ? "denied" : "board");
                  }}
                  onOpenItem={(id) => void show(id)}
                />
              ) : null}
              {(view === "board" || view === "bugs" || view === "inbox" || view === "mine" || view === "saved" || view === "list") && canSetup && layout === "board" ? (
                <Board
                  items={relatedRows(
                    view === "board" && !activeNode ? items.filter((item) => item.kind !== "test_case" && item.kind !== "test_plan" && item.kind !== "test_run") : items,
                    board.items,
                    board.links,
                    showRelations,
                  )}
                  links={board.links}
                  showRelations={showRelations}
                  enabled={relationOn}
                  states={(() => {
                    const laneKey = project !== "all" ? project : view;
                    const saved = laneStates[laneKey];
                    const fallback = board.projects.find((item) => item.id === project)?.states ?? [];
                    return saved ?? (fallback.length ? fallback : []);
                  })()}
                  workflows={board.workflows ?? []}
                  hideEmpty={hideEmpty}
                  onOpen={(id) => void show(id)}
                  onMove={(id, state, tier) => {
                    const moving = board.items.find((item) => item.id === id);
                    if (state === "declined" && moving && (moving.kind === "bug" || moving.kind === "feature") && moving.state !== "declined") {
                      setDeclineId(id);
                      return;
                    }
                    void patch(id, { state, tier });
                  }}
                  onAdd={KINDS.some((item) => canCreate(board.me.role, item.id)) ? () => setComposing(true) : undefined}
                />
              ) : null}
              {(view === "board" || view === "bugs" || view === "inbox" || view === "mine" || view === "saved" || view === "list") && canSetup && layout === "list" ? (
                view === "board" && !activeNode ? (
                  <GroupedList items={items} onOpen={(id) => void show(id)} />
                ) : (
                <List
                  items={relatedRows(items, board.items, board.links, showRelations)}
                  links={board.links}
                  showRelations={showRelations}
                  enabled={relationOn}
                  onOpen={(id) => void show(id)}
                />
                )
              ) : null}
              {view === "dashboard" && activeNode ? (
                <Dashboard name={activeNode.name} items={items} userId={board.me.userId} onOpen={(id) => void show(id)} />
              ) : null}
              {view === "report" && activeNode ? (
                <Report name={activeNode.name} items={items} minutes={board.minutes.find((row) => row.projectId === project)?.minutes ?? 0} />
              ) : null}
              {view === "denied" && activeProject ? <Denied name={activeProject.name} owner={activeProject.ownerName} /> : null}
              {view === "folder" && activeNode ? (
                <FolderHome
                  node={activeNode}
                  children={board.nodes.filter((node) => node.parentId === activeNode.id)}
                  onOpen={(node) => {
                    setProject(node.projectId);
                    setNodeId(node.id);
                    setTableId(node.tableId || null);
                    if (node.kind === "table") setView("jira");
                    else if (node.kind === "board") setView("board");
                    else if (node.kind === "list") setView("list");
                    else if (node.kind === "bugs") setView("bugs");
                    else if (node.kind === "tests") setView("tests");
                    else if (node.kind === "view") setView("saved");
                    else if (node.kind === "dashboard") setView("dashboard");
                    else if (node.kind === "report") setView("report");
                    else setView("folder");
                  }}
                />
              ) : null}
              {view === "recent" ? (
                <List
                  items={board.items
                    .filter((item) => recent.includes(item.id))
                    .filter((item) => {
                      const q = ticketQuery.trim().toLowerCase();
                      return !q || `${item.num} ${item.title} ${item.body ?? ""}`.toLowerCase().includes(q);
                    })
                    .sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id))}
                  onOpen={(id) => void show(id)}
                />
              ) : null}
              {view === "activity" ? <ActivityFeed rows={board.activity ?? []} onOpen={(id) => void show(id)} /> : null}
              {view === "alerts" ? (
                <Notices
                  notices={board.notices}
                  members={board.members}
                  onPerson={(userId) => setProfileId(userId)}
                  onReadAll={() => {
                    void readAllNotices().then((result) => {
                      if (result.ok) setBoard(result.board);
                    });
                  }}
                  onOpen={(notice) => {
                    void readNotice({ data: { id: notice.id } }).then((result) => {
                      if (result.ok) setBoard(result.board);
                    });
                    if (notice.itemId) void show(notice.itemId);
                  }}
                />
              ) : null}
              {view === "jira" && activeTable ? (
                <JiraTable
                  table={activeTable}
                  statuses={board.statuses.filter((status) => status.tableId === activeTable.id)}
                  rows={board.rows.filter((row) => {
                    if (row.tableId !== activeTable.id) return false;
                    const q = ticketQuery.trim().toLowerCase();
                    return !q || `${row.itemNum} ${row.title} ${row.detail}`.toLowerCase().includes(q);
                  })}
                  members={board.members}
                  mode={jiraMode}
                  onMode={setJiraMode}
                  onRenameStatus={(id, name) => {
                    void renameStatusName({ data: { id, name } }).then((result) => {
                      if (!result.ok) setError(result.error);
                      else setBoard(result.board);
                    });
                  }}
                  onAddStatus={(name) => {
                    void fileStatus({ data: { tableId: activeTable.id, name } }).then((result) => {
                      if (!result.ok) setError(result.error);
                      else setBoard(result.board);
                    });
                  }}
                  onAddRow={(title, statusId, ownerId) => {
                    void fileRow({ data: { tableId: activeTable.id, title, statusId, ownerId } }).then(async (result) => {
                      if (!result.ok) {
                        setError(result.error);
                        return;
                      }
                      setBoard(result.board);
                      if (result.itemId) await show(result.itemId);
                    });
                  }}
                  onMove={(rowId, statusId) => {
                    void moveTableRow({ data: { rowId, statusId } }).then((result) => {
                      if (!result.ok) setError(result.error);
                      else setBoard(result.board);
                    });
                  }}
                  onOpen={(row) => {
                    if (row.itemId) {
                      void show(row.itemId);
                      return;
                    }
                    void openTableRow({ data: { rowId: row.id } }).then(async (result) => {
                      if (!result.ok) {
                        setError(result.error);
                        return;
                      }
                      setBoard(result.board);
                      await show(result.itemId);
                    });
                  }}
                  onAssign={(rowId, ownerId) => {
                    void assignTableRow({ data: { rowId, ownerId } }).then((result) => {
                      if (!result.ok) setError(result.error);
                      else setBoard(result.board);
                    });
                  }}
                  onDelete={(rowId) => {
                    void removeTableRow({ data: { rowId } }).then((result) => {
                      if (!result.ok) setError(result.error);
                      else {
                        setOpenId(null);
                        setBoard(result.board);
                        setError("");
                      }
                    });
                  }}
                />
              ) : null}
              {view === "tests" ? (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <button type="button" className={cn("h-8 rounded-sm border border-line px-3 text-sm", !caseBoard ? "bg-accent text-accent-fg" : "bg-elev")} onClick={() => setCaseBoard(false)}>Plans</button>
                    <button type="button" className={cn("h-8 rounded-sm border border-line px-3 text-sm", caseBoard ? "bg-accent text-accent-fg" : "bg-elev")} onClick={() => setCaseBoard(true)}>Case board</button>
                  </div>
                  {caseBoard ? (
                    <Board
                      items={items.filter((item) => item.kind === "test_case")}
                      links={board.links}
                      states={flowOf("test_case", board.workflows ?? []).map((state) => state.id)}
                      workflows={board.workflows ?? []}
                      hideEmpty={hideEmpty}
                      onOpen={(id) => void show(id)}
                      onMove={(id, state, tier) => { void patch(id, { state, tier }); }}
                    />
                  ) : (
                <Tests
                  items={items}
                  links={board.links}
                  counts={board.counts}
                  stepCounts={board.stepCounts}
                  onOpen={(id) => void show(id)}
                  onCreatePlan={async ({ title, parentNum, coverNum }) => {
                    const projectCode = board.projects.find((item) => item.id === project)?.code;
                    if (!projectCode) return;
                    const result = await fileItem({
                      data: {
                        project: projectCode,
                        kind: "test_plan",
                        title,
                        body: "",
                        state: "new",
                        priority: "medium",
                        severity: "major",
                        area: "",
                        externalRef: "",
                        steps: "",
                        expected: "",
                        assigneeId: "",
                        roleIds: [],
                        parentNum: parentNum ?? undefined,
                      },
                    });
                    if (!result.ok) {
                      setError(result.error);
                      return;
                    }
                    if (coverNum) await fileLink({ data: { from: String(result.item.num), to: String(coverNum), relation: "covers" } });
                    const next = await loadBoard();
                    if (next.ok) setBoard(next.board);
                    setError("");
                  }}
                  onCreateCase={async ({ plan, title, coverNum }) => {
                    const result = await fileItem({
                      data: {
                        project: plan.projectCode,
                        kind: "test_case",
                        title,
                        body: "",
                        state: "new",
                        priority: "medium",
                        severity: "major",
                        area: "",
                        externalRef: "",
                        steps: "",
                        expected: "",
                        assigneeId: "",
                        roleIds: [],
                        parentNum: plan.num,
                      },
                    });
                    if (!result.ok) {
                      setError(result.error);
                      return;
                    }
                    if (coverNum) await fileLink({ data: { from: String(result.item.num), to: String(coverNum), relation: "covers" } });
                    const next = await loadBoard();
                    if (next.ok) setBoard(next.board);
                    setError("");
                  }}
                  onLoadSteps={async (caseId) => {
                    const result = await openItem({ data: { id: caseId } });
                    return result.ok ? result.steps : [];
                  }}
                  onAddStep={async (caseId, action, expected) => {
                    const result = await saveStep({ data: { caseId, action, expected } });
                    const next = await loadBoard();
                    if (next.ok) setBoard(next.board);
                    return result.ok ? result.steps : [];
                  }}
                  onDropStep={async (stepId) => {
                    const result = await dropStep({ data: { id: stepId } });
                    if (!result.ok) {
                      setError(result.error);
                      return [];
                    }
                    setError("");
                    const next = await loadBoard();
                    if (next.ok) setBoard(next.board);
                    return result.steps;
                  }}
                  onCreateRun={async (planId) => {
                    const result = await startRun({ data: { planId } });
                    if (!result.ok) {
                      setError(result.error);
                      return null;
                    }
                    setBoard(result.board);
                    setError("");
                    return result.item.id;
                  }}
                  onLoadRun={async (runId) => {
                    const result = await openItem({ data: { id: runId } });
                    return result.ok ? result.results : [];
                  }}
                  onStepResult={async (runId, stepId, result) => {
                    const response = await markStep({ data: { runId, stepId, result } });
                    if (!response.ok) {
                      setError(response.error);
                      return [];
                    }
                    setBoard(response.board);
                    return response.results;
                  }}
                  onCaseResult={async (runId, caseId, result, note) => {
                    const response = await markResult({ data: { runId, caseId, result, note } });
                    if (!response.ok) {
                      setError(response.error);
                      return [];
                    }
                    setBoard(response.board);
                    return response.results;
                  }}
                  onCreateBug={async (run, row, title, open) => {
                    const result = await fileItem({
                      data: {
                        project: run.projectCode,
                        kind: "bug",
                        title,
                        body: row.note,
                        state: "new",
                        priority: "medium",
                        severity: "major",
                        area: "",
                        externalRef: "",
                        steps: "",
                        expected: "",
                        assigneeId: "",
                        roleIds: [],
                      },
                    });
                    if (!result.ok) {
                      setError(result.error);
                      return null;
                    }
                    await fileLink({ data: { from: String(result.item.num), to: String(row.num), relation: "relates" } });
                    await fileLink({ data: { from: String(result.item.num), to: String(run.num), relation: "relates" } });
                    const next = await loadBoard();
                    if (next.ok) setBoard(next.board);
                    if (open) await show(result.item.id);
                    return `Bug #${result.item.num} filed`;
                  }}
                  onDelete={async (id) => {
                    const result = await removeItem({ data: { id } });
                    if (!result.ok) {
                      setError(result.error);
                      return;
                    }
                    setBoard(result.board);
                    setError("");
                  }}
                />
                  )}
                </div>
              ) : null}
            </>
          )}
          </>
          )}
        </main>
      </div>
      <Detail
        item={selected}
        events={events}
        results={results}
        caseSteps={caseSteps}
        comments={comments}
        time={time}
        shots={shots}
        links={board?.links ?? []}
        counts={board?.counts ?? []}
        items={board?.items ?? []}
        members={board?.members ?? []}
        projects={board?.projects.map((item) => ({ code: item.code, name: item.name })) ?? []}
        role={board?.me.role ?? "pending"}
        canEditItems={board?.me.canEditItems ?? false}
        canDeleteItems={board?.me.canDeleteItems ?? false}
        userId={board?.me.userId ?? ""}
        roles={board?.roles ?? []}
        workflows={board?.workflows ?? []}
        busy={busy}
        onClose={closeItem}
        onPatch={(id, next) => void patch(id, next)}
        onAddRole={async (name) => {
          setBusy(true);
          const result = await fileAssignRole({ data: { name } });
          setBusy(false);
          if (!result.ok) {
            setError(result.error);
            return result.error;
          }
          setBoard(result.board);
          setError("");
          return "";
        }}
        onRemoveRole={async (id) => {
          setBusy(true);
          const result = await dropAssignRole({ data: { id } });
          setBusy(false);
          if (!result.ok) {
            setError(result.error);
            return result.error;
          }
          setBoard(result.board);
          setError("");
          return "";
        }}
        onLink={(from, to, relation) => {
          setBusy(true);
          void fileLink({ data: { from, to, relation } }).then(async (result) => {
            setBusy(false);
            if (!result.ok) {
              setError(result.error);
              return;
            }
            setBoard(result.board);
            if (openId) await show(openId);
            setError("");
          });
        }}
        onUnlink={(id) => {
          setBusy(true);
          void dropLink({ data: { id } }).then(async (result) => {
            setBusy(false);
            if (!result.ok) {
              setError(result.error);
              return;
            }
            setBoard(result.board);
            if (openId) await show(openId);
          });
        }}
        onResult={(caseId, result, note = "") => {
          if (!selected) return;
          setBusy(true);
          void markResult({ data: { runId: selected.id, caseId, result, note } }).then((response) => {
            setBusy(false);
            if (!response.ok) {
              setError(response.error);
              return;
            }
            setResults(response.results);
            setBoard(response.board);
          });
        }}
        onStepResult={(stepId, result) => {
          if (!selected) return;
          setBusy(true);
          void markStep({ data: { runId: selected.id, stepId, result } }).then((response) => {
            setBusy(false);
            if (!response.ok) {
              setError(response.error);
              return;
            }
            setResults(response.results);
            setBoard(response.board);
          });
        }}
        onAddStep={(action, expected) => {
          if (!selected) return;
          setBusy(true);
          void saveStep({ data: { caseId: selected.id, action, expected } }).then(async (response) => {
            setBusy(false);
            if (!response.ok) setError(response.error);
            else {
              setCaseSteps(response.steps);
              const next = await loadBoard();
              if (next.ok) setBoard(next.board);
            }
          });
        }}
        onChangeStep={(id, action, expected) => {
          void changeStep({ data: { id, action, expected } }).then((response) => {
            if (!response.ok) setError(response.error);
            else setCaseSteps(response.steps);
          });
        }}
        onDropStep={(id) => {
          void dropStep({ data: { id } }).then(async (response) => {
            if (!response.ok) setError(response.error);
            else {
              setCaseSteps(response.steps);
              const next = await loadBoard();
              if (next.ok) setBoard(next.board);
            }
          });
        }}
        onCreateRun={() => {
          if (!selected) return;
          setBusy(true);
          void startRun({ data: { planId: selected.id } }).then(async (result) => {
            setBusy(false);
            if (!result.ok) {
              setError(result.error);
              return;
            }
            setBoard(result.board);
            await show(result.item.id);
          });
        }}
        onComment={(body) => {
          if (!selected) return;
          setBusy(true);
          void postComment({ data: { itemId: selected.id, body } }).then(async (response) => {
            setBusy(false);
            if (!response.ok) {
              setError(response.error);
              return;
            }
            setComments(response.comments);
            setBoard(response.board);
            setError("");
            await reloadOpen();
          });
        }}
        onEditComment={(id, body) => {
          setBusy(true);
          void changeComment({ data: { id, body } }).then(async (response) => {
            setBusy(false);
            if (!response.ok) {
              setError(response.error);
              return;
            }
            setComments(response.comments);
            setError("");
            await reloadOpen();
          });
        }}
        onDropComment={(id) => {
          setBusy(true);
          void removeComment({ data: { id } }).then(async (response) => {
            setBusy(false);
            if (!response.ok) {
              setError(response.error);
              return;
            }
            setComments(response.comments);
            setError("");
            await reloadOpen();
          });
        }}
        onTime={(input) => {
          if (!selected) return;
          setBusy(true);
          void postTime({ data: { itemId: selected.id, ...input } }).then((response) => {
            setBusy(false);
            if (!response.ok) {
              setError(response.error);
              return;
            }
            setTime(response.time);
            setBoard(response.board);
            setError("");
          });
        }}
        onAddShot={async (dataUrl) => {
          if (!selected) return null;
          const result = await saveShot({ data: { itemId: selected.id, dataUrl } });
          if (!result.ok) {
            setError(result.error);
            return null;
          }
          setShots(result.shots);
          setError("");
          return result.shots[result.shots.length - 1] ?? null;
        }}
        onDropShot={async (id) => {
          const result = await dropShot({ data: { id } });
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setShots(result.shots);
        }}
        files={files}
        onAddFile={async (file) => {
          if (!selected) return null;
          const ready = await prepareTicketFile({ data: { itemId: selected.id, name: file.name, size: file.size } });
          if (!ready.ok) {
            setError(ready.error);
            return null;
          }
          try {
            const saved = await pushFile(ready.id, file);
            if (saved.files) setFiles(saved.files);
            setError("");
            return saved.file ?? null;
          } catch (error) {
            setError(error instanceof Error ? error.message : "That screenshot did not save.");
            return null;
          }
        }}
        onOpenFile={async (id) => {
          const result = await openTicketFile({ data: { id } });
          if (!result.ok) {
            setError(result.error);
            return;
          }
          window.open(result.url, "_blank", "noopener");
        }}
        onDropFile={async (id) => {
          const result = await dropTicketFile({ data: { id } });
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setFiles(result.files);
        }}
        onOpen={(id) => void show(id)}
        onDelete={(id) => {
          setBusy(true);
          void removeItem({ data: { id } }).then((response) => {
            setBusy(false);
            if (!response.ok) {
              setError(response.error);
              return;
            }
            closeItem();
            setBoard(response.board);
            setError("");
          });
        }}
        onOpenMember={(userId) => setProfileId(userId)}
      />
      {declineId ? (
        <div className="veil fixed inset-0 z-[70] grid place-items-center bg-black/30 p-4" onMouseDown={() => setDeclineId(null)}>
          <div className="pop-in w-full max-w-sm rounded-md border border-line bg-elev" onMouseDown={(event) => event.stopPropagation()}>
            <DeclineReason
              busy={busy}
              onCancel={() => setDeclineId(null)}
              onConfirm={(text) => {
                const id = declineId;
                setDeclineId(null);
                void patch(id, { state: "declined" });
                void postComment({ data: { itemId: id, body: text } }).then((response) => {
                  if (!response.ok) setError(response.error);
                  else if (openId === id) setComments(response.comments);
                });
              }}
            />
          </div>
        </div>
      ) : null}
      {profileId && board ? (
        <Profile
          member={board.members.find((member) => member.userId === profileId) ?? board.me}
          me={board.me}
          projects={board.projects}
          grants={board.grants}
          teams={board.teams}
          items={board.items}
          members={board.members}
          busy={busy}
          onClose={() => setProfileId(null)}
          onOpen={(id) => {
            setProfileId(null);
            void show(id);
          }}
          onAdd={KINDS.some((item) => canCreate(board.me.role, item.id)) ? () => { setComposeAssignee(profileId); setProfileId(null); setComposing(true); } : undefined}
          onRole={(role) => {
            void changeRole({ data: { userId: profileId, role } }).then((result) => {
              if (!result.ok) setError(result.error);
              else setBoard(result.board);
            });
          }}
          onAccess={(disabled) => {
            void setAccess({ data: { userId: profileId, disabled } }).then((result) => {
              if (!result.ok) setError(result.error);
              else setBoard(result.board);
            });
          }}
          onPassword={async (password) => {
            const result = await resetPassword({ data: { userId: profileId, password } });
            if (!result.ok) {
              setError(result.error);
              throw new Error(result.error);
            }
            setError("");
          }}
          onGrant={(projectId, on) => {
            void setGrant({ data: { projectId, userId: profileId, on } }).then((result) => {
              if (!result.ok) setError(result.error);
              else setBoard(result.board);
            });
          }}
          onTeam={(teamId, on) => {
            if (!profileId) return;
            const userId = profileId;
            setBoard((current) => current ? { ...current, teams: current.teams.map((team) => team.id !== teamId ? team : { ...team, userIds: on ? [...new Set([...team.userIds, userId])] : team.userIds.filter((id) => id !== userId) }) } : current);
            setBusy(true);
            void setTeam({ data: { teamId, userId, on } }).then((result) => {
              setBusy(false);
              if (!result.ok) setError(result.error);
              else setBoard(result.board);
            });
          }}
          onCreateTeam={async (name) => {
            const result = await fileTeam({ data: { name } });
            if (!result.ok) {
              setError(result.error);
              throw new Error(result.error);
            }
            setBoard(result.board);
          }}
          onAvatar={async (avatar) => {
            const result = await saveAvatar({ data: { userId: profileId, avatar } });
            if (!result.ok) {
              setError(result.error);
              return;
            }
            setBoard(result.board);
          }}
          onDelete={async () => {
            const result = await removeUser({ data: { userId: profileId } });
            if (!result.ok) {
              setError(result.error);
              throw new Error(result.error);
            }
            setBoard(result.board);
            setProfileId(null);
          }}
          onRename={async (name, username, notifyEmail) => {
            const result = await saveIdentity({ data: { userId: profileId, name, username, notifyEmail } });
            if (!result.ok) {
              setError(result.error);
              throw new Error(result.error);
            }
            if (profileId === board.me.userId) await authClient.updateUser({ name }).catch(() => undefined);
            setBoard(result.board);
          }}
          onOwnPassword={async (password, confirm) => {
            const result = await changeOwnPassword({ data: { password, confirm } });
            if (!result.ok) {
              setError(result.error);
              throw new Error(result.error);
            }
            setError("");
          }}
        />
      ) : null}
      {accountOpen && board ? (
        <Account
          name={board.me.name}
          username={board.me.username}
          onClose={() => setAccountOpen(false)}
          onSave={async (name) => {
            const result = await renameMe({ data: { name } });
            if (!result.ok) {
              setError(result.error);
              return;
            }
            await authClient.updateUser({ name }).catch(() => undefined);
            setBoard(result.board);
            setAccountOpen(false);
            window.location.assign("/");
          }}
          onPassword={async (password, confirm) => {
            const result = await changeOwnPassword({ data: { password, confirm } });
            if (!result.ok) return result.error;
            return "";
          }}
        />
      ) : null}
      {chatWith && board ? (
        <Messages
          members={board.members}
          me={board.me}
          withId={chatWith === "open" ? "" : chatWith}
          unread={board.unread ?? []}
          onWith={setChatWith}
          onUnread={(rows) => {
            boardTick.current += 1;
            setBoard((current) => (current ? { ...current, unread: rows } : current));
          }}
          onClose={() => setChatWith("")}
        />
      ) : null}
      {composing && board ? (
        <Composer
          role={board.me.role}
          projects={board.projects}
          members={board.members}
          roles={board.roles}
          workflows={board.workflows ?? []}
          assigneeId={composeAssignee}
          onClose={() => { setComposing(false); setComposeAssignee(""); }}
          onCreate={async (input, open) => {
            const { images, ...item } = input;
            const result = await fileItem({ data: item });
            if (!result.ok) {
              setError(result.error);
              return false;
            }
            let board = result.board;
            let body = input.body;
            for (const shot of images) {
              const saved = await saveShot({ data: { itemId: result.item.id, dataUrl: shot.dataUrl } });
              if (!saved.ok) {
                setError(saved.error);
                continue;
              }
              const stored = saved.shots[saved.shots.length - 1];
              if (stored) body = body.replaceAll(`shot:${shot.id}`, `shot:${stored.id}`);
            }
            if (body !== item.body) {
              const patched = await changeItem({ data: { id: result.item.id, patch: { body } } });
              if (patched.ok) board = patched.board;
            }
            setBoard(board);
            setComposing(false);
            setError("");
            if (open) await show(result.item.id);
            return true;
          }}
        />
      ) : null}
      <InstallSheet open={installOpen} onClose={() => setInstallOpen(false)} />
      {checking ? <SystemCheck onClose={() => setChecking(false)} /> : null}
    </div>
  );
}

function InstallSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [prompt, setPrompt] = useState<(Event & { prompt: () => Promise<void> }) | null>(null);
  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as Event & { prompt: () => Promise<void> });
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);
  if (!open) return null;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  return (
    <div className="fixed inset-x-0 bottom-0 z-[70] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-md border border-line bg-elev p-4 shadow-lg">
        <p className="text-base font-semibold">Add Rivet to your Home Screen</p>
        <p className="mt-1 text-sm text-muted">The icon is Rivet. It opens on its own, not inside the browser, and it is not the Grok app.</p>
        {ios ? (
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
            <li>Tap the Share button in Safari.</li>
            <li>Tap Add to Home Screen.</li>
            <li>Tap Add.</li>
          </ol>
        ) : (
          <p className="mt-3 text-sm">On Android, use the button below, or open the browser menu and choose Add to Home screen.</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {!ios && prompt ? (
            <button
              type="button"
              className="h-10 bg-accent px-4 text-sm font-semibold text-accent-fg"
              onClick={() => {
                void prompt.prompt();
                setPrompt(null);
                onClose();
              }}
            >
              Add
            </button>
          ) : null}
          <button
            type="button"
            className="h-10 border border-line px-4 text-sm"
            onClick={() => {
              onClose();
            }}
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}

function ForcePassword({ onSave }: { onSave: (password: string, confirm: string) => Promise<string> }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <main className="grid min-h-dvh place-items-center bg-bg px-4 text-fg">
      <form
        className="w-full max-w-sm border border-line bg-elev p-4"
        onSubmit={(event) => {
          event.preventDefault();
          setBusy(true);
          setError("");
          void onSave(password, confirm).then((message) => {
            setBusy(false);
            if (message) setError(message);
          });
        }}
      >
        <h1 className="text-xl font-semibold">Change the temporary password</h1>
        <p className="mt-2 rounded-sm border border-[#f5d9a8] bg-[#fff7e8] px-3 py-2 text-sm text-[#9a5b00]">Reminder: your password needs to be changed.</p>
        <p className="mt-2 text-sm text-muted">Rivet stays closed until this password is replaced. Use a capital letter, a number, and a symbol. It cannot be New@2026 or one of your last 5 passwords.</p>
        <div className="mt-4 space-y-3">
          <Field label="New password">
            <input className={fieldClass} type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" />
          </Field>
          <Field label="Confirm password">
            <input className={fieldClass} type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" />
          </Field>
        </div>
        {error ? (
          <p role="alert" className="mt-3 text-sm text-bad">
            {error}
          </p>
        ) : null}
        <Button type="submit" variant="primary" className="mt-4 w-full" disabled={busy || Boolean(passwordIssue(password)) || password !== confirm}>
          Save password
        </Button>
      </form>
    </main>
  );
}

function Account({
  name,
  username,
  onClose,
  onSave,
  onPassword,
}: {
  name: string;
  username: string;
  onClose: () => void;
  onSave: (name: string) => Promise<void>;
  onPassword: (password: string, confirm: string) => Promise<string>;
}) {
  const [value, setValue] = useState(name);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  return (
    <div className="veil fixed inset-0 z-50 flex items-end justify-center bg-black/30 sm:items-center" role="presentation">
      <form
        className="pop-in w-full border border-line bg-elev p-4 sm:max-w-md"
        onSubmit={(event) => {
          event.preventDefault();
          setBusy(true);
          setNote("");
          void onSave(value.trim()).finally(() => setBusy(false));
        }}
      >
        <h2 className="text-lg font-semibold">Account</h2>
        <p className="mt-1 text-sm text-muted">You can change the name people see, and your password. Only a super user can change a user name.</p>
        <div className="mt-4 space-y-3">
          <Field label="Display name">
            <input className={fieldClass} value={value} onChange={(event) => setValue(event.target.value)} />
          </Field>
          <Field label="User name">
            <input className={fieldClass} value={username} disabled />
          </Field>
          <Field label="New password">
            <input className={fieldClass} type="password" value={password} autoComplete="new-password" onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <Field label="Confirm password">
            <input className={fieldClass} type="password" value={confirm} autoComplete="new-password" onChange={(event) => setConfirm(event.target.value)} />
          </Field>
        </div>
        {note ? <p className="mt-2 text-sm text-bad">{note}</p> : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="submit" variant="primary" disabled={busy || value.trim().length < 2}>
            Update name
          </Button>
          <Button
            type="button"
            disabled={busy || password.length < 8 || password !== confirm}
            onClick={() => {
              setBusy(true);
              setNote("");
              void onPassword(password, confirm).then((error) => {
                setBusy(false);
                if (error) setNote(error);
                else {
                  setPassword("");
                  setConfirm("");
                  setNote("");
                }
              });
            }}
          >
            Update password
          </Button>
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}

function SideButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex min-h-11 w-full items-center gap-2 rounded-sm px-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50",
        active ? "bg-subtle font-semibold text-fg" : "text-muted hover:bg-subtle hover:text-fg",
      )}
    >
      {children}
    </button>
  );
}

function BoardPicker({
  projects,
  items,
  onOpen,
  onOpenItem,
}: {
  projects: BoardData["projects"];
  items: BoardData["items"];
  onOpen: (id: string) => void;
  onOpenItem: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"grid" | "board" | "timeline">("grid");
  const [readyOpen, setReadyOpen] = useState(false);
  const q = query.trim().toLowerCase();
  const visible = projects.filter((project) => !q || `${project.name} ${project.code} ${project.description}`.toLowerCase().includes(q));
  const owned = items.filter((item) => item.kind !== "test_case" && item.kind !== "test_plan" && item.kind !== "test_run" && projects.some((project) => project.id === item.projectId));
  const open = owned.filter((item) => item.state !== "done" && item.state !== "declined" && item.state !== "duplicate").length;
  const done = owned.filter((item) => item.state === "done").length;
  const percent = owned.length ? Math.round((done / owned.length) * 100) : 0;
  const ready = owned.filter((item) => item.state === "dev_done");
  const tickets = owned.filter((item) => {
    if (!q) return true;
    const project = projects.find((row) => row.id === item.projectId);
    return `${item.num} ${item.title} ${project?.name ?? ""} ${project?.code ?? ""}`.toLowerCase().includes(q);
  });
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">Projects Directory</h1>
        <div className="flex rounded-full border border-line bg-inset p-0.5">
          {(
            [
              ["grid", "Grid Cards"],
              ["board", "Agile Board"],
              ["timeline", "Waterfall Timeline"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" className={cn("h-8 px-3 text-xs font-semibold", mode === id ? "bg-elev text-fg shadow-sm" : "text-muted")} onClick={() => setMode(id)}>
              {label}
            </button>
          ))}
        </div>
        <input
          className="h-9 w-full max-w-xs border border-line bg-inset px-4 text-sm"
          placeholder="Filter tickets or spaces"
          aria-label="Filter tickets or spaces"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Active projects" value={String(projects.length)} />
        <Kpi label="Open tickets" value={String(open)} />
        <Kpi label="Completion" value={`${percent}%`} />
        <Kpi label="Ready for testing" value={String(ready.length)} active={readyOpen} onClick={() => setReadyOpen((open) => !open)} />
      </div>
      {readyOpen ? (
        <div className="mb-5 rounded-[14px] border border-line bg-elev">
          <p className="border-b border-line px-4 py-2 text-xs font-semibold text-muted">Dev Complete. These are ready for testing.</p>
          {ready.length === 0 ? <p className="px-4 py-3 text-sm text-muted">Nothing is Dev Complete.</p> : (
            <ul>
              {ready.map((item) => {
                const project = projects.find((row) => row.id === item.projectId);
                return (
                  <li key={item.id} className="border-b border-line last:border-b-0">
                    <button type="button" className="flex w-full items-center gap-3 px-4 py-2 text-left text-sm hover:bg-subtle" onClick={() => onOpenItem(item.id)}>
                      <span className="w-16 shrink-0 text-[11px] font-semibold text-accent">{project?.code}</span>
                      <span className="min-w-0 flex-1 truncate">#{item.num} {item.title}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
      {mode === "grid" ? <ProjectGrid projects={visible} items={items} onOpen={onOpen} /> : null}
      {mode === "board" ? <DirectoryBoard tickets={tickets} projects={projects} onOpenItem={onOpenItem} /> : null}
      {mode === "timeline" ? <DirectoryTimeline projects={visible} items={items} onOpen={onOpen} /> : null}
    </div>
  );
}

const BOARD_LANES: { id: string; label: string; states: StateId[] }[] = [
  { id: "new", label: "New", states: ["new", "reopen"] },
  { id: "planned", label: "Planned", states: ["planned"] },
  { id: "progress", label: "In progress", states: ["progress", "hold", "review", "review_fix"] },
  { id: "testing", label: "In testing", states: ["dev_done", "testing"] },
  { id: "done", label: "Done", states: ["done"] },
];

function DirectoryBoard({ tickets, projects, onOpenItem }: { tickets: Item[]; projects: BoardData["projects"]; onOpenItem: (id: string) => void }) {
  return (
    <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">
      {BOARD_LANES.map((lane) => {
        const rows = tickets.filter((item) => (lane.states as readonly string[]).includes(item.state));
        return (
          <section key={lane.id} className="min-w-0 rounded-[14px] border border-line bg-subtle/60 p-2">
            <h2 className="flex items-center justify-between px-1 py-1 text-xs font-semibold text-muted">
              {lane.label}
              <span className="tabular-nums">{rows.length}</span>
            </h2>
            <div className="mt-1 space-y-2">
              {rows.slice(0, 40).map((item) => {
                const project = projects.find((row) => row.id === item.projectId);
                return (
                  <button key={item.id} type="button" className="shape-card block w-full border border-line bg-elev p-2 text-left" onClick={() => onOpenItem(item.id)}>
                    <span className="block text-[11px] font-semibold text-accent">{project?.code}</span>
                    <span className="mt-0.5 block text-sm font-medium">#{item.num} {item.title}</span>
                  </button>
                );
              })}
              {rows.length > 40 ? <p className="px-1 text-xs text-muted">+{rows.length - 40} more</p> : null}
              {rows.length === 0 ? <p className="px-1 py-2 text-xs text-faint">None</p> : null}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function DirectoryTimeline({ projects, items, onOpen }: { projects: BoardData["projects"]; items: Item[]; onOpen: (id: string) => void }) {
  return (
    <div className="space-y-2">
      {projects.map((project) => {
        const rows = items.filter((item) => item.projectId === project.id);
        const total = rows.length || 1;
        const parts = [
          { id: "new", width: rows.filter((item) => item.state === "new" || item.state === "reopen").length / total, className: "bg-[#d97706]" },
          { id: "active", width: rows.filter((item) => !["new", "reopen", "done", "declined", "duplicate"].includes(item.state)).length / total, className: "bg-accent" },
          { id: "done", width: rows.filter((item) => item.state === "done").length / total, className: "bg-[#16a34a]" },
        ];
        return (
          <button key={project.id} type="button" className="shape-card grid w-full grid-cols-1 items-center gap-2 border border-line bg-elev px-4 py-3 text-left sm:grid-cols-[12rem_1fr_3rem]" onClick={() => onOpen(project.id)}>
            <span className="truncate font-semibold">{project.name}</span>
            <span className="flex h-2 overflow-hidden rounded-full bg-subtle">
              {parts.map((part) => (
                <span key={part.id} className={part.className} style={{ width: `${Math.round(part.width * 100)}%` }} />
              ))}
            </span>
            <span className="text-xs font-semibold text-muted tabular-nums">{rows.length ? Math.round((rows.filter((item) => item.state === "done").length / rows.length) * 100) : 0}%</span>
          </button>
        );
      })}
      {projects.length === 0 ? <p className="text-sm text-muted">No project matches that.</p> : null}
    </div>
  );
}

function ProjectGrid({ projects, items, onOpen }: { projects: BoardData["projects"]; items: Item[]; onOpen: (id: string) => void }) {
  if (!projects.length) return <p className="text-sm text-muted">No project matches that.</p>;
  return (
    <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {projects.map((project) => {
        const rows = items.filter((item) => item.projectId === project.id);
        const openCount = rows.filter((item) => item.state !== "done" && item.state !== "declined" && item.state !== "duplicate").length;
        const doneCount = rows.filter((item) => item.state === "done").length;
        const width = rows.length ? Math.round((doneCount / rows.length) * 100) : 0;
        return (
          <button
            key={project.id}
            type="button"
            onClick={() => onOpen(project.id)}
            className="shape-card flex w-full flex-col gap-3 border border-line bg-elev p-5 text-left shadow-sm transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            <span className="flex w-full items-start justify-between gap-3">
              <span className="min-w-0">
                <span className="inline-block rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-accent uppercase">{project.code}</span>
                <span className="mt-1 block truncate text-lg font-semibold">{project.name}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-xl leading-none font-semibold tabular-nums">{openCount}</span>
                <span className="mt-1 block text-xs font-medium text-muted">{openCount === 1 ? "open item" : "open items"}</span>
              </span>
            </span>
            <span className="line-clamp-2 text-sm leading-snug font-normal text-muted">{project.description || "Open this project"}</span>
            <span className="flex flex-col gap-1.5">
              <span className="flex justify-between text-xs font-semibold text-muted">
                <span>Done</span>
                <span>{width}%</span>
              </span>
              <span className="h-1.5 overflow-hidden rounded-full bg-subtle">
                <span className="block h-full rounded-full bg-accent" style={{ width: `${width}%` }} />
              </span>
            </span>
            <span className="flex flex-wrap gap-1.5">
              {STATES.map((state) => {
                const count = rows.filter((item) => item.state === state.id).length;
                if (!count) return null;
                return (
                  <span key={state.id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-inset px-2.5 py-0.5 text-xs font-medium text-muted">
                    <span className={cn("size-1.5 rounded-full", stateDot(state.id))} />
                    {count} {state.label.replace(/^\d+(?:\.\d+)?\s*/, "")}
                  </span>
                );
              })}
              {rows.length === 0 ? <span className="text-xs text-faint">No tickets yet</span> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Kpi({ label, value, active, onClick }: { label: string; value: string; active?: boolean; onClick?: () => void }) {
  const className = cn("flex w-full items-center justify-between rounded-[14px] border bg-elev px-4 py-3 text-left", onClick ? "cursor-pointer hover:border-line-strong" : "", active ? "border-accent" : "border-line");
  const body = (
    <div>
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className="mt-1 text-2xl leading-none font-semibold tabular-nums">{value}</div>
    </div>
  );
  if (!onClick) return <div className={className}>{body}</div>;
  return (
    <button type="button" className={className} aria-pressed={active} onClick={onClick}>
      {body}
    </button>
  );
}

function stateDot(id: StateId) {
  if (id === "new" || id === "reopen") return "bg-[#d97706]";
  if (id === "done" || id === "dev_done" || id === "testing") return "bg-[#16a34a]";
  if (id === "declined" || id === "duplicate" || id === "hold") return "bg-[#94a3b8]";
  return "bg-accent";
}

function ProjectForm({
  onCancel,
  onCreate,
}: {
  onCancel: () => void;
  onCreate: (input: { code: string; name: string; description: string }) => Promise<void>;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="grid gap-3 rounded-xl border border-line bg-elev p-4 sm:grid-cols-[8rem_1fr_auto]"
      onSubmit={(event) => {
        event.preventDefault();
        setBusy(true);
        void onCreate({ code, name, description: "" }).finally(() => setBusy(false));
      }}
    >
      <Field label="Code">
        <input className={fieldClass} value={code} onChange={(event) => setCode(event.target.value)} />
      </Field>
      <Field label="Name">
        <input className={fieldClass} value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <div className="flex items-end gap-2">
        <Button type="submit" variant="primary" disabled={busy}>
          Add
        </Button>
        <Button type="button" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function Composer({
  role,
  projects,
  members,
  roles,
  assigneeId: initialAssignee = "",
  workflows = [],
  onClose,
  onCreate,
}: {
  role: Role;
  projects: BoardData["projects"];
  members: BoardData["members"];
  roles: { id: string; name: string }[];
  assigneeId?: string;
  workflows?: BoardData["workflows"];
  onClose: () => void;
  onCreate: (
    input: {
      project: string;
      kind: Kind;
      title: string;
      body: string;
      state: string;
      priority: Priority;
      severity: Severity;
      area: string;
      externalRef: string;
      steps: string;
      expected: string;
      assigneeId: string;
      roleIds: string[];
      images: Shot[];
    },
    open: boolean,
  ) => Promise<boolean>;
}) {
  const allowed = KINDS.filter((item) => canCreate(role, item.id) && item.id !== "test_case" && item.id !== "test_plan" && item.id !== "test_run");
  const openProjects = projects.filter((item) => !item.locked);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<Kind>(allowed[0]?.id ?? "bug");
  const [project, setProject] = useState(openProjects[0]?.code ?? "");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [images, setImages] = useState<Shot[]>([]);
  const [assigneeId, setAssigneeId] = useState(initialAssignee);
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const assignable = members.filter((member) => member.role !== "pending" && !member.disabled);
  const q = query.trim().toLowerCase();
  const visible = allowed.filter((item) => !q || item.label.toLowerCase().includes(q) || item.id.includes(q));
  const selected = allowed.find((item) => item.id === kind) ?? allowed[0];

  function submit(open: boolean) {
    if (!selected || title.trim().length < 3 || !project) return;
    setBusy(true);
    void onCreate(
      {
        project,
        kind: selected.id,
        title: title.trim(),
        body,
        state: flowOf(selected.id, workflows)[0]?.id ?? "new",
        priority: "medium",
        severity: "major",
        area: "",
        externalRef: "",
        steps: "",
        expected: "",
        assigneeId,
        roleIds,
        images,
      },
      open,
    ).finally(() => setBusy(false));
  }

  return (
    <div className="veil fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" onMouseDown={onClose}>
      <div className="pop-in flex h-[min(640px,90dvh)] w-full max-w-4xl overflow-hidden rounded-md border border-line bg-elev text-fg shadow-lg" onMouseDown={(event) => event.stopPropagation()}>
        <aside className="flex w-60 shrink-0 flex-col border-r border-line">
          <div className="border-b border-line p-2">
            <input className={fieldClass} value={query} placeholder={`All ${allowed.length} items`} aria-label="Find entity" onChange={(event) => setQuery(event.target.value)} />
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto py-1">
            {visible.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={cn("flex h-9 w-full items-center gap-2 px-3 text-left text-sm", item.id === selected?.id ? "bg-mark font-semibold" : "hover:bg-subtle")}
                  onClick={() => setKind(item.id)}
                >
                  <EntityMark kind={item.id} />
                  <span className="truncate">{item.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <form
          className="min-w-0 flex-1 overflow-y-auto p-6"
          onSubmit={(event) => {
            event.preventDefault();
            submit(false);
          }}
        >
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            {selected ? <EntityMark kind={selected.id} /> : null}
            {selected?.label ?? "Add"}
          </h2>
          <label className="mt-5 block text-sm">
            Name <span className="text-bad">*</span>
            <input className={`${fieldClass} mt-1`} value={title} placeholder="Enter Name" aria-label="Name" onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label className="mt-4 block text-sm">
            Project <span className="text-bad">*</span>
            <select className={`${fieldClass} mt-1`} aria-label="Project" value={project} onChange={(event) => setProject(event.target.value)}>
              <option value="">Select Project</option>
              {openProjects.map((item) => (
                <option key={item.id} value={item.code}>{item.name}</option>
              ))}
            </select>
          </label>
          <label className="mt-4 block text-sm">
            Description
            <div className="mt-1">
              <DescriptionEditor
                value={body}
                shots={images}
                onChange={setBody}
                onImage={async (dataUrl) => {
                  if (images.length >= 3) return null;
                  const shot = { id: `pending-${images.length}`, name: "screenshot.jpg", dataUrl };
                  setImages((current) => [...current, shot]);
                  return shot;
                }}
              />
            </div>
          </label>
          {role === "superuser" ? (
            <fieldset className="mt-4">
              <legend className="text-sm">Roles</legend>
              <p className="text-xs text-muted">Set before the ticket is created. They cannot be changed after.</p>
              <div className="mt-1 flex flex-wrap gap-2">
                {roles.map((entry) => (
                  <label key={entry.id} className="flex items-center gap-1 text-sm">
                    <input
                      type="checkbox"
                      checked={roleIds.includes(entry.id)}
                      onChange={(event) => setRoleIds((current) => event.target.checked ? [...current, entry.id] : current.filter((id) => id !== entry.id))}
                    />
                    {entry.name}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          <label className="mt-4 block text-sm">
            Teams
            <select className={`${fieldClass} mt-1`} aria-label="Teams" value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}>
              <option value="">Select Teams</option>
              {assignable.map((member) => (
                <option key={member.userId} value={member.userId}>{member.name}</option>
              ))}
            </select>
          </label>
          <div className="mt-5 flex gap-2">
            <Button type="submit" variant="primary" disabled={busy || title.trim().length < 3 || !project}>
              Add
            </Button>
            <Button type="button" variant="primary" disabled={busy || title.trim().length < 3 || !project} onClick={() => submit(true)}>
              Add & Open
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
