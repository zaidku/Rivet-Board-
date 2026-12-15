import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { authClient } from "@/lib/auth/client";
import { forgotPassword, forgotUser, finishRecovery, loadRecovery, loginName, teamReady } from "@/lib/work/fns";
import { passwordIssue } from "@/lib/work/model";

const BEARER_KEY = "grok-auth.bearer-token";
const box = "h-12 w-full rounded-md border border-transparent bg-[#f4f5f7] px-4 text-sm text-[#4b5563] outline-none placeholder:text-[#b0b6be] focus:border-[#7fd4ea]";

export function LoginScreen() {
  const [mode, setMode] = useState<"sign-in" | "create" | "forgot-user" | "reset" | "recover">("sign-in");
  const [token, setToken] = useState("");
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState(["", "", ""]);
  const [confirm, setConfirm] = useState("");
  const [ready, setReady] = useState<boolean | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void teamReady().then((result) => {
      if (result.ok) setReady(result.hasSuperuser);
      else setReady(true);
    });
    const reset = new URLSearchParams(window.location.search).get("reset") ?? "";
    if (reset) {
      setToken(reset);
      setMode("recover");
      void loadRecovery({ data: { token: reset } }).then((result) => {
        if (!result.ok) setError(result.error);
        else setQuestions(result.questions);
      });
    }
  }, []);

  async function finish(next: string | null | undefined) {
    if (next) window.sessionStorage.setItem(BEARER_KEY, next);
    window.location.assign(`/${window.location.hash}`);
  }

  function back() {
    setMode("sign-in");
    setError("");
    setNote("");
    window.history.replaceState({}, "", "/");
  }

  return (
    <main className="grid min-h-dvh bg-white lg:grid-cols-[minmax(280px,38%)_1fr]">
      <aside className="relative flex min-h-44 flex-col justify-between overflow-hidden bg-[#1c1e22] px-8 py-7 text-white lg:min-h-dvh lg:px-12 lg:py-10">
        <div className="pointer-events-none absolute inset-0 opacity-80" aria-hidden>
          <svg className="h-full w-full" viewBox="0 0 800 1000" preserveAspectRatio="xMidYMid slice">
            <g fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1.2">
              <path d="M-40 180 L520 -40" />
              <path d="M-40 280 L620 20" />
              <path d="M-40 420 L760 80" />
              <path d="M80 1040 L860 180" />
              <path d="M220 1040 L900 360" />
              <path d="M-80 760 L420 1040" />
            </g>
          </svg>
        </div>
        <Mark />
        <h1 className="relative text-2xl font-medium tracking-tight lg:text-[1.7rem]">Welcome to Rivet</h1>
        <span className="relative" aria-hidden />
      </aside>
      <section className="grid place-items-center px-6 py-12 text-[#6b7280]">
        <div className="w-full max-w-md">
          {mode === "sign-in" || mode === "create" ? (
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                setBusy(true);
                setError("");
                setNote("");
                const user = username.trim().toLowerCase();
                const email = `${user}@users.rivet`;
                const run =
                  mode === "create"
                    ? authClient.signUp.email({ name: name || user, email, password, callbackURL: "/" })
                    : loginName({ data: { username: user } }).then(async (found) => {
                        if (!found.ok) return { error: { message: found.error }, data: null };
                        return authClient.signIn.email({ email: found.email, password, callbackURL: "/" });
                      });
                void run
                  .then((result) => {
                    if (result.error) {
                      setError(result.error.message ?? "That did not work");
                      setBusy(false);
                      return;
                    }
                    return finish(result.data?.token);
                  })
                  .catch(() => {
                    setError("That did not work");
                    setBusy(false);
                  });
              }}
            >
              <h2 className="mb-8 text-center text-xl font-normal text-[#6b7280]">{mode === "create" ? "Create the first account" : "Log in to your account"}</h2>
              {mode === "create" ? <input className={box} value={name} placeholder="Your name" onChange={(event) => setName(event.target.value)} /> : null}
              <input className={box} value={username} placeholder="Enter user name" autoCapitalize="none" autoComplete="username" onChange={(event) => setUsername(event.target.value)} />
              <input className={box} type="password" value={password} placeholder="Enter password" autoComplete={mode === "create" ? "new-password" : "current-password"} onChange={(event) => setPassword(event.target.value)} />
              {error ? <p role="alert" className="text-sm text-[#c43b3b]">{error}</p> : null}
              <Row
                left={mode === "sign-in" ? (
                  <span className="flex flex-col items-start gap-1">
                    <TextLink onClick={() => { setMode("reset"); setError(""); setNote(""); }}>Forgot Password?</TextLink>
                    <TextLink onClick={() => { setMode("forgot-user"); setError(""); setNote(""); }}>Forgot user?</TextLink>
                  </span>
                ) : <span />}
              >
                <Go disabled={busy || password.length < 8 || username.trim().length < 2}>{mode === "create" ? "Create" : "Login"}</Go>
              </Row>
            </form>
          ) : null}
          {mode === "forgot-user" ? (
            <Simple
              title="Forgot user name"
              onSubmit={(event) => {
                event.preventDefault();
                setBusy(true);
                setError("");
                setNote("");
                void forgotUser({ data: { name: name.trim() } }).then((result) => {
                  setBusy(false);
                  if (!result.ok) setError(result.error);
                  else setNote("If that name is on an account, the user name was sent to the email already saved there.");
                });
              }}
            >
              <input className={box} value={name} placeholder="Name on the account" onChange={(event) => setName(event.target.value)} />
              {error ? <p className="text-sm text-[#c43b3b]">{error}</p> : null}
              {note ? <p className="text-sm text-[#4b5563]">{note}</p> : null}
              <Row left={<TextLink onClick={back}>Back to login</TextLink>}>
                <Go disabled={busy || name.trim().length < 2}>Send</Go>
              </Row>
            </Simple>
          ) : null}
          {mode === "reset" ? (
            <Simple
              title="Reset password"
              onSubmit={(event) => {
                event.preventDefault();
                setBusy(true);
                setError("");
                setNote("");
                void forgotPassword({ data: { username: username.trim().toLowerCase() } }).then((result) => {
                  setBusy(false);
                  if (!result.ok) setError(result.error);
                  else setNote("A reset link was sent to the email already saved on that account. It lasts one hour.");
                });
              }}
            >
              <input className={box} value={username} placeholder="Enter user name" autoCapitalize="none" onChange={(event) => setUsername(event.target.value)} />
              {error ? <p className="text-sm text-[#c43b3b]">{error}</p> : null}
              {note ? <p className="text-sm text-[#4b5563]">{note}</p> : null}
              <Row left={<TextLink onClick={back}>Back to login</TextLink>}>
                <Go disabled={busy || username.trim().length < 2}>Send</Go>
              </Row>
            </Simple>
          ) : null}
          {mode === "recover" ? (
            <Simple
              title="Choose a new password"
              onSubmit={(event) => {
                event.preventDefault();
                setBusy(true);
                setError("");
                setNote("");
                void finishRecovery({ data: { token, answers, password, confirm } }).then((result) => {
                  setBusy(false);
                  if (!result.ok) setError(result.error);
                  else {
                    window.history.replaceState({}, "", "/");
                    setMode("sign-in");
                    setPassword("");
                    setConfirm("");
                    setNote("Password updated. Sign in with the new one.");
                  }
                });
              }}
            >
              <p className="text-sm">Answer the three security questions in order.</p>
              {questions.map((question, index) => (
                <input key={question} className={box} value={answers[index] ?? ""} placeholder={question} autoComplete="off" onChange={(event) => setAnswers((current) => current.map((item, at) => at === index ? event.target.value : item))} />
              ))}
              <input className={box} type="password" value={password} placeholder="New password" autoComplete="new-password" onChange={(event) => setPassword(event.target.value)} />
              <input className={box} type="password" value={confirm} placeholder="Confirm password" autoComplete="new-password" onChange={(event) => setConfirm(event.target.value)} />
              <p className="text-xs">Capital letter, a number, and a symbol. Not one of the last 5 passwords.</p>
              {error ? <p className="text-sm text-[#c43b3b]">{error}</p> : null}
              {note ? <p className="text-sm text-[#4b5563]">{note}</p> : null}
              <Row left={<TextLink onClick={back}>Back to login</TextLink>}>
                <Go disabled={busy || questions.length !== 3 || answers.some((item) => item.trim().length < 2) || Boolean(passwordIssue(password)) || password !== confirm}>Save</Go>
              </Row>
            </Simple>
          ) : null}
          {mode === "sign-in" && note ? <p className="mt-4 text-center text-sm text-[#4b5563]">{note}</p> : null}
          {ready === false ? (
            <button type="button" className="mt-8 block w-full text-center text-sm text-[#9ca3af] hover:text-[#6b7280]" onClick={() => setMode(mode === "create" ? "sign-in" : "create")}>
              {mode === "create" ? "I already have an account" : "Create the first super user"}
            </button>
          ) : null}
        </div>
      </section>
    </main>
  );
}

function Mark() {
  return (
    <p className="relative pt-1.5 text-[2.6rem] leading-none font-semibold tracking-tight text-[#3ec6e0]">
      R
      <span className="relative inline-block">
        ı
        <span className="absolute top-0.5 left-1/2 size-[7px] -translate-x-1/2 rounded-full bg-[#f08a24]" aria-hidden />
      </span>
      vet
    </p>
  );
}

function Simple({ title, onSubmit, children }: { title: string; onSubmit: (event: FormEvent) => void; children: ReactNode }) {
  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <h2 className="mb-8 text-center text-xl font-normal text-[#6b7280]">{title}</h2>
      {children}
    </form>
  );
}

function Row({ left, children }: { left: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 pt-3">
      {left}
      {children}
    </div>
  );
}

function TextLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="text-sm text-[#9aa0a6] hover:text-[#6b7280]" onClick={onClick}>
      {children}
    </button>
  );
}

function Go({ disabled, children }: { disabled: boolean; children: ReactNode }) {
  return (
    <button type="submit" disabled={disabled} className="h-10 min-w-24 rounded-md bg-[#5dcee6] px-5 text-sm font-medium text-white hover:bg-[#49c3de] disabled:opacity-50">
      {children}
    </button>
  );
}
