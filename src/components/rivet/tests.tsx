import { useEffect, useState } from "react";
import { Button, Confirm, fieldClass } from "@/components/ui";
import { labelOf, RESULTS, type Item, type LinkRow, type ResultCount, type ResultId, type TestResult, type TestStep } from "@/lib/work/model";

type Props = {
  items: Item[];
  links: LinkRow[];
  counts: ResultCount[];
  stepCounts: { caseId: string; count: number }[];
  onOpen: (id: string) => void;
  onCreatePlan: (input: { title: string; parentNum: number | null; coverNum: number | null }) => Promise<void>;
  onCreateCase: (input: { plan: Item; title: string; coverNum: number | null }) => Promise<void>;
  onLoadSteps: (caseId: string) => Promise<TestStep[]>;
  onAddStep: (caseId: string, action: string, expected: string) => Promise<TestStep[]>;
  onDropStep: (stepId: string) => Promise<TestStep[]>;
  onCreateRun: (planId: string) => Promise<string | null>;
  onLoadRun: (runId: string) => Promise<TestResult[]>;
  onStepResult: (runId: string, stepId: string, result: ResultId) => Promise<TestResult[]>;
  onCaseResult: (runId: string, caseId: string, result: ResultId, note: string) => Promise<TestResult[]>;
  onCreateBug: (run: Item, row: TestResult, title: string, open: boolean) => Promise<string | null>;
  onDelete: (id: string) => Promise<void>;
};

const FINALS: ResultId[] = ["passed", "failed", "hold", "blocked"];

export function PlanRuns({
  runs,
  counts,
  items,
  links,
  onOpen,
  onOpenRun,
}: {
  runs: Item[];
  counts: ResultCount[];
  items: Item[];
  links: LinkRow[];
  onOpen: (id: string) => void;
  onOpenRun: (id: string) => void;
}) {
  if (runs.length === 0) return <p className="text-sm text-faint">No runs yet.</p>;
  return (
    <table className="w-full border border-line text-sm">
      <thead>
        <tr className="bg-subtle text-left text-xs tracking-wide text-muted uppercase">
          <th className="px-3 py-2 font-medium">Test plan runs</th>
          <th className="px-3 py-2 font-medium">ID</th>
          <th className="px-3 py-2 font-medium">Run action</th>
          <th className="px-3 py-2 font-medium">Run result</th>
          <th className="px-3 py-2 font-medium">Bugs</th>
          <th className="px-3 py-2 font-medium">Assignments</th>
          <th className="px-3 py-2 font-medium">State</th>
        </tr>
      </thead>
      <tbody>
        {runs.map((run) => {
          const tally = counts.filter((row) => row.runId === run.id);
          const count = (id: ResultId) => tally.find((row) => row.result === id)?.count ?? 0;
          const started = tally.some((row) => row.result !== "untested" && row.count > 0);
          const done = run.state === "done";
          return (
            <tr key={run.id} className="border-t border-line">
              <td className="px-3 py-2">
                <button type="button" className="text-left font-medium hover:underline" onClick={() => onOpen(run.id)}>{run.title}</button>
              </td>
              <td className="px-3 py-2 text-muted">{run.num}</td>
              <td className="px-3 py-2">
                {done ? <span className="text-muted">—</span> : (
                  <Button onClick={() => onOpenRun(run.id)}>{started ? "Continue" : "Run"}</Button>
                )}
              </td>
              <td className="px-3 py-2 text-xs">
                <span className="text-good">✓ {count("passed")}</span>
                <span className="ml-2 text-bad">✗ {count("failed")}</span>
                <span className="ml-2 text-muted">○ {count("untested") + count("hold") + count("blocked") + count("skipped")}</span>
              </td>
              <td className="px-3 py-2 text-muted">{bugCount(run.id, items, links) || "—"}</td>
              <td className="px-3 py-2 text-muted">{run.assigneeName || "—"}</td>
              <td className="px-3 py-2 text-muted">{done ? "Done" : "Open"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function bugCount(runId: string, items: Item[], links: LinkRow[]) {
  const bugs = new Set(items.filter((item) => item.kind === "bug").map((item) => item.id));
  return links.filter((link) => link.relation === "relates" && ((link.fromId === runId && bugs.has(link.toId)) || (link.toId === runId && bugs.has(link.fromId)))).length;
}

export function Tests({ items, links, counts, stepCounts, onOpen, onCreatePlan, onCreateCase, onLoadSteps, onAddStep, onDropStep, onCreateRun, onLoadRun, onStepResult, onCaseResult, onCreateBug, onDelete }: Props) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const plans = items.filter((item) => item.kind === "test_plan");
  const covers = items.filter((item) => item.kind === "epic" || item.kind === "feature" || item.kind === "story");
  const roots = plans.filter((plan) => !links.some((link) => link.relation === "parent" && link.toId === plan.id && byId.get(link.fromId)?.kind === "test_plan"));
  const [runId, setRunId] = useState<string | null>(null);
  const [report, setReport] = useState<TestResult[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [pending, setPending] = useState<Item | null>(null);

  function kids(id: string) {
    return links
      .filter((link) => link.relation === "parent" && link.fromId === id)
      .map((link) => byId.get(link.toId))
      .filter((item): item is Item => Boolean(item));
  }

  function runsFor(planId: string) {
    return links
      .filter((link) => link.relation === "runs" && (link.toId === planId || link.fromId === planId))
      .map((link) => byId.get(link.fromId === planId ? link.toId : link.fromId))
      .filter((item): item is Item => item?.kind === "test_run");
  }

  async function openRun(id: string) {
    const rows = await onLoadRun(id);
    setReport(rows);
    setRunId(id);
    const next = rows.find((row) => row.result === "untested") ?? rows[0];
    setActiveId(next?.caseId ?? null);
  }

  const run = runId ? byId.get(runId) : undefined;
  if (run) {
    return (
      <RunDesk
        run={run}
        items={items}
        links={links}
        results={report}
        activeId={activeId}
        onActive={setActiveId}
        onClose={() => setRunId(null)}
        onOpen={onOpen}
        onStep={async (stepId, result) => setReport(await onStepResult(run.id, stepId, result))}
        onCase={async (caseId, result, note) => setReport(await onCaseResult(run.id, caseId, result, note))}
        onCreateBug={(row, title, open) => onCreateBug(run, row, title, open)}
      />
    );
  }

  const focus = (focusId ? byId.get(focusId) : undefined) ?? roots.find((plan) => kids(plan.id).length > 0) ?? roots[0];
  const focusPlan = focus?.kind === "test_plan" ? focus : undefined;

  return (
    <div className="space-y-4">
      <section className="border border-line bg-elev">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
          <h2 className="text-sm font-semibold">Test plans, test cases</h2>
        </div>
        <Creator className="border-b border-line px-3 py-2" placeholder="New test plan" covers={covers} onSubmit={(title, coverNum) => onCreatePlan({ title, parentNum: null, coverNum })} />
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-subtle text-left text-xs tracking-wide text-muted uppercase">
              <th className="px-3 py-2 font-medium">Test plans, test cases</th>
            </tr>
          </thead>
          <tbody>
            {roots.map((plan) => (
              <PlanTree
                key={plan.id}
                plan={plan}
                depth={0}
                focusId={focusId}
                kids={kids}
                steps={stepCounts}
                onFocus={setFocusId}
                onOpen={onOpen}
                onAsk={setPending}
              />
            ))}
            {roots.length === 0 ? (
              <tr><td className="px-3 py-3 text-faint">No test plans in this project yet.</td></tr>
            ) : null}
          </tbody>
        </table>
      </section>
      {focusPlan ? (
        <div className="grid items-start gap-4 lg:grid-cols-[1fr_17rem]">
          <PlanRuns runs={runsFor(focusPlan.id)} counts={counts} items={items} links={links} onOpen={onOpen} onOpenRun={(id) => void openRun(id)} />
          <aside className="space-y-3">
            <div className="border border-line bg-elev p-3">
              <p className="text-sm font-semibold">Ready for execution</p>
              <Button className="mt-3" variant="primary" onClick={() => void (async () => { const id = await onCreateRun(focusPlan.id); if (id) await openRun(id); })()}>
                + Create run
              </Button>
            </div>
            <div className="space-y-2 border border-line bg-elev p-3">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">Inside this plan</p>
              <Creator placeholder="Test plan inside this one" covers={covers} onSubmit={(title, coverNum) => onCreatePlan({ title, parentNum: focusPlan.num, coverNum })} />
              <Creator placeholder="Test case" covers={covers} onSubmit={(title, coverNum) => onCreateCase({ plan: focusPlan, title, coverNum })} />
            </div>
          </aside>
        </div>
      ) : null}
      {focus?.kind === "test_case" ? (
        <CaseEditor item={focus} links={links} byId={byId} onOpen={onOpen} onLoadSteps={onLoadSteps} onAddStep={onAddStep} onDropStep={onDropStep} />
      ) : null}
      {pending ? (
        <Confirm
          title={`Remove #${pending.num}`}
          body={`${pending.title} will be deleted. This cannot be undone.`}
          confirmLabel="Remove"
          onCancel={() => setPending(null)}
          onConfirm={() => {
            const id = pending.id;
            setPending(null);
            void onDelete(id);
          }}
        />
      ) : null}
    </div>
  );
}

export function RunDesk({
  run,
  items,
  links,
  results,
  activeId,
  onActive,
  onClose,
  onOpen,
  onStep,
  onCase,
  onCreateBug,
}: {
  run: Item;
  items: Item[];
  links: LinkRow[];
  results: TestResult[];
  activeId: string | null;
  onActive: (id: string) => void;
  onClose?: () => void;
  onOpen: (id: string) => void;
  onStep: (stepId: string, result: ResultId) => void;
  onCase: (caseId: string, result: ResultId, note: string) => void;
  onCreateBug?: (row: TestResult, title: string, open: boolean) => Promise<string | null>;
}) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const planLink = links.find((link) => link.relation === "runs" && link.fromId === run.id)
    ?? links.find((link) => link.relation === "runs" && link.toId === run.id);
  const plan = planLink ? byId.get(planLink.fromId === run.id ? planLink.toId : planLink.fromId) : undefined;
  const resultOf = new Map(results.map((row) => [row.caseId, row]));
  const cases = flattenCases(plan, byId, links);
  const ordered = cases.filter((item) => item.kind === "test_case");
  const current = ordered.find((item) => item.id === activeId) ?? ordered[0];
  const row = current
    ? resultOf.get(current.id) ?? { caseId: current.id, num: current.num, title: current.title, planTitle: plan?.title ?? "", result: "untested" as const, note: "", steps: [] }
    : undefined;

  function kids(id: string) {
    return links
      .filter((link) => link.relation === "parent" && link.fromId === id)
      .map((link) => byId.get(link.toId))
      .filter((item): item is Item => item?.kind === "test_plan" || item?.kind === "test_case");
  }

  return (
    <div className="grid min-h-[28rem] border border-line bg-elev md:grid-cols-[16rem_1fr]">
      <aside className="border-b border-line md:border-r md:border-b-0">
        {onClose ? (
          <button type="button" className="block h-9 px-3 text-left text-sm text-muted hover:text-fg" onClick={onClose}>
            ← Test plans
          </button>
        ) : null}
        <div className="px-3 py-2">
          <p className="text-[10px] font-semibold tracking-wide text-muted uppercase">Test plan run</p>
          <button type="button" className="text-left text-sm font-semibold hover:underline" onClick={() => onOpen(run.id)}>
            #{run.num} {run.title}
          </button>
        </div>
        <p className="px-3 text-[10px] font-semibold tracking-wide text-muted uppercase">Test case runs</p>
        <ul className="pb-3">
          {(plan ? kids(plan.id) : ordered).map((item) => (
            <RunNode key={item.id} item={item} depth={0} kids={kids} resultOf={resultOf} activeId={current?.id ?? ""} onActive={onActive} />
          ))}
          {ordered.length === 0 ? <li className="px-3 py-2 text-sm text-faint">This plan has no test cases.</li> : null}
        </ul>
      </aside>
      {current && row ? (
        <CaseRun
          row={row}
          onStep={onStep}
          onCase={onCase}
          onNext={() => {
            const index = ordered.findIndex((item) => item.id === current.id);
            const next = ordered[index + 1] ?? ordered[0];
            if (next) onActive(next.id);
          }}
          onCreateBug={onCreateBug}
        />
      ) : (
        <p className="p-4 text-sm text-faint">Pick a test case run.</p>
      )}
    </div>
  );
}

function RunNode({
  item,
  depth,
  kids,
  resultOf,
  activeId,
  onActive,
}: {
  item: Item;
  depth: number;
  kids: (id: string) => Item[];
  resultOf: Map<string, TestResult>;
  activeId: string;
  onActive: (id: string) => void;
}) {
  if (item.kind === "test_plan") {
    return (
      <li>
        <p className="truncate px-3 py-1 text-xs font-semibold text-muted" style={{ paddingLeft: 12 + depth * 12 }}>{item.title}</p>
        <ul>
          {kids(item.id).map((child) => (
            <RunNode key={child.id} item={child} depth={depth + 1} kids={kids} resultOf={resultOf} activeId={activeId} onActive={onActive} />
          ))}
        </ul>
      </li>
    );
  }
  const result = resultOf.get(item.id)?.result ?? "untested";
  return (
    <li>
      <button
        type="button"
        className={`flex h-9 w-full items-center gap-2 pr-3 text-left text-sm ${item.id === activeId ? "bg-subtle" : "hover:bg-subtle"}`}
        style={{ paddingLeft: 12 + depth * 12 }}
        onClick={() => onActive(item.id)}
      >
        <ResultDot result={result} />
        <span className="min-w-0 flex-1 truncate">{item.title}</span>
      </button>
    </li>
  );
}

function CaseRun({
  row,
  onStep,
  onCase,
  onNext,
  onCreateBug,
}: {
  row: TestResult;
  onStep: (stepId: string, result: ResultId) => void;
  onCase: (caseId: string, result: ResultId, note: string) => void;
  onNext: () => void;
  onCreateBug?: (row: TestResult, title: string, open: boolean) => Promise<string | null>;
}) {
  const [note, setNote] = useState(row.note);
  const [filed, setFiled] = useState("");
  const [bugOpen, setBugOpen] = useState(false);
  const [bugTitle, setBugTitle] = useState("");
  const currentStep = row.steps.find((step) => step.result !== "passed" && step.result !== "failed")?.id;
  useEffect(() => {
    setNote(row.note);
    setFiled("");
    setBugOpen(false);
    setBugTitle("");
  }, [row.caseId, row.note]);
  return (
    <div className="relative min-w-0 p-4">
      <p className="text-[10px] font-semibold tracking-wide text-muted uppercase">Test case run</p>
      <h2 className="text-lg font-semibold">#{row.num} {row.title}</h2>
      <table className="mt-4 w-full border border-line text-sm">
        <thead>
          <tr className="bg-subtle text-left text-xs tracking-wide text-muted uppercase">
            <th className="w-12 px-3 py-2 font-medium">Step</th>
            <th className="px-3 py-2 font-medium">Expected result</th>
            <th className="px-3 py-2 text-right font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {row.steps.map((step, index) => (
            <tr key={step.id} className={step.id === currentStep ? "border-t border-line bg-mark" : "border-t border-line"}>
              <td className="px-3 py-3 text-muted">{index + 1}</td>
              <td className="px-3 py-3">
                <p>{step.action}</p>
                <p className="text-xs text-muted">{step.expected || "—"}</p>
              </td>
              <td className="px-3 py-3 text-right">
                <StepStatus result={step.result} onPick={(result) => onStep(step.id, result)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {row.steps.length === 0 ? <p className="mt-3 text-sm text-faint">This case has no steps. Set the final result below.</p> : null}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <span className="text-sm font-semibold">Final result</span>
        {FINALS.map((id) => {
          const on = row.result === id;
          return (
            <button
              key={id}
              type="button"
              className="group rounded-sm px-1 py-1 text-sm"
              onClick={() => onCase(row.caseId, on ? "untested" : id, note)}
            >
              <span className={on ? "hidden rounded-sm bg-accent px-2 py-1 text-accent-fg group-hover:inline" : "hidden"}>clear</span>
              <span className={on ? "group-hover:hidden" : ""}>
                {id === "passed" ? "✓ " : id === "failed" ? "✗ " : "○ "}
                {labelOf(RESULTS, id)}
              </span>
            </button>
          );
        })}
        {onCreateBug ? (
          <button type="button" className="ml-auto text-sm text-good" onClick={() => { setBugTitle(`Failed: ${row.title}`.slice(0, 140)); setBugOpen(true); }}>
            + Create bug
          </button>
        ) : null}
      </div>
      <textarea
        className="mt-3 min-h-16 w-full rounded-sm border border-line bg-inset px-3 py-2 text-sm"
        placeholder="Add note"
        aria-label="Add note"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        onBlur={() => {
          if (note !== row.note) onCase(row.caseId, row.result, note);
        }}
      />
      {filed ? <p className="mt-2 text-sm text-muted">{filed}</p> : null}
      <Button className="mt-3" onClick={onNext}>Next test case</Button>
      {bugOpen && onCreateBug ? (
        <form
          className="absolute right-4 bottom-16 w-80 space-y-2 border border-line bg-elev p-3 shadow-lg"
          onSubmit={(event) => {
            event.preventDefault();
            if (bugTitle.trim().length < 3) return;
            void onCreateBug(row, bugTitle.trim(), false).then((label) => {
              setFiled(label ?? "");
              setBugOpen(false);
            });
          }}
        >
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Bug</span>
            <button type="button" aria-label="Close" onClick={() => setBugOpen(false)}>×</button>
          </div>
          <input className={fieldClass} value={bugTitle} aria-label="Bug title" onChange={(event) => setBugTitle(event.target.value)} />
          <div className="flex gap-2">
            <Button type="submit" disabled={bugTitle.trim().length < 3}>Add</Button>
            <Button
              type="button"
              variant="primary"
              disabled={bugTitle.trim().length < 3}
              onClick={() => {
                void onCreateBug(row, bugTitle.trim(), true).then((label) => {
                  setFiled(label ?? "");
                  setBugOpen(false);
                });
              }}
            >
              Add & Open
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

function StepStatus({ result, onPick }: { result: ResultId; onPick: (result: ResultId) => void }) {
  const [open, setOpen] = useState(false);
  if (result !== "passed" && result !== "failed") {
    return (
        <span className="inline-flex overflow-hidden rounded-sm border border-line">
          <button type="button" className="border-r border-line px-2 py-1 text-xs hover:bg-subtle" onClick={() => onPick("passed")}>Pass</button>
          <button type="button" className="px-2 py-1 text-xs hover:bg-subtle" onClick={() => onPick("failed")}>Fail</button>
        </span>
    );
  }
  return (
    <span className="relative inline-block">
      <button type="button" className={result === "passed" ? "text-sm text-good" : "text-sm text-bad"} onClick={() => setOpen((value) => !value)}>
        {result === "passed" ? "✓ Passed" : "✗ Failed"}
      </button>
      {open ? (
        <span className="absolute right-0 z-10 mt-1 grid w-28 border border-line bg-elev py-1 text-left shadow">
          <button type="button" className="px-2 py-1 text-sm hover:bg-subtle" onClick={() => { onPick("passed"); setOpen(false); }}>Passed</button>
          <button type="button" className="px-2 py-1 text-sm hover:bg-subtle" onClick={() => { onPick("failed"); setOpen(false); }}>Failed</button>
          <button type="button" className="px-2 py-1 text-sm hover:bg-subtle" onClick={() => { onPick("untested"); setOpen(false); }}>Not Run</button>
        </span>
      ) : null}
    </span>
  );
}

function ResultDot({ result }: { result: ResultId }) {
  const tone = result === "passed" ? "text-good" : result === "failed" || result === "blocked" ? "text-bad" : "text-muted";
  const mark = result === "passed" ? "✓" : result === "failed" ? "✗" : "○";
  return <span className={`w-4 text-center text-xs ${tone}`}>{mark}</span>;
}

function flattenCases(plan: Item | undefined, byId: Map<string, Item>, links: LinkRow[]) {
  const out: Item[] = [];
  const seen = new Set<string>();
  function walk(id: string) {
    if (seen.has(id)) return;
    seen.add(id);
    for (const link of links) {
      if (link.relation !== "parent" || link.fromId !== id) continue;
      const child = byId.get(link.toId);
      if (!child || (child.kind !== "test_plan" && child.kind !== "test_case")) continue;
      out.push(child);
      if (child.kind === "test_plan") walk(child.id);
    }
  }
  if (plan) walk(plan.id);
  return out;
}

function PlanTree({
  plan,
  depth,
  focusId,
  kids,
  steps,
  onFocus,
  onOpen,
  onAsk,
}: {
  plan: Item;
  depth: number;
  focusId: string | null;
  kids: (id: string) => Item[];
  steps: { caseId: string; count: number }[];
  onFocus: (id: string) => void;
  onOpen: (id: string) => void;
  onAsk: (item: Item) => void;
}) {
  const [open, setOpen] = useState(depth < 1);
  const children = kids(plan.id).filter((item) => item.kind === "test_plan" || item.kind === "test_case");
  const plans = children.filter((item) => item.kind === "test_plan").length;
  const cases = children.filter((item) => item.kind === "test_case").length;
  return (
    <>
      <tr className={focusId === plan.id ? "bg-subtle" : ""}>
        <td className="border-t border-line py-2">
          <span className="inline-flex items-center" style={{ paddingLeft: 12 + depth * 16 }}>
            <button type="button" className="mr-1 inline-grid size-5 place-items-center text-sm text-muted" aria-label={open ? "Collapse" : "Expand"} onClick={() => setOpen((value) => !value)}>
              {children.length ? (open ? "▾" : "▸") : ""}
            </button>
            <button type="button" className="font-medium hover:underline" onClick={() => { onFocus(plan.id); onOpen(plan.id); }}>{plan.title}</button>
            <Inside plans={plans} cases={cases} />
            <button type="button" className="ml-3 text-muted hover:underline" onClick={() => onOpen(plan.id)}>{plan.num}</button>
            <button type="button" className="ml-3 text-xs text-faint hover:text-bad" onClick={() => onAsk(plan)}>Remove</button>
          </span>
        </td>
      </tr>
      {open
        ? children.map((child) =>
            child.kind === "test_plan" ? (
              <PlanTree key={child.id} plan={child} depth={depth + 1} focusId={focusId} kids={kids} steps={steps} onFocus={onFocus} onOpen={onOpen} onAsk={onAsk} />
            ) : (
              <tr key={child.id} className={focusId === child.id ? "bg-subtle" : ""}>
                <td className="border-t border-line py-2">
                  <span className="inline-flex items-center" style={{ paddingLeft: 32 + depth * 16 }}>
                    <button type="button" className="hover:underline" onClick={() => { onFocus(child.id); onOpen(child.id); }}>{child.title}</button>
                    <span className="ml-3 rounded-full bg-subtle px-2 text-xs text-muted" title="Steps inside">{steps.find((row) => row.caseId === child.id)?.count ?? 0}</span>
                    <button type="button" className="ml-3 text-muted hover:underline" onClick={() => onOpen(child.id)}>{child.num}</button>
                    <button type="button" className="ml-3 text-xs text-faint hover:text-bad" onClick={() => onAsk(child)}>Remove</button>
                  </span>
                </td>
              </tr>
            ),
          )
        : null}
    </>
  );
}

function Inside({ plans, cases }: { plans: number; cases: number }) {
  if (!plans && !cases) return null;
  if (plans && cases) {
    return (
      <span className="ml-3 text-xs text-muted">
        <span className="rounded-full bg-subtle px-2" title="Test plans inside">{plans} plans</span>
        <span className="ml-1 rounded-full bg-subtle px-2" title="Test cases inside">{cases} cases</span>
      </span>
    );
  }
  return (
    <span className="ml-3 rounded-full bg-subtle px-2 text-xs text-muted" title={plans ? "Test plans inside" : "Test cases inside"}>
      {plans || cases}
    </span>
  );
}

function CaseEditor(props: {
  item: Item;
  links: LinkRow[];
  byId: Map<string, Item>;
  onOpen: (id: string) => void;
  onLoadSteps: Props["onLoadSteps"];
  onAddStep: Props["onAddStep"];
  onDropStep: Props["onDropStep"];
}) {
  return (
    <section className="border border-line bg-elev p-3">
      <ul>
        <CaseRow {...props} />
      </ul>
    </section>
  );
}

function CaseRow({
  item,
  links,
  byId,
  onOpen,
  onLoadSteps,
  onAddStep,
  onDropStep,
}: {
  item: Item;
  links: LinkRow[];
  byId: Map<string, Item>;
  onOpen: (id: string) => void;
  onLoadSteps: Props["onLoadSteps"];
  onAddStep: Props["onAddStep"];
  onDropStep: Props["onDropStep"];
}) {
  const [open, setOpen] = useState(true);
  const [steps, setSteps] = useState<TestStep[]>([]);
  const [dropStep, setDropStep] = useState<TestStep | null>(null);
  const cover = links.find((link) => link.relation === "covers" && link.fromId === item.id);
  const linked = cover ? byId.get(cover.toId) : null;
  useEffect(() => {
    if (!open) return;
    void onLoadSteps(item.id).then(setSteps);
  }, [open, item.id, onLoadSteps]);
  return (
    <li className="ml-4 border-l border-line pl-3">
      <button type="button" className="text-left text-sm font-semibold hover:underline" onClick={() => onOpen(item.id)}>
        #{item.num} {item.title}
      </button>
      <p className="text-xs text-muted">
        Test case{linked ? ` · ${linked.kind} #${linked.num} ${linked.title}` : ""}
        <button type="button" className="ml-2 underline" onClick={() => setOpen((value) => !value)}>{open ? "Hide steps" : "Steps"}</button>
      </p>
      {open ? (
        <>
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-1 pr-2 font-medium">Step</th>
                <th className="py-1 font-medium">Expected result</th>
              </tr>
            </thead>
            <tbody>
              {steps.map((step, index) => (
                <tr key={step.id} className="border-t border-line">
                  <td className="py-1 pr-2">{index + 1}. {step.action}</td>
                  <td className="py-1">{step.expected || "—"}</td>
                  <td className="w-8 py-1 text-right">
                    <button
                      type="button"
                      className="px-1 text-faint hover:text-bad"
                      onClick={() => setDropStep(step)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <StepDraft
            onAdd={async (action, expected) => {
              setSteps(await onAddStep(item.id, action, expected));
            }}
          />
        </>
      ) : null}
      {dropStep ? (
        <Confirm
          title="Remove step"
          body="This step will be deleted. This cannot be undone."
          confirmLabel="Remove"
          onCancel={() => setDropStep(null)}
          onConfirm={() => {
            const id = dropStep.id;
            setDropStep(null);
            void onDropStep(id).then(setSteps);
          }}
        />
      ) : null}
    </li>
  );
}

function Creator({
  placeholder,
  covers,
  onSubmit,
  className,
}: {
  placeholder: string;
  covers: Item[];
  onSubmit: (title: string, coverNum: number | null) => Promise<void>;
  className?: string;
}) {
  const [title, setTitle] = useState("");
  const [cover, setCover] = useState("");
  return (
    <form
      className={`flex flex-wrap gap-2 ${className ?? ""}`}
      onSubmit={(event) => {
        event.preventDefault();
        if (title.trim().length < 3) return;
        void onSubmit(title.trim(), cover ? Number(cover) : null).then(() => {
          setTitle("");
          setCover("");
        });
      }}
    >
      <input className={`${fieldClass} min-w-48 flex-1`} value={title} placeholder={placeholder} aria-label={placeholder} onChange={(event) => setTitle(event.target.value)} />
      <select className={`${fieldClass} w-56`} aria-label="Link to" value={cover} onChange={(event) => setCover(event.target.value)}>
        <option value="">Link to project only</option>
        {covers.map((item) => (
          <option key={item.id} value={item.num}>
            {item.kind} #{item.num} {item.title}
          </option>
        ))}
      </select>
      <Button type="submit" disabled={title.trim().length < 3}>Add</Button>
    </form>
  );
}

function StepDraft({ onAdd }: { onAdd: (action: string, expected: string) => Promise<void> }) {
  const [action, setAction] = useState("");
  const [expected, setExpected] = useState("");
  return (
    <form
      className="mt-2 flex flex-wrap gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (action.trim().length < 2) return;
        void onAdd(action.trim(), expected.trim()).then(() => {
          setAction("");
          setExpected("");
        });
      }}
    >
      <input className={`${fieldClass} min-w-40 flex-1`} value={action} placeholder="Step" aria-label="Step" onChange={(event) => setAction(event.target.value)} />
      <input className={`${fieldClass} min-w-40 flex-1`} value={expected} placeholder="Expected result" aria-label="Expected result" onChange={(event) => setExpected(event.target.value)} />
      <Button type="submit" disabled={action.trim().length < 2}>Add step</Button>
    </form>
  );
}
