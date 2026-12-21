import { useEffect, useState, useSyncExternalStore } from "react";
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Flag,
  KeyRound,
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
  newKey,
  type Account,
  type Listing,
} from "../lib/public-library";
import { routeFor } from "../lib/studies";
import type { Catalog } from "./public-library";

// Keep the sign-in key in this tab's memory only. Never include it in URLs,
// local drafts, browser storage, share snapshots or the published record.
let active: Account | null = null;
const readers = new Set<() => void>();
function subscribe(cb: () => void) {
  readers.add(cb);
  return () => {
    readers.delete(cb);
  };
}
function setUser(value: Account | null) {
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
          <button className="ma-username" onClick={() => popup("account")}>
            @{user.username}
          </button>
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
export function Authenticate({
  register = false,
  done,
}: {
  register?: boolean;
  done: () => void;
}) {
  const [create, mode] = useState(register);
  const [name, setName] = useState("");
  const [secret] = useState(newKey);
  const [entered, type] = useState("");
  const [saved, confirm] = useState(false),
    [reveal, show] = useState(false),
    [copied, copy] = useState(false);
  const [problem, error] = useState(""),
    [busy, setBusy] = useState(false);
  if (!canWrite())
    return (
      <a href={home + "#studies/signin"} className="ms-btn solid">
        Open Mandate to sign in
      </a>
    );
  const valid = handle.safeParse(name.trim()).success;
  return (
    <div className="ma-auth">
      <div className="ma-switch">
        {[false, true].map((val) => (
          <button
            key={String(val)}
            aria-pressed={val === create}
            disabled={busy}
            onClick={() => {
              mode(val);
              show(false);
              error("");
              type("");
            }}
          >
            {val ? "Create account" : "Sign in"}
          </button>
        ))}
      </div>
      <p>
        {create
          ? "Choose a public username. Mandate generates a private sign-in key for you. No email is required."
          : "Use the username and private key you saved when you joined. You’ll stay signed in until you sign out, reload or leave this page."}
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !valid || (create && !saved)) return;
          error("");
          setBusy(true);
          try {
            const key = create ? secret : entered.trim();
            const data = await accountRequest(create ? "register" : "login", {
              username: name.trim(),
              key,
            });
            setUser({ username: data.username, key });
            done();
          } catch (e) {
            error((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Username
          <input
            placeholder="Your public name"
            autoCapitalize="none"
            spellCheck={false}
            autoComplete="username"
            maxLength={24}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            disabled={busy}
          />
        </label>
        {create && (
          <p>
            Use 3–24 letters, numbers or underscores, starting with an English
            letter.
          </p>
        )}
        <label>
          {create ? "Your private sign-in key" : "Sign-in key"}
          <input
            aria-label="Sign-in key"
            type={reveal ? "text" : "password"}
            value={create ? secret : entered}
            onChange={(e) => type(e.target.value)}
            autoComplete={create ? "new-password" : "current-password"}
            readOnly={create}
            spellCheck={false}
            autoCapitalize="none"
            required
            disabled={busy}
          />
        </label>
        <div className="ma-tools">
          <button type="button" onClick={() => show(!reveal)}>
            {reveal ? <EyeOff /> : <Eye />}
            {reveal ? "Hide key" : "Show key"}
          </button>
          {create && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(secret);
                  copy(true);
                } catch {
                  show(true);
                  error("Select and copy your key above.");
                }
              }}
            >
              {copied ? <Check /> : <Copy />}
              {copied ? "Copied" : "Copy key"}
            </button>
          )}
        </div>
        {create && (
          <>
            <p className="ma-tip">
              <KeyRound />
              Save your username and key in a password manager. Anyone with both
              can publish as you. There is no email reset if you lose the key.
            </p>
            <label className="ms-check">
              <input
                type="checkbox"
                checked={saved}
                onChange={(e) => confirm(e.target.checked)}
                disabled={busy}
              />
              I saved my private key.
            </label>
          </>
        )}
        {problem && <p role="alert">{problem}</p>}
        <button
          className="ms-btn solid"
          disabled={busy || !valid || (create ? !saved : !entered.trim())}
        >
          {busy
            ? "Please wait…"
            : create
              ? "Create Mandate account"
              : "Sign in to Mandate"}
        </button>
      </form>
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
      <h3>@{user.username}</h3>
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
