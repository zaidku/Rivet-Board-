import { useRef, useState } from "react";
import { Button, Confirm, fieldClass } from "@/components/ui";
import { ProjectMark } from "@/components/rivet/icons";
import type { Member, TableRow, TableStatus, WorkTable } from "@/lib/work/model";

type Props = {
  table: WorkTable;
  statuses: TableStatus[];
  rows: TableRow[];
  members: Member[];
  mode: "columns" | "grid";
  onMode?: (mode: "columns" | "grid") => void;
  onRenameStatus: (id: string, name: string) => void;
  onAddStatus: (name: string) => void;
  onAddRow: (title: string, statusId: string, ownerId: string) => void;
  onMove: (rowId: string, statusId: string) => void;
  onOpen: (row: TableRow) => void;
  onAssign: (rowId: string, ownerId: string) => void;
  onDelete: (rowId: string) => void;
};

export function JiraTable({ table, statuses, rows, members, mode, onRenameStatus, onAddStatus, onAddRow, onMove, onOpen, onAssign, onDelete }: Props) {
  const [statusName, setStatusName] = useState("");
  const [title, setTitle] = useState("");
  const [statusId, setStatusId] = useState(statuses[0]?.id ?? "");
  const [ownerId, setOwnerId] = useState("");
  const [dropId, setDropId] = useState<string | null>(null);
  const people = members.filter((member) => member.role !== "pending" && !member.disabled);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <ProjectMark name={table.icon} />
        <div>
          <h2 className="text-lg font-semibold">{table.name}</h2>
          <p className="text-sm text-muted">Cards here are tickets. Open one to edit it. Assign someone on the card.</p>
        </div>
      </div>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (title.trim().length < 3 || !statusId) return;
          onAddRow(title.trim(), statusId, ownerId);
          setTitle("");
        }}
      >
        <input className="h-9 min-w-48 flex-1 rounded-sm border border-line bg-elev px-2 text-sm" value={title} placeholder="New ticket" aria-label="Ticket title" onChange={(event) => setTitle(event.target.value)} />
        <select className="h-9 w-36 rounded-sm border border-line bg-elev px-2 text-sm" aria-label="Status" value={statusId} onChange={(event) => setStatusId(event.target.value)}>
          {statuses.map((status) => (
            <option key={status.id} value={status.id}>{status.name}</option>
          ))}
        </select>
        <select className="h-9 w-36 rounded-sm border border-line bg-elev px-2 text-sm" aria-label="Assign" value={ownerId} onChange={(event) => setOwnerId(event.target.value)}>
          <option value="">Unassigned</option>
          {people.map((person) => (
            <option key={person.userId} value={person.userId}>{person.name}</option>
          ))}
        </select>
        <Button type="submit" variant="primary" disabled={title.trim().length < 3 || !statusId}>
          Add ticket
        </Button>
      </form>
      {mode === "columns" ? (
        <div className="-mx-4 overflow-x-auto px-4 pb-4">
          <div className="flex w-max items-start gap-3">
            {statuses.map((status) => (
              <section
                key={status.id}
                className="w-64 rounded-sm bg-subtle p-2"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  const rowId = event.dataTransfer.getData("text/plain");
                  if (rowId) onMove(rowId, status.id);
                }}
              >
                <input
                  className="mb-2 w-full bg-transparent px-1 text-sm font-semibold"
                  aria-label="Status name"
                  defaultValue={status.name}
                  onBlur={(event) => {
                    const next = event.target.value.trim();
                    if (next && next !== status.name) onRenameStatus(status.id, next);
                  }}
                />
                <ul className="space-y-2">
                  {rows
                    .filter((row) => row.statusId === status.id)
                    .map((row) => (
                      <li key={row.id}>
                        <TicketCard row={row} people={people} onOpen={() => onOpen(row)} onAssign={onAssign} onDelete={() => setDropId(row.id)} />
                      </li>
                    ))}
                </ul>
              </section>
            ))}
            <form
              className="w-48 space-y-2 rounded-sm border border-dashed border-line-strong p-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (statusName.trim().length < 1) return;
                onAddStatus(statusName.trim());
                setStatusName("");
              }}
            >
              <input className="h-9 w-full rounded-sm border border-line bg-elev px-2 text-sm" value={statusName} placeholder="New status" aria-label="New status" onChange={(event) => setStatusName(event.target.value)} />
              <Button type="submit" disabled={statusName.trim().length < 1}>
                Add status
              </Button>
            </form>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-sm border border-line bg-elev">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="border-b border-line text-xs tracking-wide text-muted uppercase">
              <tr>
                <th className="px-3 py-2 font-semibold">Ticket</th>
                <th className="px-3 py-2 font-semibold">Detail</th>
                <th className="px-3 py-2 font-semibold">Assigned</th>
                <th className="px-3 py-2 font-semibold">Status</th>
                <th className="px-3 py-2 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-line last:border-0">
                  <td className="px-3 py-2">
                    <button type="button" className="text-left font-semibold hover:underline" onClick={() => onOpen(row)}>
                      {row.itemNum ? `#${row.itemNum} ` : ""}
                      {row.title}
                    </button>
                  </td>
                  <td className="px-3 py-2 text-muted">{row.detail || "—"}</td>
                  <td className="px-3 py-2">
                    <select className="h-8 w-36 rounded-sm border border-line bg-elev px-2 text-sm" aria-label={`Assign ${row.title}`} value={row.ownerId} onChange={(event) => onAssign(row.id, event.target.value)}>
                      <option value="">Unassigned</option>
                      {people.map((person) => (
                        <option key={person.userId} value={person.userId}>{person.name}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <select className={fieldClass} aria-label={`Status for ${row.title}`} value={row.statusId} onChange={(event) => onMove(row.id, event.target.value)}>
                      {statuses.map((status) => (
                        <option key={status.id} value={status.id}>{status.name}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <button type="button" className="text-sm text-bad hover:underline" onClick={() => setDropId(row.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td className="px-3 py-6 text-muted" colSpan={5}>
                    No tickets yet. Add one above.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      )}
      {dropId ? (
        <Confirm
          title="Delete ticket"
          body="This row will be deleted. This cannot be undone."
          confirmLabel="Delete"
          onCancel={() => setDropId(null)}
          onConfirm={() => {
            const id = dropId;
            setDropId(null);
            onDelete(id);
          }}
        />
      ) : null}
    </div>
  );
}

function TicketCard({
  row,
  people,
  onOpen,
  onAssign,
  onDelete,
}: {
  row: TableRow;
  people: Member[];
  onOpen: () => void;
  onAssign: (rowId: string, ownerId: string) => void;
  onDelete: () => void;
}) {
  const dragging = useRef(false);
  return (
    <article
      draggable
      onDragStart={(event) => {
        dragging.current = true;
        event.dataTransfer.setData("text/plain", row.id);
      }}
      onDragEnd={() => {
        window.setTimeout(() => {
          dragging.current = false;
        }, 0);
      }}
      className="tp-card relative cursor-grab border border-line bg-elev p-3"
    >
      <button
        type="button"
        className="absolute top-1 right-2 text-sm text-muted hover:text-bad"
        aria-label={`Delete ${row.title}`}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          onDelete();
        }}
      >
        ×
      </button>
      <button
        type="button"
        className="btn-stack w-full pr-4 text-left"
        onClick={() => {
          if (dragging.current) return;
          onOpen();
        }}
      >
        <p className="text-xs text-faint tabular-nums">{row.itemNum ? `#${row.itemNum}` : "Ticket"}</p>
        <p className="text-sm font-semibold">{row.title}</p>
        {row.detail ? <p className="mt-1 line-clamp-3 text-sm text-muted">{row.detail}</p> : null}
      </button>
      <select
        className="mt-2 h-8 w-full rounded-sm border border-line bg-elev px-2 text-xs"
        aria-label={`Assign ${row.title}`}
        value={row.ownerId}
        onPointerDown={(event) => event.stopPropagation()}
        onChange={(event) => onAssign(row.id, event.target.value)}
      >
        <option value="">Unassigned</option>
        {people.map((person) => (
          <option key={person.userId} value={person.userId}>{person.name}</option>
        ))}
      </select>
    </article>
  );
}
