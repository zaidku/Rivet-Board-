import { useEffect, useState, type ReactNode } from "react";
import { Button, Confirm, fieldClass } from "@/components/ui";
import { STATES, labelOf, ROLES, canAssignRole, canManageProjects, canManageUsers, passwordIssue, presenceOf, type Item, type Member, type Project, type Role, type Team } from "@/lib/work/model";
import { PasswordBadge } from "@/components/rivet/password-badge";
import { FONTS, PANELS, SHAPES, THEMES, WEIGHTS, applyTheme, readTheme, type FontId, type PanelId, type ShapeId, type ThemeId, type WeightId } from "@/lib/theme";
import { loadSecurity, saveSecurity } from "@/lib/work/fns";
import { cn } from "@/lib/utils";

type Tab = "work" | "account" | "projects";

const DOTS = ["#d23b3b", "#3a78b4", "#6b4c9a", "#c4a035", "#2f7a78", "#5d8c2a", "#8d5a24"];
const ZONES = ["America/Los_Angeles", "America/Denver", "America/Chicago", "America/New_York", "UTC", "Europe/London", "Asia/Baghdad", "Asia/Dubai", "Asia/Riyadh"];

export function readZone() {
  if (typeof window === "undefined") return "America/Los_Angeles";
  return window.localStorage.getItem("rivet-timezone") || Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Los_Angeles";
}

export function Profile({
  member,
  me,
  projects,
  grants,
  teams,
  items,
  members = [],
  busy,
  onClose,
  onRole,
  onAccess,
  onPassword,
  onGrant,
  onTeam,
  onCreateTeam,
  onRename,
  onOwnPassword,
  onAvatar,
  onDelete,
  onOpen,
  onAdd,
  embedded,
}: {
  member: Member;
  me: Member;
  projects: Project[];
  grants: { projectId: string; userId: string }[];
  teams: Team[];
  items: Item[];
  members?: Member[];
  busy: boolean;
  onClose: () => void;
  onRole: (role: Role) => void;
  onAccess: (disabled: boolean) => void;
  onPassword: (password: string) => Promise<void>;
  onGrant: (projectId: string, on: boolean) => void;
  onTeam: (teamId: string, on: boolean) => void;
  onCreateTeam: (name: string) => Promise<void>;
  onRename?: (name: string, username?: string, notifyEmail?: string) => Promise<void>;
  onOwnPassword?: (password: string, confirm: string) => Promise<void>;
  onAvatar: (dataUrl: string) => Promise<void>;
  onDelete: () => Promise<void>;
  onOpen?: (id: string) => void;
  onAdd?: () => void;
  embedded?: boolean;
}) {
  const [tab, setTab] = useState<Tab>("projects");
  const [password, setPassword] = useState("");
  const [teamName, setTeamName] = useState("");
  const [displayName, setDisplayName] = useState(member.name);
  const [loginName, setLoginName] = useState(member.username);
  const [notifyEmail, setNotifyEmail] = useState(member.notifyEmail ?? "");
  const [editingAccount, setEditingAccount] = useState(false);
  const [accountSaved, setAccountSaved] = useState(false);
  const [passwordNote, setPasswordNote] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [dropUser, setDropUser] = useState(false);
  const superUser = me.role === "superuser";
  const self = member.userId === me.userId;
  const canEditAccount = (self || superUser) && Boolean(onRename);
  useEffect(() => {
    setEditingAccount(false);
    setAccountSaved(false);
  }, [member.userId]);
  useEffect(() => {
    if (editingAccount) return;
    setDisplayName(member.name);
    setLoginName(member.username);
    setNotifyEmail(member.notifyEmail ?? "");
  }, [editingAccount, member.userId, member.name, member.username, member.notifyEmail]);
  const [projectId, setProjectId] = useState("");
  const manage = canManageProjects(me.role);
  const manageUsers = canManageUsers(me.role);
  const assigned = projects.filter((project) => !project.locked && (project.ownerId === member.userId || grants.some((grant) => grant.projectId === project.id && grant.userId === member.userId)));
  const mine = items.filter((item) => item.assigneeId === member.userId || item.developerId === member.userId || item.qaId === member.userId || item.reviewerId === member.userId || (item.assignments ?? []).some((row) => row.userId === member.userId));
  const myTeams = teams.filter((team) => team.userIds.includes(member.userId));
  const openProjects = projects.filter((project) => !project.locked && !assigned.some((row) => row.id === project.id));
  const initials = member.name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");

  return (
    <div className={embedded ? "min-h-full text-fg" : "fixed inset-0 z-[60] overflow-auto bg-elev text-fg"}>
      <div className={embedded ? "grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]" : "mx-auto grid min-h-dvh max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_18rem]"}>
        <div>
          <div className="flex items-center gap-4">
            <label className="relative grid size-16 cursor-pointer place-items-center overflow-hidden rounded-full bg-subtle text-lg font-semibold">
              {member.avatar ? <img src={member.avatar} alt="" className="size-full object-cover" /> : initials}
              <input
                type="file"
                accept="image/*"
                className="absolute inset-0 cursor-pointer opacity-0"
                aria-label="Profile picture"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  void fitImage(file).then((dataUrl) => onAvatar(dataUrl));
                }}
              />
            </label>
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-semibold">
                {member.name}
                {superUser ? <PasswordBadge member={member} /> : null}
                {presenceOf(member.lastSeen).online ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#16a34a] px-2 py-0.5 text-xs font-semibold text-white">
                    <span className="size-1.5 rounded-full bg-white" />
                    Online
                  </span>
                ) : superUser ? (
                  <span className="text-sm font-normal text-muted">{presenceOf(member.lastSeen).label}</span>
                ) : null}
              </h1>
              <p className="text-sm text-muted">{labelOf(ROLES, member.role)}</p>
            </div>
            <button type="button" className="ml-auto rounded-sm border border-line px-3 py-1.5 text-sm" onClick={onClose}>{embedded ? "Back" : "Close"}</button>
          </div>
          <nav className="mt-6 flex gap-1 border-b border-line" aria-label="Profile">
            {(
              [
                ["work", "Assignments"],
                ["account", "Account settings"],
                ["projects", "Projects & Teams"],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" className={cn("h-10 border-b-2 px-3 text-sm", tab === id ? "border-accent font-semibold" : "border-transparent text-muted")} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </nav>
          {tab === "work" ? <AssignmentList items={mine} member={member} members={members.length ? members : [member]} teams={teams} projects={projects} onOpen={onOpen} onAdd={onAdd} /> : null}
          {tab === "account" ? (
            <div className="mt-4 max-w-xl space-y-4 text-sm">
              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!editingAccount || !onRename) return;
                  void onRename(displayName.trim(), superUser ? loginName.trim().toLowerCase() : undefined, notifyEmail.trim())
                    .then(() => {
                      setEditingAccount(false);
                      setAccountSaved(true);
                    })
                    .catch(() => undefined);
                }}
              >
                <div className="flex items-center justify-between">
                  <p className="font-semibold">Account</p>
                  {canEditAccount && !editingAccount ? (
                    <button type="button" className="inline-flex h-8 items-center gap-1 rounded-md border border-line px-2.5 text-sm" onClick={() => { setAccountSaved(false); setEditingAccount(true); }}>
                      Edit
                    </button>
                  ) : null}
                </div>
                <label className="block">
                  User name
                  <input className={`${fieldClass} mt-1 disabled:cursor-default disabled:border-[#dfe1e6] disabled:bg-[#f4f5f7] disabled:text-[#5e6c84]`} value={loginName} disabled={!editingAccount || !superUser} autoCapitalize="none" onChange={(event) => setLoginName(event.target.value)} />
                </label>
                <label className="block">
                  Email
                  <input className={`${fieldClass} mt-1 disabled:cursor-default disabled:border-[#dfe1e6] disabled:bg-[#f4f5f7] disabled:text-[#5e6c84]`} value={member.email} disabled />
                </label>
                <label className="block">
                  Display name
                  <input className={`${fieldClass} mt-1 disabled:cursor-default disabled:border-[#dfe1e6] disabled:bg-[#f4f5f7] disabled:text-[#5e6c84]`} value={displayName} disabled={!editingAccount || !canEditAccount} onChange={(event) => setDisplayName(event.target.value)} />
                </label>
                <label className="block">
                  Notification email
                  <input className={`${fieldClass} mt-1 disabled:cursor-default disabled:border-[#dfe1e6] disabled:bg-[#f4f5f7] disabled:text-[#5e6c84]`} value={notifyEmail} disabled={!editingAccount || !canEditAccount} autoCapitalize="none" placeholder={editingAccount ? "name@company.com" : ""} onChange={(event) => setNotifyEmail(event.target.value)} />
                </label>
                {editingAccount ? (
                  <div className="flex gap-2">
                    <Button type="submit" variant="primary" disabled={busy || displayName.trim().length < 2 || (superUser && loginName.trim().length < 2)}>Save</Button>
                    <Button
                      type="button"
                      onClick={() => {
                        setDisplayName(member.name);
                        setLoginName(member.username);
                        setNotifyEmail(member.notifyEmail ?? "");
                        setEditingAccount(false);
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : accountSaved ? <p className="rounded-md border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2 text-sm text-[#166534]">Saved. They were emailed. If they did not make this change, the email tells them to contact administration.</p> : null}
              </form>
              {self ? <SecurityQuestions /> : null}
              {self && onOwnPassword ? (
                <form
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void onOwnPassword(nextPassword, confirmPassword).then(() => {
                      setNextPassword("");
                      setConfirmPassword("");
                      setPasswordNote("Password updated. You were emailed. If you did not make this change, contact administration immediately.");
                    });
                  }}
                >
                  <label className="block">
                    New password
                    <input className={`${fieldClass} mt-1`} type="password" value={nextPassword} autoComplete="new-password" onChange={(event) => setNextPassword(event.target.value)} />
                  </label>
                  <label className="block">
                    Confirm password
                    <input className={`${fieldClass} mt-1`} type="password" value={confirmPassword} autoComplete="new-password" onChange={(event) => setConfirmPassword(event.target.value)} />
                  </label>
                  {member.role === "superuser" ? null : <p className="text-xs text-muted">Use a capital letter, a number, and a symbol. It cannot be one of your last 5 passwords, or the first password.</p>}
                  <Button type="submit" variant="primary" disabled={busy || nextPassword.length < 8 || nextPassword !== confirmPassword || (member.role !== "superuser" && Boolean(passwordIssue(nextPassword)))}>Update password</Button>
                  {passwordNote ? <p className="rounded-md border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2 text-sm text-[#166534]">{passwordNote}</p> : null}
                </form>
              ) : null}
              {manageUsers && !self && member.role !== "superuser" ? (
                <form
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void onPassword(password).then(() => {
                      setPassword("");
                      setPasswordNote("Password updated. They were emailed. If they did not make this change, the email tells them to contact administration.");
                    });
                  }}
                >
                  <label className="block">
                    Password
                    <input className={`${fieldClass} mt-1`} type="password" value={password} autoComplete="new-password" onChange={(event) => setPassword(event.target.value)} />
                  </label>
                  <p className="text-xs text-muted">Capital letter, a number, and a symbol. Not one of their last 5. They must change it after signing in.</p>
                  <Button type="submit" variant="primary" disabled={busy || Boolean(passwordIssue(password))}>Update password</Button>
                  {passwordNote ? <p className="rounded-md border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2 text-sm text-[#166534]">{passwordNote}</p> : null}
                </form>
              ) : null}
              <label className="block">
                Role
                <select
                  className={`${fieldClass} mt-1`}
                  value={member.role}
                  disabled={!manageUsers || member.role === "superuser" || !canAssignRole(me.role, member.role, member.role)}
                  onChange={(event) => onRole(event.target.value as Role)}
                >
                  {ROLES.filter((role) => role.id !== "pending").map((role) => (
                    <option key={role.id} value={role.id}>{role.label}</option>
                  ))}
                </select>
              </label>
              {manageUsers && member.userId !== me.userId && member.role !== "superuser" ? (
                <div className="flex flex-wrap gap-2">
                  <Button type="button" disabled={busy} onClick={() => onAccess(!member.disabled)}>{member.disabled ? "Enable user" : "Disable user"}</Button>
                  <Button type="button" disabled={busy} onClick={() => setDropUser(true)}>Delete user</Button>
                </div>
              ) : null}
            </div>
          ) : null}
          {tab === "projects" ? (
            <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
              <section>
                <h2 className="text-sm font-semibold">Assign to Projects</h2>
                <table className="mt-2 w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      <th className="py-2 font-medium">Project</th>
                      <th className="py-2 font-medium">Role</th>
                      <th className="py-2 font-medium" />
                    </tr>
                  </thead>
                  <tbody>
                    {assigned.map((project, index) => (
                      <tr key={project.id} className="border-b border-line">
                        <td className="py-2">
                          <span className="mr-2 inline-block size-2.5 rounded-full" style={{ background: DOTS[index % DOTS.length] }} />
                          {project.name}
                        </td>
                        <td className="py-2">{labelOf(ROLES, member.role)}</td>
                        <td className="py-2 text-right">
                          {manage && project.ownerId !== member.userId ? (
                            <button type="button" className="rounded-sm border border-line px-2 py-1 text-bad" onClick={() => onGrant(project.id, false)}>Unassign</button>
                          ) : (
                            <span className="text-xs text-muted">{project.ownerId === member.userId ? "Owner" : ""}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {assigned.length === 0 ? (
                      <tr><td colSpan={3} className="py-4 text-muted">No projects assigned.</td></tr>
                    ) : null}
                  </tbody>
                </table>
                {manage ? (
                  <form
                    className="mt-3 flex gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (!projectId) return;
                      onGrant(projectId, true);
                      setProjectId("");
                    }}
                  >
                    <select className={fieldClass} aria-label="Project" value={projectId} onChange={(event) => setProjectId(event.target.value)}>
                      <option value="">Assign to a project</option>
                      {openProjects.map((project) => (
                        <option key={project.id} value={project.id}>{project.name}</option>
                      ))}
                    </select>
                    <Button type="submit" variant="primary" disabled={!projectId}>Assign</Button>
                  </form>
                ) : null}
              </section>
              <section>
                <h2 className="text-sm font-semibold">Assign to Teams</h2>
                <ul className="mt-2">
                  {myTeams.map((team) => (
                    <li key={team.id} className="flex h-10 items-center justify-between border-b border-line text-sm">
                      <span>{team.name}</span>
                      {manage ? <button type="button" className="text-bad" onClick={() => onTeam(team.id, false)}>Unassign</button> : null}
                    </li>
                  ))}
                  {myTeams.length === 0 ? <li className="py-3 text-sm text-muted">No teams.</li> : null}
                </ul>
                {manage ? (
                  <>
                    <ul className="mt-3 space-y-1">
                      {teams.filter((team) => !team.userIds.includes(member.userId)).map((team) => (
                        <li key={team.id}>
                          <button type="button" className="text-sm text-accent" onClick={() => onTeam(team.id, true)}>+ {team.name}</button>
                        </li>
                      ))}
                    </ul>
                    {manageUsers ? (
                      <form
                        className="mt-3 flex gap-2"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void onCreateTeam(teamName).then(() => setTeamName(""));
                        }}
                      >
                        <input className={fieldClass} value={teamName} placeholder="New team" aria-label="New team" onChange={(event) => setTeamName(event.target.value)} />
                        <Button type="submit" disabled={teamName.trim().length < 2}>Add</Button>
                      </form>
                    ) : null}
                  </>
                ) : null}
              </section>
            </div>
          ) : null}
        </div>
        <aside className="h-fit border border-line">
          <h2 className="bg-subtle px-3 py-2 text-sm font-semibold">Info</h2>
          <dl className="space-y-2 px-3 py-3 text-sm">
            <div className="grid grid-cols-[7rem_1fr]"><dt className="text-muted">Role</dt><dd>{labelOf(ROLES, member.role)}</dd></div>
            <div className="grid grid-cols-[7rem_1fr]"><dt className="text-muted">User</dt><dd>{member.username}</dd></div>
            <div className="grid grid-cols-[7rem_1fr]"><dt className="text-muted">Projects</dt><dd>{assigned.length}</dd></div>
            <div className="grid grid-cols-[7rem_1fr]"><dt className="text-muted">Teams</dt><dd>{myTeams.length}</dd></div>
            <div className="grid grid-cols-[7rem_1fr]"><dt className="text-muted">Assigned</dt><dd>{mine.length}</dd></div>
          </dl>
        </aside>
      </div>
      {dropUser ? (
        <Confirm
          title={`Delete ${member.name}`}
          body="This person will be removed and cannot sign in. This cannot be undone."
          confirmLabel="Delete user"
          busy={busy}
          onCancel={() => setDropUser(false)}
          onConfirm={() => {
            setDropUser(false);
            void onDelete();
          }}
        />
      ) : null}
    </div>
  );
}

function hours(minutes: number) {
  if (!minutes) return "0 h";
  const rounded = Math.round((minutes / 60) * 10) / 10;
  return `${rounded} h`;
}

function person(members: Member[], id: string) {
  return members.find((member) => member.userId === id);
}

function Face({ member, name }: { member?: Member; name: string }) {
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "?";
  return (
    <span className="grid size-6 place-items-center overflow-hidden rounded-full bg-subtle text-[10px] font-semibold text-muted" title={name}>
      {member?.avatar ? <img src={member.avatar} alt="" className="size-full object-cover" /> : initials}
    </span>
  );
}

function AssignmentList({
  items,
  member,
  members,
  teams,
  projects,
  onOpen,
  onAdd,
}: {
  items: Item[];
  member: Member;
  members: Member[];
  teams: Team[];
  projects: Project[];
  onOpen?: (id: string) => void;
  onAdd?: () => void;
}) {
  const [closed, setClosed] = useState<string[]>([]);
  const groups = STATES.map((state) => ({ state, rows: items.filter((item) => item.state === state.id) })).filter((group) => group.rows.length > 0);
  if (groups.length === 0) return <p className="py-6 text-sm text-muted">No assigned work.</p>;
  return (
    <div className="mt-3 overflow-x-auto">
      <div className="mb-2 flex items-center gap-2">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">Assignments</p>
        {onAdd ? (
          <button type="button" className="grid size-6 place-items-center rounded-sm bg-accent text-sm font-semibold text-accent-fg" aria-label={`Add item for ${member.name}`} onClick={onAdd}>+</button>
        ) : null}
      </div>
      {groups.map((group) => {
        const shut = closed.includes(group.state.id);
        return (
          <section key={group.state.id} className="border-b border-line">
            <button type="button" className="flex h-10 w-full items-center gap-2 text-left text-sm font-semibold" onClick={() => setClosed((prev) => shut ? prev.filter((id) => id !== group.state.id) : [...prev, group.state.id])}>
              <span className="grid size-5 place-items-center text-sm text-muted">{shut ? "▸" : "▾"}</span>
              <span>{group.state.label}</span>
              <span className="ml-auto rounded-full border border-line px-2 text-xs font-normal">{group.rows.length}</span>
            </button>
            {shut ? null : (
              <table className="mb-2 w-full min-w-[64rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="text-xs text-muted">
                    {["Name", "ID", "State", "Assignments", "Effort", "Business value", "Time", "Creator", "Project", "Teams", "Tags"].map((label) => (
                      <th key={label} className="px-2 py-1 font-medium">{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {group.rows.map((item) => {
                    const people = [item.assigneeId, item.developerId, item.qaId, item.reviewerId, ...(item.assignments ?? []).map((row) => row.userId)].filter((id, place, all) => id && all.indexOf(id) === place);
                    const creator = person(members, item.info.creatorId);
                    const project = projects.find((row) => row.id === item.projectId);
                    const rowTeams = teams.filter((team) => people.some((id) => team.userIds.includes(id)));
                    return (
                      <tr key={item.id} className="border-t border-line hover:bg-subtle">
                        <td className="max-w-64 px-2 py-1.5">
                          <button type="button" className="truncate text-left font-medium hover:underline" onClick={() => onOpen?.(item.id)}>{item.title}</button>
                        </td>
                        <td className="px-2 py-1.5 tabular-nums text-muted">{item.num}</td>
                        <td className="px-2 py-1.5">{group.state.label}</td>
                        <td className="px-2 py-1.5">
                          <span className="flex">
                            {people.map((id) => {
                              const who = person(members, id);
                              const name = who?.name || "User";
                              return <span key={id} className="-ml-1 first:ml-0"><Face member={who} name={name} /></span>;
                            })}
                          </span>
                        </td>
                        <td className="px-2 py-1.5 tabular-nums">{hours(item.remainMinutes)}</td>
                        <td className="px-2 py-1.5">{item.info.businessValue || ""}</td>
                        <td className="px-2 py-1.5 tabular-nums text-muted">{hours(item.spentMinutes)} / {hours(item.remainMinutes)}</td>
                        <td className="px-2 py-1.5">{creator ? <Face member={creator} name={creator.name} /> : null}</td>
                        <td className="px-2 py-1.5">
                          <span className="rounded-sm bg-accent px-1.5 py-0.5 text-xs font-semibold text-accent-fg">{project?.code || item.projectCode}</span>
                        </td>
                        <td className="px-2 py-1.5 text-xs text-muted">{rowTeams.map((team) => team.name).join(", ")}</td>
                        <td className="px-2 py-1.5 text-xs text-muted">{item.tags.join(", ")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        );
      })}
    </div>
  );
}

function RoleSettings({
  roles,
  onAdd,
  onRename,
  onRemove,
}: {
  roles: { id: string; name: string }[];
  onAdd: (name: string) => Promise<string>;
  onRename: (id: string, name: string) => Promise<string>;
  onRemove: (id: string) => Promise<string>;
}) {
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  return (
    <section className="mt-8">
      <h2 className="font-semibold">Assignment roles</h2>
      <p className="mt-1 text-muted">These roles show on every ticket. Add one, rename it, or remove it.</p>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {roles.map((role) => (
          <RoleRow key={role.id} role={role} onRename={onRename} onRemove={onRemove} onNote={setNote} />
        ))}
      </ul>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const name = draft.trim();
          if (name.length < 2) return;
          void onAdd(name).then((message) => {
            setNote(message);
            if (!message) setDraft("");
          });
        }}
      >
        <input className={`${fieldClass} min-w-0 flex-1`} placeholder="New role, e.g. Lead generation" aria-label="New assignment role" value={draft} onChange={(event) => setDraft(event.target.value)} />
        <button type="submit" className="grid h-9 shrink-0 px-3 text-xs" disabled={draft.trim().length < 2}>Add role</button>
      </form>
      {note ? <p className="mt-2 text-xs text-bad">{note}</p> : null}
    </section>
  );
}

function RoleRow({
  role,
  onRename,
  onRemove,
  onNote,
}: {
  role: { id: string; name: string };
  onRename: (id: string, name: string) => Promise<string>;
  onRemove: (id: string) => Promise<string>;
  onNote: (message: string) => void;
}) {
  const [name, setName] = useState(role.name);
  const [ask, setAsk] = useState(false);
  return (
    <li className="flex items-center gap-2 py-2">
      <input className={`${fieldClass} min-w-0 flex-1`} aria-label={`Rename ${role.name}`} value={name} onChange={(event) => setName(event.target.value)} />
      <button
        type="button"
        className="grid h-9 shrink-0 px-2 text-xs"
        disabled={name.trim().length < 2 || name.trim() === role.name}
        onClick={() => { void onRename(role.id, name.trim()).then(onNote); }}
      >
        Rename
      </button>
      <button type="button" className="grid h-9 shrink-0 px-2 text-xs text-bad" onClick={() => setAsk(true)}>Remove</button>
      {ask ? (
        <Confirm
          title={`Remove ${role.name}`}
          body="Tickets that use this role keep their people. The role itself is removed."
          confirmLabel="Remove"
          onCancel={() => setAsk(false)}
          onConfirm={() => {
            setAsk(false);
            void onRemove(role.id).then(onNote);
          }}
        />
      ) : null}
    </li>
  );
}

export function SettingsPage({
  onBack,
  onInstall,
  roles = [],
  manage = false,
  onAddRole,
  onRenameRole,
  onRemoveRole,
  section,
  onSection,
  people,
  api,
  mail,
  workflows,
  spaces,
  guide,
}: {
  onBack: () => void;
  onInstall: () => void;
  roles?: { id: string; name: string }[];
  manage?: boolean;
  onAddRole?: (name: string) => Promise<string>;
  onRenameRole?: (id: string, name: string) => Promise<string>;
  onRemoveRole?: (id: string) => Promise<string>;
  section: "experience" | "people" | "configurations" | "workflows" | "spaces" | "guide";
  onSection: (section: "experience" | "people" | "configurations" | "workflows" | "spaces" | "guide") => void;
  people?: ReactNode;
  api?: ReactNode;
  mail?: ReactNode;
  workflows?: ReactNode;
  spaces?: ReactNode;
  guide?: ReactNode;
}) {
  const [saved, setSaved] = useState(() => ({ ...readTheme(), zone: readZone() }));
  const [theme, setTheme] = useState(saved.theme);
  const [panel, setPanel] = useState(saved.panel);
  const [shape, setShape] = useState(saved.shape);
  const [font, setFont] = useState(saved.font);
  const [weight, setWeight] = useState(saved.weight);
  const [zone, setZone] = useState(saved.zone);
  const [phone, setPhone] = useState(false);
  const zones = ZONES.includes(zone) ? ZONES : [zone, ...ZONES];
  const clock = new Date().toLocaleString("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit" });
  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const apply = () => setPhone(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);
  const tabs = [
    { id: "experience" as const, label: "Experience" },
    { id: "guide" as const, label: "User guide" },
    ...(people ? [{ id: "people" as const, label: "People" }] : []),
    ...(api ? [{ id: "configurations" as const, label: "Configurations" }] : []),
    ...(workflows ? [{ id: "workflows" as const, label: "Workflows" }] : []),
    ...(spaces ? [{ id: "spaces" as const, label: "Space settings" }] : []),
  ];
  const shown = tabs.some((tab) => tab.id === section) ? section : "experience";
  return (
    <div className="flex flex-col text-sm lg:flex-row lg:gap-6">
      {tabs.length > 1 ? (
        <nav className="mb-4 flex shrink-0 gap-1 overflow-auto lg:mb-0 lg:w-44 lg:flex-col">
          {tabs.map((tab) => (
            <button key={tab.id} type="button" className={cn("h-9 shrink-0 rounded-md px-3 text-left", shown === tab.id ? "bg-subtle font-semibold" : "text-muted hover:bg-subtle")} onClick={() => onSection(tab.id)}>
              {tab.label}
            </button>
          ))}
        </nav>
      ) : null}
      <div className="min-w-0 flex-1">
      {shown === "people" ? people : null}
      {shown === "configurations" ? (
        <div className="p-6">
          <h1 className="text-2xl font-semibold">Configurations</h1>
          <p className="mt-1 mb-4 text-muted">API keys for this company. The name on a key is what shows on a bug filed with it.</p>
          {api}
          {mail}
        </div>
      ) : null}
      {shown === "workflows" ? workflows : null}
      {shown === "guide" ? <div className="p-6">{guide}</div> : null}
      {shown === "spaces" ? (
        <div className="p-6">
          <h1 className="mb-4 text-2xl font-semibold">Space settings</h1>
          {spaces}
        </div>
      ) : null}
      {shown === "experience" ? (
      <div className="p-6">
      <div className="max-w-xl">
        <h1 className="text-2xl font-semibold">Settings</h1>
        <div className="mt-6">
          <ThemePicker
            theme={theme}
            panel={panel}
            shape={shape}
            font={font}
            weight={weight}
            onChange={(nextTheme, nextPanel, nextShape, nextFont, nextWeight) => {
              applyTheme(nextTheme, nextPanel, nextShape, nextFont, nextWeight);
              setTheme(nextTheme);
              setPanel(nextPanel);
              setShape(nextShape);
              setFont(nextFont);
              setWeight(nextWeight);
            }}
          />
        </div>
        <label className="mt-6 block">
          Time zone
          <select className={`${fieldClass} mt-1`} aria-label="Time zone" value={zone} onChange={(event) => setZone(event.target.value)}>
            {zones.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>
        <p className="mt-2 text-muted">Current time in this zone: {clock}</p>
        {manage && onAddRole && onRenameRole && onRemoveRole ? (
          <RoleSettings roles={roles} onAdd={onAddRole} onRename={onRenameRole} onRemove={onRemoveRole} />
        ) : null}
        {phone ? (
          <div className="mt-6">
            <p className="font-semibold">Home screen</p>
            <p className="mt-1 text-muted">Add Rivet to this phone. It does not install from the App Store or Play Store.</p>
            <Button type="button" className="mt-3" onClick={onInstall}>Add to Home Screen</Button>
          </div>
        ) : null}
      </div>
      <div className="mt-auto flex justify-end gap-2 pt-8">
        <Button
          type="button"
          variant="primary"
          onClick={() => {
            applyTheme(theme, panel, shape, font, weight);
            window.localStorage.setItem("rivet-timezone", zone);
            setSaved({ theme, panel, shape, font, weight, zone });
          }}
        >
          Save
        </Button>
        <Button
          type="button"
          onClick={() => {
            applyTheme(saved.theme, saved.panel, saved.shape, saved.font, saved.weight);
            onBack();
          }}
        >
          Close
        </Button>
      </div>
      </div>
      ) : shown === "guide" ? null : (
        <div className="mt-6 flex justify-end px-6">
          <Button type="button" onClick={onBack}>Close</Button>
        </div>
      )}
      </div>
    </div>
  );
}

const SECURITY_PROMPTS = ["What city were you born in?", "What was the name of your first school?", "What was your first pet's name?"];

function SecurityQuestions() {
  const [rows, setRows] = useState(SECURITY_PROMPTS.map((question) => ({ question, answer: "" })));
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void loadSecurity().then((result) => {
      if (!result.ok || result.questions.length !== 3) return;
      setSaved(true);
      setRows(result.questions.map((question) => ({ question, answer: "" })));
    });
  }, []);
  return (
    <form
      className="space-y-2 border-t border-line pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        setBusy(true);
        setNote("");
        void saveSecurity({ data: { questions: rows } }).then((result) => {
          setBusy(false);
          if (!result.ok) setNote(result.error);
          else {
            setSaved(true);
            setRows((current) => current.map((row) => ({ ...row, answer: "" })));
            setNote("Security questions saved.");
          }
        });
      }}
    >
      <p className="font-semibold">Security questions</p>
      <p className="text-muted">Three answers, in this order, are required before a password reset link will work. {saved ? "They are set. Enter the answers again only if you want to replace them." : "Set them now."}</p>
      {rows.map((row, index) => (
        <div key={index} className="grid gap-2 sm:grid-cols-2">
          <label className="block">Question {index + 1}
            <input className={`${fieldClass} mt-1`} value={row.question} onChange={(event) => setRows((current) => current.map((item, at) => at === index ? { ...item, question: event.target.value } : item))} />
          </label>
          <label className="block">Answer
            <input className={`${fieldClass} mt-1`} value={row.answer} autoComplete="off" onChange={(event) => setRows((current) => current.map((item, at) => at === index ? { ...item, answer: event.target.value } : item))} />
          </label>
        </div>
      ))}
      <Button type="submit" variant="primary" disabled={busy || rows.some((row) => row.question.trim().length < 4 || row.answer.trim().length < 2)}>Save questions</Button>
      {note ? <p className="text-sm text-muted">{note}</p> : null}
    </form>
  );
}

function ThemePicker({ theme, panel, shape, font, weight, onChange }: { theme: ThemeId; panel: PanelId; shape: ShapeId; font: FontId; weight: WeightId; onChange: (theme: ThemeId, panel: PanelId, shape: ShapeId, font: FontId, weight: WeightId) => void }) {
  return (
    <div>
      <p className="font-semibold">Theme</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {THEMES.map((item) => (
          <button key={item.id} type="button" className={cn("border px-3 py-2 text-left", theme === item.id ? "border-accent" : "border-line")} onClick={() => onChange(item.id, panel, shape, font, weight)}>
            <span className="block font-semibold">{item.label}</span>
            <span className="text-xs text-muted">{item.note}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 font-semibold">Panel</p>
      <div className="mt-2 flex gap-2">
        {PANELS.map((item) => (
          <button key={item.id} type="button" className={cn("h-8 border px-3", panel === item.id ? "border-accent font-semibold" : "border-line")} onClick={() => onChange(theme, item.id, shape, font, weight)}>
            {item.label}
          </button>
        ))}
      </div>
      <p className="mt-3 font-semibold">Buttons</p>
      <div className="mt-2 flex gap-2">
        {SHAPES.map((item) => (
          <button key={item.id} type="button" className={cn("h-8 border px-3", shape === item.id ? "border-accent font-semibold" : "border-line")} onClick={() => onChange(theme, panel, item.id, font, weight)}>
            {item.label}
          </button>
        ))}
      </div>
      <p className="mt-3 font-semibold">Font size</p>
      <div className="mt-2 flex gap-2">
        {FONTS.map((item) => (
          <button key={item.id} type="button" className={cn("h-8 border px-3", font === item.id ? "border-accent font-semibold" : "border-line")} onClick={() => onChange(theme, panel, shape, item.id, weight)}>
            {item.label}
          </button>
        ))}
      </div>
      <p className="mt-3 font-semibold">Font weight</p>
      <div className="mt-2 flex gap-2">
        {WEIGHTS.map((item) => (
          <button key={item.id} type="button" className={cn("h-8 border px-3", weight === item.id ? "border-accent font-semibold" : "border-line")} onClick={() => onChange(theme, panel, shape, font, item.id)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function fitImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const size = 128;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Could not read that image"));
        return;
      }
      const scale = Math.max(size / image.width, size / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    image.onerror = () => reject(new Error("Could not read that image"));
    image.src = url;
  });
}
