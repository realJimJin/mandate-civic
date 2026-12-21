import { useEffect, useState, useSyncExternalStore } from "react";
import {
  Mail,
  Eye,
  EyeOff,
  Flag,
  LogOut,
  UserRound,
  UserRoundPlus,
} from "lucide-react";
import {
  accountRequest,
  canWrite,
  handle,
  home,
  listing,
  authenticate,
  legacyFormat,
  passwordMin,
  profileRoute,
  passwordMax,
  recoveryEmail,
  type Account,
  type Listing,
} from "../lib/public-library";
import { routeFor } from "../lib/studies";
import type { Catalog } from "./public-library";

// Keep the short-lived identity token in this tab's memory only. Never include it in URLs,
// local drafts, browser storage, share snapshots or the published record.
let active: Account | null = null;
const readers = new Set<() => void>();
function subscribe(cb: () => void) {
  readers.add(cb);
  return () => {
    readers.delete(cb);
  };
}
let expiry: ReturnType<typeof setTimeout> | undefined;
function setUser(value: Account | null, expires?: number) {
  clearTimeout(expiry);
  if (value && expires)
    expiry = setTimeout(
      () => setUser(null),
      Math.min(expires - Date.now(), 2147483647),
    );
  active = value;
  readers.forEach((fn) => fn());
}
if (typeof window !== "undefined")
  window.addEventListener("pagehide", () => setUser(null));
export function useAccount() {
  return useSyncExternalStore(
    subscribe,
    () => active,
    () => null,
  );
}
export function AccountBar({ popup }: { popup: (s: string) => void }) {
  const user = useAccount();
  const native = canWrite();
  return (
    <div className="ma-nav">
      <div className="ma-mark">
        <UserRound /> {user ? "Signed in to Mandate" : "Free Mandate account"}
      </div>
      {user ? (
        <>
          <a
            className="ma-username mp-author"
            href={profileRoute(user.username)}
          >
            @{user.username}
          </a>
          <button onClick={() => popup("account")}>My publications</button>
          <button onClick={() => setUser(null)}>
            <LogOut />
            Sign out
          </button>
        </>
      ) : native ? (
        <>
          <button onClick={() => popup("signin")}>Sign in</button>
          <button className="ms-btn" onClick={() => popup("signup")}>
            <UserRoundPlus />
            Create account
          </button>
        </>
      ) : (
        <>
          <a href={home + "#studies/signin"}>Sign in</a>
          <a href={home + "#studies/signup"} className="ms-btn">
            Create account
          </a>
        </>
      )}
    </div>
  );
}
type Mode = "login" | "register" | "reset" | "upgrade";
export function Authenticate({
  register = false,
  recover = false,
  done,
}: {
  register?: boolean;
  recover?: boolean;
  done: () => void;
}) {
  const [mode, setMode] = useState<Mode>(
    recover ? "reset" : register ? "register" : "login",
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [legacy, setLegacy] = useState("");
  const [reveal, show] = useState(false);
  const [busy, wait] = useState(false);
  const [problem, error] = useState("");
  const [notice, tell] = useState("");
  const [pending, verify] = useState(false);
  if (!canWrite())
    return (
      <a href={home + "#studies/signin"} className="ms-btn solid">
        Open Mandate to sign in
      </a>
    );
  const reset = mode === "reset",
    create = mode === "register",
    upgrade = mode === "upgrade";
  const choosing = create || upgrade;
  function change(to: Mode) {
    setMode(to);
    setPassword("");
    setLegacy("");
    verify(false);
    show(false);
    error("");
    tell("");
  }
  async function submit(resend = false) {
    if (busy) return;
    error("");
    tell("");
    const username = name.trim();
    if (!reset && !handle.safeParse(username).success)
      return error(
        "Use 3–24 letters, numbers or underscores. Start with a letter.",
      );
    if ((choosing || reset) && !recoveryEmail.safeParse(email.trim()).success)
      return error("Enter a valid recovery email.");
    if (choosing && password.trim().length < passwordMin)
      return error("Use 15–128 characters. Try a few unrelated words.");
    if (upgrade && !legacyFormat.safeParse(legacy.trim()).success)
      return error("Enter the complete key you saved when you joined.");
    wait(true);
    try {
      const fields: Record<string, string> = reset
        ? { email: email.trim() }
        : { username, password };
      if (choosing) fields.email = email.trim();
      if (upgrade) fields.legacy = legacy.trim();
      const data = await authenticate(resend ? "resend" : mode, fields);
      if (reset) {
        tell(
          "If that email has a Mandate account, a password reset link will arrive shortly. Check your spam folder too.",
        );
        return;
      }
      if (data.verify) {
        if (!upgrade) setMode("login");
        verify(true);
        show(false);
        tell(
          data.sent === false
            ? "We couldn’t send the verification email. Please try again in a few minutes."
            : data.sent
              ? "Check your inbox for a verification link. Open it, then come back here to finish."
              : "Your email still needs verification. Follow the link in your inbox, then sign in.",
        );
        return;
      }
      if (!data.token || !data.username || !(data.expires > Date.now()))
        throw Error("Sign in again to continue.");
      setPassword("");
      setLegacy("");
      setUser({ username: data.username, token: data.token }, data.expires);
      done();
    } catch (e) {
      error((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="ma-auth">
      {reset || upgrade ? (
        <h3>{reset ? "Reset your password" : "Switch to a password"}</h3>
      ) : (
        <div className="ma-switch">
          <button
            type="button"
            aria-pressed={!create}
            disabled={busy}
            onClick={() => change("login")}
          >
            Sign in
          </button>
          <button
            type="button"
            aria-pressed={create}
            disabled={busy}
            onClick={() => change("register")}
          >
            Create account
          </button>
        </div>
      )}
      {reset ? (
        <p>
          Enter the recovery email you used for Mandate. We’ll send you a link
          to choose a new password.
        </p>
      ) : upgrade ? (
        <p>
          Keep your username and studies. Verify your email to replace your
          original sign-in key.
        </p>
      ) : create ? (
        <p>
          Your username, studies you publish and follower count are public. Your
          email and following list stay private.
        </p>
      ) : null}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {!reset && (
          <label>
            Username
            <input
              name="username"
              autoCapitalize="none"
              autoComplete="username"
              spellCheck={false}
              maxLength={24}
              required
              placeholder={choosing ? "Choose a username" : "Your username"}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={busy}
            />
          </label>
        )}
        {upgrade && (
          <label>
            Original sign-in key
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              required
              value={legacy}
              onChange={(e) => setLegacy(e.target.value)}
              disabled={busy}
            />
          </label>
        )}
        {(reset || choosing) && (
          <label>
            Recovery email
            <input
              name="email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              autoCapitalize="none"
              maxLength={254}
              placeholder="you@example.org"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={busy}
            />
          </label>
        )}
        {!reset && (
          <>
            <label htmlFor="ma-password">
              {upgrade ? "New password" : "Password"}
            </label>
            <div className="ma-password">
              <input
                id="ma-password"
                name="password"
                type={reveal ? "text" : "password"}
                autoComplete={choosing ? "new-password" : "current-password"}
                spellCheck={false}
                autoCapitalize="none"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={busy}
                maxLength={passwordMax}
                minLength={choosing ? passwordMin : 1}
                aria-describedby={choosing ? "ma-rule" : undefined}
              />
              <button
                type="button"
                aria-label={reveal ? "Hide password" : "Show password"}
                onClick={() => show(!reveal)}
              >
                {reveal ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {choosing && (
              <small id="ma-rule">
                Use 15–128 characters. Try a few unrelated words.
              </small>
            )}
          </>
        )}
        {mode === "login" && (
          <button
            type="button"
            className="ma-link"
            disabled={busy}
            onClick={() => change("reset")}
          >
            Forgot password?
          </button>
        )}
        {problem && <p role="alert">{problem}</p>}
        {notice && (
          <p className="ma-tip" role="status">
            <Mail />
            {notice}
          </p>
        )}
        <button type="submit" className="ms-btn solid" disabled={busy}>
          {busy
            ? "Please wait…"
            : reset
              ? "Send reset link"
              : create
                ? "Create Mandate account"
                : upgrade
                  ? pending
                    ? "Finish upgrade"
                    : "Verify email"
                  : "Sign in to Mandate"}
        </button>
        {pending && !upgrade && (
          <button
            className="ma-link"
            type="button"
            disabled={busy}
            onClick={() => void submit(true)}
          >
            Resend verification email
          </button>
        )}
      </form>
      {(upgrade || reset) && (
        <button
          className="ma-link"
          disabled={busy}
          onClick={() => change("login")}
        >
          Back to sign in
        </button>
      )}
      {mode === "login" && !pending && (
        <button
          className="ma-link ma-legacy"
          disabled={busy}
          onClick={() => change("upgrade")}
        >
          Have an old sign-in key? Set a password
        </button>
      )}
      {(create || upgrade) && (
        <small>
          Mandate uses Firebase for sign-in and recovery emails. Verify your
          address before publishing.
        </small>
      )}
    </div>
  );
}
export function AccountPanel({
  catalog,
  close,
}: {
  catalog: Catalog;
  close: () => void;
}) {
  const user = useAccount();
  const [rows, set] = useState<Listing[]>(),
    [error, problem] = useState(""),
    [pending, ask] = useState("");
  const [busy, wait] = useState(false);
  useEffect(() => {
    if (!user) return;
    let stale = false;
    accountRequest("mine", user)
      .then((data) => {
        if (!stale) set(data.rows.map(listing));
      })
      .catch((e) => {
        if (!stale) problem(e.message);
      });
    return () => {
      stale = true;
    };
  }, [user]);
  if (!user) return <Authenticate done={close} />;
  return (
    <>
      <h3>
        <a
          className="mp-author"
          href={profileRoute(user.username)}
          onClick={close}
        >
          @{user.username}
        </a>
      </h3>
      <p>
        Public studies are linked to your account. Private drafts, notes and
        bookmarks stay in this browser.
      </p>
      {error && <p role="alert">{error}</p>}
      {!rows && !error && <p role="status">Loading publications…</p>}
      {rows?.length === 0 && (
        <p>
          No public studies yet. Choose a draft in My studies and select
          Publish.
        </p>
      )}
      {rows?.map((row) => (
        <div className="ma-publication" key={row.study.id}>
          <a href={routeFor(row.study)} onClick={close}>
            {row.study.title}
          </a>
          {pending !== row.study.id ? (
            <button className="ms-btn" onClick={() => ask(row.study.id)}>
              Withdraw
            </button>
          ) : (
            <>
              <p>
                Remove this edition from the public library? Existing forks and
                local copies will remain.
              </p>
              <div className="ma-tools">
                <button disabled={busy} onClick={() => ask("")}>
                  Cancel
                </button>
                <button
                  disabled={busy}
                  onClick={async () => {
                    wait(true);
                    problem("");
                    try {
                      await accountRequest("withdraw", user, {
                        id: row.study.id,
                        revision: row.revision,
                      });
                      set(rows.filter((x) => x !== row));
                      ask("");
                      catalog.refresh();
                      if (location.hash.split("/")[1] === row.study.id) {
                        location.hash = "studies";
                        close();
                      }
                    } catch (e) {
                      problem((e as Error).message);
                    } finally {
                      wait(false);
                    }
                  }}
                >
                  Confirm withdrawal
                </button>
              </div>
            </>
          )}
        </div>
      ))}
      <button
        className="ms-btn"
        onClick={() => {
          setUser(null);
          close();
        }}
      >
        <LogOut />
        Sign out
      </button>
    </>
  );
}
export function Report({ item }: { item: Listing }) {
  const user = useAccount();
  const [reason, choose] = useState("source"),
    [status, set] = useState("");
  if (!canWrite())
    return <a href={home + routeFor(item.study)}>Report on Mandate</a>;
  return (
    <details className="ma-report">
      <summary>
        <Flag /> Report study
      </summary>
      {!user ? (
        <p>Sign in to send a private report.</p>
      ) : (
        <>
          <select
            aria-label="Report reason"
            value={reason}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="source">Source or accuracy concern</option>
            <option value="privacy">Personal information</option>
            <option value="spam">Spam</option>
            <option value="abuse">Abuse</option>
          </select>
          <button
            className="ms-btn"
            onClick={async () => {
              try {
                await accountRequest("report", user, {
                  id: item.study.id,
                  reason,
                });
                set("Report sent.");
              } catch (e) {
                set((e as Error).message);
              }
            }}
          >
            Send report
          </button>
          <p role="status">{status}</p>
        </>
      )}
    </details>
  );
}
