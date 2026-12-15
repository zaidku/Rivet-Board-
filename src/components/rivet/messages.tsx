import { useEffect, useState } from "react";
import { presenceOf, type Member } from "@/lib/work/model";
import { PasswordBadge } from "@/components/rivet/password-badge";
import { loadThread, sendNote } from "@/lib/work/fns";
import { cn } from "@/lib/utils";

type Note = { id: string; fromId: string; toId: string; body: string; createdAt: string; fromName: string };

export function Messages({ members, me, withId, unread, onWith, onClose, onUnread }: { members: Member[]; me: Member; withId: string; unread: { fromId: string; count: number }[]; onWith: (id: string) => void; onClose: () => void; onUnread: (rows: { fromId: string; count: number }[]) => void }) {
  const people = me.role === "superuser"
    ? members.filter((member) => member.userId !== me.userId && !member.disabled && member.role !== "pending")
    : [];
  const self = members.find((member) => member.userId === me.userId) ?? me;
  const mine = presenceOf(self.lastSeen);
  const ranked = [...people].sort((a, b) => (unread.find((row) => row.fromId === b.userId)?.count ?? 0) - (unread.find((row) => row.fromId === a.userId)?.count ?? 0));
  const person = ranked.find((member) => member.userId === withId) ?? ranked[0];
  const [notes, setNotes] = useState<Note[]>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!person) return;
    let stop = false;
    const pull = () => {
      void loadThread({ data: { withId: person.userId } }).then((result) => {
        if (stop || !result.ok) return;
        setNotes(result.messages);
        onUnread(result.unread);
      });
    };
    pull();
    const timer = window.setInterval(pull, 5000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [person?.userId]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onMouseDown={onClose}>
      <section className="flex h-full w-full max-w-xl flex-col bg-elev shadow-xl" onMouseDown={(event) => event.stopPropagation()}>
        <header className="flex h-12 items-center justify-between border-b border-line px-3">
          <h2 className="font-semibold">Messages</h2>
          <button type="button" className="px-2 text-muted" aria-label="Close messages" onClick={onClose}>×</button>
        </header>
        <div className="flex min-h-0 flex-1">
          <ul className="w-44 shrink-0 overflow-auto border-r border-line">
            <li>
              <div className="flex w-full items-center gap-2 border-b border-line px-2 py-2 text-left text-sm">
                <span className={cn("size-2 shrink-0 rounded-full", mine.online ? "bg-emerald-500" : "bg-line")} />
                <span className="min-w-0">
                  <span className="block truncate">{self.name} {me.role === "superuser" ? <PasswordBadge member={self} /> : null}</span>
                  {me.role === "superuser" || mine.online ? <span className="block truncate text-[10px] text-muted">{mine.online && me.role !== "superuser" ? "Online" : mine.label}</span> : null}
                </span>
              </div>
            </li>
            {ranked.map((member) => {
              const presence = presenceOf(member.lastSeen);
              const count = unread.find((row) => row.fromId === member.userId)?.count ?? 0;
              return (
                <li key={member.userId}>
                  <button type="button" className={cn("flex w-full items-center gap-2 px-2 py-2 text-left text-sm", person?.userId === member.userId ? "bg-subtle" : "hover:bg-subtle")} onClick={() => onWith(member.userId)}>
                    <span className={cn("size-2.5 shrink-0 rounded-full", presence.online ? "bg-[#16a34a]" : "bg-line")} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1 truncate">{member.name} {me.role === "superuser" ? <PasswordBadge member={member} /> : null}</span>
                    </span>
                    {count > 0 ? <span className="grid min-w-4 place-items-center rounded-full bg-[#c43b3b] px-1 text-[10px] font-bold text-white">{count}</span> : null}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex min-w-0 flex-1 flex-col">
            {person ? (
              <>
                <p className="border-b border-line px-3 py-2 text-sm">{person.name} {me.role === "superuser" ? <PasswordBadge member={person} /> : null} {me.role === "superuser" ? <span className="text-muted">{presenceOf(person.lastSeen).label}</span> : presenceOf(person.lastSeen).online ? <span className="text-muted">Online</span> : null}</p>
                <ul className="min-h-0 flex-1 space-y-2 overflow-auto p-3">
                  {notes.map((note) => (
                    <li key={note.id} className={cn("max-w-[80%] rounded-md px-2 py-1 text-sm", note.fromId === me.userId ? "ml-auto bg-accent text-accent-fg" : "bg-subtle")}>
                      <p>{note.body}</p>
                      <p className="text-[10px] opacity-70">{note.createdAt}</p>
                    </li>
                  ))}
                  {notes.length === 0 ? <li className="text-sm text-muted">No messages yet.</li> : null}
                </ul>
                <form className="flex gap-2 border-t border-line p-2" onSubmit={(event) => {
                  event.preventDefault();
                  const text = body.trim();
                  if (!text) return;
                  void sendNote({ data: { toId: person.userId, body: text } }).then((result) => {
                    if (!result.ok) setError(result.error);
                    else {
                      setNotes(result.messages);
                      onUnread(result.unread);
                      setBody("");
                      setError("");
                    }
                  });
                }}>
                  <input className="h-9 min-w-0 flex-1 border border-line px-2 text-sm" aria-label="Message" placeholder={`Message ${person.name}`} value={body} onChange={(event) => setBody(event.target.value)} />
                  <button type="submit" className="h-9 rounded-sm bg-accent px-3 text-sm text-accent-fg" disabled={body.trim().length < 1}>Send</button>
                </form>
                {error ? <p className="px-3 pb-2 text-xs text-bad">{error}</p> : null}
              </>
            ) : <p className="p-4 text-sm text-muted">{me.role === "superuser" ? "No one else is in this company yet." : "People in chat are visible to the owner only."}</p>}
          </div>
        </div>
      </section>
    </div>
  );
}
