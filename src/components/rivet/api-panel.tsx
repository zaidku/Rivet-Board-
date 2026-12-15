import { useState } from "react";
import { Button, Field, fieldClass } from "@/components/ui";
import type { ApiToken } from "@/lib/work/model";

type Props = {
  tokens: ApiToken[];
  onCreate: (input: { label: string; scope: "read" | "write"; days: number }) => Promise<string>;
  onRevoke: (token: string) => Promise<void>;
};

export function ApiPanel({ tokens, onCreate, onRevoke }: Props) {
  const origin = typeof window === "undefined" ? "https://board.linkstechnologies.io" : window.location.origin;
  const [label, setLabel] = useState("");
  const [scope, setScope] = useState<"read" | "write">("write");
  const [days, setDays] = useState(30);
  const [fresh, setFresh] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const live = tokens.filter((token) => !token.revoked);

  return (
    <div className="space-y-4">
      <section className="rounded-md border border-line bg-elev p-4">
        <h2 className="text-lg font-semibold">API keys</h2>
        <p className="mt-1 text-sm text-muted">Up to 8 live keys. The name you type here is what shows on a bug filed with that key. A key lasts from 2 days to 1 year.</p>
        <form
          className="mt-3 flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setBusy(true);
            setError("");
            void onCreate({ label, scope, days })
              .then((token) => {
                if (!token) setError("The key was not created");
                else setFresh(token);
              })
              .finally(() => setBusy(false));
          }}
        >
          <Field label="Name">
            <input className={fieldClass} value={label} placeholder="LinksHub Portal" onChange={(event) => setLabel(event.target.value)} />
          </Field>
          <Field label="Access">
            <select className={fieldClass} value={scope} onChange={(event) => setScope(event.target.value as "read" | "write")}>
              <option value="read">Read only</option>
              <option value="write">Read and write</option>
            </select>
          </Field>
          <Field label="Days (2 to 365)">
            <input className={fieldClass} type="number" min={2} max={365} value={days} onChange={(event) => setDays(Number(event.target.value))} />
          </Field>
          <Button type="submit" variant="primary" disabled={busy || live.length >= 8 || label.trim().length < 2 || days < 2 || days > 365}>
            Create key
          </Button>
        </form>
        <p className="mt-3 text-sm text-muted">{live.length} of 8 keys</p>
        {fresh ? <p className="mt-3 break-all rounded-sm border border-line bg-inset px-3 py-2 font-mono text-sm">New key: {fresh}</p> : null}
        {error ? <p className="mt-2 text-sm text-bad">{error}</p> : null}
        <ul className="mt-4 divide-y divide-line">
          {live.map((token) => (
            <li key={token.token} className="flex flex-wrap items-center gap-2 py-2 text-sm">
              <span className="font-semibold">{token.label}</span>
              <span className="text-muted">{token.scope === "write" ? "Read and write" : "Read only"}</span>
              <span className="text-muted">{token.expiresAt ? `Expires ${token.expiresAt}` : "No expiry"}</span>
              <Button type="button" className="ml-auto" onClick={() => void onRevoke(token.token)}>
                Revoke
              </Button>
              <span className="w-full truncate font-mono text-xs">{token.token}</span>
            </li>
          ))}
          {live.length === 0 ? <li className="py-2 text-sm text-muted">No keys yet.</li> : null}
        </ul>
      </section>

      <section className="rounded-md border border-line bg-elev p-4 text-sm">
        <h2 className="text-lg font-semibold">Postman</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
          <li>New request. Method GET. URL {origin}/api/v1/items?project=PORTAL&kind=bug</li>
          <li>Headers. Key X-Api-Key. Value the token above.</li>
          <li>Send. A read-only key can do this. A write key can too.</li>
          <li>New request. Method POST. Same URL without the query. Header Content-Type application/json and the same X-Api-Key.</li>
          <li>Body, raw, JSON:</li>
        </ol>
        <pre className="mt-2 overflow-x-auto rounded-sm border border-line bg-inset p-3 text-xs">{`{
  "project": "PORTAL",
  "kind": "bug",
  "title": "Save fails on the second click",
  "body": "Steps and what you expected.",
  "priority": "high",
  "externalRef": "PORTAL-100"
}`}</pre>
        <p className="mt-2 text-muted">POST and PATCH need a read-and-write key. The same externalRef updates the existing bug instead of making a second one. Other calls: GET /api/v1/projects, GET /api/v1/items/ITEMID, PATCH /api/v1/items/ITEMID.</p>
      </section>
    </div>
  );
}
