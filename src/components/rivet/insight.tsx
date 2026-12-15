import { KINDS, PRIORITIES, STATES, labelOf, type Item, type ProjectNode } from "@/lib/work/model";

export function Dashboard({ name, items, userId, onOpen }: { name: string; items: Item[]; userId: string; onOpen: (id: string) => void }) {
  const open = items.filter((item) => item.state !== "done" && item.state !== "duplicate" && item.state !== "declined");
  const done = items.length - open.length;
  const mine = items.filter((item) => item.assigneeId === userId || item.developerId === userId || item.qaId === userId || (item.assignments ?? []).some((row) => row.userId === userId));
  const recent = [...items].sort((a, b) => b.num - a.num).slice(0, 8);
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">{name}</h2>
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Open" value={open.length} />
        <Stat label="Done" value={done} />
        <Stat label="Assigned to me" value={mine.length} />
        <Stat label="All tickets" value={items.length} />
      </div>
      <section className="rounded-sm border border-line bg-elev p-3">
        <h3 className="text-sm font-semibold">By state</h3>
        <ul className="mt-2 space-y-1">
          {STATES.map((state) => {
            const count = items.filter((item) => item.state === state.id).length;
            const width = items.length ? Math.round((count / items.length) * 100) : 0;
            return (
              <li key={state.id} className="grid grid-cols-[9rem_1fr_2rem] items-center gap-2 text-sm">
                <span className="truncate text-muted">{state.label}</span>
                <span className="h-2 overflow-hidden rounded-full bg-subtle">
                  <span className="block h-full bg-accent" style={{ width: `${width}%` }} />
                </span>
                <span className="text-right tabular-nums">{count}</span>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="rounded-sm border border-line bg-elev p-3">
        <h3 className="text-sm font-semibold">Newest tickets</h3>
        <ul className="mt-2">
          {recent.map((item) => (
            <li key={item.id}>
              <button type="button" className="flex h-9 w-full items-center gap-2 text-left text-sm hover:underline" onClick={() => onOpen(item.id)}>
                <span className="text-faint tabular-nums">#{item.num}</span>
                <span className="truncate">{item.title}</span>
                <span className="ml-auto text-muted">{labelOf(STATES, item.state)}</span>
              </button>
            </li>
          ))}
          {recent.length === 0 ? <li className="text-sm text-muted">No tickets in this project yet.</li> : null}
        </ul>
      </section>
    </div>
  );
}

export function Report({
  name,
  items,
  minutes,
}: {
  name: string;
  items: Item[];
  minutes: number;
}) {
  const people = new Map<string, number>();
  const priorities = new Map<string, number>();
  for (const item of items) {
    const who = item.assigneeName || "Unassigned";
    people.set(who, (people.get(who) ?? 0) + 1);
    priorities.set(item.priority, (priorities.get(item.priority) ?? 0) + 1);
  }
  const kinds = KINDS.map((kind) => [kind.label, items.filter((item) => item.kind === kind.id).length] as [string, number]).filter((row) => row[1] > 0);
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">{name}</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Tickets" value={items.length} />
        <Stat label="Hours logged" value={Math.round((minutes / 60) * 10) / 10} />
        <Stat label="Still open" value={items.filter((item) => item.state !== "done" && item.state !== "duplicate" && item.state !== "declined").length} />
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Pie title="By state" rows={STATES.map((state) => [state.label, items.filter((item) => item.state === state.id).length] as [string, number]).filter((row) => row[1] > 0)} />
        <Pie title="By type" rows={kinds} />
        <Pie title="By person" rows={[...people.entries()].sort((a, b) => b[1] - a[1])} />
        <Pie title="By priority" rows={[...priorities.entries()].map(([id, count]) => [labelOf(PRIORITIES, id as Item["priority"]), count] as [string, number])} />
      </div>
    </div>
  );
}

export function Denied({ name, owner }: { name: string; owner: string }) {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <h2 className="text-xl font-semibold">{name}</h2>
      <p className="mt-2 text-sm text-muted">Access denied. {owner ? `${owner} can grant access.` : "A super user can grant access."}</p>
    </div>
  );
}

export function FolderHome({
  node,
  children,
  onOpen,
}: {
  node: ProjectNode;
  children: ProjectNode[];
  onOpen: (node: ProjectNode) => void;
}) {
  return (
    <div>
      <h2 className="text-xl font-semibold">{node.name}</h2>
      <p className="mt-1 text-sm text-muted">One level under the project. Add a board, list, table, dashboard, or report from the … menu.</p>
      <ul className="mt-4 max-w-md rounded-sm border border-line bg-elev">
        {children.map((child) => (
          <li key={child.id} className="border-b border-line last:border-0">
            <button type="button" className="flex h-11 w-full items-center px-3 text-left text-sm hover:bg-subtle" onClick={() => onOpen(child)}>
              <span className="capitalize">{child.kind}</span>
              <span className="ml-3 font-semibold">{child.name}</span>
            </button>
          </li>
        ))}
        {children.length === 0 ? <li className="px-3 py-6 text-sm text-muted">This folder is empty.</li> : null}
      </ul>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-sm border border-line bg-elev px-3 py-3">
      <p className="text-xs tracking-wide text-muted uppercase">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

const PIE_COLORS = ["#3a78b4", "#5d8c2a", "#d23b3b", "#8d5a24", "#5c4d8a", "#2f7a78", "#d97706", "#0f766e", "#7c3aed", "#64748b"];

function Pie({ title, rows }: { title: string; rows: [string, number][] }) {
  const total = rows.reduce((sum, row) => sum + row[1], 0);
  let cursor = -Math.PI / 2;
  const slices = rows.map(([label, count], index) => {
    const sweep = total ? (count / total) * Math.PI * 2 : 0;
    const start = cursor;
    cursor += sweep;
    return { label, count, start, end: cursor, color: PIE_COLORS[index % PIE_COLORS.length] };
  });
  return (
    <section className="rounded-sm border border-line bg-elev p-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      {total === 0 ? <p className="mt-3 text-sm text-muted">Nothing yet.</p> : (
        <div className="mt-3 flex items-center gap-4">
          <svg viewBox="0 0 160 160" className="size-36 shrink-0" role="img" aria-label={title}>
            {slices.map((slice) => (
              <path key={slice.label} d={wedge(slice.start, slice.end)} fill={slice.color} />
            ))}
          </svg>
          <ul className="min-w-0 space-y-1">
            {slices.map((slice) => (
              <li key={slice.label} className="flex items-center gap-2 text-sm">
                <span className="size-2.5 shrink-0 rounded-sm" style={{ background: slice.color }} />
                <span className="truncate">{slice.label}</span>
                <span className="ml-auto tabular-nums">{slice.count}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function wedge(start: number, end: number) {
  if (end - start >= Math.PI * 2 - 0.001) return "M 80 18 A 62 62 0 1 1 79.99 18 Z";
  const x1 = 80 + Math.cos(start) * 62;
  const y1 = 80 + Math.sin(start) * 62;
  const x2 = 80 + Math.cos(end) * 62;
  const y2 = 80 + Math.sin(end) * 62;
  const large = end - start > Math.PI ? 1 : 0;
  return `M 80 80 L ${x1} ${y1} A 62 62 0 ${large} 1 ${x2} ${y2} Z`;
}
