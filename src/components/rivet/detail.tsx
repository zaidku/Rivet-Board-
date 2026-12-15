import { useEffect, useRef, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Pencil, X } from "lucide-react";
import { Button, Confirm, Field, TextArea, fieldClass } from "@/components/ui";
import { EntityMark, entityColor, kindTone } from "@/components/rivet/board";
import { DescriptionView, RichDescription, clipboardImages, pastedName } from "@/components/rivet/description";
import { RunDesk, PlanRuns } from "@/components/rivet/tests";
import { entityPath } from "@/lib/work/entity";
import {
  KINDS,
  PRIORITIES,
  RELATIONS,
  RESULTS,
  SEVERITIES,
  STATES,
  TIERS,
  canAssign,
  canComment,
  canEdit,
  canDeleteItem,
  canLink,
  canLogTime,
  canManageProjects,
  canMoveProject,
  labelOf,
  flowOf,
  type Comment,
  type Item,
  type Kind,
  type LinkRow,
  type Member,
  type PatchItemInput,
  type Priority,
  type Relation,
  type ResultId,
  type ResultCount,
  type Role,
  type Severity,
  type Shot,
  type TicketFile,
  type Workflow,
  type Tier,
  type TestResult,
  type TestStep,
  type TimeEntry,
  type WorkEvent,
} from "@/lib/work/model";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

type Tab = "description" | "bugs" | "tests" | "relations" | "time" | "history";

type Props = {
  item: Item | null;
  events: WorkEvent[];
  results: TestResult[];
  caseSteps: TestStep[];
  comments: Comment[];
  time: TimeEntry[];
  shots: Shot[];
  files: TicketFile[];
  links: LinkRow[];
  counts: ResultCount[];
  items: Item[];
  members: Member[];
  projects: { code: string; name: string }[];
  role: Role;
  canEditItems: boolean;
  canDeleteItems: boolean;
  userId: string;
  roles: { id: string; name: string }[];
  busy: boolean;
  onClose: () => void;
  onPatch: (id: string, patch: PatchItemInput) => void;
  onAddRole: (name: string) => Promise<string>;
  onRemoveRole: (id: string) => Promise<string>;
  onLink: (from: string, to: string, relation: Relation) => void;
  onUnlink: (id: string) => void;
  onResult: (caseId: string, result: ResultId, note?: string) => void;
  onStepResult: (stepId: string, result: ResultId) => void;
  onAddStep: (action: string, expected: string) => void;
  onChangeStep: (id: string, action: string, expected: string) => void;
  onDropStep: (id: string) => void;
  onCreateRun: () => void;
  onComment: (body: string) => void;
  onEditComment: (id: string, body: string) => void;
  onDropComment: (id: string) => void;
  onTime: (input: { minutes: number; remainMinutes: number; role: string; note: string; spentOn: string }) => void;
  onAddShot: (dataUrl: string) => Promise<Shot | null>;
  onDropShot: (id: string) => Promise<void>;
  onAddFile: (file: File) => Promise<{ id: string; name: string; mime: string } | null>;
  onOpenFile: (id: string) => Promise<void>;
  onDropFile: (id: string) => Promise<void>;
  onOpen: (id: string) => void;
  onOpenMember: (userId: string) => void;
  onDelete: (id: string) => void;
  workflows?: Workflow[];
};

export function Detail(props: Props) {
  const { item, onClose } = props;
  return (
    <Dialog.Root open={item != null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        {item ? (
          <Dialog.Content
            className="sheet-in fixed inset-0 z-50 flex flex-col overflow-hidden bg-elev"
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
          >
            <Record key={item.id} {...props} item={item} />
          </Dialog.Content>
        ) : null}
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Record({
  item,
  events,
  results,
  caseSteps,
  comments,
  time,
  shots,
  files,
  links,
  counts,
  items,
  members,
  projects,
  role,
  canEditItems,
  canDeleteItems,
  userId,
  roles,
  busy,
  onPatch,
  onAddRole,
  onRemoveRole,
  onLink,
  onUnlink,
  onResult,
  onStepResult,
  onAddStep,
  onChangeStep,
  onDropStep,
  onCreateRun,
  onComment,
  onEditComment,
  onDropComment,
  onTime,
  onAddShot,
  onDropShot,
  onAddFile,
  onOpenFile,
  onDropFile,
  onOpen,
  onOpenMember,
  onDelete,
  workflows = [],
}: Props & { item: Item }) {
  const [title, setTitle] = useState(item.title);
  const [body, setBody] = useState(item.body);
  const [area, setArea] = useState(item.area);
  const [steps, setSteps] = useState(item.steps);
  const [expected, setExpected] = useState(item.expected);
  const [tagDraft, setTagDraft] = useState("");
  const [reply, setReply] = useState<{ name: string; userId: string } | null>(null);
  const [editingId, setEditingId] = useState("");
  const [commentDraft, setCommentDraft] = useState("");
  const [timeOpen, setTimeOpen] = useState(false);
  const [tab, setTab] = useState<Tab>(item.kind === "test_run" ? "tests" : "description");
  const [runCaseId, setRunCaseId] = useState<string | null>(null);
  const [actions, setActions] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [ask, setAsk] = useState<null | { title: string; body: string; label: string; run: () => void }>(null);
  const [copied, setCopied] = useState("");
  const [declineOpen, setDeclineOpen] = useState(false);
  const [editingBody, setEditingBody] = useState(false);
  const editable = canEdit({ role, canEditItems }, item.kind) && item.kind !== "test_run";
  const removable = canDeleteItem({ role, canDeleteItems }) && item.kind !== "test_run";
  const linked = links.filter((link) => link.fromId === item.id || link.toId === item.id);
  const inbound = linked.filter((link) => link.toId === item.id);
  const outbound = linked.filter((link) => link.fromId === item.id);
  const spent = time.reduce((sum, entry) => sum + entry.minutes, 0);
  const remain = time[0]?.remainMinutes ?? 0;
  const dirty =
    title.trim() !== item.title ||
    body !== item.body ||
    area !== item.area ||
    steps !== item.steps ||
    expected !== item.expected;

  useEffect(() => {
    setTitle(item.title);
    setBody(item.body);
    setArea(item.area);
    setSteps(item.steps);
    setExpected(item.expected);
  }, [item.id, item.updatedAt]);

  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
    } catch {
      setCopied("");
    }
  }

  const showBugs = item.kind === "epic" || item.kind === "portfolio_epic" || item.kind === "story" || item.kind === "feature";
  const bugs = showBugs ? bugsFor(item, items, links) : [];
  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "description", label: "Description" },
    ...(showBugs ? [{ id: "bugs" as const, label: "Bugs", count: bugs.length }] : []),
    { id: "tests", label: "Tests", count: item.kind === "test_run" ? results.length : undefined },
    { id: "relations", label: "Relations", count: linked.length },
    { id: "time", label: "Time", count: time.length },
    { id: "history", label: "History", count: events.length },
  ];

  return (
    <>
      <header className="flex flex-wrap items-center gap-1 border-b border-line px-3 py-1">
        <div className="relative">
          <ToolButton onClick={() => setActions((value) => !value)}>Actions</ToolButton>
          {actions ? (
            <div className="absolute left-0 z-10 mt-1 w-48 border border-line bg-elev p-1 shadow-md">
              {removable ? (
                <button
                  type="button"
                  className="min-h-11 w-full px-2 text-left text-sm text-bad"
                  onClick={() => {
                    setActions(false);
                    setConfirming(true);
                  }}
                >
                  Delete
                </button>
              ) : (
                <p className="px-2 py-2 text-sm text-muted">You cannot delete tickets.</p>
              )}
            </div>
          ) : null}
        </div>
        <Dialog.Title className="sr-only">{item.title}</Dialog.Title>
        <Dialog.Description className="sr-only">
          {labelOf(KINDS, item.kind)} #{item.num}
        </Dialog.Description>
        <Dialog.Close
          aria-label="Close"
          className="ml-auto inline-flex size-11 items-center justify-center text-muted hover:bg-subtle hover:text-fg"
        >
          <X className="size-5" />
        </Dialog.Close>
      </header>
      {confirming ? (
        <div className="flex flex-wrap items-center gap-3 border-b border-line bg-subtle px-4 py-2 text-sm">
          <span>Delete #{item.num}? This cannot be undone.</span>
          <Button variant="danger" disabled={busy} onClick={() => onDelete(item.id)}>
            Delete ticket
          </Button>
          <Button onClick={() => setConfirming(false)}>Cancel</Button>
        </div>
      ) : null}
      {ask ? (
        <Confirm
          title={ask.title}
          body={ask.body}
          confirmLabel={ask.label}
          busy={busy}
          onCancel={() => setAsk(null)}
          onConfirm={() => {
            ask.run();
            setAsk(null);
          }}
        />
      ) : null}
      <div className="min-h-0 flex-1 overflow-auto lg:flex">
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-4 border-b border-line px-4 py-4">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-sm text-muted">
                <EntityMark kind={item.kind} />
                <span className={cn("font-semibold", kindTone(item.kind))}>{labelOf(KINDS, item.kind)}</span>
                <span className="tabular-nums">#{item.num}</span>
                <span>{item.projectCode}</span>
                {item.source === "api" ? <span className="text-faint">{item.sourceName || "Portal"}</span> : null}
              </p>
              <input
                className="mt-2 w-full border-0 bg-transparent text-2xl font-semibold tracking-tight focus-visible:outline-none"
                value={title}
                disabled={!editable}
                aria-label="Title"
                onChange={(event) => setTitle(event.target.value)}
              />
              {item.kind === "test_run" ? <p className="mt-1 text-xs text-muted">This run is locked. Record results only.</p> : null}
            </div>
            <div className="flex shrink-0 flex-wrap justify-end">
              <ToolButton onClick={() => void copy("id", String(item.num))}>{copied === "id" ? "Copied" : "Copy ID"}</ToolButton>
              <ToolButton onClick={() => void copy("title", item.title)}>{copied === "title" ? "Copied" : "Copy Title"}</ToolButton>
              <ToolButton onClick={() => void copy("link", `${window.location.origin}${entityPath(item.id)}`)}>
                {copied === "link" ? "Copied" : "Copy link"}
              </ToolButton>
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto border-b border-line px-2" aria-label="Ticket">
            {tabs.map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-pressed={tab === entry.id}
                onClick={() => setTab(entry.id)}
                className={cn(
                  "min-h-11 shrink-0 border-b-2 px-3 text-sm",
                  tab === entry.id ? "border-accent font-semibold text-fg" : "border-transparent text-muted",
                )}
              >
                {entry.label}
                {entry.count != null ? <span className="ml-1 text-faint">{entry.count}</span> : null}
              </button>
            ))}
          </nav>
          <div className="space-y-4 px-4 py-4">
            {tab === "description" ? (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  {item.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      disabled={!editable}
                      className="inline-flex h-7 items-center rounded-full border border-[#0c66e4]/30 bg-[#e9f2ff] px-2 text-xs font-semibold text-[#0c66e4]"
                      onClick={() => onPatch(item.id, { tags: item.tags.filter((entry) => entry !== tag) })}
                    >
                      {tag} ×
                    </button>
                  ))}
                  {editable ? (
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        const next = tagDraft.trim().toLowerCase();
                        if (!next || item.tags.includes(next)) return;
                        onPatch(item.id, { tags: [...item.tags, next] });
                        setTagDraft("");
                      }}
                    >
                      <input
                        className="h-7 w-36 rounded-sm border border-line bg-inset px-2 text-xs"
                        value={tagDraft}
                        placeholder="Add tag"
                        aria-label="Add tag"
                        onChange={(event) => setTagDraft(event.target.value)}
                      />
                    </form>
                  ) : null}
                </div>
                <div>
                  {editingBody && editable ? (
                    <RichDescription
                      value={body}
                      onChange={setBody}
                      onPasteFile={onAddFile}
                      onDone={() => {
                        onPatch(item.id, {
                          title: title.trim(),
                          body,
                          area: area.trim(),
                          steps: steps.trim(),
                          expected: expected.trim(),
                        });
                        setEditingBody(false);
                      }}
                    />
                  ) : (
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <DescriptionView value={body} shots={shots} items={items} onOpen={onOpen} />
                      </div>
                      {editable ? (
                        <button type="button" className="grid size-8 shrink-0 place-items-center text-muted hover:text-fg" aria-label="Edit description" onClick={() => setEditingBody(true)}>
                          <Pencil className="size-4" />
                        </button>
                      ) : null}
                    </div>
                  )}
                </div>
                <Shots shots={shots} editable={editable} busy={busy} onAdd={onAddShot} onDrop={(id) => { setAsk({ title: "Remove screenshot", body: "This screenshot will be removed from the ticket.", label: "Remove", run: () => void onDropShot(id) }); return Promise.resolve(); }} />
                <Files files={files} editable={editable} busy={busy} onAdd={onAddFile} onOpen={onOpenFile} onDrop={(id) => { setAsk({ title: "Remove file", body: "This file will be deleted from storage. This cannot be undone.", label: "Remove", run: () => void onDropFile(id) }); return Promise.resolve(); }} />
                {item.kind === "test_case" ? (
                  <StepTable steps={caseSteps} editable={editable} busy={busy} onAdd={onAddStep} onChange={onChangeStep} onDrop={(id) => setAsk({ title: "Remove step", body: "This step will be deleted. This cannot be undone.", label: "Remove", run: () => onDropStep(id) })} />
                ) : null}
                {item.kind === "test_plan" ? (
                  <Button variant="primary" disabled={busy} onClick={onCreateRun}>
                    Create run
                  </Button>
                ) : null}
                {dirty && editable ? (
                  <Button
                    variant="primary"
                    disabled={busy || title.trim().length < 3}
                    onClick={() =>
                      onPatch(item.id, {
                        title: title.trim(),
                        body: body.trim(),
                        area: area.trim(),
                        steps: steps.trim(),
                        expected: expected.trim(),
                      })
                    }
                  >
                    Save
                  </Button>
                ) : null}
                <section className="border-t border-line pt-4">
                  <h3 className="text-sm font-semibold">Comments</h3>
                  <ul className="mt-2 space-y-3">
                    {comments.map((entry) => {
                      const mine = entry.userId === userId;
                      const canEdit = role === "superuser" || mine;
                      return (
                        <li key={entry.id} className="group">
                          <div className="flex items-start justify-between gap-3">
                            <button type="button" className="text-sm font-semibold text-[#0c66e4] underline decoration-[#0c66e4]/40 underline-offset-2 hover:decoration-[#0c66e4]" onClick={() => onOpenMember(entry.userId)}>{entry.name}</button>
                            {canComment(role) ? (
                              <div className="hidden shrink-0 gap-3 text-xs text-muted group-hover:flex">
                                <button type="button" onClick={() => setReply({ name: entry.name, userId: entry.userId })}>reply</button>
                                {canEdit ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingId(entry.id);
                                      setCommentDraft(entry.body.replace(/@\[([^\]]+)\]\([^)]+\)/g, "$1"));
                                    }}
                                  >
                                    edit
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => void navigator.clipboard.writeText(`${window.location.origin}${entityPath(item.id)}`)}
                                >
                                  copy link
                                </button>
                                <button type="button" className="text-bad" onClick={() => setAsk({ title: "Delete comment", body: "This comment will be removed. This cannot be undone.", label: "Delete", run: () => onDropComment(entry.id) })}>delete</button>
                              </div>
                            ) : null}
                          </div>
                          {editingId === entry.id ? (
                            <form
                              className="mt-1 space-y-2"
                              onSubmit={(event) => {
                                event.preventDefault();
                                if (commentDraft.trim().length < 1) return;
                                onEditComment(entry.id, commentDraft.trim());
                                setEditingId("");
                              }}
                            >
                              <textarea
                                className="min-h-16 w-full rounded-sm border border-line bg-inset px-3 py-2 text-sm"
                                value={commentDraft}
                                onChange={(event) => setCommentDraft(event.target.value)}
                                onPaste={(event) => {
                                  const list = clipboardImages(event.clipboardData);
                                  if (!list.length) return;
                                  event.preventDefault();
                                  const box = event.currentTarget;
                                  const start = box.selectionStart ?? commentDraft.length;
                                  const end = box.selectionEnd ?? start;
                                  void (async () => {
                                    let next = commentDraft;
                                    let cursor = start;
                                    for (const file of list) {
                                      const saved = await onAddFile(new File([file], pastedName(file), { type: file.type }));
                                      if (!saved) continue;
                                      const token = `[[file:${saved.id}|${saved.name.replace(/[|\]]/g, "")}|${saved.mime}]]`;
                                      next = `${next.slice(0, cursor)}${token}${next.slice(end)}`;
                                      cursor += token.length;
                                    }
                                    setCommentDraft(next);
                                  })();
                                }}
                              />
                              <div className="flex gap-2">
                                <Button type="submit" variant="primary" disabled={busy || commentDraft.trim().length < 1}>Save</Button>
                                <Button type="button" onClick={() => setEditingId("")}>Cancel</Button>
                              </div>
                            </form>
                          ) : (
                            <CommentText body={entry.body} members={members} items={items} onOpen={onOpenMember} onOpenItem={onOpen} />
                          )}
                        </li>
                      );
                    })}
                    {comments.length === 0 ? <li className="text-sm text-faint">No comments yet.</li> : null}
                  </ul>
                  {canComment(role) ? (
                    <>
                      {reply ? (
                        <p className="mt-2 text-sm text-muted">
                          Reply to {reply.name}
                          <button type="button" className="ml-2 underline" onClick={() => setReply(null)}>Cancel</button>
                        </p>
                      ) : null}
                      <MentionBox
                        members={members}
                        busy={busy}
                        onPasteFile={onAddFile}
                        onSubmit={(body) => {
                          const text = reply ? `@[${reply.name}](${reply.userId}) ${body}` : body;
                          onComment(text);
                          setReply(null);
                        }}
                      />
                    </>
                  ) : null}
                </section>
              </>
            ) : null}
            {tab === "bugs" ? (
              <ul className="border border-line">
                {bugs.map((bug) => (
                  <li key={bug.id} className="border-b border-line last:border-b-0">
                    <button type="button" className="flex h-10 w-full items-center gap-2 px-3 text-left text-sm hover:bg-subtle" onClick={() => onOpen(bug.id)}>
                      <EntityMark kind="bug" />
                      <span className="tabular-nums text-muted">#{bug.num}</span>
                      <span className="min-w-0 flex-1 truncate">{bug.title}</span>
                      <span className="text-muted">{labelOf(STATES, bug.state)}</span>
                    </button>
                  </li>
                ))}
                {bugs.length === 0 ? <li className="px-3 py-4 text-sm text-faint">No bugs linked yet. On a bug, set this item in the Info panel.</li> : null}
              </ul>
            ) : null}
            {tab === "tests" ? (
              item.kind === "test_run" ? (
                <RunDesk
                  run={item}
                  items={items}
                  links={links}
                  results={results}
                  activeId={runCaseId}
                  onActive={setRunCaseId}
                  onOpen={onOpen}
                  onStep={(stepId, result) => onStepResult(stepId, result)}
                  onCase={(caseId, result, note) => onResult(caseId, result, note)}
                />
              ) : item.kind === "test_plan" ? (
                <div className="space-y-3">
                  <Button variant="primary" disabled={busy} onClick={onCreateRun}>Create run</Button>
                  <PlanRuns
                    runs={items.filter((candidate) => candidate.kind === "test_run" && links.some((link) => link.relation === "runs" && ((link.fromId === candidate.id && link.toId === item.id) || (link.toId === candidate.id && link.fromId === item.id))))}
                    counts={counts}
                    items={items}
                    links={links}
                    onOpen={onOpen}
                    onOpenRun={onOpen}
                  />
                </div>
              ) : (
                <p className="text-sm text-muted">Open a test run to mark each step.</p>
              )
            ) : null}
            {tab === "relations" ? (
              <RelationsView item={item} items={items} inbound={inbound} outbound={outbound} role={role} busy={busy} onLink={onLink} onUnlink={(id) => setAsk({ title: "Remove relation", body: "This link will be removed. The other ticket stays.", label: "Remove", run: () => onUnlink(id) })} onOpen={onOpen} />
            ) : null}
            {tab === "time" ? (
              <section>
                <p className="text-xs font-semibold tracking-wide text-muted uppercase">Times</p>
                {canLogTime(role) ? (
                  <button
                    type="button"
                    className="mt-3 grid size-9 place-items-center rounded-sm bg-accent text-xl leading-none text-accent-fg"
                    aria-label="Add time"
                    onClick={() => setTimeOpen(true)}
                  >
                    +
                  </button>
                ) : null}
                <ul className="mt-4 space-y-2 text-sm">
                  {time.map((entry) => (
                    <li key={entry.id} className="border-b border-line py-2">
                      <p className="font-semibold">
                        {dateLabel(entry.spentOn)} · {hoursLabel(entry.minutes)} spent · {hoursLabel(entry.remainMinutes)} remain
                      </p>
                      <p className="text-muted">
                        {entry.role || "No role"} · {entry.name}
                        {entry.note ? ` · ${entry.note}` : ""}
                      </p>
                    </li>
                  ))}
                  {time.length === 0 ? <li className="text-sm text-faint">No time logged.</li> : null}
                </ul>
                {timeOpen ? (
                  <TimeDialog
                    role={role}
                    busy={busy}
                    onClose={() => setTimeOpen(false)}
                    onAdd={(input) => {
                      onTime(input);
                      setTimeOpen(false);
                    }}
                  />
                ) : null}
              </section>
            ) : null}
            {tab === "history" ? <History events={events} members={members} /> : null}
          </div>
        </div>
        <aside className="border-t border-line bg-subtle lg:w-96 lg:shrink-0 lg:border-t-0 lg:border-l lg:bg-elev">
          <div className="border-b border-line bg-elev px-3 py-3">
            <div className="flex justify-between text-xs text-muted">
              <span>Spent {hoursLabel(spent)}</span>
              <span>{spent > 0 ? "100%" : "0%"}</span>
              <span>Remain {hoursLabel(remain)}</span>
            </div>
            <div className="mt-2 h-1.5 bg-line">
              <div className="h-full bg-accent" style={{ width: spent > 0 ? "100%" : "0%" }} />
            </div>
          </div>
          <Rail title="State">
            <ul>
              {flowOf(item.kind, workflows).map((state) => {
                const active = item.state === state.id;
                return (
                  <li key={state.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      disabled={busy || !editable}
                      onClick={() => {
                        if (state.id === "declined" && needsDeclineReason(item.kind) && item.state !== "declined") {
                          setDeclineOpen(true);
                          return;
                        }
                        setDeclineOpen(false);
                        onPatch(item.id, { state: state.id });
                      }}
                      className={cn(
                        "min-h-11 w-full px-3 text-left text-sm disabled:opacity-40",
                        active ? "bg-mark font-semibold" : "hover:bg-subtle",
                      )}
                    >
                      {state.label}
                    </button>
                  </li>
                );
              })}
            </ul>
            {declineOpen ? (
              <DeclineReason
                busy={busy}
                onCancel={() => setDeclineOpen(false)}
                onConfirm={(text) => {
                  onPatch(item.id, { state: "declined" });
                  onComment(text);
                  setDeclineOpen(false);
                }}
              />
            ) : null}
          </Rail>
          <Rail title="Assignments" extra="Effort">
            <Assignments item={item} members={members} time={time} role={role} canEditItems={canEditItems} roles={roles} busy={busy} onPatch={onPatch} onAddRole={onAddRole} onRemoveRole={onRemoveRole} onOpenMember={onOpenMember} />
          </Rail>
          <InfoPanel
            item={item}
            items={items}
            links={links}
            members={members}
            projects={projects}
            role={role}
            busy={busy}
            editable={editable}
            onPatch={onPatch}
            onLink={onLink}
            onUnlink={(id) => setAsk({ title: "Remove relation", body: "This link will be removed. The other ticket stays.", label: "Remove", run: () => onUnlink(id) })}
          />
        </aside>
      </div>
    </>
  );
}

function Face({ member, name }: { member?: Member; name: string }) {
  if (member?.avatar) return <img src={member.avatar} alt="" className="size-5 shrink-0 rounded-full object-cover" />;
  return <span className="grid size-5 shrink-0 place-items-center rounded-full bg-subtle text-[10px]">{name.slice(0, 1).toUpperCase()}</span>;
}

function Assignments({
  item,
  members,
  time,
  role,
  canEditItems,
  roles,
  busy,
  onPatch,
  onOpenMember,
}: {
  item: Item;
  members: Member[];
  time: TimeEntry[];
  role: Role;
  canEditItems: boolean;
  roles: { id: string; name: string }[];
  busy: boolean;
  onPatch: (id: string, patch: PatchItemInput) => void;
  onAddRole: (name: string) => Promise<string>;
  onRemoveRole: (id: string) => Promise<string>;
  onOpenMember: (userId: string) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const people = members.filter((member) => member.role !== "pending" && !member.disabled);
  const attached = item.roleIds ?? [];
  const slots = attached.map((id) => {
    const entry = roles.find((role) => role.id === id);
    const peopleOn = (item.assignments ?? []).filter((row) => row.slot === id);
    return { id, label: entry?.name ?? id, people: peopleOn };
  });
  return (
    <div className="px-3 py-2 text-sm">
      {slots.length === 0 ? <p className="py-2 text-muted">No roles on this ticket. Roles are chosen when it is created.</p> : null}
      {slots.map((slot) => {
        const taken = new Set(slot.people.map((person) => person.userId));
        const openPeople = people.filter((member) => !taken.has(member.userId));
        return (
          <div key={slot.id} className="border-b border-line/70 py-1 last:border-b-0">
            <div className="flex min-h-11 items-center gap-2">
              <button
                type="button"
                className="inline-flex size-11 items-center justify-center text-lg leading-none text-accent disabled:opacity-40"
                aria-label={`Add a person to ${slot.label}`}
                disabled={!canEdit({ role, canEditItems }, item.kind) || busy || openPeople.length === 0}
                onClick={() => setOpen(open === slot.id ? null : slot.id)}
              >
                +
              </button>
              <span className="min-w-0 flex-1 truncate font-medium" title={slot.label}>{slot.label}</span>
              <span className="text-xs text-muted">{slot.people.length}</span>
            </div>
            {slot.people.length === 0 ? <p className="pb-2 pl-11 text-muted">Nobody yet</p> : null}
            {slot.people.map((person) => {
              const minutes = time.filter((entry) => entry.userId === person.userId).reduce((sum, entry) => sum + entry.minutes, 0);
              return (
                <div key={person.userId} className="flex min-h-9 items-center gap-2 pl-11">
                  <Face member={members.find((member) => member.userId === person.userId)} name={person.name} />
                  <button type="button" className="min-w-0 flex-1 truncate text-left font-semibold text-[#0c66e4] underline decoration-[#0c66e4]/40 underline-offset-2 hover:decoration-[#0c66e4]" onClick={() => onOpenMember(person.userId)}>{person.name}</button>
                  <span className="text-muted tabular-nums">{hoursLabel(minutes)}</span>
                  {canEdit({ role, canEditItems }, item.kind) ? (
                    <button
                      type="button"
                      className="px-1 text-faint hover:text-bad"
                      aria-label={`Remove ${person.name} from ${slot.label}`}
                      disabled={busy}
                      onClick={() => onPatch(item.id, { slot: slot.id, assigneeId: person.userId, unassign: true })}
                    >
                      ×
                    </button>
                  ) : null}
                </div>
              );
            })}
            {open === slot.id ? (
              <select
                className={`${fieldClass} mb-2`}
                aria-label={`Add ${slot.label}`}
                value=""
                onChange={(event) => {
                  if (!event.target.value) return;
                  onPatch(item.id, { slot: slot.id, assigneeId: event.target.value });
                  setOpen(null);
                }}
              >
                <option value="">Add a person</option>
                {openPeople.map((member) => (
                  <option key={member.userId} value={member.userId}>
                    {member.name}
                    {member.username ? ` @${member.username}` : ""}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
        );
      })}
      <div className="mt-1 flex min-h-11 items-center justify-between border-t border-line text-muted">
        <span>Total effort</span>
        <span className="tabular-nums">{hoursLabel(time.reduce((sum, entry) => sum + entry.minutes, 0))}</span>
      </div>
    </div>
  );
}

type LinkChoice = "child" | "parent" | "blocks" | "blocked" | "relates" | "duplicate";

function linkChoice(item: Item, otherNum: string, kind: LinkChoice, onLink: (from: string, to: string, relation: Relation) => void) {
  const mine = String(item.num);
  if (kind === "child") onLink(mine, otherNum, "parent");
  else if (kind === "parent") onLink(otherNum, mine, "parent");
  else if (kind === "blocks") onLink(mine, otherNum, "blocks");
  else if (kind === "blocked") onLink(otherNum, mine, "blocks");
  else if (kind === "duplicate") onLink(mine, otherNum, "duplicate");
  else onLink(mine, otherNum, "relates");
}

function RelationsView({
  item,
  items,
  inbound,
  outbound,
  role,
  busy,
  onLink,
  onUnlink,
  onOpen,
}: {
  item: Item;
  items: Item[];
  inbound: LinkRow[];
  outbound: LinkRow[];
  role: Role;
  busy: boolean;
  onLink: (from: string, to: string, relation: Relation) => void;
  onUnlink: (id: string) => void;
  onOpen: (id: string) => void;
}) {
  return (
    <div className="-mx-4 -mt-4">
      <RelationLane
        title="Inbound"
        hint="Items that point at this one."
        rows={inbound}
        item={item}
        items={items}
        role={role}
        busy={busy}
        onAdd={(otherNum, kind) => linkChoice(item, otherNum, kind, onLink)}
        onUnlink={onUnlink}
        onOpen={onOpen}
      />
      <div className="relative flex h-16 items-center justify-center text-sm text-muted">
        <span className="absolute top-0 left-10 h-1/2 w-px bg-[#c5c9cc]" />
        <span className="absolute top-1/2 left-10 h-px w-[max(0px,calc(50%-6.5rem))] bg-[#c5c9cc]" />
        <span className="absolute bottom-0 left-10 h-1/2 w-px bg-[#c5c9cc]" />
        <span className="tabular-nums">{inbound.length}</span>
        <span className="mx-3">→</span>
        <span className="size-3 rounded-full bg-[#5c6570]" />
        <span className="mx-3">→</span>
        <span className="tabular-nums">{outbound.length}</span>
      </div>
      <RelationLane
        title="Outbound"
        hint="Items this one points at."
        rows={outbound}
        item={item}
        items={items}
        role={role}
        busy={busy}
        onAdd={(otherNum, kind) => linkChoice(item, otherNum, kind, onLink)}
        onUnlink={onUnlink}
        onOpen={onOpen}
      />
    </div>
  );
}

function RelationLane({
  title,
  hint,
  rows,
  item,
  items,
  role,
  busy,
  onAdd,
  onUnlink,
  onOpen,
}: {
  title: string;
  hint: string;
  rows: LinkRow[];
  item: Item;
  items: Item[];
  role: Role;
  busy: boolean;
  onAdd: (num: string, kind: LinkChoice) => void;
  onUnlink: (id: string) => void;
  onOpen: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<LinkChoice>("child");
  const input = useRef<HTMLInputElement>(null);
  const q = query.trim().toLowerCase().replace(/^#/, "");
  const matches = q
    ? items.filter((row) => row.id !== item.id && (`${row.num} ${row.title}`.toLowerCase().includes(q))).slice(0, 8)
    : [];
  return (
    <section>
      <div className="flex h-11 items-center bg-[#f4f5f4] px-3">
        <span className="text-sm font-semibold">{title}</span>
        <span className="ml-2 grid size-4 place-items-center rounded-full border border-[#b7bdc2] text-[10px] text-muted" title={hint}>?</span>
        {canLink(role) ? (
          <div className="ml-auto flex items-center gap-2 text-sm text-muted">
            <span>Add relation:</span>
            <button
              type="button"
              className="grid size-7 place-items-center"
              aria-label={`Find ${title.toLowerCase()} item`}
              onClick={() => {
                setOpen(true);
                window.setTimeout(() => input.current?.focus(), 0);
              }}
            >
              <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
                <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
                <path d="M10.5 10.5 14 14" stroke="currentColor" strokeWidth="1.4" />
              </svg>
            </button>
            <button
              type="button"
              className="grid size-7 place-items-center rounded-sm bg-accent text-lg leading-none text-accent-fg"
              aria-label={`Add ${title.toLowerCase()} relation`}
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
            >
              +
            </button>
          </div>
        ) : null}
      </div>
      {open ? (
        <form
          className="relative space-y-2 border-b border-line px-3 py-2"
          onSubmit={(event) => {
            event.preventDefault();
            const picked = matches[0];
            if (!picked) return;
            onAdd(String(picked.num), kind);
            setQuery("");
            setOpen(false);
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <select className="h-8 rounded-sm border border-line bg-elev px-2 text-sm" aria-label="Relation" value={kind} onChange={(event) => setKind(event.target.value as LinkChoice)}>
              <option value="child">Child</option>
              <option value="parent">Parent</option>
              <option value="blocks">Blocks</option>
              <option value="blocked">Blocked by</option>
              <option value="relates">Relates</option>
              <option value="duplicate">Duplicate</option>
            </select>
            <input ref={input} className="h-8 w-56 rounded-sm border border-line bg-elev px-2 text-sm" placeholder="Name or number" aria-label="Find item" value={query} onChange={(event) => setQuery(event.target.value)} />
            <Button type="submit" variant="primary" disabled={busy || matches.length === 0}>Add</Button>
          </div>
          {matches.length > 0 ? (
            <ul className="max-h-40 overflow-auto rounded-sm border border-line bg-elev">
              {matches.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    className="flex h-8 w-full items-center gap-2 px-2 text-left text-sm hover:bg-subtle"
                    onClick={() => {
                      onAdd(String(row.num), kind);
                      setQuery("");
                      setOpen(false);
                    }}
                  >
                    <EntityMark kind={row.kind} />
                    <span className="tabular-nums text-muted">#{row.num}</span>
                    <span className="truncate">{row.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : q ? <p className="text-xs text-muted">No item matches that.</p> : null}
        </form>
      ) : null}
      {rows.length > 0 ? (
        <ul>
          {rows.map((link) => {
            const otherId = link.fromId === item.id ? link.toId : link.fromId;
            const other = items.find((row) => row.id === otherId);
            return (
              <li key={link.id} className="flex h-9 items-center gap-2 border-b border-line px-3 text-sm">
                {other ? <EntityMark kind={other.kind} /> : null}
                {other ? (
                  <a
                    href={entityPath(other.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 hover:underline"
                    onClick={(event) => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                      event.preventDefault();
                      onOpen(other.id);
                    }}
                  >
                    <span className="tabular-nums text-muted">#{other.num}</span>
                    <span className="min-w-0 truncate">{other.title}</span>
                  </a>
                ) : (
                  <span className="min-w-0 flex-1 truncate">Missing</span>
                )}
                <span className="text-muted">{linkLabel(link, item.id)}</span>
                {canLink(role) ? (
                  <button type="button" className="px-1 text-faint" aria-label="Remove relation" onClick={() => onUnlink(link.id)}>×</button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

function linkLabel(link: LinkRow, itemId: string) {
  if (link.relation === "parent") return link.fromId === itemId ? "Child" : "Parent";
  if (link.relation === "blocks") return link.fromId === itemId ? "Blocks" : "Blocked by";
  return labelOf(RELATIONS, link.relation);
}

function bugsFor(item: Item, items: Item[], links: LinkRow[]) {
  const ids = new Set<string>();
  const others = (id: string) => links.flatMap((link) => (link.fromId === id ? [link.toId] : link.toId === id ? [link.fromId] : []));
  const addBugs = (id: string) => {
    for (const otherId of others(id)) {
      const other = items.find((entry) => entry.id === otherId);
      if (other?.kind === "bug") ids.add(other.id);
    }
  };
  addBugs(item.id);
  if (item.kind === "epic" || item.kind === "portfolio_epic") {
    for (const otherId of others(item.id)) {
      const other = items.find((entry) => entry.id === otherId);
      if (other && (other.kind === "story" || other.kind === "feature")) addBugs(other.id);
    }
  }
  return items.filter((entry) => ids.has(entry.id));
}

function needsDeclineReason(kind: Kind) {
  return kind === "bug" || kind === "feature";
}

export function DeclineReason({ busy, onCancel, onConfirm }: { busy: boolean; onCancel: () => void; onConfirm: (text: string) => void }) {
  const [reason, setReason] = useState("User error");
  const [other, setOther] = useState("");
  const reasons = ["User error", "By design", "Feature request, not a bug", "Others"];
  const note = reason === "Others" ? other.trim() : reason;
  return (
    <form
      className="space-y-2 px-3 py-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (note.length < 2) return;
        onConfirm(`Declined: ${note}`);
      }}
    >
      <label className="block text-sm">
        Reason
        <select className={`${fieldClass} mt-1`} aria-label="Decline reason" value={reason} onChange={(event) => setReason(event.target.value)}>
          {reasons.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
      </label>
      {reason === "Others" ? (
        <textarea className={`${fieldClass} min-h-16 py-2`} aria-label="Decline comment" placeholder="Why is this declined?" value={other} onChange={(event) => setOther(event.target.value)} />
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={busy || note.length < 2}>Decline</Button>
        <Button type="button" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

function InfoPanel({
  item,
  items,
  links,
  members,
  projects,
  role,
  busy,
  editable,
  onPatch,
  onLink,
  onUnlink,
}: {
  item: Item;
  items: Item[];
  links: LinkRow[];
  members: Member[];
  projects: { code: string; name: string }[];
  role: Role;
  busy: boolean;
  editable: boolean;
  onPatch: (id: string, patch: PatchItemInput) => void;
  onLink: (from: string, to: string, relation: Relation) => void;
  onUnlink: (id: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [fieldName, setFieldName] = useState("");
  const [fieldValue, setFieldValue] = useState("");
  const info = item.info ?? {
    businessValue: "",
    startDate: "",
    completionDate: "",
    plannedStart: "",
    plannedEnd: "",
    productVersion: "",
    creatorId: "",
    fields: [],
  };
  const people = members.filter((member) => member.role !== "pending" && !member.disabled);
  const creator = people.find((member) => member.userId === info.creatorId);
  const linkKinds = ["feature", "story", "dev_cycle", "build", "sprint", "team_sprint", "milestone", "deployment", "product"] as const;

  function linked(kind: Kind) {
    const row = links.find((link) => {
      const otherId = link.fromId === item.id ? link.toId : link.fromId;
      return (link.fromId === item.id || link.toId === item.id) && items.find((entry) => entry.id === otherId)?.kind === kind;
    });
    if (!row) return { link: null, other: null };
    const otherId = row.fromId === item.id ? row.toId : row.fromId;
    return { link: row, other: items.find((entry) => entry.id === otherId) ?? null };
  }

  function saveInfo(next: Partial<Item["info"]>) {
    onPatch(item.id, { info: { ...info, ...next, fields: next.fields ?? info.fields } });
    setEditing(null);
  }

  function chooseLink(kind: Kind, num: string) {
    const current = linked(kind).link;
    if (current) onUnlink(current.id);
    if (num) onLink(String(item.num), num, "relates");
    setEditing(null);
  }

  return (
    <section className="border-b border-line">
      <button type="button" className="flex w-full items-center justify-between bg-subtle px-3 py-2 text-left text-sm font-semibold" onClick={() => setOpen((value) => !value)}>
        Info
        <span className="text-xs text-muted">{open ? "⌃" : "⌄"}</span>
      </button>
      {open ? (
        <div className="text-sm">
          <InfoRow label="Project" onEdit={() => canMoveProject(role) && !busy && setEditing(editing === "project" ? null : "project")} picker={editing === "project" ? (
            <SearchPick
              options={projects.map((project, index) => ({ id: project.code, label: project.name, color: PICK_COLORS[index % PICK_COLORS.length] }))}
              onClose={() => setEditing(null)}
              onPick={(id) => {
                onPatch(item.id, { project: id });
                setEditing(null);
              }}
            />
          ) : null}>
            <span className="inline-flex min-w-0 items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: PICK_COLORS[Math.max(0, projects.findIndex((project) => project.code === item.projectCode)) % PICK_COLORS.length] }} />
              <span className="truncate text-entity-story">{projects.find((project) => project.code === item.projectCode)?.name ?? item.projectCode}</span>
            </span>
          </InfoRow>
          {linkKinds.map((kind) => {
            const current = linked(kind);
            const choices = items.filter((entry) => entry.kind === kind && entry.id !== item.id);
            return (
              <InfoRow
                key={kind}
                label={labelOf(KINDS, kind)}
                onEdit={() => editable && canLink(role) && setEditing(editing === kind ? null : kind)}
                picker={editing === kind ? (
                  <SearchPick
                    options={choices.map((entry) => ({ id: String(entry.num), label: entry.title, color: entityColor(entry.kind) }))}
                    onClose={() => setEditing(null)}
                    onPick={(id) => chooseLink(kind, id)}
                  />
                ) : null}
              >
                {current.other ? (
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: entityColor(current.other.kind) }} />
                    <span className="truncate">{current.other.title}</span>
                    {editable && canLink(role) ? (
                      <button type="button" className="ml-auto px-1 text-muted" aria-label={`Clear ${labelOf(KINDS, kind)}`} onClick={(event) => { event.stopPropagation(); chooseLink(kind, ""); }}>×</button>
                    ) : null}
                  </span>
                ) : (
                  <span className="text-faint">click to edit</span>
                )}
              </InfoRow>
            );
          })}
          <InfoRow
            label="Creator"
            onEdit={() => editable && setEditing(editing === "creator" ? null : "creator")}
            picker={editing === "creator" ? (
              <SearchPick
                options={people.map((member) => ({ id: member.userId, label: member.name }))}
                onClose={() => setEditing(null)}
                onPick={(id) => saveInfo({ creatorId: id })}
              />
            ) : null}
          >
            {creator ? (
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{creator.name}</span>
                {editable ? (
                  <button type="button" className="ml-auto px-1 text-muted" aria-label="Clear creator" onClick={(event) => { event.stopPropagation(); saveInfo({ creatorId: "" }); }}>×</button>
                ) : null}
              </span>
            ) : (
              <span className="text-faint">click to edit</span>
            )}
          </InfoRow>
          <InfoRow label="Business Value" editing={editing === "businessValue"} onEdit={() => editable && setEditing("businessValue")}>
            {editing === "businessValue" ? (
              <input className={fieldClass} autoFocus defaultValue={info.businessValue} onBlur={(event) => saveInfo({ businessValue: event.target.value })} onKeyDown={(event) => { if (event.key === "Enter") saveInfo({ businessValue: event.currentTarget.value }); }} />
            ) : (
              <span>{info.businessValue || "—"}</span>
            )}
          </InfoRow>
          <InfoRow
            label="PR"
            onEdit={() => editable && setEditing(editing === "tier" ? null : "tier")}
            picker={editing === "tier" ? (
              <SearchPick
                options={[{ id: "", label: "No value" }, ...TIERS.map((tier) => ({ id: tier.id, label: tier.label }))]}
                onClose={() => setEditing(null)}
                onPick={(id) => {
                  onPatch(item.id, { tier: id as Tier });
                  setEditing(null);
                }}
              />
            ) : null}
          >
            <span>{item.tier ? labelOf(TIERS, item.tier) : "No value"}</span>
          </InfoRow>
          <InfoRow
            label="Severity"
            onEdit={() => editable && setEditing(editing === "severity" ? null : "severity")}
            picker={editing === "severity" ? (
              <SearchPick
                options={SEVERITIES.map((severity) => ({ id: severity.id, label: severity.label }))}
                onClose={() => setEditing(null)}
                onPick={(id) => {
                  onPatch(item.id, { severity: id as Severity });
                  setEditing(null);
                }}
              />
            ) : null}
          >
            <span>{labelOf(SEVERITIES, item.severity)}</span>
          </InfoRow>
          <InfoRow label="Creation Date">
            <span>{stamp(item.createdAt)}</span>
          </InfoRow>
          {(
            [
              ["startDate", "Start date"],
              ["completionDate", "Completion Date"],
              ["plannedStart", "Planned Start"],
              ["plannedEnd", "Planned End"],
            ] as const
          ).map(([key, label]) => (
            <InfoRow key={key} label={label} editing={editing === key} onEdit={() => editable && setEditing(key)}>
              {editing === key ? (
                <input className={fieldClass} type="date" defaultValue={info[key]} onChange={(event) => saveInfo({ [key]: event.target.value })} />
              ) : (
                <span>{info[key] ? dateLabel(info[key]) : ""}</span>
              )}
            </InfoRow>
          ))}
          <InfoRow label="Product Version" editing={editing === "productVersion"} onEdit={() => editable && setEditing("productVersion")}>
            {editing === "productVersion" ? (
              <input className={fieldClass} autoFocus defaultValue={info.productVersion} onBlur={(event) => saveInfo({ productVersion: event.target.value })} onKeyDown={(event) => { if (event.key === "Enter") saveInfo({ productVersion: event.currentTarget.value }); }} />
            ) : (
              <span>{info.productVersion}</span>
            )}
          </InfoRow>
          {info.fields.map((field) => (
            <InfoRow key={field.id} label={field.name} editing={editing === field.id} onEdit={() => editable && setEditing(field.id)}>
              {editing === field.id ? (
                <span className="flex gap-1">
                  <input className={fieldClass} defaultValue={field.value} onBlur={(event) => saveInfo({ fields: info.fields.map((entry) => entry.id === field.id ? { ...entry, value: event.target.value } : entry) })} />
                  <button type="button" className="text-bad" onClick={() => saveInfo({ fields: info.fields.filter((entry) => entry.id !== field.id) })}>×</button>
                </span>
              ) : (
                <span>{field.value}</span>
              )}
            </InfoRow>
          ))}
          {editable ? (
            <form
              className="grid grid-cols-[7.5rem_1fr_auto] gap-2 border-t border-line px-3 py-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (fieldName.trim().length < 2) return;
                saveInfo({ fields: [...info.fields, { id: crypto.randomUUID(), name: fieldName.trim(), value: fieldValue.trim() }] });
                setFieldName("");
                setFieldValue("");
              }}
            >
              <input className={fieldClass} value={fieldName} placeholder="New field" aria-label="New field name" onChange={(event) => setFieldName(event.target.value)} />
              <input className={fieldClass} value={fieldValue} placeholder="Value" aria-label="New field value" onChange={(event) => setFieldValue(event.target.value)} />
              <Button type="submit" disabled={fieldName.trim().length < 2}>Add</Button>
            </form>
          ) : null}
          {item.kind === "bug" ? (
            <SimilarBugs item={item} items={items} links={links} busy={busy} editable={editable} onPatch={onPatch} onLink={onLink} />
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function InfoRow({ label, editing, onEdit, picker, children }: { label: string; editing?: boolean; onEdit?: () => void; picker?: ReactNode; children: ReactNode }) {
  return (
    <div className={cn("relative grid grid-cols-[7.5rem_1fr] items-center gap-2 border-b border-line px-3 py-2", editing && "bg-mark")}>
      <span className="text-muted">{label}</span>
      {onEdit ? (
        <div className="flex min-h-8 min-w-0 items-center" onClick={onEdit}>{children}</div>
      ) : (
        <div className="min-w-0">{children}</div>
      )}
      {picker}
    </div>
  );
}

const PICK_COLORS = ["#d23b3b", "#3a78b4", "#6b4c9a", "#c4a035", "#2f7a78", "#5d8c2a", "#8d5a24"];

function SearchPick({
  options,
  onPick,
  onClose,
}: {
  options: { id: string; label: string; color?: string }[];
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = options.filter((option) => !q || option.label.toLowerCase().includes(q) || option.id.toLowerCase().includes(q));
  return (
    <>
      <button type="button" className="fixed inset-0 z-20 cursor-default" aria-label="Close list" onClick={onClose} />
      <div className="absolute top-full right-2 z-30 w-64 overflow-hidden rounded-md border border-line bg-elev shadow-lg">
        <label className="flex items-center gap-2 border-b border-line px-2">
          <svg viewBox="0 0 16 16" className="size-3.5 shrink-0 text-muted" aria-hidden>
            <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <path d="M10.5 10.5 14 14" stroke="currentColor" strokeWidth="1.4" />
          </svg>
          <input className="h-9 w-full bg-transparent text-sm outline-none" placeholder="Search" aria-label="Search" autoFocus value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <ul className="max-h-64 overflow-auto py-1">
          {shown.map((option) => (
            <li key={option.id}>
              <button type="button" className="flex h-8 w-full items-center gap-2 px-3 text-left text-sm hover:bg-subtle" onClick={() => onPick(option.id)}>
                {option.color ? <span className="size-2.5 shrink-0 rounded-full" style={{ background: option.color }} /> : <span className="size-2.5" />}
                <span className="truncate">{option.label}</span>
              </button>
            </li>
          ))}
          {shown.length === 0 ? <li className="px-3 py-2 text-sm text-muted">Nothing matches.</li> : null}
        </ul>
      </div>
    </>
  );
}

function Rail({ title, extra, children }: { title: string; extra?: string; children: ReactNode }) {
  return (
    <section className="border-b border-line">
      <header className="flex items-center justify-between bg-subtle px-3 py-2 text-sm font-semibold">
        <span>{title}</span>
        {extra ? <span className="text-xs font-normal text-muted">{extra}</span> : null}
      </header>
      {children}
    </section>
  );
}

function ToolButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="min-h-11 px-2 text-sm text-muted hover:text-fg">
      {children}
    </button>
  );
}

function dateLabel(iso: string) {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return format(date, "dd-MMM-yyyy");
}

const TIME_ROLES = ["Developer", "QA Engineer", "Tester", "Code Reviewer", "Administrator"];

function defaultTimeRole(role: Role) {
  if (role === "qa") return "QA Engineer";
  if (role === "tester") return "Tester";
  if (role === "dev") return "Developer";
  return "Administrator";
}

function hoursToMinutes(value: string) {
  const hours = Number(value);
  if (!Number.isFinite(hours) || hours < 0) return 0;
  return Math.round(hours * 60);
}

function TimeDialog({
  role,
  busy,
  onClose,
  onAdd,
}: {
  role: Role;
  busy: boolean;
  onClose: () => void;
  onAdd: (input: { minutes: number; remainMinutes: number; role: string; note: string; spentOn: string }) => void;
}) {
  const [spent, setSpent] = useState("0");
  const [remain, setRemain] = useState("");
  const [note, setNote] = useState("");
  const [effort, setEffort] = useState(defaultTimeRole(role));
  const [date, setDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const minutes = hoursToMinutes(spent);
  const remainMinutes = hoursToMinutes(remain);
  return (
    <div className="veil fixed inset-0 z-[60] grid place-items-center bg-black/30 p-4" onMouseDown={onClose}>
      <form
        className="pop-in flex w-full max-w-xl overflow-hidden rounded-md border border-line bg-elev text-fg shadow-lg"
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          if (minutes <= 0 && remainMinutes <= 0) return;
          onAdd({ minutes, remainMinutes, role: effort, note: note.trim(), spentOn: date });
        }}
      >
        <div className="w-28 shrink-0 border-r border-line bg-subtle">
          <p className="bg-mark px-3 py-3 text-sm font-semibold">Time</p>
        </div>
        <div className="min-w-0 flex-1 p-4">
          <h2 className="text-base font-semibold">Time</h2>
          <label className="mt-3 block text-sm">
            Spent <span className="text-bad">*</span>
            <input className={`${fieldClass} mt-1`} inputMode="decimal" value={spent} aria-label="Spent" onChange={(event) => setSpent(event.target.value)} />
          </label>
          <label className="mt-3 block text-sm">
            Remain <span className="text-bad">*</span>
            <input className={`${fieldClass} mt-1`} inputMode="decimal" placeholder="Enter Remain" aria-label="Remain" value={remain} onChange={(event) => setRemain(event.target.value)} />
          </label>
          <label className="mt-3 block text-sm">
            Description
            <textarea className={`${fieldClass} mt-1 min-h-20 py-2`} placeholder="Enter Description" aria-label="Description" value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          <label className="mt-3 block text-sm">
            Role <span className="text-bad">*</span>
            <select className={`${fieldClass} mt-1`} aria-label="Role" value={effort} onChange={(event) => setEffort(event.target.value)}>
              {TIME_ROLES.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-sm">
            Date <span className="text-bad">*</span>
            <input className={`${fieldClass} mt-1`} type="date" aria-label="Date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
          <Button className="mt-4" type="submit" variant="primary" disabled={busy || (minutes <= 0 && remainMinutes <= 0) || !date}>
            Add
          </Button>
        </div>
      </form>
    </div>
  );
}

function hoursLabel(minutes: number) {
  const hours = minutes / 60;
  if (!hours) return "0 h";
  const rounded = Math.round(hours * 10) / 10;
  return `${rounded} h`;
}

function History({ events, members }: { events: WorkEvent[]; members: Member[] }) {
  if (events.length === 0) return <p className="text-sm text-faint">No history yet.</p>;
  const groups = new Map<string, WorkEvent[]>();
  for (const event of events) {
    const date = new Date(event.createdAt);
    const day = Number.isNaN(date.getTime()) ? event.createdAt : format(date, "MMM d, yyyy");
    groups.set(day, [...(groups.get(day) ?? []), event]);
  }
  return (
    <div>
      {[...groups.entries()].map(([day, rows]) => (
        <section key={day}>
          <h3 className="border-b border-line py-3 text-sm font-semibold">{day}</h3>
          <ul>
            {rows.map((event) => {
              const date = new Date(event.createdAt);
              const time = Number.isNaN(date.getTime()) ? "" : format(date, "h:mm a");
              const person = members.find((member) => member.userId === event.userId);
              const avatar = event.avatar || person?.avatar || "";
              return (
                <li key={event.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] gap-3 border-b border-line py-3 text-sm">
                  <span className="text-muted">{time}</span>
                  <div className="min-w-0">
                    <p>{event.text}</p>
                    {event.beforeText || event.afterText ? (
                      <p className="mt-1 break-words">
                        {event.beforeText ? <span className="text-bad line-through">{event.beforeText}</span> : null}
                        {event.beforeText && event.afterText ? <span className="text-muted"> to </span> : null}
                        {event.afterText ? <span className="text-good">{event.afterText}</span> : null}
                      </p>
                    ) : null}
                  </div>
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    {avatar ? (
                      <img src={avatar} alt="" className="size-7 rounded-full object-cover" />
                    ) : (
                      <svg viewBox="0 0 24 24" className="h-7 w-7 rounded-full bg-subtle p-1 text-muted" fill="currentColor" aria-hidden>
                        <circle cx="12" cy="8" r="3.2" />
                        <path d="M4.8 19.4c1.5-3.1 4-4.6 7.2-4.6s5.7 1.5 7.2 4.6a1 1 0 0 1-.9 1.4H5.7a1 1 0 0 1-.9-1.4Z" />
                      </svg>
                    )}
                    {event.name || person?.name || "System"}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function stamp(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return format(date, "d MMM yyyy");
}

function StepTable({
  steps,
  editable,
  busy,
  onAdd,
  onChange,
  onDrop,
}: {
  steps: TestStep[];
  editable: boolean;
  busy: boolean;
  onAdd: (action: string, expected: string) => void;
  onChange: (id: string, action: string, expected: string) => void;
  onDrop: (id: string) => void;
}) {
  const [action, setAction] = useState("");
  const [expected, setExpected] = useState("");
  return (
    <div className="overflow-x-auto border border-line">
      <table className="w-full min-w-[36rem] text-left text-sm">
        <thead className="bg-subtle text-xs tracking-wide text-muted uppercase">
          <tr>
            <th className="w-12 px-3 py-2 font-semibold"> </th>
            <th className="px-3 py-2 font-semibold">Step</th>
            <th className="px-3 py-2 font-semibold">Expected result</th>
            <th className="w-16 px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {steps.map((step, index) => (
            <tr key={step.id} className="border-t border-line">
              <td className="px-3 py-2 text-muted">{index + 1}</td>
              <td className="px-3 py-2">
                <input
                  className={fieldClass}
                  defaultValue={step.action}
                  disabled={!editable}
                  aria-label={`Step ${index + 1}`}
                  onBlur={(event) => {
                    const next = event.target.value.trim();
                    if (next && next !== step.action) onChange(step.id, next, step.expected);
                  }}
                />
              </td>
              <td className="px-3 py-2">
                <input
                  className={fieldClass}
                  defaultValue={step.expected}
                  disabled={!editable}
                  aria-label={`Expected result ${index + 1}`}
                  onBlur={(event) => {
                    const next = event.target.value.trim();
                    if (next !== step.expected) onChange(step.id, step.action, next);
                  }}
                />
              </td>
              <td className="px-3 py-2">
                {editable ? (
                  <button type="button" className="min-h-11 text-faint" onClick={() => onDrop(step.id)}>
                    Remove
                  </button>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {editable ? (
        <form
          className="grid gap-2 border-t border-line p-3 md:grid-cols-[1fr_1fr_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            if (action.trim().length < 1) return;
            onAdd(action.trim(), expected.trim());
            setAction("");
            setExpected("");
          }}
        >
          <input className={fieldClass} value={action} placeholder="Add step" aria-label="New step" onChange={(event) => setAction(event.target.value)} />
          <input className={fieldClass} value={expected} placeholder="Add result" aria-label="New expected result" onChange={(event) => setExpected(event.target.value)} />
          <Button type="submit" disabled={busy || action.trim().length < 1}>
            Add
          </Button>
        </form>
      ) : null}
    </div>
  );
}

function Files({
  files,
  editable,
  busy,
  onAdd,
  onOpen,
  onDrop,
}: {
  files: TicketFile[];
  editable: boolean;
  busy: boolean;
  onAdd: (file: File) => Promise<void>;
  onOpen: (id: string) => Promise<void>;
  onDrop: (id: string) => Promise<void>;
}) {
  return (
    <div>
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold">Files</h3>
        <span className="text-xs text-muted">{files.length}/8 · 10 MB</span>
        {editable && files.length < 8 ? (
          <label className="ml-auto text-sm text-accent">
            Add
            <input
              type="file"
              accept=".xlsx,.xls,.docx,.doc,.pptx,.pdf,.csv,.txt,.png,.jpg,.jpeg,.zip"
              className="hidden"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void onAdd(file);
              }}
            />
          </label>
        ) : null}
      </div>
      {files.length > 0 ? (
        <ul className="mt-2 divide-y divide-line rounded-sm border border-line">
          {files.map((file) => (
            <li key={file.id} className="flex items-center gap-2 px-3 py-2 text-sm">
              <button type="button" className="min-w-0 flex-1 truncate text-left text-accent" onClick={() => void onOpen(file.id)}>
                {file.name}
              </button>
              <span className="shrink-0 text-xs text-muted">{fileSize(file.size)}</span>
              {editable ? (
                <button type="button" className="shrink-0 text-bad" aria-label="Remove file" onClick={() => void onDrop(file.id)}>×</button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-faint">No files. Excel, Word, and PDF stay in storage, not in the database.</p>
      )}
    </div>
  );
}

function fileSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.ceil(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function Shots({ shots, editable, busy, onAdd, onDrop }: { shots: Shot[]; editable: boolean; busy: boolean; onAdd: (dataUrl: string) => Promise<Shot | null>; onDrop: (id: string) => Promise<void> }) {
  return (
    <div>
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold">Screenshots</h3>
        <span className="text-xs text-muted">{shots.length}/3 · small JPEG</span>
        {editable && shots.length < 3 ? (
          <label className="ml-auto text-sm text-accent">
            Add
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                void shrinkShot(file).then((dataUrl) => onAdd(dataUrl));
              }}
            />
          </label>
        ) : null}
      </div>
      {shots.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-2">
          {shots.map((shot) => (
            <li key={shot.id} className="relative">
              <a href={shot.dataUrl} target="_blank" rel="noreferrer">
                <img src={shot.dataUrl} alt="" className="h-24 w-36 rounded-sm border border-line object-cover" />
              </a>
              {editable ? (
                <button type="button" className="absolute top-1 right-1 grid size-6 place-items-center rounded-sm bg-elev text-bad" aria-label="Remove screenshot" onClick={() => void onDrop(shot.id)}>×</button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-faint">No screenshots. Each one is compressed before it is saved.</p>
      )}
    </div>
  );
}

function SimilarBugs({
  item,
  items,
  links,
  busy,
  editable,
  onPatch,
  onLink,
}: {
  item: Item;
  items: Item[];
  links: LinkRow[];
  busy: boolean;
  editable: boolean;
  onPatch: (id: string, patch: PatchItemInput) => void;
  onLink: (from: string, to: string, relation: Relation) => void;
}) {
  const original = links.find((link) => link.relation === "duplicate" && (link.fromId === item.id || link.toId === item.id));
  const originalId = original ? (original.fromId === item.id ? original.toId : original.fromId) : "";
  const originalItem = items.find((row) => row.id === originalId);
  const matches = similarBugs(item, items);
  return (
    <section className="rounded-sm border border-line">
      <h3 className="bg-subtle px-3 py-2 text-sm font-semibold">Similar bugs</h3>
      {originalItem ? (
        <p className="px-3 py-2 text-sm">Close as duplicate of #{originalItem.num} {originalItem.title}</p>
      ) : null}
      {matches.length === 0 ? <p className="px-3 py-2 text-sm text-faint">No close match in this space.</p> : null}
      <ul>
        {matches.map((match) => (
          <li key={match.id} className="flex items-center gap-2 border-t border-line px-3 py-2 text-sm">
            <span className="min-w-0 flex-1 truncate">#{match.num} {match.title}</span>
            {editable ? (
              <button
                type="button"
                className="shrink-0 text-bad"
                disabled={busy}
                onClick={() => {
                  onPatch(item.id, { state: "duplicate" });
                  onLink(String(item.num), String(match.num), "duplicate");
                }}
              >
                Close as duplicate
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function similarBugs(item: Item, items: Item[]) {
  const words = tokens(item.title);
  if (words.length === 0) return [];
  return items
    .filter((row) => row.kind === "bug" && row.id !== item.id && row.state !== "duplicate")
    .map((row) => ({ row, score: tokens(row.title).filter((word) => words.includes(word)).length }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || (a.row.projectId === item.projectId ? -1 : 1))
    .slice(0, 5)
    .map((row) => row.row);
}

function tokens(title: string) {
  return title.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3);
}

function shrinkShot(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const max = 960;
      const scale = Math.min(1, max / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Could not read that image"));
        return;
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      let quality = 0.6;
      let dataUrl = canvas.toDataURL("image/jpeg", quality);
      while (dataUrl.length > 100000 && quality > 0.35) {
        quality -= 0.1;
        dataUrl = canvas.toDataURL("image/jpeg", quality);
      }
      if (dataUrl.length > 120000) reject(new Error("That screenshot is still too large"));
      else resolve(dataUrl);
    };
    image.onerror = () => reject(new Error("Could not read that image"));
    image.src = url;
  });
}

function CommentText({ body, members, items, onOpen, onOpenItem }: { body: string; members: Member[]; items: Item[]; onOpen: (userId: string) => void; onOpenItem: (id: string) => void }) {
  const parts: ReactNode[] = [];
  const pattern = /\[\[file:([^|\]]+)\|([^|\]]*)\|([^\]]*)\]\]|@\[([^\]]+)\]\(([^)]+)\)|@([a-zA-Z][a-zA-Z0-9._-]*)/g;
  let last = 0;
  let key = 0;
  for (const match of body.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(<ItemLinks key={key} text={body.slice(last, index)} items={items} onOpen={onOpenItem} />);
    key += 1;
    if (match[1]) {
      const href = `/api/files/${match[1]}`;
      parts.push(match[3].startsWith("image/") ? (
        <img key={key} src={href} alt={match[2]} className="my-2 max-h-64 max-w-full rounded-sm border border-line" />
      ) : (
        <a key={key} href={href} target="_blank" rel="noreferrer" className="text-[#1d6fbf] hover:underline">{match[2] || "file"}</a>
      ));
    } else if (match[5]) {
      const person = members.find((member) => member.userId === match[5]);
      parts.push(
        <button key={key} type="button" className="font-semibold text-[#0c66e4] underline decoration-[#0c66e4]/40 underline-offset-2 hover:decoration-[#0c66e4]" onClick={() => onOpen(match[5])}>
          {person?.name || match[4]}
        </button>,
      );
    } else {
      const person = members.find((member) => member.username.toLowerCase() === match[6].toLowerCase());
      parts.push(person ? (
        <button key={key} type="button" className="font-semibold text-[#0c66e4] underline decoration-[#0c66e4]/40 underline-offset-2 hover:decoration-[#0c66e4]" onClick={() => onOpen(person.userId)}>
          {person.name}
        </button>
      ) : match[0]);
    }
    last = index + match[0].length;
    key += 1;
  }
  if (last < body.length) parts.push(<ItemLinks key={key} text={body.slice(last)} items={items} onOpen={onOpenItem} />);
  return <div className="text-sm whitespace-pre-wrap">{parts}</div>;
}

function ItemLinks({ text, items, onOpen }: { text: string; items: Item[]; onOpen: (id: string) => void }) {
  const parts: ReactNode[] = [];
  const pattern = /#(\d+)\b|\/entity\/([A-Za-z0-9-]+)/g;
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(text.slice(last, index));
    const num = match[1] || match[2];
    const item = items.find((entry) => entry.num === Number(num) || entry.id === num);
    const href = entityPath(item?.id ?? num);
    parts.push(
      <a
        key={key}
        href={href}
        className="text-[#1d6fbf] hover:underline"
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
          event.preventDefault();
          onOpen(item?.id ?? num);
        }}
      >
        {item ? `#${item.num} ${item.title}` : `#${num}`}
      </a>,
    );
    last = index + match[0].length;
    key += 1;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

function MentionBox({ members, busy, onSubmit, onPasteFile }: { members: Member[]; busy: boolean; onSubmit: (body: string) => void; onPasteFile: (file: File) => Promise<{ id: string; name: string; mime: string } | null> }) {
  const box = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState<string | null>(null);
  const [picked, setPicked] = useState(0);
  const [empty, setEmpty] = useState(true);
  const people = members
    .filter((member) => !member.disabled && member.name.trim())
    .filter((member) => {
      const q = (query ?? "").toLowerCase();
      if (!q) return true;
      const name = member.name.toLowerCase();
      return name.startsWith(q) || name.split(/\s+/).some((word) => word.startsWith(q));
    })
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
    .slice(0, 8);

  function readQuery() {
    const root = box.current;
    const selection = window.getSelection();
    if (!root || !selection || selection.rangeCount === 0) return setQuery(null);
    const range = selection.getRangeAt(0);
    if (!range.collapsed || !root.contains(range.startContainer) || range.startContainer.nodeType !== Node.TEXT_NODE) return setQuery(null);
    const text = range.startContainer.textContent ?? "";
    const match = /(?:^|\s)@([^\s@]*)$/.exec(text.slice(0, range.startOffset));
    const next = match ? match[1] : null;
    setQuery((current) => {
      if (current !== next) setPicked(0);
      return next;
    });
  }

  function choose(member: Member) {
    const root = box.current;
    const selection = window.getSelection();
    if (!root || !selection || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    if (range.startContainer.nodeType !== Node.TEXT_NODE) return;
    const node = range.startContainer as Text;
    const text = node.textContent ?? "";
    const match = /(?:^|\s)@([^\s@]*)$/.exec(text.slice(0, range.startOffset));
    if (!match) return;
    const start = range.startOffset - match[1].length - 1;
    const wipe = document.createRange();
    wipe.setStart(node, start);
    wipe.setEnd(node, range.startOffset);
    wipe.deleteContents();
    const chip = document.createElement("span");
    chip.dataset.userId = member.userId;
    chip.dataset.name = member.name;
    chip.contentEditable = "false";
    chip.className = "font-semibold text-[#0c66e4] underline decoration-[#0c66e4]/40 underline-offset-2";
    chip.textContent = member.name;
    wipe.insertNode(chip);
    const space = document.createTextNode("\u00a0");
    chip.after(space);
    const next = document.createRange();
    next.setStart(space, 1);
    next.collapse(true);
    selection.removeAllRanges();
    selection.addRange(next);
    setQuery(null);
    setEmpty(false);
  }

  function send() {
    const root = box.current;
    if (!root) return;
    const body = serialize(root).trim();
    if (!body) return;
    onSubmit(body);
    root.replaceChildren();
    setEmpty(true);
    setQuery(null);
  }

  return (
    <form
      className="relative mt-2 max-w-md space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (query !== null) return;
        send();
      }}
    >
      {query !== null && people.length > 0 ? (
        <ul className="absolute bottom-full left-0 z-20 mb-1 max-h-56 w-64 overflow-auto rounded-md border border-line bg-elev py-1 shadow-lg">
          {people.map((member, index) => (
            <li key={member.userId}>
              <button
                type="button"
                className={cn("flex h-8 w-full items-center px-3 text-left text-sm", index === picked ? "bg-subtle" : "")}
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(member);
                }}
              >
                {member.name}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="relative">
        {empty ? <span className="pointer-events-none absolute top-1.5 left-2 text-sm text-faint">Mention someone with @</span> : null}
        <div
          ref={box}
          contentEditable={!busy}
          role="textbox"
          aria-label="Comment"
          className="max-h-24 min-h-8 w-full overflow-y-auto rounded-sm border border-line bg-inset px-2 py-1.5 text-sm whitespace-pre-wrap focus:outline-none"
          onInput={() => {
            setEmpty((box.current?.textContent ?? "").trim().length === 0 && !box.current?.querySelector("[data-user-id], [data-file-id]"));
            readQuery();
          }}
          onPaste={(event) => {
            const list = clipboardImages(event.clipboardData);
            if (!list.length) return;
            event.preventDefault();
            const root = box.current;
            if (!root) return;
            void (async () => {
              try {
                for (const file of list) {
                  const saved = await onPasteFile(new File([file], pastedName(file), { type: file.type || "image/png" }));
                  if (!saved || !root.isConnected) continue;
                  const chip = document.createElement(saved.mime.startsWith("image/") ? "img" : "span");
                  chip.dataset.fileId = saved.id;
                  chip.dataset.fileName = saved.name.replace(/[|\]]/g, "");
                  chip.dataset.fileMime = saved.mime;
                  chip.contentEditable = "false";
                  if (chip instanceof HTMLImageElement) {
                    chip.src = `/api/files/${saved.id}`;
                    chip.alt = chip.dataset.fileName;
                    chip.className = "my-1 max-h-40 max-w-full rounded-sm border border-line";
                  } else {
                    chip.className = "text-[#1d6fbf]";
                    chip.textContent = chip.dataset.fileName;
                  }
                  root.append(chip, document.createTextNode(" "));
                }
                setEmpty(false);
              } catch {
                // The page shows the upload error.
              }
            })();
          }}
          onKeyUp={readQuery}
          onClick={readQuery}
          onKeyDown={(event) => {
            if (query === null) return;
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setPicked((index) => Math.min(people.length - 1, index + 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setPicked((index) => Math.max(0, index - 1));
            } else if (event.key === "Enter" && people[picked]) {
              event.preventDefault();
              choose(people[picked]);
            } else if (event.key === "Escape") {
              setQuery(null);
            }
          }}
        />
      </div>
      <Button type="submit" disabled={busy || empty}>Comment</Button>
    </form>
  );
}

function serialize(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? "").replace(/\u00a0/g, " ");
  if (!(node instanceof HTMLElement)) return "";
  if (node.dataset.userId) return `@[${node.dataset.name || node.textContent || ""}](${node.dataset.userId})`;
  if (node.dataset.fileId) return `[[file:${node.dataset.fileId}|${node.dataset.fileName || "file"}|${node.dataset.fileMime || ""}]]`;
  if (node.tagName === "BR") return "\n";
  const inner = Array.from(node.childNodes).map((child) => serialize(child)).join("");
  if ((node.tagName === "DIV" || node.tagName === "P") && node.previousSibling) return `\n${inner}`;
  return inner;
}

