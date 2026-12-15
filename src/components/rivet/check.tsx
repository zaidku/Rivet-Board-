import { useEffect, useRef, useState } from "react";
import { runSystemCheck } from "@/lib/work/fns";
import { cn } from "@/lib/utils";

type Row = { name: string; state: "wait" | "run" | "done"; ok: boolean; pct: number; detail: string };

const HOLD = 2800;

function Ring({ pct, state, ok }: { pct: number; state: Row["state"]; ok: boolean }) {
  const radius = 14;
  const length = 2 * Math.PI * radius;
  const offset = length - (Math.max(0, Math.min(100, pct)) / 100) * length;
  const color = state !== "done" ? "text-accent" : ok ? "text-good" : "text-bad";
  return (
    <span className="relative grid size-9 shrink-0 place-items-center">
      <svg className={cn("size-9 -rotate-90", color)} viewBox="0 0 36 36" aria-hidden>
        <circle cx="18" cy="18" r={radius} fill="none" stroke="currentColor" strokeWidth="3" className="opacity-20" />
        <circle cx="18" cy="18" r={radius} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray={length} strokeDashoffset={offset} />
      </svg>
      <span className="absolute text-[9px] font-semibold tabular-nums">{state === "done" ? (ok ? "✓" : "!") : `${Math.round(pct)}`}</span>
    </span>
  );
}

export function SystemCheck({ onClose }: { onClose: () => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [runId, setRunId] = useState(0);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    let timer = 0;
    async function run() {
      setBusy(true);
      setError("");
      setRows([]);
      let step = 0;
      let total = 1;
      while (step < total && alive.current) {
        const started = Date.now();
        const pending = runSystemCheck({ data: { step } });
        timer = window.setInterval(() => {
          const pct = Math.min(92, ((Date.now() - started) / HOLD) * 100);
          setRows((current) => current.map((row, index) => (index === step ? { ...row, state: "run", pct } : row)));
        }, 80);
        const result = await pending;
        window.clearInterval(timer);
        if (!alive.current) return;
        if (!result.ok) {
          setError(result.error);
          setBusy(false);
          return;
        }
        total = result.check.total;
        setRows((current) => {
          const next = current.length === total ? current : result.check.names.map((name, index) => current[index] ?? { name, state: "wait" as const, ok: true, pct: 0, detail: "" });
          return next.map((row, index) => (index === step ? { ...row, name: result.check.name, state: "run", pct: Math.min(92, ((Date.now() - started) / HOLD) * 100) } : row));
        });
        const left = HOLD - (Date.now() - started);
        if (left > 0) await new Promise((resolve) => window.setTimeout(resolve, left));
        if (!alive.current) return;
        setRows((current) => current.map((row, index) => (index === step ? { name: result.check.name, state: "done", ok: result.check.ok, pct: 100, detail: result.check.detail } : row)));
        step += 1;
      }
      if (alive.current) setBusy(false);
    }
    void run();
    return () => {
      alive.current = false;
      window.clearInterval(timer);
    };
  }, [runId]);

  const finished = rows.filter((row) => row.state === "done").length;
  const active = rows.find((row) => row.state === "run");
  const overall = rows.length === 0 ? 0 : Math.round(((finished + (active ? active.pct / 100 : 0)) / rows.length) * 100);
  const failed = rows.filter((row) => row.state === "done" && !row.ok).length;

  return (
    <div className="veil fixed inset-0 z-[70] grid place-items-center bg-black/30 p-4" onMouseDown={onClose}>
      <div className="pop-in max-h-[min(40rem,calc(100dvh-2rem))] w-full max-w-lg overflow-auto rounded-md border border-line bg-elev p-4 shadow-lg" onMouseDown={(event) => event.stopPropagation()}>
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">Total System Check</h2>
          <button type="button" className="ml-auto px-2 text-muted" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <p className="mt-1 text-sm text-muted">Each area is queried on its own. A ring fills while that query runs.</p>
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-xs text-muted">
            <span>{busy ? "Checking" : "Finished"}</span>
            <span className="tabular-nums">{overall}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-subtle">
            <div className="h-full bg-accent transition-[width] duration-150" style={{ width: `${overall}%` }} />
          </div>
        </div>
        {error ? <p className="mt-3 text-sm text-bad">{error}</p> : null}
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {rows.map((row) => (
            <li key={row.name} className="flex items-center gap-3 py-2 text-sm">
              <Ring pct={row.pct} state={row.state} ok={row.ok} />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{row.name}</span>
                <span className="block text-xs text-muted">{row.state === "wait" ? "Waiting" : row.state === "run" ? "Querying…" : row.detail}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-center justify-between">
          <p className="text-sm">{busy || rows.length === 0 ? "" : failed === 0 ? "Nothing leaked or broken." : `${failed} need a look.`}</p>
          <button type="button" className="h-8 rounded-sm border border-line px-3 text-sm" disabled={busy} onClick={() => setRunId((value) => value + 1)}>Run again</button>
        </div>
      </div>
    </div>
  );
}
