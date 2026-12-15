import { useEffect, useRef, useState } from "react";
import { KINDS, flowOf, type FlowState, type Kind, type Workflow } from "@/lib/work/model";
import { Button } from "@/components/ui";

export function Workflows({ workflows, onSave }: { workflows: Workflow[]; onSave: (kind: Kind, states: FlowState[]) => Promise<string> }) {
  const [kind, setKind] = useState<Kind>("bug");
  const [states, setStates] = useState<FlowState[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const saved = useRef(workflows);
  saved.current = workflows;

  useEffect(() => {
    setStates(flowOf(kind, saved.current).map((state) => ({ id: state.id, name: state.label, final: state.final })));
    setNote("");
  }, [kind]);

  function addState() {
    const id = `s${Math.random().toString(36).slice(2, 8)}`;
    setStates((current) => [...current, { id, name: "New state", final: false }]);
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold">Workflows</h1>
      <p className="mt-1 text-muted">Each item type has its own states. The last state you mark is the final one. Tickets already in a removed state move to the first state.</p>
      <div className="mt-4 flex min-h-[24rem] flex-col gap-4 lg:flex-row">
        <ul className="max-h-80 shrink-0 overflow-auto border border-line lg:w-52">
          {KINDS.map((item) => (
            <li key={item.id}>
              <button type="button" className={`flex h-9 w-full items-center gap-2 px-3 text-left text-sm ${kind === item.id ? "bg-subtle font-semibold" : "hover:bg-subtle"}`} onClick={() => setKind(item.id)}>
                <span className="grid size-5 place-items-center rounded text-[10px] font-bold text-white" style={{ background: item.color }}>{item.label.slice(0, 1)}</span>
                <span className="truncate">{item.label}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="min-w-0 flex-1">
          <div className="flex gap-2 overflow-auto border border-line bg-subtle p-3">
            {states.map((state, index) => (
              <div key={state.id} className="w-44 shrink-0 border border-line bg-elev p-2">
                <input className="h-8 w-full border border-line px-2 text-sm font-semibold" aria-label="State name" value={state.name} onChange={(event) => setStates((current) => current.map((item, at) => at === index ? { ...item, name: event.target.value } : item))} />
                <p className="mt-2 text-[11px] text-muted">{state.final ? "Default final" : "Open state"}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  <button type="button" className="h-7 rounded-sm border border-line px-2 text-xs" onClick={() => setStates((current) => current.map((item, at) => ({ ...item, final: at === index })))}>Final</button>
                  {index > 0 ? <button type="button" className="h-7 rounded-sm border border-line px-2 text-xs" onClick={() => setStates((current) => { const next = current.slice(); const [row] = next.splice(index, 1); next.splice(index - 1, 0, row); return next; })}>Left</button> : null}
                  <button type="button" className="h-7 rounded-sm border border-line px-2 text-xs text-bad" disabled={states.length < 2} onClick={() => setStates((current) => current.filter((_, at) => at !== index))}>Remove</button>
                </div>
              </div>
            ))}
            <button type="button" className="grid h-24 w-16 shrink-0 place-items-center border border-dashed border-line text-xl" aria-label="Add state" onClick={addState}>+</button>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Button type="button" variant="primary" disabled={busy || states.some((state) => state.name.trim().length < 1)} onClick={() => {
              setBusy(true);
              void onSave(kind, states.map((state) => ({ ...state, name: state.name.trim() }))).then((error) => {
                setBusy(false);
                setNote(error || "Saved");
              });
            }}>Save workflow</Button>
            {note ? <span className="text-sm text-muted">{note}</span> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
