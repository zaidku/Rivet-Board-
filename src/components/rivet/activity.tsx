import { useState } from "react";
import { KINDS, type ActivityRow } from "@/lib/work/model";

function bucket(text: string) {
  const value = text.toLowerCase();
  if (value.startsWith("comment")) return "comment";
  if (value.startsWith("state")) return "state";
  if (value.startsWith("filed") || value.startsWith("step added") || value.startsWith("run opened")) return "add";
  return "other";
}

function dayLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", { month: "short", day: "2-digit" }).replace(" ", "-");
}

function clock(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";
}

export function ActivityFeed({ rows, onOpen }: { rows: ActivityRow[]; onOpen: (id: string) => void }) {
  const [on, setOn] = useState({ add: true, comment: true, state: true });
  const shown = rows.filter((row) => {
    const kind = bucket(row.text);
    if (kind === "add") return on.add;
    if (kind === "comment") return on.comment;
    if (kind === "state") return on.state;
    return on.add || on.comment || on.state;
  });
  const groups: { day: string; rows: ActivityRow[] }[] = [];
  for (const row of shown) {
    const day = dayLabel(row.createdAt);
    const last = groups[groups.length - 1];
    if (last?.day === day) last.rows.push(row);
    else groups.push({ day, rows: [row] });
  }
  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-4 flex flex-wrap gap-4 text-sm">
        {([
          ["add", "Add"],
          ["comment", "Comment"],
          ["state", "State Change"],
        ] as const).map(([id, label]) => (
          <label key={id} className="flex items-center gap-2">
            <input type="checkbox" checked={on[id]} onChange={(event) => setOn((current) => ({ ...current, [id]: event.target.checked }))} />
            {label}
          </label>
        ))}
      </div>
      {groups.length === 0 ? <p className="text-sm text-muted">No activity yet. Comments, new tickets, and state changes show up here.</p> : null}
      {groups.map((group) => (
        <section key={group.day} className="mb-6">
          <h2 className="mb-2 text-lg font-semibold">{group.day}</h2>
          <ul>
            {group.rows.map((row) => {
              const kind = KINDS.find((item) => item.id === row.kind);
              return (
                <li key={row.id} className="flex items-center gap-3 border-b border-line py-1.5 text-sm">
                  {row.avatar ? (
                    <img src={row.avatar} alt="" className="size-7 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-inset text-[10px] font-semibold">{initials(row.name || "User")}</span>
                  )}
                  <span className="w-16 shrink-0 text-muted tabular-nums">{clock(row.createdAt)}</span>
                  <span className="w-36 shrink-0 truncate">{row.text}</span>
                  <span className="w-8 shrink-0 truncate text-center text-[10px] font-bold text-white" style={{ background: kind?.color ?? "#64748b" }}>{row.projectCode.slice(0, 3)}</span>
                  <button type="button" className="min-w-0 flex-1 truncate text-left text-[#0c66e4] hover:underline" onClick={() => onOpen(row.itemId)}>
                    {kind?.label ?? row.kind} {row.title}
                  </button>
                  <span className="shrink-0 text-muted">by {row.name || "Someone"}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
