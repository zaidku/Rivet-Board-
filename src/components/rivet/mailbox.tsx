import { useEffect, useState } from "react";
import { Button, fieldClass } from "@/components/ui";
import { loadMail, saveMail, loadStorage, saveStorage } from "@/lib/work/fns";

type Mail = {
  enabled: boolean;
  fromName: string;
  fromEmail: string;
  host: string;
  port: number;
  username: string;
  replyTo: string;
  hasPassword: boolean;
};

export function Mailbox() {
  const [mail, setMail] = useState<Mail | null>(null);
  const [password, setPassword] = useState("");
  const [testTo, setTestTo] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void loadMail().then((result) => {
      if (result.ok) setMail(result.mail);
      else setNote(result.error);
    });
  }, []);

  if (!mail) return <p className="text-sm text-muted">{note || "Loading mail…"}</p>;

  function save(sendTest: boolean) {
    if (!mail) return;
    setBusy(true);
    setNote("");
    void saveMail({ data: { ...mail, password, testTo: sendTest ? testTo : "" } }).then((result) => {
      setBusy(false);
      if (!result.ok) setNote(result.error);
      else {
        setPassword("");
        setMail({ ...mail, hasPassword: mail.hasPassword || password.length > 0 });
        setNote(sendTest ? "Test sent." : "Saved.");
      }
    });
  }

  return (
    <form className="mt-8 max-w-xl space-y-3 border-t border-line pt-6" onSubmit={(event) => { event.preventDefault(); save(false); }}>
      <h2 className="text-lg font-semibold">Email</h2>
      <p className="text-sm text-muted">Notifications and mentions go out from this mailbox. People need a real notification email on their account. A user name ending in @users.rivet is not an inbox.</p>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={mail.enabled} onChange={(event) => setMail({ ...mail, enabled: event.target.checked })} />
        Send notification email
      </label>
      <label className="block text-sm">From name
        <input className={`${fieldClass} mt-1`} value={mail.fromName} onChange={(event) => setMail({ ...mail, fromName: event.target.value })} />
      </label>
      <label className="block text-sm">From email
        <input className={`${fieldClass} mt-1`} value={mail.fromEmail} autoCapitalize="none" onChange={(event) => setMail({ ...mail, fromEmail: event.target.value })} />
      </label>
      <label className="block text-sm">Reply-To
        <input className={`${fieldClass} mt-1`} value={mail.replyTo} placeholder="do-not-reply@linkstechnologies.io" autoCapitalize="none" onChange={(event) => setMail({ ...mail, replyTo: event.target.value })} />
        <span className="mt-1 block text-xs text-muted">Leave this blank and mail uses do-not-reply@ your from domain. That address is not a mailbox, so a reply bounces and never reaches Zoho.</span>
      </label>
      <div className="grid gap-3 sm:grid-cols-[1fr_6rem]">
        <label className="block text-sm">SMTP host
          <input className={`${fieldClass} mt-1`} value={mail.host} placeholder="smtp.yourdomain.com" autoCapitalize="none" onChange={(event) => setMail({ ...mail, host: event.target.value })} />
        </label>
        <label className="block text-sm">Port
          <input className={`${fieldClass} mt-1`} value={String(mail.port)} onChange={(event) => setMail({ ...mail, port: Number(event.target.value) || 587 })} />
        </label>
      </div>
      <label className="block text-sm">SMTP user
        <input className={`${fieldClass} mt-1`} value={mail.username} autoCapitalize="none" onChange={(event) => setMail({ ...mail, username: event.target.value })} />
      </label>
      <label className="block text-sm">SMTP password {mail.hasPassword ? <span className="text-muted">(saved, leave blank to keep it)</span> : null}
        <input className={`${fieldClass} mt-1`} type="password" value={password} autoComplete="new-password" onChange={(event) => setPassword(event.target.value)} />
      </label>
      <div className="flex flex-wrap items-end gap-2">
        <label className="block min-w-0 flex-1 text-sm">Send a test to
          <input className={`${fieldClass} mt-1`} value={testTo} autoCapitalize="none" onChange={(event) => setTestTo(event.target.value)} />
        </label>
        <Button type="button" disabled={busy || !testTo.includes("@")} onClick={() => save(true)}>Send test</Button>
        <Button type="submit" variant="primary" disabled={busy}>Save</Button>
      </div>
      {note ? <p className="text-sm text-muted">{note}</p> : null}
    </form>
  );
}

export function FileStorage() {
  const [box, setBox] = useState<{ accountId: string; bucket: string; accessKey: string; hasSecret: boolean } | null>(null);
  const [secret, setSecret] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void loadStorage().then((result) => {
      if (result.ok) setBox(result.storage);
      else setNote(result.error);
    });
  }, []);

  if (!box) return <p className="mt-8 text-sm text-muted">{note || "Loading storage…"}</p>;

  return (
    <form
      className="mt-8 max-w-xl space-y-3 border-t border-line pt-6"
      onSubmit={(event) => {
        event.preventDefault();
        setBusy(true);
        setNote("");
        void saveStorage({ data: { ...box, secretKey: secret } }).then((result) => {
          setBusy(false);
          if (!result.ok) setNote(result.error);
          else {
            setSecret("");
            setBox({ ...box, hasSecret: box.hasSecret || secret.length > 0 });
            setNote("Saved. Ticket files now go to that bucket.");
          }
        });
      }}
    >
      <h2 className="text-lg font-semibold">File storage</h2>
      <p className="text-sm text-muted">Paste the keys from Cloudflare R2. They stay on the server. You do not need Render.</p>
      <label className="block text-sm">Account id
        <input className={`${fieldClass} mt-1`} value={box.accountId} placeholder="56a8796ed6dc904d1c5fdfe8fe3622d1" autoCapitalize="none" onChange={(event) => setBox({ ...box, accountId: event.target.value })} />
      </label>
      <label className="block text-sm">Bucket
        <input className={`${fieldClass} mt-1`} value={box.bucket} placeholder="rivet" autoCapitalize="none" onChange={(event) => setBox({ ...box, bucket: event.target.value })} />
      </label>
      <label className="block text-sm">Access key
        <input className={`${fieldClass} mt-1`} value={box.accessKey} autoCapitalize="none" onChange={(event) => setBox({ ...box, accessKey: event.target.value })} />
      </label>
      <label className="block text-sm">Secret key {box.hasSecret ? <span className="text-muted">(saved, leave blank to keep it)</span> : null}
        <input className={`${fieldClass} mt-1`} type="password" value={secret} autoComplete="new-password" onChange={(event) => setSecret(event.target.value)} />
      </label>
      <Button type="submit" variant="primary" disabled={busy}>Save storage</Button>
      {note ? <p className="text-sm text-muted">{note}</p> : null}
    </form>
  );
}
