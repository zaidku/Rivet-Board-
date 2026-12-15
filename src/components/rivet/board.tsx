import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import {
  KINDS,
  PRIORITIES,
  STATES,
  TIERS,
  labelOf,
  type Item,
  type Kind,
  type LinkRow,
  type Priority,
  type Relation,
  type StateId,
  type Tier,
} from "@/lib/work/model";
import { cn } from "@/lib/utils";

const META: Partial<Record<Kind, { text: string; bar: string; mark: ReactNode }>> = {
  epic: { text: "text-entity-epic", bar: "bg-entity-epic", mark: <EpicMark /> },
  feature: { text: "text-entity-feature", bar: "bg-entity-feature", mark: <FeatureMark /> },
  story: { text: "text-entity-story", bar: "bg-entity-story", mark: <StoryMark /> },
  bug: { text: "text-entity-bug", bar: "bg-entity-bug", mark: <BugMark /> },
  task: { text: "text-entity-task", bar: "bg-entity-task", mark: <TaskMark /> },
  test_case: { text: "text-entity-case", bar: "bg-entity-case", mark: <CaseMark /> },
  test_plan: { text: "text-entity-plan", bar: "bg-entity-plan", mark: <PlanMark /> },
  test_run: { text: "text-entity-run", bar: "bg-entity-run", mark: <RunMark /> },
};

export function entityColor(kind: Kind) {
  return KINDS.find((item) => item.id === kind)?.color ?? "#66707a";
}

export function kindTone(kind: Kind) {
  return META[kind]?.text ?? "text-fg";
}

export function EntityMark({ kind }: { kind: Kind }) {
  const meta = META[kind];
  if (meta) {
    return (
      <span className={cn("grid size-4 shrink-0 place-items-center", meta.text)} aria-hidden>
        {meta.mark}
      </span>
    );
  }
  if (kind === "block" || kind === "impediment") {
    return (
      <span className="grid size-4 shrink-0 place-items-center text-bad" aria-hidden>
        <svg viewBox="0 0 16 16" className="size-3.5">
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M4.2 11.8 11.8 4.2" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </span>
    );
  }
  return <span className="size-2.5 shrink-0 rounded-full" style={{ background: entityColor(kind) }} aria-hidden />;
}

export function priorityTone(priority: Priority) {
  if (priority === "critical") return "text-bad";
  if (priority === "high") return "text-warn";
  return "text-faint";
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  return (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
}

type Props = {
  items: Item[];
  links?: LinkRow[];
  showRelations?: boolean;
  enabled?: string[];
  states?: string[];
  workflows?: { kind: Kind; states: { id: string; name: string }[] }[];
  hideEmpty?: boolean;
  onOpen: (id: string) => void;
  onMove: (id: string, state: string, tier: Tier) => void;
  onAdd?: () => void;
};

const COLUMN_KEY = "rivet-columns";
const COLUMN_MIN = 180;
const COLUMN_MAX = 760;
const COLUMN_DEFAULT = 340;
const LANES = [{ id: "" as Tier, label: "No value" }, ...TIERS.map((tier) => ({ id: tier.id as Tier, label: tier.label }))];

type ColumnPrefs = { widths: Partial<Record<string, number>>; collapsed: string[] };

function readColumns(): ColumnPrefs {
  if (typeof window === "undefined") return { widths: {}, collapsed: [] };
  try {
    const raw = JSON.parse(window.localStorage.getItem(COLUMN_KEY) ?? "{}") as ColumnPrefs;
    return { widths: raw.widths ?? {}, collapsed: raw.collapsed ?? [] };
  } catch {
    return { widths: {}, collapsed: [] };
  }
}

export function Board({ items, links = [], showRelations = false, enabled = [], states = [], workflows = [], hideEmpty = false, onOpen, onMove, onAdd }: Props) {
  const [over, setOver] = useState<string | null>(null);
  const [canDrag, setCanDrag] = useState(false);
  const [widths, setWidths] = useState<Partial<Record<string, number>>>({});
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [shutLanes, setShutLanes] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = readColumns();
    setWidths(saved.widths);
    setCollapsed(saved.collapsed);
    try {
      const lanes = JSON.parse(window.localStorage.getItem("rivet-lanes") ?? "[]");
      setShutLanes(Array.isArray(lanes) ? lanes.filter((item) => typeof item === "string") : []);
    } catch {
      setShutLanes([]);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(COLUMN_KEY, JSON.stringify({ widths, collapsed }));
    window.localStorage.setItem("rivet-lanes", JSON.stringify(shutLanes));
  }, [widths, collapsed, shutLanes, ready]);

  useEffect(() => {
    const media = window.matchMedia("(pointer: fine)");
    const apply = () => setCanDrag(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const clear = () => setOver(null);
    window.addEventListener("dragend", clear);
    return () => window.removeEventListener("dragend", clear);
  }, []);

  function toggle(id: string) {
    setCollapsed((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function startResize(id: string, event: ReactPointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const start = widths[id] ?? COLUMN_DEFAULT;
    const move = (next: PointerEvent) => {
      const width = Math.min(COLUMN_MAX, Math.max(COLUMN_MIN, start + next.clientX - startX));
      setWidths((current) => ({ ...current, [id]: width }));
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  }

  function laneName(id: Tier) {
    return id || "none";
  }

  function toggleLane(id: Tier) {
    const key = laneName(id);
    setShutLanes((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
  }

  const kinds = [...new Set(items.map((item) => item.kind))];
  const flow = kinds.length === 1 ? workflows.find((row) => row.kind === kinds[0]) : undefined;
  const usingFlow = Boolean(flow && flow.states.length > 0);
  const chosen = usingFlow
    ? flow!.states.map((state) => ({ id: state.id, label: state.name }))
    : (states.length > 0 && states.length < STATES.length ? STATES.filter((state) => states.includes(state.id)) : [...STATES]).map((state) => ({ id: state.id, label: state.label }));
  const stray = items.some((item) => !chosen.some((state) => state.id === item.state));
  const columns = [...chosen.map((state) => state.id), ...((!usingFlow && chosen.length < STATES.length) || stray ? ["rest"] : [])];
  const sheet = useRef<HTMLDivElement>(null);
  const cards = useRef<Record<string, HTMLDivElement | null>>({});
  const [arrows, setArrows] = useState<{ id: string; d: string; color: string; group: string }[]>([]);
  const [phone, setPhone] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const apply = () => setPhone(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useLayoutEffect(() => {
    const root = sheet.current;
    if (!showRelations || !root) {
      setArrows([]);
      return;
    }
    function measure() {
      if (!root) return;
      const bounds = root.getBoundingClientRect();
      const visible = new Set(items.map((item) => item.id));
      const next: { id: string; d: string; color: string; group: string }[] = [];
      function curve(id: string, fromId: string, toId: string, group: string, color: string, bend: number) {
        const from = cards.current[fromId];
        const to = cards.current[toId];
        if (!from || !to) return;
        const a = from.getBoundingClientRect();
        const b = to.getBoundingClientRect();
        const ax = a.left - bounds.left + a.width / 2;
        const ay = a.top - bounds.top + a.height / 2;
        const bx = b.left - bounds.left + b.width / 2;
        const by = b.top - bounds.top + b.height / 2;
        const dx = bx - ax;
        const dy = by - ay;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const x1 = ax + ux * Math.min(a.width, a.height) * 0.45;
        const y1 = ay + uy * Math.min(a.width, a.height) * 0.45;
        const x2 = bx - ux * Math.min(b.width, b.height) * 0.48;
        const y2 = by - uy * Math.min(b.width, b.height) * 0.48;
        next.push({ id, group, color, d: `M ${x1} ${y1} Q ${(x1 + x2) / 2 - uy * bend} ${(y1 + y2) / 2 + ux * bend} ${x2} ${y2}` });
      }
      for (const link of links) {
        if (!visible.has(link.fromId) || !visible.has(link.toId)) continue;
        if (link.relation === "parent") {
          if (enabled.includes("children")) curve(`${link.id}-child`, link.fromId, link.toId, "children", "#2f9e44", 22);
          if (enabled.includes("parents")) curve(`${link.id}-parent`, link.toId, link.fromId, "parents", "#1c7ed6", -22);
        } else if (link.relation === "blocks" && enabled.includes("blockers")) {
          curve(link.id, link.fromId, link.toId, "blockers", "#e03131", 12);
        } else if (link.relation === "relates" && enabled.includes("relations")) {
          curve(link.id, link.fromId, link.toId, "relations", "#9c36b5", 16);
        } else if (link.relation === "duplicate" && enabled.includes("duplicates")) {
          curve(link.id, link.fromId, link.toId, "duplicates", "#f08c00", -16);
        }
      }
      setArrows(next);
    }
    measure();
    const scroller = root.parentElement;
    window.addEventListener("resize", measure);
    scroller?.addEventListener("scroll", measure);
    return () => {
      window.removeEventListener("resize", measure);
      scroller?.removeEventListener("scroll", measure);
    };
  }, [items, links, showRelations, enabled, widths, collapsed, shutLanes, hideEmpty]);

  return (
    <div className="board-sheet -mx-4 h-[calc(100dvh-9rem)] overflow-auto">
      <div
        ref={sheet}
        className="board-grid relative grid h-max w-max min-w-full"
        style={{ gridTemplateColumns: `${phone ? "4.5rem" : "7.5rem"} ${columns.map((id) => (id === "rest" || collapsed.includes(id) ? "2.25rem" : `${widths[id] ?? (phone ? 220 : COLUMN_DEFAULT)}px`)).join(" ")}` }}
      >
        {showRelations ? (
          <svg className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible" aria-hidden>
            <defs>
              {RELATION_GROUPS.map((group) => (
                <marker key={group.id} id={`board-${group.id}`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0 0 L8 4 L0 8 Z" fill={group.color} />
                </marker>
              ))}
            </defs>
            {arrows.map((arrow) => (
              <path key={arrow.id} d={arrow.d} fill="none" stroke={arrow.color} strokeWidth="2" markerEnd={`url(#board-${arrow.group})`} />
            ))}
          </svg>
        ) : null}
        <div className="board-cell board-sticky sticky top-0 left-0 z-30" />
        {columns.map((id) => {
          const label = id === "rest" ? "All" : chosen.find((state) => state.id === id)?.label ?? id;
          const shut = id === "rest" || collapsed.includes(id);
          const count = id === "rest" ? items.filter((item) => !chosen.some((entry) => entry.id === item.state)).length : items.filter((item) => item.state === id).length;
          return (
            <div key={id} className="board-cell board-sticky sticky top-0 z-20 relative flex items-center gap-1 px-1 py-2">
              {shut ? (
                <button type="button" className="flex h-24 w-full flex-col items-center gap-2" onClick={() => { if (id !== "rest") toggle(id); }} aria-expanded={false} disabled={id === "rest"}>
                  <span className="text-sm text-muted">{id === "rest" ? "" : "›"}</span>
                  <span className="text-sm font-semibold [writing-mode:vertical-rl]">{label}</span>
                  <span className="grid min-h-6 min-w-6 place-items-center rounded-full bg-elev px-1.5 text-xs text-muted tabular-nums">{count}</span>
                </button>
              ) : (
                <>
                  <button type="button" className="grid size-8 place-items-center text-muted" aria-label={`Collapse ${label}`} onClick={() => toggle(id)}>‹</button>
                  {id === "new" && onAdd ? (
                    <button type="button" className="grid size-7 place-items-center rounded-sm text-base font-semibold text-muted hover:bg-elev hover:text-fg" aria-label="Add item" onClick={onAdd}>+</button>
                  ) : null}
                  <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    <h2 className="truncate text-sm font-semibold">{label}</h2>
                    <span className="grid min-h-6 min-w-6 shrink-0 place-items-center rounded-full bg-elev px-1.5 text-xs text-muted tabular-nums">{count}</span>
                  </div>
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={`Resize ${label}`}
                    className="absolute top-0 right-0 h-full w-3 cursor-col-resize"
                    onPointerDown={(event) => startResize(id, event)}
                  />
                </>
              )}
            </div>
          );
        })}
        {LANES.map((lane) => {
          const laneShut = shutLanes.includes(laneName(lane.id));
          const laneItems = items.filter((item) => (item.tier || "") === lane.id);
          if (hideEmpty && laneItems.length === 0) return null;
          return (
            <div key={laneName(lane.id)} className="contents">
              <div className="board-cell board-sticky sticky left-0 z-10 h-full">
                <div
                  role="button"
                  tabIndex={0}
                  className="flex cursor-pointer items-center gap-1 px-1 py-2 text-left text-sm font-semibold"
                  aria-expanded={!laneShut}
                  onClick={() => toggleLane(lane.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      toggleLane(lane.id);
                    }
                  }}
                >
                  <span className="text-base text-muted">{laneShut ? "▸" : "▾"}</span>
                  <span className="min-w-0 flex-1 truncate">{lane.label}</span>
                  <span className="tabular-nums text-xs text-muted">{laneItems.length}</span>
                </div>
              </div>
              {columns.map((id) => {
                const column = id === "rest" ? laneItems.filter((item) => !chosen.some((entry) => entry.id === item.state)) : laneItems.filter((item) => item.state === id);
                const cell = `${laneName(lane.id)}:${id}`;
                const shut = id === "rest" || collapsed.includes(id);
                return (
                  <div
                    key={cell}
                    className={cn("board-cell relative h-full min-h-16 p-1.5", over === cell && "bg-subtle", (laneShut || id === "rest") && "min-h-8")}
                    onDragOver={(event) => {
                      if (id === "rest") return;
                      event.preventDefault();
                      setOver(cell);
                    }}
                    onDrop={(event) => {
                      if (id === "rest") return;
                      event.preventDefault();
                      const itemId = event.dataTransfer.getData("text/plain");
                      setOver(null);
                      if (itemId) onMove(itemId, id, lane.id);
                    }}
                  >
                    {shut || laneShut ? (
                      <div className="flex flex-wrap gap-1">
                        {column.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className={cn("h-2.5 w-6 rounded-sm", barTone(item))}
                            aria-label={`#${item.num} ${item.title}`}
                            onClick={() => onOpen(item.id)}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
                        {column.map((item) => (
                          <Card key={item.id} item={item} canDrag={canDrag} cardRef={(node) => { cards.current[item.id] = node; }} onOpen={() => onOpen(item.id)} />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function lateAfter(item: Item) {
  if (item.priority === "critical") return 2;
  if (item.priority === "high") return 4;
  return 7;
}

function paceOf(item: Item) {
  if (item.state === "new") return "fresh" as const;
  if (item.state === "done" || item.state === "duplicate" || item.state === "declined") return "done" as const;
  const started = new Date(item.createdAt).getTime();
  const days = Number.isNaN(started) ? 0 : (Date.now() - started) / 86_400_000;
  const lateAt = lateAfter(item);
  if (days >= lateAt * 2.5) return "overdue" as const;
  if (days >= lateAt) return "late" as const;
  return "ok" as const;
}

function barTone(item: Item) {
  const pace = paceOf(item);
  if (pace === "overdue") return "bg-[#c43b3b]";
  if (pace === "late") return "bg-[#e07a7a]";
  if (pace === "done") return "bg-[#7dba8a]";
  if (pace === "ok") return "bg-[#7ea6c9]";
  return "bg-[#c5c9ce]";
}

function paceClass(item: Item) {
  const pace = paceOf(item);
  if (pace === "fresh") return "card-fresh";
  if (pace === "ok") return "card-ok";
  if (pace === "done") return "card-done";
  if (pace === "overdue") return "card-overdue";
  return "card-late";
}

function PaceWash({ item }: { item: Item }) {
  if (paceOf(item) !== "late") return null;
  const started = new Date(item.createdAt).getTime();
  const days = Number.isNaN(started) ? 0 : (Date.now() - started) / 86_400_000;
  const lateAt = lateAfter(item);
  const ratio = Math.min(1, Math.max(0, (days - lateAt) / (lateAt * 1.5)));
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#efb0b0] to-transparent"
      style={{ height: `${28 + ratio * 52}%` }}
    />
  );
}

function Card({
  item,
  canDrag,
  cardRef,
  onOpen,
}: {
  item: Item;
  canDrag: boolean;
  cardRef?: (node: HTMLDivElement | null) => void;
  onOpen: () => void;
}) {
  const dragging = useRef(false);
  const who = initials(item.assigneeName);
  return (
    <div
      ref={cardRef}
      role="button"
      tabIndex={0}
      draggable={canDrag}
      onDragStart={(event) => {
        dragging.current = true;
        event.dataTransfer.setData("text/plain", item.id);
        event.dataTransfer.effectAllowed = "move";
      }}
      onDragEnd={() => {
        window.setTimeout(() => {
          dragging.current = false;
        }, 0);
      }}
      onClick={() => {
        if (dragging.current) return;
        onOpen();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      className={cn(
        "tp-card relative overflow-hidden border border-line bg-elev text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50",
        paceClass(item),
        canDrag && "cursor-grab active:cursor-grabbing",
      )}
    >
      <PaceWash item={item} />
      <span className={cn("absolute inset-y-0 left-0 z-10 w-1", META[item.kind]?.bar)} style={META[item.kind] ? undefined : { background: entityColor(item.kind) }} />
      <div className="relative z-10 px-3 py-2 pl-3.5">
        <div className="flex items-center gap-1.5">
          <EntityMark kind={item.kind} />
          <span className="text-xs text-faint tabular-nums">#{item.num}</span>
          {item.tier ? <span className="rounded-sm bg-subtle px-1 text-[10px] font-semibold">{labelOf(TIERS, item.tier)}</span> : null}
          {who ? (
            <span className="ml-auto grid size-6 place-items-center rounded-full bg-subtle text-xs font-semibold text-muted">
              {who}
            </span>
          ) : (
            <span className="ml-auto text-xs text-faint">{item.projectCode}</span>
          )}
        </div>
        <h3 className="mt-1 line-clamp-3 text-sm leading-snug font-medium">{item.title}</h3>
        <div className="mt-2 flex items-center gap-2 text-xs">
          <span className={cn("font-semibold", kindTone(item.kind))}>{labelOf(KINDS, item.kind)}</span>
          <span className={priorityTone(item.priority)}>{labelOf(PRIORITIES, item.priority)}</span>
          {item.source === "api" ? <span className="ml-auto max-w-28 truncate text-faint">{item.sourceName || "Portal"}</span> : null}
        </div>
      </div>
    </div>
  );
}

export const RELATION_GROUPS: { id: string; label: string; color: string; relations: Relation[] }[] = [
  { id: "children", label: "Children", color: "#2f9e44", relations: ["parent"] },
  { id: "parents", label: "Parents", color: "#1c7ed6", relations: ["parent"] },
  { id: "blockers", label: "Blockers", color: "#e03131", relations: ["blocks"] },
  { id: "relations", label: "Relations", color: "#9c36b5", relations: ["relates"] },
  { id: "duplicates", label: "Duplicates", color: "#f08c00", relations: ["duplicate"] },
];

export function List({
  items,
  links = [],
  showRelations = false,
  enabled = [],
  onOpen,
}: {
  items: Item[];
  links?: LinkRow[];
  showRelations?: boolean;
  enabled?: string[];
  onOpen: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const rows = useRef<Record<string, HTMLElement | null>>({});
  const [paths, setPaths] = useState<{ id: string; d: string; color: string; group: string }[]>([]);

  useLayoutEffect(() => {
    const root = box.current;
    if (!showRelations || !root) {
      setPaths((current) => (current.length === 0 ? current : []));
      return;
    }
    function measure() {
      if (!root) return;
      const bounds = root.getBoundingClientRect();
      const visible = new Set(items.map((item) => item.id));
      const next: { id: string; d: string; color: string; group: string }[] = [];
      function curve(id: string, fromId: string, toId: string, group: string, color: string, lane: number) {
        const from = rows.current[fromId];
        const to = rows.current[toId];
        if (!from || !to) return;
        const start = from.getBoundingClientRect();
        const end = to.getBoundingClientRect();
        const y1 = start.top - bounds.top + start.height / 2;
        const y2 = end.top - bounds.top + end.height / 2;
        const x = 28 + lane * 10;
        next.push({ id, group, color, d: `M ${x} ${y1} C 6 ${y1}, 6 ${y2}, ${x} ${y2}` });
      }
      for (const link of links) {
        if (!visible.has(link.fromId) || !visible.has(link.toId)) continue;
        if (link.relation === "parent") {
          if (enabled.includes("children")) curve(`${link.id}-child`, link.fromId, link.toId, "children", "#2f9e44", 0);
          if (enabled.includes("parents")) curve(`${link.id}-parent`, link.toId, link.fromId, "parents", "#1c7ed6", 1);
        } else if (link.relation === "blocks" && enabled.includes("blockers")) {
          curve(link.id, link.fromId, link.toId, "blockers", "#e03131", 2);
        } else if (link.relation === "relates" && enabled.includes("relations")) {
          curve(link.id, link.fromId, link.toId, "relations", "#9c36b5", 0);
        } else if (link.relation === "duplicate" && enabled.includes("duplicates")) {
          curve(link.id, link.fromId, link.toId, "duplicates", "#f08c00", 0);
        }
      }
      setPaths(next);
    }
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [items, links, showRelations, enabled]);

  const [widths, setWidths] = useState(LIST_WIDTHS);
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("rivet-list-cols-2") || "");
      if (Array.isArray(saved) && saved.length === LIST_WIDTHS.length && saved.every((item) => typeof item === "number")) setWidths(saved.map((item) => Math.max(72, Number(item))));
    } catch {
      /* keep the defaults */
    }
  }, []);
  const columns = widths.map((width) => `${width}px`).join(" ");

  function resizeColumn(index: number, event: ReactPointerEvent<HTMLElement>) {
    event.preventDefault();
    const startX = event.clientX;
    const start = widths[index];
    function move(next: PointerEvent) {
      const width = Math.max(72, Math.min(640, start + next.clientX - startX));
      setWidths((current) => current.map((item, at) => (at === index ? width : item)));
    }
    function up() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setWidths((current) => {
        window.localStorage.setItem("rivet-list-cols-2", JSON.stringify(current));
        return current;
      });
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  if (items.length === 0) {
    return <p className="px-2 py-8 text-sm text-muted">Nothing matches.</p>;
  }
  return (
    <div ref={box} className="relative w-fit max-w-full overflow-auto rounded-md border border-line bg-elev">
      {showRelations ? (
        <svg className="pointer-events-none absolute inset-0 z-10 h-full w-full" aria-hidden>
          <defs>
            {RELATION_GROUPS.map((group) => (
              <marker key={group.id} id={`rel-${group.id}`} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0 0 L7 3.5 L0 7 Z" fill={group.color} />
              </marker>
            ))}
          </defs>
          {paths.map((path) => (
            <path key={path.id} d={path.d} fill="none" stroke={path.color} strokeWidth="1.5" markerEnd={`url(#rel-${path.group})`} />
          ))}
        </svg>
      ) : null}
      <div className="hidden border-b border-line py-2 text-xs font-semibold tracking-wide text-muted uppercase sm:grid" style={{ gridTemplateColumns: columns }}>
        {LIST_LABELS.map((label, index) => (
          <span key={label} className="relative px-3">
            {label}
            <span className="absolute top-0 right-0 h-full w-1.5 cursor-col-resize hover:bg-accent/40" role="separator" aria-label={`Resize ${label}`} onPointerDown={(event) => resizeColumn(index, event)} />
          </span>
        ))}
      </div>
      <ul>
        {items.map((item) => (
          <li key={item.id} className="border-t border-line first:border-t-0">
            <div
              role="button"
              tabIndex={0}
              ref={(node) => {
                rows.current[item.id] = node;
              }}
              onClick={() => onOpen(item.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onOpen(item.id);
                }
              }}
              className="block w-full cursor-pointer px-3 py-3 text-left hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:grid sm:min-h-11 sm:items-center sm:px-0 sm:py-2"
              style={{ gridTemplateColumns: columns }}
            >
              <span className="flex min-w-0 items-center gap-2 sm:contents">
                <span className={cn("flex shrink-0 items-center gap-1 px-3 text-sm sm:px-3", kindTone(item.kind))}>
                  <EntityMark kind={item.kind} />
                  <span className="truncate">{labelOf(KINDS, item.kind)}</span>
                </span>
                <span className="min-w-0 flex-1 truncate px-3 text-sm font-medium">{item.title}</span>
              </span>
              <span className="mt-1 block truncate pl-6 text-xs leading-5 text-muted sm:hidden">
                #{item.num} · {labelOf(STATES, item.state)}
                {item.assigneeName ? ` · ${item.assigneeName}` : ""}
              </span>
              <span className="hidden truncate px-3 text-sm text-faint tabular-nums sm:block">#{item.num}</span>
              <span className="hidden truncate px-3 text-sm text-muted sm:block">{labelOf(STATES, item.state)}</span>
              <span className="hidden truncate px-3 text-sm text-muted sm:block">{item.assigneeName || "—"}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

const LIST_LABELS = ["Entity", "Name", "ID", "State", "Assigned"];
const LIST_WIDTHS = [120, 280, 90, 150, 140];

const TEST_KINDS = new Set(["test_plan", "test_case", "test_run"]);

export function GroupedList({ items, onOpen }: { items: Item[]; onOpen: (id: string) => void }) {
  const [shut, setShut] = useState<string[]>([]);
  const groups = KINDS.flatMap((kind) => {
    if (kind.id === "test_case" || kind.id === "test_run") return [];
    const rows = kind.id === "test_plan"
      ? items.filter((item) => TEST_KINDS.has(item.kind))
      : items.filter((item) => item.kind === kind.id);
    if (rows.length === 0) return [];
    return [{ id: kind.id === "test_plan" ? "tests" : kind.id, label: kind.id === "test_plan" ? "Tests" : kind.label, rows }];
  });
  if (groups.length === 0) return <p className="px-2 py-8 text-sm text-muted">Nothing in this project yet.</p>;
  return (
    <div className="space-y-2">
      {groups.map((group) => {
        const closed = shut.includes(group.id);
        return (
          <section key={group.id} className="overflow-hidden rounded-md border border-line bg-elev">
            <button type="button" className="shape-row flex h-10 w-full items-center gap-2 px-3 text-left text-sm font-semibold" onClick={() => setShut((current) => current.includes(group.id) ? current.filter((id) => id !== group.id) : [...current, group.id])}>
              {closed ? <ChevronRight className="size-4" /> : <ChevronDown className="size-4" />}
              {group.label}
              <span className="text-xs font-medium text-muted">{group.rows.length}</span>
            </button>
            {closed ? null : (
              <ul className="border-t border-line">
                {group.rows.map((item) => (
                  <li key={item.id}>
                    <button type="button" className="shape-row flex h-9 w-full items-center gap-2 px-3 text-left text-sm hover:bg-subtle" onClick={() => onOpen(item.id)}>
                      <EntityMark kind={item.kind} />
                      <span className="text-xs text-faint tabular-nums">#{item.num}</span>
                      <span className="min-w-0 flex-1 truncate">{item.title}</span>
                      <span className="hidden text-xs text-muted sm:inline">{labelOf(KINDS, item.kind)}</span>
                      <span className="hidden text-xs text-muted sm:inline">{labelOf(STATES, item.state)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

function EpicMark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="currentColor">
      <rect x="2" y="2" width="12" height="3" rx="0.5" />
      <rect x="2" y="6.5" width="12" height="3" rx="0.5" opacity="0.7" />
      <rect x="2" y="11" width="8" height="3" rx="0.5" opacity="0.45" />
    </svg>
  );
}

function FeatureMark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="currentColor">
      <path d="M8 1.5 14 8 8 14.5 2 8 8 1.5z" />
    </svg>
  );
}

function StoryMark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="currentColor">
      <path d="M3 2h7l3 3v9H3V2zm7 .8V5h2.2L10 2.8zM5 8h6v1.2H5V8zm0 2.5h4v1.2H5v-1.2z" />
    </svg>
  );
}

function BugMark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="currentColor">
      <circle cx="8" cy="9" r="4" />
      <rect x="7.3" y="2" width="1.4" height="2.2" rx="0.4" />
      <circle cx="5.2" cy="3.2" r="0.8" />
      <circle cx="10.8" cy="3.2" r="0.8" />
    </svg>
  );
}

function TaskMark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="currentColor">
      <rect x="2" y="2" width="12" height="12" rx="2" />
      <path d="M4.5 8.2 7 10.6 11.6 5.4" fill="none" stroke="white" strokeWidth="1.6" />
    </svg>
  );
}

function CaseMark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="currentColor">
      <rect x="3" y="2" width="10" height="12" rx="1" />
      <rect x="5" y="5" width="6" height="1.2" fill="white" />
      <rect x="5" y="7.5" width="6" height="1.2" fill="white" />
      <rect x="5" y="10" width="4" height="1.2" fill="white" />
    </svg>
  );
}

function PlanMark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="currentColor">
      <rect x="2" y="3" width="3" height="3" rx="0.4" />
      <rect x="2" y="8" width="3" height="3" rx="0.4" />
      <rect x="7" y="3.6" width="7" height="1.6" rx="0.3" />
      <rect x="7" y="8.6" width="7" height="1.6" rx="0.3" />
    </svg>
  );
}

function RunMark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="currentColor">
      <circle cx="8" cy="8" r="6" />
      <path d="M7 5.2v5.6L11.2 8 7 5.2z" fill="white" />
    </svg>
  );
}
