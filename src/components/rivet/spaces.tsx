import { useState } from "react";
import { Button, Confirm, fieldClass } from "@/components/ui";
import { labelOf, ROLES, type Space } from "@/lib/work/model";

export function Spaces({
  space,
  spaces,
  archived,
  busy,
  onOpen,
  onClaim,
  onSave,
  onArchive,
  onDelete,
  onCreate,
  onRestore,
}: {
  space: Space;
  spaces: Space[];
  archived: { id: string; name: string }[];
  busy: boolean;
  onOpen: (spaceId: string) => void;
  onClaim: (spaceId: string) => Promise<void>;
  onSave: (input: { id: string; name: string; seats: number; licensedUntil: string }) => Promise<void>;
  onArchive: (id: string, archived: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onCreate: (input: { name: string; seats: number; licensedUntil: string; adminUserId: string; adminName: string; adminUsername: string; adminPassword: string }) => Promise<void>;
  onRestore: (projectId: string) => void;
}) {
  const owner = spaces.find((item) => item.owner);
  const [name, setName] = useState("");
  const [seats, setSeats] = useState("10");
  const [until, setUntil] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminUsername, setAdminUsername] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [dropId, setDropId] = useState("");
  const dropping = spaces.find((item) => item.id === dropId);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section className="rounded-md border border-line bg-elev">
        <header className="border-b border-line px-4 py-3">
          <h2 className="text-lg font-semibold">Company spaces</h2>
          <p className="text-sm text-muted">
            You own {owner?.name || "the platform"}. Super user exists only there. Every other company has an admin, not a super user.
            {space.owner ? " You are in your own company." : ` You opened ${space.name} to check it. You are still the platform owner, not their admin.`}
          </p>
        </header>
        <ul>
          {spaces.filter((item) => !item.archived).map((item) => (
            <SpaceSettings key={item.id} item={item} current={item.id === space.id} busy={busy} onOpen={onOpen} onClaim={onClaim} onSave={onSave} onArchive={onArchive} onDelete={onDelete} />
          ))}
        </ul>
        {spaces.some((item) => item.archived) ? (
          <div className="border-t border-line px-4 py-3">
            <h3 className="text-sm font-semibold">Archived companies</h3>
            <ul className="mt-2">
              {spaces.filter((item) => item.archived).map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span>
                    <span className="font-semibold">{item.name}</span>
                    <span className="mt-0.5 block text-xs text-muted">{item.used} people · license until {item.licensedUntil || "not set"}</span>
                  </span>
                  <span className="flex gap-2">
                    <Button type="button" disabled={busy} onClick={() => void onArchive(item.id, false)}>Retrieve</Button>
                    <Button type="button" variant="danger" disabled={busy} onClick={() => setDropId(item.id)}>Delete</Button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {archived.length > 0 ? (
          <div className="border-t border-line px-4 py-3">
            <h3 className="text-sm font-semibold">Archived projects</h3>
            <ul className="mt-2">
              {archived.map((project) => (
                <li key={project.id} className="flex h-9 items-center justify-between text-sm">
                  <span>{project.name}</span>
                  <button type="button" className="text-accent" onClick={() => onRestore(project.id)}>Restore</button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
      <form
        className="space-y-3 rounded-md border border-line bg-elev p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void onCreate({
            name,
            seats: Number(seats),
            licensedUntil: until,
            adminUserId: "",
            adminName,
            adminUsername,
            adminPassword,
          }).then(() => {
            setName("");
            setAdminName("");
            setAdminUsername("");
            setAdminPassword("");
          });
        }}
      >
        <h2 className="text-lg font-semibold">Create a space</h2>
        <p className="text-sm text-muted">A new company starts empty, with its own admin. That admin cannot become a super user.</p>
        <label className="block text-sm">
          Company name
          <input className={`${fieldClass} mt-1`} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="block text-sm">
          Seats
          <input className={`${fieldClass} mt-1`} inputMode="numeric" value={seats} onChange={(event) => setSeats(event.target.value)} />
        </label>
        <label className="block text-sm">
          License until
          <input className={`${fieldClass} mt-1`} type="date" value={until} onChange={(event) => setUntil(event.target.value)} />
        </label>
        <label className="block text-sm">Admin name<input className={`${fieldClass} mt-1`} value={adminName} onChange={(event) => setAdminName(event.target.value)} /></label>
        <label className="block text-sm">Admin user<input className={`${fieldClass} mt-1`} value={adminUsername} autoCapitalize="none" onChange={(event) => setAdminUsername(event.target.value)} /></label>
        <label className="block text-sm">Admin password<input className={`${fieldClass} mt-1`} type="password" value={adminPassword} onChange={(event) => setAdminPassword(event.target.value)} /></label>
        <Button type="submit" variant="primary" disabled={busy || name.trim().length < 2 || !until || adminUsername.trim().length < 2 || adminPassword.length < 8}>Create space</Button>
      </form>
      {dropping ? (
        <Confirm
          title={`Delete ${dropping.name}?`}
          body="This removes the company, its people, and its work. It cannot be brought back."
          confirmLabel="Delete"
          busy={busy}
          onCancel={() => setDropId("")}
          onConfirm={() => { setDropId(""); void onDelete(dropping.id); }}
        />
      ) : null}
    </div>
  );
}

function SpaceSettings({
  item,
  current,
  busy,
  onOpen,
  onClaim,
  onSave,
  onArchive,
  onDelete,
}: {
  item: Space;
  current: boolean;
  busy: boolean;
  onOpen: (spaceId: string) => void;
  onClaim: (spaceId: string) => Promise<void>;
  onSave: (input: { id: string; name: string; seats: number; licensedUntil: string }) => Promise<void>;
  onArchive: (id: string, archived: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(current);
  const [name, setName] = useState(item.name);
  const [seats, setSeats] = useState(String(item.seats));
  const [until, setUntil] = useState(item.licensedUntil);
  const [ask, setAsk] = useState<"" | "archive" | "delete" | "claim">("");
  const openSeats = Math.max(0, item.seats - item.used);
  return (
    <li className="border-b border-line px-4 py-3 text-sm last:border-b-0">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {item.name}
            {item.owner ? <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-fg">Platform owner</span> : null}
            {current ? <span className="ml-2 text-xs font-medium text-muted">open now</span> : null}
          </p>
          <p className="mt-1 text-muted">{item.used} of {item.seats} seats · {openSeats} open · license until {item.licensedUntil || "not set"} · admin {item.adminName || "none"}</p>
        </div>
        <Button type="button" disabled={busy} onClick={() => setOpen((value) => !value)}>{open ? "Hide settings" : "Settings"}</Button>
        {current ? null : <Button type="button" variant="primary" disabled={busy} onClick={() => onOpen(item.id)}>Open</Button>}
        {item.owner ? null : <Button type="button" variant="danger" disabled={busy} onClick={() => setAsk("delete")}>Delete</Button>}
      </div>
      {open ? (
        <form
          className="mt-3 grid gap-3 border border-line bg-bg p-3 sm:grid-cols-3"
          onSubmit={(event) => {
            event.preventDefault();
            void onSave({ id: item.id, name, seats: Number(seats), licensedUntil: until });
          }}
        >
          <label className="block text-sm">
            Company name
            <input className={`${fieldClass} mt-1`} value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="block text-sm">
            Seats
            <input className={`${fieldClass} mt-1`} inputMode="numeric" value={seats} onChange={(event) => setSeats(event.target.value)} />
          </label>
          <label className="block text-sm">
            License until
            <input className={`${fieldClass} mt-1`} type="date" value={until} onChange={(event) => setUntil(event.target.value)} />
          </label>
          <div className="sm:col-span-3">
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">People in this company ({item.people.length})</p>
            {item.people.length === 0 ? <p className="mt-1 text-muted">No one is in this company yet.</p> : (
              <ul className="mt-1">
                {item.people.map((person) => (
                  <li key={person.userId} className="flex h-8 items-center justify-between gap-3">
                    <span className="truncate">{person.name || person.username} <span className="text-muted">{person.username}</span></span>
                    <span className="shrink-0 text-muted">{person.disabled ? "Disabled" : labelOf(ROLES, person.role as (typeof ROLES)[number]["id"])}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-muted">{item.owner ? "Super user lives in this company." : "Use Make platform company if this is the company that owns Rivet."}</p>
          </div>
          <div className="sm:col-span-3 flex flex-wrap gap-2">
            <Button type="submit" variant="primary" disabled={busy || name.trim().length < 2 || !until}>Save settings</Button>
            {item.owner ? null : (
              <>
                <Button type="button" disabled={busy} onClick={() => setAsk("claim")}>Make platform company</Button>
                <Button type="button" disabled={busy} onClick={() => setAsk("archive")}>Archive</Button>
                <Button type="button" variant="danger" disabled={busy} onClick={() => setAsk("delete")}>Delete</Button>
              </>
            )}
          </div>
          {ask === "claim" ? (
            <Confirm
              title={`Make ${item.name} the platform company?`}
              body="Super user stays with this company. The company that has the label now becomes a normal company, and you can archive or delete it."
              confirmLabel="Make platform company"
              busy={busy}
              onCancel={() => setAsk("")}
              onConfirm={() => { setAsk(""); void onClaim(item.id); }}
            />
          ) : null}
          {ask === "archive" ? (
            <Confirm
              title={`Archive ${item.name}?`}
              body="People in this company cannot sign in until you retrieve it. Their work stays."
              confirmLabel="Archive"
              busy={busy}
              onCancel={() => setAsk("")}
              onConfirm={() => { setAsk(""); void onArchive(item.id, true); }}
            />
          ) : null}
          {ask === "delete" ? (
            <Confirm
              title={`Delete ${item.name}?`}
              body="This removes the company, its people, and its work. It cannot be brought back."
              confirmLabel="Delete"
              busy={busy}
              onCancel={() => setAsk("")}
              onConfirm={() => { setAsk(""); void onDelete(item.id); }}
            />
          ) : null}
        </form>
      ) : null}
    </li>
  );
}
