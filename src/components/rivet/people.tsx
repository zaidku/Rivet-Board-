import { useMemo, useState } from "react";
import { FIRST_PASSWORD, ROLES, canAssignRole, canManageUsers, labelOf, passwordIssue, passwordMark, presenceOf, type Member, type Role, type Team } from "@/lib/work/model";
import { PasswordBadge } from "@/components/rivet/password-badge";

type Props = {
  members: Member[];
  me: Member;
  teams: Team[];
  roles: { id: string; name: string }[];
  busy: boolean;
  note?: string;
  onInvite: (input: { name: string; username: string; password: string; role: Role }) => Promise<void>;
  onRole: (userId: string, role: Role) => void;
  onAccess: (userId: string, disabled: boolean) => void;
  onPassword: (userId: string, password: string) => Promise<void>;
  onPrivilege: (userId: string, canPeople: boolean, canApi: boolean, canEditItems: boolean, canDeleteItems: boolean) => void;
  onWorkRoles: (userId: string, roleIds: string[]) => void;
  onOpen: (userId: string) => void;
  onMessage: (userId: string) => void;
  onRemind: (userId: string) => void;
  onCreateTeam: (name: string) => Promise<void>;
};

export function People({ members, me, teams, roles, busy, note, onInvite, onRole, onAccess, onPassword, onPrivilege, onWorkRoles, onOpen, onMessage, onRemind, onCreateTeam }: Props) {
  const [tab, setTab] = useState<"users" | "teams">("users");
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [openId, setOpenId] = useState("");
  const [adding, setAdding] = useState(false);
  const [makingTeam, setMakingTeam] = useState(false);
  const [passwordFor, setPasswordFor] = useState<Member | null>(null);
  const manage = canManageUsers(me.role);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((member) => {
      const roleOk = roleFilter === "all" || member.role === roleFilter;
      const text = `${member.name} @${member.username}`.toLowerCase();
      return roleOk && (!q || text.includes(q));
    });
  }, [members, query, roleFilter]);

  return (
    <div className="-mx-3 -mt-3 min-h-[calc(100dvh-4.5rem)] bg-[#f8fafc] text-[#1e293b] md:-mx-4 md:-mt-4">
      <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e8f0] bg-white px-6 py-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0f172a]">People & Access Directory</h1>
          <p className="mt-0.5 text-xs text-[#64748b]">Manage users, roles, what they can change, and the teams they belong to.</p>
        </div>
        {manage ? (
          <div className="flex items-center gap-2">
            <button type="button" className="h-9 rounded-lg border border-[#e2e8f0] bg-[#f1f5f9] px-3 text-xs font-semibold text-[#334155]" onClick={() => setMakingTeam(true)}>Create team</button>
            <button type="button" className="h-9 rounded-lg bg-[#2563eb] px-3 text-xs font-semibold text-white" onClick={() => setAdding(true)}>Add user</button>
          </div>
        ) : null}
      </header>
      <div className="mx-auto w-full max-w-7xl space-y-4 px-6 py-5">
        {note ? <p role="status" className="rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-sm text-[#166534]">{note}</p> : null}
        <div className="flex flex-col gap-3 border-b border-[#e2e8f0] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            <button type="button" className={tab === "users" ? "h-9 rounded-md border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#2563eb] shadow-sm" : "h-9 px-3 text-xs font-medium text-[#475569]"} onClick={() => setTab("users")}>Users ({members.length})</button>
            <button type="button" className={tab === "teams" ? "h-9 rounded-md border border-[#e2e8f0] bg-white px-3 text-xs font-semibold text-[#2563eb] shadow-sm" : "h-9 px-3 text-xs font-medium text-[#475569]"} onClick={() => setTab("teams")}>Teams ({teams.length})</button>
          </div>
          {tab === "users" ? (
            <div className="flex items-center gap-2">
              <input className="h-8 w-56 rounded-lg border border-[#e2e8f0] bg-white px-3 text-xs" placeholder="Search name or handle" aria-label="Search people" value={query} onChange={(event) => setQuery(event.target.value)} />
              <select className="h-8 rounded-lg border border-[#e2e8f0] bg-white px-2 text-xs" aria-label="Filter by role" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
                <option value="all">All roles</option>
                {ROLES.filter((item) => item.id !== "pending").map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </div>
          ) : null}
        </div>
        {tab === "users" ? (
          <div className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f8fafc] text-[11px] font-semibold tracking-wide text-[#64748b] uppercase">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Actions allowed</th>
                  <th className="px-4 py-3">Scope</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Quick actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((member) => (
                  <PersonRows
                    key={member.userId}
                    member={member}
                    me={me}
                    roles={roles}
                    busy={busy}
                    open={openId === member.userId}
                    onToggle={() => setOpenId(openId === member.userId ? "" : member.userId)}
                    onRole={onRole}
                    onAccess={onAccess}
                    onPrivilege={onPrivilege}
                    onWorkRoles={onWorkRoles}
                    onOpen={onOpen}
                    onMessage={onMessage}
                    onRemind={onRemind}
                    onPassword={() => setPasswordFor(member)}
                  />
                ))}
                {shown.length === 0 ? <tr><td colSpan={6} className="px-4 py-8 text-center text-[#64748b]">No people match that search.</td></tr> : null}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {teams.map((team) => {
              const people = members.filter((member) => team.userIds.includes(member.userId));
              return (
                <article key={team.id} className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="grid size-9 place-items-center rounded-lg bg-[#dbeafe] text-xs font-bold text-[#1d4ed8]">{team.name.slice(0, 2).toUpperCase()}</span>
                      <span>
                        <span className="block text-sm font-bold">{team.name}</span>
                        <span className="text-[11px] text-[#94a3b8]">{people.map((person) => person.name).slice(0, 2).join(", ") || "No members yet"}</span>
                      </span>
                    </div>
                    <span className="rounded bg-[#f1f5f9] px-2 py-0.5 text-[10px] font-semibold text-[#475569]">{team.userIds.length} members</span>
                  </div>
                </article>
              );
            })}
            {teams.length === 0 ? <p className="text-sm text-[#64748b]">No teams yet.</p> : null}
          </div>
        )}
      </div>
      {adding ? (
        <AddUser
          busy={busy}
          onClose={() => setAdding(false)}
          onCreate={async (input) => {
            await onInvite({ name: input.name, username: input.username, password: input.password, role: input.role });
            setAdding(false);
          }}
        />
      ) : null}
      {makingTeam ? <TeamModal busy={busy} onClose={() => setMakingTeam(false)} onCreate={async (name) => { await onCreateTeam(name); setMakingTeam(false); }} /> : null}
      {passwordFor ? (
        <PasswordModal
          name={passwordFor.name}
          busy={busy}
          onClose={() => setPasswordFor(null)}
          onSave={async (password) => { await onPassword(passwordFor.userId, password); setPasswordFor(null); }}
        />
      ) : null}
    </div>
  );
}

function PersonRows({
  member,
  me,
  roles,
  busy,
  open,
  onToggle,
  onRole,
  onAccess,
  onPrivilege,
  onWorkRoles,
  onOpen,
  onMessage,
  onRemind,
  onPassword,
}: {
  member: Member;
  me: Member;
  roles: { id: string; name: string }[];
  busy: boolean;
  open: boolean;
  onToggle: () => void;
  onRole: (userId: string, role: Role) => void;
  onAccess: (userId: string, disabled: boolean) => void;
  onPrivilege: (userId: string, canPeople: boolean, canApi: boolean, canEditItems: boolean, canDeleteItems: boolean) => void;
  onWorkRoles: (userId: string, roleIds: string[]) => void;
  onOpen: (userId: string) => void;
  onMessage: (userId: string) => void;
  onRemind: () => void;
  onPassword: () => void;
}) {
  const locked = member.role === "superuser" || member.userId === me.userId;
  const marks = initials(member.name);
  const allowed = [
    member.canPeople ? "People" : "",
    member.canApi ? "API" : "",
    member.canEditItems || member.role === "superuser" ? "Modify items" : "",
    member.canDeleteItems || member.role === "superuser" ? "Delete tickets" : "",
  ].filter(Boolean);
  const scope = roles.filter((role) => (member.workRoleIds ?? []).includes(role.id));
  return (
    <>
      <tr className="border-t border-[#e2e8f0] hover:bg-[#f8fafc]">
        <td className="px-4 py-3">
          <button type="button" className="flex items-center gap-3 text-left" onClick={() => onOpen(member.userId)}>
            {member.avatar ? <img src={member.avatar} alt="" className="size-8 rounded-full object-cover" /> : <span className="grid size-8 place-items-center rounded-full bg-[#e0e7ff] text-[11px] font-bold text-[#3730a3]">{marks}</span>}
            <span>
              <span className="flex items-center gap-2 font-bold text-[#0f172a]">
                {member.name}
                {me.role === "superuser" ? <PasswordBadge member={member} /> : null}
                {member.disabled ? null : presenceOf(member.lastSeen).online ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#16a34a] px-2 py-0.5 text-[10px] font-semibold text-white">
                    <span className="size-1.5 rounded-full bg-white" />
                    Online
                  </span>
                ) : me.role === "superuser" ? (
                  <span className="text-[10px] font-medium text-[#94a3b8]">{presenceOf(member.lastSeen).label}</span>
                ) : null}
              </span>
              <span className="font-mono text-[11px] text-[#94a3b8]">@{member.username || "pending"}</span>
            </span>
          </button>
        </td>
        <td className="px-4 py-3">
          <select
            className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2 py-1 text-xs font-semibold"
            aria-label={`Role for ${member.name}`}
            value={member.role}
            disabled={busy || member.role === "superuser" || !canAssignRole(me.role, member.role, member.role)}
            onChange={(event) => onRole(member.userId, event.target.value as Role)}
          >
            {ROLES.filter((item) => item.id !== "pending" && (item.id === member.role || canAssignRole(me.role, member.role, item.id))).map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
        </td>
        <td className="px-4 py-3">
          <div className="flex flex-wrap gap-1">
            {allowed.length === 0 ? <span className="text-[#94a3b8]">None</span> : allowed.map((item) => <span key={item} className="rounded border border-[#a7f3d0] bg-[#ecfdf5] px-2 py-0.5 text-[10px] font-medium text-[#047857]">{item}</span>)}
          </div>
        </td>
        <td className="px-4 py-3">
          <div className="flex flex-wrap gap-1">
            {scope.length === 0 ? <span className="text-[#94a3b8]">All assigned work</span> : scope.map((item) => <span key={item.id} className="rounded border border-[#bfdbfe] bg-[#eff6ff] px-2 py-0.5 text-[10px] font-medium text-[#1d4ed8]">{item.name}</span>)}
          </div>
        </td>
        <td className="px-4 py-3 text-center">
          {member.disabled ? (
            <span className="inline-flex items-center rounded-full bg-[#fee2e2] px-2 py-0.5 text-[10px] font-semibold text-[#991b1b]">Disabled</span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-[#d1fae5] px-2 py-0.5 text-[10px] font-semibold text-[#065f46]">Active</span>
          )}
          {member.resetRequested ? <span className="mt-1 block text-[10px] text-[#b45309]">Asked for a password</span> : null}
        </td>
        <td className="px-4 py-3">
          <div className="flex items-center justify-end gap-1">
            {member.userId !== me.userId ? <button type="button" className="rounded border border-[#e2e8f0] px-2 py-1 text-[11px] font-semibold" onClick={() => onMessage(member.userId)}>Message</button> : null}
            {me.role === "superuser" && member.role !== "superuser" ? <button type="button" className="rounded border border-[#e2e8f0] bg-[#f1f5f9] px-2 py-1 text-[11px] font-medium" onClick={onToggle}>Permissions</button> : null}
            {me.role === "superuser" && (passwordMark(member) === "fresh" || passwordMark(member) === "due") ? (
              <button type="button" className="rounded border border-[#e2e8f0] px-2 py-1 text-[11px]" onClick={onRemind}>Remind</button>
            ) : null}
            {member.role !== "superuser" ? <button type="button" className="rounded border border-[#e2e8f0] px-2 py-1 text-[11px]" aria-label={`Set password for ${member.name}`} onClick={onPassword}>Password</button> : null}
            {locked && member.role === "superuser" ? null : (
              <button type="button" className="rounded border border-[#e2e8f0] px-2 py-1 text-[11px] font-semibold" disabled={busy || member.userId === me.userId} onClick={() => onAccess(member.userId, !member.disabled)}>{member.disabled ? "Enable" : "Disable"}</button>
            )}
          </div>
        </td>
      </tr>
      {open ? (
        <tr className="bg-[#f8fafc]">
          <td colSpan={6} className="px-4 py-3">
            <div className="rounded-lg border border-[#e2e8f0] bg-white p-3">
              <p className="border-b border-[#f1f5f9] pb-2 text-xs font-bold">Edit permissions — {member.name}</p>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5 text-xs">
                  <p className="font-semibold text-[#475569]">Action permissions</p>
                  <Check label="People management" checked={member.canPeople} disabled={busy} onChange={(checked) => onPrivilege(member.userId, checked, member.canApi, member.canEditItems, member.canDeleteItems)} />
                  <Check label="API keys" checked={member.canApi} disabled={busy} onChange={(checked) => onPrivilege(member.userId, member.canPeople, checked, member.canEditItems, member.canDeleteItems)} />
                  <Check label="Modify items" checked={member.canEditItems} disabled={busy} onChange={(checked) => onPrivilege(member.userId, member.canPeople, member.canApi, checked, member.canDeleteItems)} />
                  <Check label="Delete tickets" checked={member.canDeleteItems} disabled={busy} onChange={(checked) => onPrivilege(member.userId, member.canPeople, member.canApi, member.canEditItems, checked)} />
                </div>
                <div className="text-xs">
                  <p className="font-semibold text-[#475569]">Visibility scope</p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    {roles.map((entry) => (
                      <Check
                        key={entry.id}
                        label={entry.name}
                        checked={(member.workRoleIds ?? []).includes(entry.id)}
                        disabled={busy}
                        onChange={(checked) => {
                          const current = member.workRoleIds ?? [];
                          onWorkRoles(member.userId, checked ? [...current, entry.id] : current.filter((id) => id !== entry.id));
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}

function Check({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

function AddUser({ busy, onClose, onCreate }: { busy: boolean; onClose: () => void; onCreate: (input: { name: string; username: string; password: string; role: Role }) => Promise<void> }) {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState(FIRST_PASSWORD);
  const [role, setRole] = useState<Role>("dev");
  const choices = ROLES.filter((item) => item.id !== "pending" && item.id !== "superuser");
  return (
    <div className="fixed inset-0 z-50">
      <button type="button" className="absolute inset-0 bg-[#0f172a]/40" aria-label="Close" onClick={onClose} />
      <form
        className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-2xl"
        onSubmit={(event) => { event.preventDefault(); void onCreate({ name, username, password, role }); }}
      >
        <div className="flex items-center justify-between border-b border-[#e2e8f0] bg-[#f8fafc] px-5 py-4">
          <div>
            <h2 className="text-base font-bold">Add new user</h2>
            <p className="text-xs text-[#64748b]">A super user creates the account. They sign in with this user and password.</p>
          </div>
          <button type="button" className="text-sm" onClick={onClose}>Close</button>
        </div>
        <div className="flex-1 space-y-3 overflow-auto p-5 text-xs">
          <label className="block font-semibold">Full name<input className="mt-1 h-9 w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3" value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label className="block font-semibold">Username<input className="mt-1 h-9 w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3" value={username} autoCapitalize="none" onChange={(event) => setUsername(event.target.value)} /></label>
          <label className="block font-semibold">Password<input className="mt-1 h-9 w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3" type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          <p className="text-xs text-[#64748b]">First password is {FIRST_PASSWORD}. They must change it after signing in. It needs a capital letter, a number, and a symbol.</p>
          <label className="block font-semibold">Role
            <select className="mt-1 h-9 w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3" value={role} onChange={(event) => setRole(event.target.value as Role)}>
              {choices.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          <p className="text-[#64748b]">Set visibility scope from Permissions after the user is created. {labelOf(ROLES, role)} is the account role, not the work they see.</p>
        </div>
        <div className="flex justify-end gap-2 border-t border-[#e2e8f0] bg-[#f8fafc] p-4">
          <button type="button" className="h-9 rounded-lg border border-[#e2e8f0] bg-white px-3 text-xs font-semibold" onClick={onClose}>Cancel</button>
          <button type="submit" className="h-9 rounded-lg bg-[#2563eb] px-3 text-xs font-semibold text-white disabled:opacity-50" disabled={busy || name.trim().length < 2 || username.trim().length < 2 || Boolean(passwordIssue(password))}>Create user</button>
        </div>
      </form>
    </div>
  );
}

function TeamModal({ busy, onClose, onCreate }: { busy: boolean; onClose: () => void; onCreate: (name: string) => Promise<void> }) {
  const [name, setName] = useState("");
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button type="button" className="absolute inset-0 bg-[#0f172a]/40" aria-label="Close" onClick={onClose} />
      <form className="relative w-full max-w-sm rounded-xl border border-[#e2e8f0] bg-white shadow-2xl" onSubmit={(event) => { event.preventDefault(); void onCreate(name); }}>
        <div className="border-b border-[#e2e8f0] bg-[#f8fafc] px-5 py-4">
          <h2 className="text-sm font-bold">Create new team</h2>
          <p className="text-[11px] text-[#64748b]">Only a super user can add a team.</p>
        </div>
        <div className="space-y-3 p-5 text-xs">
          <label className="block font-semibold">Team name<input className="mt-1 h-9 w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3" value={name} onChange={(event) => setName(event.target.value)} /></label>
          <div className="flex justify-end gap-2">
            <button type="button" className="h-8 rounded-lg border border-[#e2e8f0] px-3" onClick={onClose}>Cancel</button>
            <button type="submit" className="h-8 rounded-lg bg-[#2563eb] px-3 font-semibold text-white disabled:opacity-50" disabled={busy || name.trim().length < 2}>Create team</button>
          </div>
        </div>
      </form>
    </div>
  );
}

function PasswordModal({ name, busy, onClose, onSave }: { name: string; busy: boolean; onClose: () => void; onSave: (password: string) => Promise<void> }) {
  const [password, setPassword] = useState("");
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button type="button" className="absolute inset-0 bg-[#0f172a]/40" aria-label="Close" onClick={onClose} />
      <form className="relative w-full max-w-sm rounded-xl border border-[#e2e8f0] bg-white shadow-2xl" onSubmit={(event) => { event.preventDefault(); void onSave(password); }}>
        <div className="border-b border-[#e2e8f0] bg-[#f8fafc] px-5 py-4">
          <h2 className="text-sm font-bold">Set new password</h2>
        </div>
        <div className="space-y-3 p-5 text-xs">
          <p className="text-[#64748b]">Updating password for <strong className="text-[#0f172a]">{name}</strong></p>
          <label className="block font-semibold">New password<input className="mt-1 h-9 w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3" type="password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          <p className="text-xs text-[#64748b]">Capital letter, a number, and a symbol. Not one of their last 5. They still have to change it after signing in.</p>
          <div className="flex justify-end gap-2">
            <button type="button" className="h-8 rounded-lg border border-[#e2e8f0] px-3" onClick={onClose}>Cancel</button>
            <button type="submit" className="h-8 rounded-lg bg-[#2563eb] px-3 font-semibold text-white disabled:opacity-50" disabled={busy || Boolean(passwordIssue(password))}>Save password</button>
          </div>
        </div>
      </form>
    </div>
  );
}

function initials(name: string) {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "U";
}
