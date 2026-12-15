import { useState, type ReactNode } from "react";
import { EntityMark } from "@/components/rivet/board";
import type { Kind, Member, Notice } from "@/lib/work/model";
import { cn } from "@/lib/utils";

function ago(iso: string) {
  const then = new Date(iso).getTime();
  if (!then) return "";
  const minutes = Math.max(1, Math.round((Date.now() - then) / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? "1 hour" : `${hours} hours`;
  const days = Math.round(hours / 24);
  return days === 1 ? "1 day" : `${days} days`;
}

function MentionText({ body, members, onOpen }: { body: string; members: Member[]; onOpen: (userId: string) => void }) {
  const parts: ReactNode[] = [];
  const pattern = /@\[([^\]]+)\]\(([^)]+)\)|@([a-zA-Z][a-zA-Z0-9._-]*)/g;
  let last = 0;
  let key = 0;
  for (const match of body.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(body.slice(last, index));
    if (match[2]) {
      const person = members.find((member) => member.userId === match[2]);
      parts.push(
        <button key={key} type="button" className="font-semibold text-[#1d6fbf]" onClick={(event) => { event.stopPropagation(); onOpen(match[2]); }}>
          {person?.name || match[1]}
        </button>,
      );
    } else {
      const person = members.find((member) => member.username.toLowerCase() === match[3].toLowerCase());
      parts.push(person ? (
        <button key={key} type="button" className="font-semibold text-[#1d6fbf]" onClick={(event) => { event.stopPropagation(); onOpen(person.userId); }}>
          {person.name}
        </button>
      ) : match[0]);
    }
    last = index + match[0].length;
    key += 1;
  }
  if (last < body.length) parts.push(body.slice(last));
  return <p className="text-sm whitespace-pre-wrap">{parts}</p>;
}

export function Notices({
  notices,
  members,
  onOpen,
  onPerson,
  onReadAll,
}: {
  notices: Notice[];
  members: Member[];
  onOpen: (notice: Notice) => void;
  onPerson: (userId: string) => void;
  onReadAll: () => void;
}) {
  const [tab, setTab] = useState<"all" | "mentions" | "following">("all");
  const rows = notices.filter((notice) => {
    const mention = /mentioned/i.test(notice.text);
    if (tab === "mentions") return mention;
    if (tab === "following") return !mention;
    return true;
  });
  const unread = notices.some((notice) => !notice.read);
  return (
    <div>
      <div className="mb-3 flex items-center gap-2 border-b border-line">
        {(["all", "mentions", "following"] as const).map((id) => (
          <button key={id} type="button" className={cn("h-9 border-b-2 px-3 text-sm capitalize", tab === id ? "border-accent font-semibold" : "border-transparent text-muted")} onClick={() => setTab(id)}>
            {id}
          </button>
        ))}
        <button type="button" className="ml-auto mb-2 text-sm text-[#1d6fbf] disabled:text-faint" disabled={!unread} onClick={onReadAll}>Mark all as read</button>
      </div>
      {rows.length === 0 ? <p className="text-sm text-muted">No notifications.</p> : null}
      <ul className="space-y-2">
        {rows.map((notice) => (
          <li key={notice.id}>
            <div
              role="button"
              tabIndex={0}
              className={cn("block w-full cursor-pointer rounded-sm border border-line px-3 py-3 text-left", notice.read ? "bg-elev" : "bg-[#fbf6d4]")}
              onClick={() => onOpen(notice)}
              onKeyDown={(event) => {
                if (event.key === "Enter") onOpen(notice);
              }}
            >
              <span className="flex items-start gap-2">
                {notice.itemId ? <EntityMark kind={notice.kind as Kind} /> : <span className="mt-0.5 inline-flex rounded-sm bg-[#9a5b00] px-1.5 py-0.5 text-[10px] font-semibold text-white">Account</span>}
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    {notice.itemId ? <span className="text-xs text-muted tabular-nums">{notice.itemNum}</span> : null}
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{notice.itemId ? notice.title : notice.text}</span>
                    {notice.projectCode ? <span className="shrink-0 rounded-sm bg-[#e25b4a] px-1.5 py-0.5 text-[10px] font-semibold text-white">{notice.projectCode}</span> : null}
                    <span className="shrink-0 text-xs text-muted">{ago(notice.createdAt)}</span>
                  </span>
                  <span className="mt-1 block text-sm text-muted">{notice.itemId ? (/mentioned/i.test(notice.text) ? "You were mentioned" : notice.text) : notice.detail}</span>
                </span>
              </span>
              {notice.itemId && notice.detail ? (
                <span className="mt-2 block rounded-sm border border-line bg-elev px-3 py-2">
                  <MentionText body={notice.detail} members={members} onOpen={onPerson} />
                </span>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
