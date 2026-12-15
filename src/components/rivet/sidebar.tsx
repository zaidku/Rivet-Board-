import { useEffect, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Activity, Bell, Bug, Clock, LayoutGrid, MoreHorizontal, UserRound } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";
import { RIVET_VERSION } from "@/lib/rivet-version";
import { IconChoices, NodeMark, ProjectMark } from "@/components/rivet/icons";
import {
  KINDS,
  PROJECT_ICONS,
  PROJECT_TYPES,
  STATES,
  type Item,
  type Member,
  type NodeKind,
  type Project,
  type ProjectIcon,
  type ProjectNode,
  type ProjectVisibility,
  type Role,
  type WorkTable,
} from "@/lib/work/model";

type Props = {
  projects: Project[];
  tables: WorkTable[];
  nodes: ProjectNode[];
  members: Member[];
  grants: { projectId: string; userId: string; access: "read" | "write" }[];
  meId: string;
  meRole: Role;
  roles: { id: string; name: string }[];
  items: Item[];
  spaceName: string;
  platform: boolean;
  query: string;
  onQuery: (value: string) => void;
  view: string;
  projectId: string;
  tableId: string | null;
  nodeId: string | null;
  noticeCount: number;
  canManage: boolean;
  onArchiveProject: (id: string) => void;
  onMyItems: () => void;
  onProjects: () => void;
  onBugs: () => void;
  onRecent: () => void;
  onActivity: () => void;
  onAlerts: () => void;
  onOpenProject: (id: string) => void;
  onProjectView: (projectId: string, view: "bugs" | "list" | "tests") => void;
  onOpenTable: (projectId: string, tableId: string) => void;
  onOpenItem: (id: string) => void;
  onRenameProject: (id: string, name: string, icon: ProjectIcon) => void;
  onRenameTable: (id: string, name: string) => void;
  onCreateProject: (input: { code: string; name: string; description: string; icon: ProjectIcon; visibility: ProjectVisibility }) => Promise<void>;
  onCreateTable: (projectId: string, name: string) => void;
  onOpenNode: (node: ProjectNode) => void;
  onCreateNode: (input: { projectId: string; parentId: string; kind: NodeKind; name: string; entity: string; stateFilter: string }) => Promise<void>;
  onRenameNode: (id: string, name: string) => void;
  onSaveAccess: (projectId: string, grants: { userId: string; access: "read" | "write" }[], visibility: ProjectVisibility) => Promise<void>;
  onSaveOwner: (projectId: string, ownerId: string) => Promise<void>;
  onSaveProjectRoles: (projectId: string, roleIds: string[]) => Promise<void>;
  onDeleteNode: (id: string) => Promise<void>;
  onCopyNode: (id: string, projectId: string) => Promise<void>;
  onMoveNode?: (id: string, projectId: string, parentId: string) => void;
  onAdd?: () => void;
  drawer?: boolean;
  onClose?: () => void;
};

type PanelState = { key: string; projectId: string; nodeId: string; top: number; left: number; width: number };

export function Sidebar(props: Props) {
  const [editing, setEditing] = useState<{ kind: "project" | "table"; id: string; name: string; icon: ProjectIcon } | null>(null);
  const [addingProject, setAddingProject] = useState(false);
  const [closed, setClosed] = useState<string[]>([]);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("rivet-collapsed");
      if (raw) setClosed(JSON.parse(raw) as string[]);
    } catch {
      setClosed([]);
    }
  }, []);
  function toggleProject(id: string) {
    setClosed((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      localStorage.setItem("rivet-collapsed", JSON.stringify(next));
      return next;
    });
  }
  const [panel, setPanel] = useState<PanelState | null>(null);
  const [carry, setCarry] = useState("");
  const [over, setOver] = useState("");
  const [width, setWidth] = useState(240);
  const [shut, setShut] = useState(false);
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    const saved = Number(localStorage.getItem("rivet-side-width"));
    const next = saved >= 200 && saved <= 300 ? saved : 248;
    setWidth(next);
    localStorage.setItem("rivet-side-width", String(next));
    setShut(localStorage.getItem("rivet-side-shut") === "1");
  }, []);
  function setOpen(next: boolean) {
    setShut(!next);
    localStorage.setItem("rivet-side-shut", next ? "0" : "1");
  }
  function startResize(event: ReactPointerEvent) {
    event.preventDefault();
    const startX = event.clientX;
    const start = shut ? 44 : width;
    const move = (next: PointerEvent) => {
      const size = start + next.clientX - startX;
      if (size < 140) {
        setShut(true);
        localStorage.setItem("rivet-side-shut", "1");
        return;
      }
      const clamped = Math.min(300, Math.max(200, size));
      setShut(false);
      setWidth(clamped);
      localStorage.setItem("rivet-side-shut", "0");
      localStorage.setItem("rivet-side-width", String(clamped));
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    setDragging(true);
    const end = () => setDragging(false);
    window.addEventListener("pointerup", end, { once: true });
  }
  const q = props.query.trim().toLowerCase();
  const projects = props.projects.filter((project) => {
    if (!q) return true;
    const nodes = props.nodes.filter((node) => node.projectId === project.id);
    return project.name.toLowerCase().includes(q) || project.code.toLowerCase().includes(q) || nodes.some((node) => node.name.toLowerCase().includes(q));
  });
  const hits = q ? props.items.filter((item) => `${item.num} ${item.title}`.toLowerCase().includes(q)).slice(0, 8) : [];

  function saveEdit() {
    if (!editing || editing.name.trim().length < 2) return;
    if (editing.kind === "project") props.onRenameProject(editing.id, editing.name.trim(), editing.icon);
    else props.onRenameTable(editing.id, editing.name.trim());
    setEditing(null);
  }

  function openPanel(button: HTMLButtonElement, projectId: string, nodeId: string) {
    const key = nodeId || projectId;
    if (panel?.key === key) {
      setPanel(null);
      return;
    }
    const rect = button.getBoundingClientRect();
    const narrow = window.innerWidth < 768;
    const width = narrow ? Math.min(320, window.innerWidth - 24) : 224;
    const left = narrow ? Math.max(12, (window.innerWidth - width) / 2) : Math.min(Math.max(8, rect.right + 8), window.innerWidth - width - 8);
    const top = Math.max(8, Math.min(narrow ? rect.bottom + 8 : rect.top, window.innerHeight - 320));
    setPanel({ key, projectId, nodeId, top, left, width });
  }

  return (
    <aside
      className={props.drawer ? "flex h-dvh w-[min(19rem,88vw)] max-w-full shrink-0 flex-col bg-side pb-[env(safe-area-inset-bottom)] text-side-fg" : cn("relative flex h-full shrink-0 flex-col bg-side text-side-fg", dragging ? "" : "side-ease")}
      style={props.drawer ? undefined : { width: shut ? 44 : width }}
    >
      {props.drawer ? null : <div role="separator" aria-orientation="vertical" aria-label="Resize sidebar" className="absolute top-0 -right-1 z-20 h-full w-2 cursor-col-resize" onPointerDown={startResize} />}
      {!props.drawer && shut ? (
        <button type="button" className="m-1 grid h-9 place-items-center border border-side-line text-sm" aria-label="Expand sidebar" onClick={() => setOpen(true)}>
          ›
        </button>
      ) : (
      <>
      <div className="space-y-2 px-3 pt-3">
        <div className="flex items-center gap-2 rounded-lg border border-side-line bg-side-inset px-2 py-1.5">
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-accent text-xs font-semibold text-accent-fg">{initials(props.spaceName)}</span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{props.spaceName || "Workspace"}</span>
            {props.platform ? null : <span className="block truncate text-[11px] text-side-muted">Workspace</span>}
          </span>
        </div>
        <div className="flex gap-1">
          {props.onAdd ? (
            <button type="button" className="flex h-9 min-w-0 flex-1 items-center justify-center gap-1 bg-accent text-sm font-semibold text-accent-fg" onClick={props.onAdd}>
              + Create Item
            </button>
          ) : null}
          <button type="button" className="grid h-9 w-9 shrink-0 place-items-center border border-side-line text-sm text-side-fg" aria-label={props.drawer ? "Close menu" : "Collapse sidebar"} onClick={() => (props.drawer && props.onClose ? props.onClose() : setOpen(false))}>
            ‹
          </button>
        </div>
        <input
          className="h-9 w-full rounded-sm border border-side-line bg-side-inset px-2 text-sm text-side-fg placeholder:text-side-muted"
          value={props.query}
          placeholder="Search..."
          aria-label="Search"
          onChange={(event) => props.onQuery(event.target.value)}
        />
      </div>
      <nav className="side-scroll min-h-0 flex-1 overflow-y-auto px-2 py-2" aria-label="Projects">
        <p className="px-2 pt-1 pb-1 text-[11px] font-semibold tracking-wide text-side-muted uppercase">Agile views</p>
        <NavButton active={props.view === "boards"} icon={<LayoutGrid className="size-4" />} label="Projects" count={props.projects.length} onClick={props.onProjects} />
        <NavButton active={props.view === "mine"} icon={<UserRound className="size-4" />} label="My items" onClick={props.onMyItems} />
        <NavButton active={props.view === "recent"} icon={<Clock className="size-4" />} label="My recent" onClick={props.onRecent} />
        <NavButton active={props.view === "activity"} icon={<Activity className="size-4" />} label="Activity" onClick={props.onActivity} />
        <NavButton active={props.view === "alerts"} icon={<Bell className="size-4" />} label="Notifications" count={props.noticeCount} pulse onClick={props.onAlerts} />
        <NavButton active={props.view === "inbox"} icon={<Bug className="size-4" />} label="Bugs" count={props.items.filter((item) => item.kind === "bug" && item.state === "new").length} onClick={props.onBugs} />
        {hits.length > 0 ? (
          <ul className="mt-1">
            {hits.map((item) => (
              <li key={item.id}>
                <button type="button" className="h-8 w-full truncate rounded-sm px-2 text-left text-sm text-side-muted hover:bg-side-hover hover:text-side-fg" onClick={() => props.onOpenItem(item.id)}>
                  #{item.num} {item.title}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="px-2 pt-3 pb-1 text-[11px] font-semibold tracking-wide text-side-muted uppercase">Favorites</p>
        <ul>
          {projects.map((project) => {
            const selected = props.projectId === project.id && props.view === "board" && !props.tableId;
            return (
              <li key={project.id}>
                {editing?.kind === "project" && editing.id === project.id ? (
                  <form
                    className="space-y-2 rounded-sm bg-side-inset p-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      saveEdit();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setEditing(null);
                    }}
                  >
                    <input className="h-8 w-full rounded-sm bg-side px-2 text-sm" value={editing.name} aria-label="Project name" onChange={(event) => setEditing({ ...editing, name: event.target.value })} />
                    <IconChoices value={editing.icon} onChange={(icon) => setEditing({ ...editing, icon })} />
                    <div className="flex gap-2">
                      <Button type="submit" variant="primary">Save</Button>
                      <Button type="button" onClick={() => setEditing(null)}>Cancel</Button>
                    </div>
                  </form>
                ) : (
                  <div
                    className={cn("group flex h-7 items-center pr-0.5", selected ? "bg-side-active" : "hover:bg-side-hover", over === `project:${project.id}` ? "ring-1 ring-inset ring-accent" : "")}
                    style={{ paddingLeft: 8 }}
                    onDragOver={(event) => {
                      if (props.meRole !== "superuser" || !carry || !canNest(props.nodes, carry, "")) return;
                      event.preventDefault();
                      setOver(`project:${project.id}`);
                    }}
                    onDragLeave={() => setOver((current) => current === `project:${project.id}` ? "" : current)}
                    onDrop={(event) => {
                      event.preventDefault();
                      const id = carry || event.dataTransfer.getData("text/plain");
                      setCarry("");
                      setOver("");
                      if (props.meRole === "superuser" && id) props.onMoveNode?.(id, project.id, "");
                    }}
                  >
                    {!project.locked ? (
                      <button type="button" className="grid size-5 shrink-0 place-items-center text-sm text-side-muted" aria-label={closed.includes(project.id) ? `Expand ${project.name}` : `Collapse ${project.name}`} onClick={() => toggleProject(project.id)}>
                        {closed.includes(project.id) ? "▸" : "▾"}
                      </button>
                    ) : <span className="size-5 shrink-0" />}
                    <button type="button" className="flex h-7 min-w-0 max-w-[calc(100%-3.25rem)] items-center gap-1.5 pl-1 text-left text-sm" onClick={() => props.onOpenProject(project.id)}>
                      {project.icon === "folder" && !closed.includes(project.id) ? <NodeMark kind="folder" open /> : <ProjectMark name={project.icon} />}
                      <span className="truncate">{project.name}</span>
                    </button>
                    {!project.locked && (props.meRole === "superuser" || project.ownerId === props.meId || (props.canManage && (project.visibility === "team" || project.ownerId === ""))) ? (
                      <button type="button" className="row-more grid size-7 shrink-0 place-items-center text-side-muted" aria-label={`Actions for ${project.name}`} aria-expanded={panel?.key === project.id} onClick={(event) => openPanel(event.currentTarget, project.id, "")}>
                        <MoreHorizontal className="size-4" />
                      </button>
                    ) : null}
                  </div>
                )}
                {!project.locked && !closed.includes(project.id) ? (
                  <>
                    <ul>
                      {props.nodes.some((node) => node.projectId === project.id && ["board", "list", "bugs", "view", "tests", "dashboard", "report"].includes(node.kind))
                        ? null
                        : (
                          [
                            { id: "bugs" as const, label: "Bugs" },
                            { id: "list" as const, label: "List" },
                            { id: "tests" as const, label: "Tests" },
                          ].map((item) => (
                            <li key={item.id}>
                              <button
                                type="button"
                                className={cn(
                                  "flex h-7 w-full items-center gap-1.5 text-left text-sm",
                                  props.view === item.id && props.projectId === project.id ? "bg-side-active text-side-fg" : "text-side-muted hover:bg-side-hover hover:text-side-fg",
                                )}
                                style={{ paddingLeft: 28 }}
                                onClick={() => props.onProjectView(project.id, item.id)}
                              >
                                <span className="size-5 shrink-0" />
                                <NodeMark kind={item.id === "bugs" ? "bugs" : item.id === "tests" ? "tests" : "list"} />
                                {item.label}
                              </button>
                            </li>
                          ))
                        )}
                    </ul>
                    <NodeList projectId={project.id} nodes={props.nodes} activeId={props.nodeId || props.tableId} canDrag={props.meRole === "superuser"} carry={carry} over={over} onCarry={setCarry} onOver={setOver} onMove={(id, parentId) => props.onMoveNode?.(id, project.id, parentId)} onOpen={props.onOpenNode} onMenu={(button, nodeId) => openPanel(button, project.id, nodeId)} />
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
        <PageLinks nodes={props.nodes} onOpen={props.onOpenNode} />
      </nav>
      {props.canManage ? (
        <div className="border-t border-side-line px-3 py-3">
          <button type="button" className="flex h-9 w-full items-center justify-center border border-accent bg-accent/15 text-sm font-semibold text-accent" onClick={() => setAddingProject(true)}>
            + Create
          </button>
        </div>
      ) : null}
      <p className="border-t border-side-line px-3 py-2 text-center text-[11px] text-side-muted tabular-nums">Version {RIVET_VERSION}</p>
      {addingProject ? (
        <div className="veil fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" onMouseDown={() => setAddingProject(false)}>
          <ProjectDraft
            onCancel={() => setAddingProject(false)}
            onCreate={async (input) => {
              await props.onCreateProject(input);
              setAddingProject(false);
            }}
          />
        </div>
      ) : null}
      {panel ? (
        <ActionPanel
          panel={panel}
          projects={props.projects}
          nodes={props.nodes}
          members={props.members}
          grants={props.grants}
          meId={props.meId}
          meRole={props.meRole}
          onClose={() => setPanel(null)}
          onRenameProject={(id, name, icon) => {
            props.onRenameProject(id, name, icon);
            setPanel(null);
          }}
          onRenameNode={(id, name) => {
            props.onRenameNode(id, name);
            setPanel(null);
          }}
          onCreateNode={async (input) => {
            await props.onCreateNode(input);
            setPanel(null);
          }}
          onSaveAccess={async (projectId, grants, visibility) => {
            await props.onSaveAccess(projectId, grants, visibility);
            setPanel(null);
          }}
          onSaveOwner={async (projectId, ownerId) => {
            await props.onSaveOwner(projectId, ownerId);
            setPanel(null);
          }}
          roles={props.roles}
          onSaveProjectRoles={async (projectId, roleIds) => {
            await props.onSaveProjectRoles(projectId, roleIds);
            setPanel(null);
          }}
          onDeleteNode={async (id) => {
            await props.onDeleteNode(id);
            setPanel(null);
          }}
          onCopyNode={async (id, projectId) => {
            await props.onCopyNode(id, projectId);
            setPanel(null);
          }}
          onArchiveProject={(id) => {
            props.onArchiveProject(id);
            setPanel(null);
          }}
        />
      ) : null}
      </>
      )}
    </aside>
  );
}

function canNest(nodes: ProjectNode[], movingId: string, parentId: string) {
  if (!movingId || movingId === parentId) return false;
  const blocked = new Set([movingId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const node of nodes) {
      if (blocked.has(node.parentId) && !blocked.has(node.id)) {
        blocked.add(node.id);
        grew = true;
      }
    }
  }
  return !blocked.has(parentId);
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "W";
  return parts.slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");
}

function PageLinks({ nodes, onOpen }: { nodes: ProjectNode[]; onOpen: (node: ProjectNode) => void }) {
  const pages = nodes.filter((node) => node.kind === "dashboard" || node.kind === "report");
  if (!pages.length) return null;
  return (
    <>
      <p className="px-2 pt-3 pb-1 text-[11px] font-semibold tracking-wide text-side-muted uppercase">Pages</p>
      <ul>
        {pages.map((node) => (
          <li key={node.id}>
            <button type="button" className="flex h-8 w-full items-center gap-2 rounded-sm px-2 text-left text-sm text-side-muted hover:bg-side-hover hover:text-side-fg" onClick={() => onOpen(node)}>
              <NodeMark kind={node.kind} />
              <span className="truncate">{node.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function NavButton({ active, icon, label, count, pulse, onClick }: { active: boolean; icon: ReactNode; label: string; count?: number; pulse?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={cn("flex h-8 w-full items-center gap-2 rounded-sm px-2 text-left text-sm", active ? "bg-side-active" : "hover:bg-side-hover")} onClick={onClick}>
      {icon}
      <span className="truncate">{label}</span>
      {count ? <span className={cn("ml-auto rounded-full px-1.5 text-xs", pulse ? "bg-bad text-white" : "bg-side-hover text-side-fg", pulse && "rivet-blink")}>{count}</span> : null}
    </button>
  );
}

function NodeList({
  projectId,
  nodes,
  activeId,
  canDrag,
  carry,
  over,
  onCarry,
  onOver,
  onMove,
  onOpen,
  onMenu,
}: {
  projectId: string;
  nodes: ProjectNode[];
  activeId: string | null;
  canDrag: boolean;
  carry: string;
  over: string;
  onCarry: (id: string) => void;
  onOver: (id: string) => void;
  onMove: (id: string, parentId: string) => void;
  onOpen: (node: ProjectNode) => void;
  onMenu: (button: HTMLButtonElement, nodeId: string) => void;
}) {
  const [shut, setShut] = useState<string[]>([]);
  const mine = nodes.filter((node) => node.projectId === projectId);
  if (!mine.length) return null;
  return (
    <NodeBranch
      nodes={mine}
      parentId=""
      depth={0}
      activeId={activeId}
      shut={shut}
      canDrag={canDrag}
      carry={carry}
      over={over}
      onCarry={onCarry}
      onOver={onOver}
      onMove={onMove}
      onToggle={(id) => setShut((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])}
      onOpen={onOpen}
      onMenu={onMenu}
    />
  );
}

function NodeBranch({
  nodes,
  parentId,
  depth,
  activeId,
  shut,
  canDrag,
  carry,
  over,
  onCarry,
  onOver,
  onMove,
  onToggle,
  onOpen,
  onMenu,
}: {
  nodes: ProjectNode[];
  parentId: string;
  depth: number;
  activeId: string | null;
  shut: string[];
  canDrag: boolean;
  carry: string;
  over: string;
  onCarry: (id: string) => void;
  onOver: (id: string) => void;
  onMove: (id: string, parentId: string) => void;
  onToggle: (id: string) => void;
  onOpen: (node: ProjectNode) => void;
  onMenu: (button: HTMLButtonElement, nodeId: string) => void;
}) {
  const rows = nodes.filter((node) => node.parentId === parentId).slice().sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
  if (rows.length === 0) return null;
  return (
    <ul>
      {rows.map((node) => {
        const children = nodes.some((child) => child.parentId === node.id);
        const open = children && !shut.includes(node.id);
        const active = activeId === node.id || activeId === node.tableId;
        return (
          <li key={node.id}>
            <div
              className={cn("group flex h-7 items-center pr-0.5", active ? "bg-side-active" : "hover:bg-side-hover", over === node.id ? "ring-1 ring-inset ring-accent" : "")}
              style={{ paddingLeft: 28 + depth * 16 }}
              onDragOver={(event) => {
                if (!canDrag || node.kind !== "folder" || !canNest(nodes, carry, node.id)) return;
                event.preventDefault();
                onOver(node.id);
              }}
              onDragLeave={() => onOver(over === node.id ? "" : over)}
              onDrop={(event) => {
                event.preventDefault();
                const id = carry || event.dataTransfer.getData("text/plain");
                onCarry("");
                onOver("");
                if (node.kind === "folder" && id && canNest(nodes, id, node.id)) onMove(id, node.id);
              }}
            >
              {children ? (
                <button type="button" className="grid size-5 shrink-0 place-items-center text-sm text-side-muted" aria-label={open ? "Collapse" : "Expand"} onClick={() => onToggle(node.id)}>{open ? "▾" : "▸"}</button>
              ) : <span className="size-5 shrink-0" />}
              <button
                type="button"
                draggable={canDrag}
                className={cn("flex h-7 min-w-0 flex-1 items-center gap-1.5 pl-1 text-left text-sm text-side-muted", canDrag ? "cursor-grab" : "")}
                onDragStart={(event) => {
                  event.dataTransfer.setData("text/plain", node.id);
                  event.dataTransfer.effectAllowed = "move";
                  onCarry(node.id);
                }}
                onDragEnd={() => { onCarry(""); onOver(""); }}
                onClick={() => onOpen(node)}
              >
                <NodeMark kind={node.kind} open={open} />
                <span className="truncate">{node.name}</span>
              </button>
              <button type="button" className="row-more grid size-7 shrink-0 place-items-center text-side-muted" aria-label={`Actions for ${node.name}`} onClick={(event) => onMenu(event.currentTarget, node.id)}>
                <MoreHorizontal className="size-4" />
              </button>
            </div>
            {open ? (
              <NodeBranch nodes={nodes} parentId={node.id} depth={depth + 1} activeId={activeId} shut={shut} canDrag={canDrag} carry={carry} over={over} onCarry={onCarry} onOver={onOver} onMove={onMove} onToggle={onToggle} onOpen={onOpen} onMenu={onMenu} />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

const CREATE_KINDS: { id: NodeKind; label: string }[] = [
  { id: "folder", label: "Folder" },
  { id: "dashboard", label: "Dashboard" },
  { id: "report", label: "Report" },
  { id: "view", label: "One-by-one view" },
  { id: "list", label: "List" },
  { id: "board", label: "Board" },
];

function plural(label: string) {
  if (/[^aeiou]y$/i.test(label)) return `${label.slice(0, -1)}ies`;
  if (label.endsWith("s")) return label;
  return `${label}s`;
}

function ActionPanel(props: {
  panel: PanelState;
  projects: Project[];
  nodes: ProjectNode[];
  members: Member[];
  grants: { projectId: string; userId: string; access: "read" | "write" }[];
  meId: string;
  meRole: Role;
  onClose: () => void;
  onRenameProject: (id: string, name: string, icon: ProjectIcon) => void;
  onRenameNode: (id: string, name: string) => void;
  onCreateNode: (input: { projectId: string; parentId: string; kind: NodeKind; name: string; entity: string; stateFilter: string }) => Promise<void>;
  onSaveAccess: (projectId: string, grants: { userId: string; access: "read" | "write" }[], visibility: ProjectVisibility) => Promise<void>;
  onSaveOwner: (projectId: string, ownerId: string) => Promise<void>;
  onDeleteNode: (id: string) => Promise<void>;
  onCopyNode: (id: string, projectId: string) => Promise<void>;
  onArchiveProject: (id: string) => void;
  roles: { id: string; name: string }[];
  onSaveProjectRoles: (projectId: string, roleIds: string[]) => Promise<void>;
}) {
  const { panel } = props;
  const project = props.projects.find((item) => item.id === panel.projectId);
  const node = props.nodes.find((item) => item.id === panel.nodeId);
  const govern = props.meRole === "superuser" || (project?.ownerId !== "" && project?.ownerId === props.meId);
  const insideFolder = node?.kind === "folder";
  const [mode, setMode] = useState<"menu" | "create" | "access" | "owner" | "rename" | "delete" | "roles" | "copy">("menu");
  const [roleIds, setRoleIds] = useState<string[]>(project?.roleIds ?? []);
  const [kindsOpen, setKindsOpen] = useState(false);
  const [kind, setKind] = useState<NodeKind>("list");
  const [name, setName] = useState(node?.name ?? project?.name ?? "");
  const [entity, setEntity] = useState("bug");
  const [stateFilter, setStateFilter] = useState("");
  const [visibility, setVisibility] = useState<ProjectVisibility>(project?.visibility ?? "locked");
  const [picked, setPicked] = useState<{ userId: string; access: "read" | "write" }[]>(
    props.grants
      .filter((grant) => grant.projectId === panel.projectId && grant.userId !== project?.ownerId && grant.userId !== props.meId)
      .map((grant) => ({ userId: grant.userId, access: grant.access === "read" ? "read" : "write" })),
  );
  const [personQuery, setPersonQuery] = useState("");
  const [grantAccess, setGrantAccess] = useState<"read" | "write">("write");
  const [copyTo, setCopyTo] = useState("");
  const [ownerId, setOwnerId] = useState(project?.ownerId ?? "");
  const people = props.members.filter(
    (member) => member.role !== "pending" && !member.disabled && member.role !== "superuser" && member.userId !== project?.ownerId && member.userId !== props.meId,
  );
  const owners = props.members.filter((member) => member.role !== "pending" && !member.disabled);
  if (!project) return null;
  const kinds = CREATE_KINDS;
  return (
    <>
    <div className="pop-in fixed z-[60] max-h-[min(32rem,calc(100dvh-1rem))] overflow-y-auto rounded-sm border border-line bg-elev p-2 text-fg shadow-lg" style={{ top: panel.top, left: panel.left, width: mode === "access" ? Math.max(panel.width, 300) : panel.width }} role="menu">
      <div className="mb-1 flex items-center justify-between">
        <p className="truncate text-xs font-semibold tracking-wide text-muted uppercase">{node?.name ?? project.name}</p>
        <button type="button" className="px-1 text-sm text-muted" onClick={props.onClose} aria-label="Close">
          ×
        </button>
      </div>
      {mode === "menu" ? (
        <div className="space-y-0.5">
          {!node || insideFolder ? (
            <button type="button" className="flex h-8 w-full items-center rounded-sm px-2 text-left text-sm hover:bg-subtle" onClick={() => setKindsOpen((open) => !open)}>
              Create
              <span className="ml-auto text-muted">›</span>
            </button>
          ) : null}
          <button type="button" className="block h-8 w-full rounded-sm px-2 text-left text-sm hover:bg-subtle" onClick={() => { setKindsOpen(false); setMode("rename"); }}>
            Rename
          </button>
          {!node && govern ? (
            <>
              <button type="button" className="block h-8 w-full rounded-sm px-2 text-left text-sm hover:bg-subtle" onClick={() => { setKindsOpen(false); setMode("access"); }}>
                Access
              </button>
              <button type="button" className="block h-8 w-full rounded-sm px-2 text-left text-sm hover:bg-subtle" onClick={() => { setKindsOpen(false); setMode("owner"); }}>
                Owner
              </button>
            </>
          ) : null}
          {!node && props.meRole === "superuser" ? (
            <button type="button" className="block h-8 w-full rounded-sm px-2 text-left text-sm hover:bg-subtle" onClick={() => { setKindsOpen(false); setMode("roles"); }}>
              Who can see it
            </button>
          ) : null}
          {node ? (
            <>
              <button type="button" className="block h-8 w-full rounded-sm px-2 text-left text-sm hover:bg-subtle" onClick={() => void props.onCopyNode(node.id, project.id)}>
                Clone
              </button>
              <button type="button" className="block h-8 w-full rounded-sm px-2 text-left text-sm hover:bg-subtle" onClick={() => { setKindsOpen(false); setCopyTo(""); setMode("copy"); }}>
                Copy to project
              </button>
              <button type="button" className="block h-8 w-full rounded-sm px-2 text-left text-sm text-bad hover:bg-subtle" onClick={() => { setKindsOpen(false); setMode("delete"); }}>
                Delete
              </button>
            </>
          ) : null}
          {!node && props.meRole === "superuser" ? (
            <button type="button" className="block h-8 w-full rounded-sm px-2 text-left text-sm text-bad hover:bg-subtle" onClick={() => props.onArchiveProject(project.id)}>
              Archive project
            </button>
          ) : null}
        </div>
      ) : null}
      {mode === "create" ? (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim().length < 2) return;
            void props.onCreateNode({
              projectId: project.id,
              parentId: insideFolder && node ? node.id : "",
              kind,
              name: name.trim(),
              entity: kind === "view" || kind === "board" || kind === "list" ? entity : "",
              stateFilter: kind === "view" || kind === "board" || kind === "list" ? stateFilter : "",
            });
          }}
        >
          <input className="h-8 w-full rounded-sm border border-line px-2 text-sm" value={name} placeholder="Name" aria-label="Name" autoFocus onChange={(event) => setName(event.target.value)} />
          {kind === "view" || kind === "board" || kind === "list" ? (
            <>
              <select className="h-8 w-full rounded-sm border border-line px-2 text-sm" aria-label="Entity" value={entity} onChange={(event) => setEntity(event.target.value)}>
                {kind === "view" ? null : <option value="">Everything in the project</option>}
                {KINDS.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
              <select className="h-8 w-full rounded-sm border border-line px-2 text-sm" aria-label="State" value={stateFilter} onChange={(event) => setStateFilter(event.target.value)}>
                <option value="">Any state</option>
                {STATES.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </>
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" variant="primary" disabled={name.trim().length < 2}>Create</Button>
            <Button type="button" onClick={() => setMode("menu")}>Back</Button>
          </div>
        </form>
      ) : null}
      {mode === "rename" ? (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim().length < 2) return;
            if (node) props.onRenameNode(node.id, name.trim());
            else props.onRenameProject(project.id, name.trim(), project.icon);
          }}
        >
          <input className="h-8 w-full rounded-sm border border-line px-2 text-sm" value={name} aria-label="Name" onChange={(event) => setName(event.target.value)} />
          <div className="flex gap-2">
            <Button type="submit" variant="primary" disabled={name.trim().length < 2}>Save</Button>
            <Button type="button" onClick={() => setMode("menu")}>Back</Button>
          </div>
        </form>
      ) : null}
      {mode === "access" ? (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void props.onSaveAccess(project.id, picked, visibility);
          }}
        >
          <p className="text-xs text-muted">Select one. Then search for a person.</p>
          {([
            ["hidden", "Hide", "Checked people can open it. Everyone else will not see this project."],
            ["locked", "Access Deny", "Checked people can open it. Everyone else sees the name and gets access denied."],
            ["team", "Available", "Everyone can open it. Search only to set Read only or Read and write for someone."],
          ] as const).map(([id, label, hint]) => (
            <label key={id} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={visibility === id}
                onChange={() => setVisibility(id)}
              />
              <span>
                {label}
                {visibility === id ? <span className="mt-0.5 block text-xs text-muted">{hint}</span> : null}
              </span>
            </label>
          ))}
          <label className="block text-xs text-muted">
            Give access to
            <input
              className="mt-1 h-8 w-full rounded-sm border border-line px-2 text-sm text-fg"
              value={personQuery}
              placeholder="Name"
              aria-label="Give access to"
              onChange={(event) => setPersonQuery(event.target.value)}
            />
          </label>
          {personQuery.trim() ? (
            <ul className="max-h-28 overflow-auto rounded-sm border border-line">
              {people
                .filter((person) => {
                  const q = personQuery.trim().toLowerCase();
                  return !picked.some((grant) => grant.userId === person.userId) && (`${person.name} ${person.username}`.toLowerCase().includes(q));
                })
                .slice(0, 6)
                .map((person) => (
                  <li key={person.userId}>
                    <button
                      type="button"
                      className="block h-8 w-full truncate px-2 text-left text-sm hover:bg-subtle"
                      onClick={() => {
                        setPicked((current) => [...current, { userId: person.userId, access: grantAccess }]);
                        setPersonQuery("");
                      }}
                    >
                      {person.name}
                    </button>
                  </li>
                ))}
            </ul>
          ) : null}
          <p className="text-xs text-muted">Type of access</p>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={grantAccess === "write"} onChange={() => setGrantAccess("write")} />
            Read and write
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={grantAccess === "read"} onChange={() => setGrantAccess("read")} />
            Read only
          </label>
          {picked.length > 0 ? (
            <ul className="max-h-28 space-y-1 overflow-auto">
              {picked.map((grant) => {
                const person = props.members.find((member) => member.userId === grant.userId);
                return (
                  <li key={grant.userId} className="flex items-center gap-1 text-xs">
                    <span className="min-w-0 flex-1 truncate">{person?.name ?? "User"}</span>
                    <span className="text-muted">{grant.access === "read" ? "Read only" : "Read and write"}</span>
                    <button type="button" className="px-1 text-faint" aria-label={`Remove ${person?.name ?? "user"}`} onClick={() => setPicked((current) => current.filter((item) => item.userId !== grant.userId))}>×</button>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" variant="primary">Save</Button>
            <Button type="button" onClick={() => setMode("menu")}>Back</Button>
          </div>
        </form>
      ) : null}
      {mode === "roles" && project ? (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void props.onSaveProjectRoles(project.id, roleIds);
          }}
        >
          <p className="text-xs text-muted">People you give access to can always see this project. These roles can see it too.</p>
          {props.roles.map((entry) => (
            <label key={entry.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={roleIds.includes(entry.id)}
                onChange={(event) => setRoleIds((current) => event.target.checked ? [...current, entry.id] : current.filter((id) => id !== entry.id))}
              />
              {entry.name}
            </label>
          ))}
          <Button type="submit">Save</Button>
        </form>
      ) : null}
      {mode === "copy" && node ? (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!copyTo) return;
            void props.onCopyNode(node.id, copyTo);
          }}
        >
          <p className="text-xs text-muted">The copy keeps the same name. It shows that project's own items.</p>
          <select className="h-8 w-full rounded-sm border border-line px-2 text-sm" aria-label="Project" value={copyTo} onChange={(event) => setCopyTo(event.target.value)}>
            <option value="">Choose a project</option>
            {props.projects.filter((item) => item.id !== project.id && !item.locked).map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <Button type="submit" variant="primary" disabled={!copyTo}>Copy</Button>
            <Button type="button" onClick={() => setMode("menu")}>Back</Button>
          </div>
        </form>
      ) : null}
      {mode === "delete" && node ? (
        <div className="space-y-2">
          <p className="text-sm">Delete {node.name}? A folder takes what is inside it.</p>
          <div className="flex gap-2">
            <Button type="button" variant="danger" onClick={() => void props.onDeleteNode(node.id)}>Delete</Button>
            <Button type="button" onClick={() => setMode("menu")}>Cancel</Button>
          </div>
        </div>
      ) : null}
      {mode === "owner" ? (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!ownerId) return;
            void props.onSaveOwner(project.id, ownerId);
          }}
        >
          <p className="text-xs text-muted">Only the current owner or a super user can change this.</p>
          <select className="h-8 w-full rounded-sm border border-line px-2 text-sm" aria-label="Owner" value={ownerId} onChange={(event) => setOwnerId(event.target.value)}>
            <option value="">Choose</option>
            {owners.map((person) => (
              <option key={person.userId} value={person.userId}>{person.name}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <Button type="submit" variant="primary" disabled={!ownerId}>Save</Button>
            <Button type="button" onClick={() => setMode("menu")}>Back</Button>
          </div>
        </form>
      ) : null}
    </div>
    {kindsOpen && mode === "menu" ? (
      <div className="fixed z-50 max-h-[70vh] w-52 overflow-auto rounded-sm border border-line bg-elev p-2 text-fg shadow-lg" style={{ top: panel.top, left: panel.left + 232 }} role="menu">
        {kinds.map((item) => (
          <button
            key={item.id}
            type="button"
            className="flex h-8 w-full items-center gap-2 rounded-sm px-2 text-left text-sm hover:bg-subtle"
            onClick={() => {
              setKind(item.id);
              setEntity(item.id === "board" || item.id === "list" ? "" : "bug");
              setName("");
              setKindsOpen(false);
              setMode("create");
            }}
          >
            <NodeMark kind={item.id} />
            {item.label}
          </button>
        ))}
        <p className="mt-2 px-2 pt-2 text-[11px] font-semibold tracking-wide text-muted uppercase">Lists</p>
        {KINDS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="flex h-8 w-full items-center gap-2 rounded-sm px-2 text-left text-sm hover:bg-subtle"
            onClick={() => {
              void props.onCreateNode({
                projectId: project.id,
                parentId: insideFolder && node ? node.id : "",
                kind: "view",
                name: plural(item.label),
                entity: item.id,
                stateFilter: "",
              });
            }}
          >
            <NodeMark kind="list" />
            {plural(item.label)}
          </button>
        ))}
      </div>
    ) : null}
    </>
  );
}

function ProjectDraft({
  onCreate,
  onCancel,
}: {
  onCreate: (input: { code: string; name: string; description: string; icon: ProjectIcon; visibility: ProjectVisibility }) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [icon, setIcon] = useState<ProjectIcon>(PROJECT_ICONS[0]);
  const [visibility, setVisibility] = useState<ProjectVisibility>("locked");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="w-full max-w-md space-y-3 rounded-md border border-line bg-elev p-5 text-fg shadow-lg"
      onMouseDown={(event) => event.stopPropagation()}
      onSubmit={(event) => {
        event.preventDefault();
        setBusy(true);
        void onCreate({ code: "", name, description: "", icon, visibility }).finally(() => setBusy(false));
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") onCancel();
      }}
    >
      <h2 className="text-lg font-semibold">New project</h2>
      <label className="block text-sm text-muted">
        Project name
        <input className="mt-1 h-10 w-full rounded-sm border border-line bg-elev px-2 text-sm text-fg" value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="block text-sm text-muted">
        If someone has no access
        <select className="mt-1 h-10 w-full rounded-sm border border-line bg-elev px-2 text-sm text-fg" value={visibility} onChange={(event) => setVisibility(event.target.value as ProjectVisibility)}>
          <option value="locked">Show the name, access denied</option>
          <option value="hidden">Hide it completely</option>
        </select>
      </label>
      <p className="text-sm text-muted">Project type</p>
      <IconChoices value={icon} onChange={setIcon} surface="page" />
      <p className="text-xs text-muted">{PROJECT_TYPES[icon].label}. {PROJECT_TYPES[icon].hint} You can rename, delete, clone, or copy any of them later.</p>
      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={busy || name.trim().length < 2}>
          Create project
        </Button>
        <Button type="button" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
