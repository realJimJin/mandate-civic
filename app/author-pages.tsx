import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  BookOpen,
  Users,
  UserRoundPlus,
  UserRoundMinus,
  RefreshCw,
  LockKeyhole,
  X,
} from "lucide-react";
import {
  canWrite,
  accountRequest,
  featured,
  home,
  loadFollowing,
  loadProfile,
  profileRoute,
  relationship,
  type Account,
  type Listing,
} from "../lib/public-library";
import type { Study } from "../lib/studies";
import { Card, type Catalog } from "./public-library";
import { useAccount } from "./mandate-account";

type Props = {
  catalog: Catalog;
  clone: (s: Study) => void;
  popup: (s: string) => void;
};
type Profile = NonNullable<Awaited<ReturnType<typeof loadProfile>>>;
type Feed = Awaited<ReturnType<typeof loadFollowing>>;

function Initial({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="mp-avatar">
      {name === featured.author ? "JJ" : name[0].toUpperCase()}
    </span>
  );
}

function CopyLink({ name }: { name: string }) {
  const [status, set] = useState<"ready" | "copied" | "manual">("ready");
  const href = home + profileRoute(name);
  useEffect(() => {
    if (status === "copied") {
      const timer = setTimeout(() => set("ready"), 2600);
      return () => clearTimeout(timer);
    }
  }, [status]);
  return (
    <>
      <button
        className="ms-btn"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(href);
            set("copied");
          } catch {
            set("manual");
          }
        }}
      >
        {status === "copied" ? <Check /> : <Copy />}
        <span aria-live="polite">
          {status === "copied" ? "Copied" : "Copy link"}
        </span>
      </button>
      {status === "manual" && (
        <input
          aria-label="Profile link"
          readOnly
          value={href}
          onFocus={(e) => e.target.select()}
        />
      )}
    </>
  );
}

function FollowButton({
  account,
  name,
  update,
}: {
  account: Account;
  name: string;
  update: (count: number) => void;
}) {
  const [state, show] = useState<boolean>();
  const [busy, wait] = useState(false);
  const [error, problem] = useState("");
  const [retry, again] = useState(0);
  useEffect(() => {
    let stale = false;
    relationship(account, name)
      .then((result) => {
        if (!stale) show(result.following);
      })
      .catch((e) => {
        if (!stale) problem(e.message);
      });
    return () => {
      stale = true;
    };
  }, [account, name, retry]);
  async function toggle() {
    if (state === undefined || busy) return;
    wait(true);
    problem("");
    try {
      const change = await relationship(
        account,
        name,
        state ? "unfollow" : "follow",
      );
      show(change.following);
      update(change.followers);
    } catch (e) {
      problem((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      {state === undefined && error ? (
        <button
          className="ms-btn"
          onClick={() => {
            problem("");
            again((v) => v + 1);
          }}
        >
          Retry
        </button>
      ) : (
        <button
          className={"ms-btn" + (state === false ? " solid" : "")}
          disabled={busy || state === undefined}
          onClick={toggle}
        >
          {state ? <UserRoundMinus /> : <UserRoundPlus />}
          {busy
            ? "Saving…"
            : state === undefined
              ? "Checking…"
              : state
                ? "Unfollow"
                : "Follow"}
        </button>
      )}
      {error && <span role="alert">{error}</span>}
    </>
  );
}

function StudyList({
  rows,
  catalog,
  clone,
  empty,
  next,
  older,
  loading,
  message,
  retry,
}: {
  rows: Listing[];
  catalog: Catalog;
  clone: Props["clone"];
  empty: ReactNode;
  next: number | null;
  older: () => void;
  loading: boolean;
  message: string;
  retry: () => void;
}) {
  const [topic, filter] = useState("");
  const shown = topic ? rows.filter((row) => row.topics.includes(topic)) : rows;
  return (
    <>
      {topic && (
        <button className="ms-btn mp-filter" onClick={() => filter("")}>
          {topic}
          <X aria-label="Clear topic" />
        </button>
      )}
      {shown.length > 0 ? (
        <div className="mc-grid">
          {shown.map((row) => (
            <Card
              key={row.study.id}
              item={row}
              catalog={catalog}
              clone={clone}
              filter={filter}
              updated={false}
            />
          ))}
        </div>
      ) : (
        !loading &&
        !message && (
          <div className="mc-empty">
            <BookOpen />
            {topic ? <p>No matches for this topic.</p> : empty}
          </div>
        )
      )}
      {message && (
        <div role="alert" className="ms-alert">
          {message}
          <button onClick={retry}>Retry</button>
        </div>
      )}
      {loading ? (
        <p role="status">Loading studies…</p>
      ) : next && !message ? (
        <button className="ms-btn" onClick={older}>
          Load older studies
        </button>
      ) : null}
    </>
  );
}

export function AuthorProfile({
  username,
  catalog,
  clone,
  popup,
}: Props & { username: string }) {
  const me = useAccount();
  const [profile, set] = useState<Profile | null>();
  const [editing, editBio] = useState(false);
  const [error, problem] = useState("");
  const [request, load] = useState<{ before?: number }>({});
  const [busy, wait] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    let stale = false;
    const timer = setTimeout(() => controller.abort(), 15000);
    loadProfile(username, request.before, controller.signal)
      .then((page) => {
        if (stale) return;
        set((old) =>
          page && request.before && old
            ? { ...page, rows: [...old.rows, ...page.rows] }
            : page,
        );
        problem("");
      })
      .catch(() => {
        if (!stale)
          problem(
            "Couldn’t load this profile. Check your connection and try again.",
          );
      })
      .finally(() => {
        clearTimeout(timer);
        if (!stale) wait(false);
      });
    return () => {
      stale = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [username, request]);
  const back = (
    <a className="ms-back" href="#studies">
      <ArrowLeft />
      Study library
    </a>
  );
  function requestPage(before?: number) {
    wait(true);
    problem("");
    load({ before });
  }
  if (!profile)
    return (
      <>
        {back}
        {error ? (
          <div className="ms-alert" role="alert">
            {error}
            <button onClick={() => requestPage()}>Retry</button>
          </div>
        ) : profile === null ? (
          <div className="mc-empty">
            <h1>Profile unavailable</h1>
            <p>Check the username or return to the study library.</p>
          </div>
        ) : (
          <p role="status">Loading profile…</p>
        )}
      </>
    );
  const name = profile.username;
  const mine = me?.username.toLowerCase() === name.toLowerCase();
  return (
    <section className="mp-profile">
      {back}
      <header className="mp-head">
        <Initial name={name} />
        <div className="mp-identity">
          <h1>@{name}</h1>
          {name === featured.author && <p>Founder of Mandate Civic</p>}
          {profile.bio && <p className="mp-bio">{profile.bio}</p>}
          <div className="mp-counts" aria-live="polite">
            <span>
              <b>{profile.published}</b>{" "}
              {profile.published === 1 ? "study" : "studies"}
            </span>
            <span>
              <b>{profile.followers}</b>{" "}
              {profile.followers === 1 ? "follower" : "followers"}
            </span>
          </div>
        </div>
        <div className="mp-controls">
          {mine ? (
            <button className="ms-btn solid" onClick={() => popup("account")}>
              Manage studies
            </button>
          ) : me ? (
            <FollowButton
              key={me.username}
              account={me}
              name={name}
              update={(n) => set((p) => (p ? { ...p, followers: n } : p))}
            />
          ) : canWrite() ? (
            <button className="ms-btn solid" onClick={() => popup("signin")}>
              <UserRoundPlus />
              Follow
            </button>
          ) : (
            <a className="ms-btn solid" href={home + profileRoute(name)}>
              <UserRoundPlus />
              Follow on Mandate
            </a>
          )}
          {mine && (
            <button className="ms-btn" onClick={() => editBio(!editing)}>
              Edit profile
            </button>
          )}
          <CopyLink name={name} />
        </div>
      </header>
      {editing && mine && me && (
        <BioEditor
          key={name}
          account={me}
          current={profile.bio || ""}
          done={(bio) => {
            if (bio !== undefined) set({ ...profile, bio });
            editBio(false);
          }}
        />
      )}
      <div className="mp-section">
        <h2>Published studies</h2>
        {me && (
          <a href="#studies/following">
            <Users />
            My feed
          </a>
        )}
      </div>
      <StudyList
        rows={profile.rows}
        catalog={catalog}
        clone={clone}
        empty={
          <>
            <h2>No published studies yet</h2>
            {mine ? (
              <a className="ms-btn" href="#studies/mine">
                Open my studies
              </a>
            ) : (
              <p>Public studies will appear here when @{name} publishes.</p>
            )}
          </>
        }
        next={profile.next}
        older={() => requestPage(profile.next ?? undefined)}
        loading={busy}
        message={error}
        retry={() => requestPage(request.before)}
      />
    </section>
  );
}

export function FollowingPage(props: Props) {
  const user = useAccount();
  if (!user)
    return (
      <div className="mp-gate mc-empty">
        <Users />
        <h2>Follow authors</h2>
        <p>
          Sign in to see new studies from the authors you follow. Only you can
          see your list.
        </p>
        {canWrite() ? (
          <button
            className="ms-btn solid"
            onClick={() => props.popup("signin")}
          >
            Sign in
          </button>
        ) : (
          <a className="ms-btn solid" href={home + "#studies/following"}>
            Open Following on Mandate
          </a>
        )}
      </div>
    );
  return <PrivateFeed key={user.username} {...props} account={user} />;
}
function PrivateFeed({
  account,
  catalog,
  clone,
}: Props & { account: Account }) {
  const [feed, set] = useState<Feed>();
  const [error, problem] = useState("");
  const [request, load] = useState<{ before?: number }>({});
  const [busy, wait] = useState(true);
  useEffect(() => {
    let stale = false;
    loadFollowing(account, request.before)
      .then((page) => {
        if (stale) return;
        set((old) =>
          old && request.before
            ? {
                ...page,
                rows: [...old.rows, ...page.rows].filter((item) =>
                  page.authors.includes(item.author),
                ),
              }
            : page,
        );
      })
      .catch((e) => {
        if (!stale) problem(e.message);
      })
      .finally(() => {
        if (!stale) wait(false);
      });
    return () => {
      stale = true;
    };
  }, [account, request]);
  function refresh(before?: number) {
    wait(true);
    problem("");
    load({ before });
  }
  return (
    <section className="mp-following">
      <div className="mp-section">
        <h2>Authors you follow</h2>
        <button
          className="ms-btn"
          aria-label="Refresh following"
          onClick={() => refresh()}
          disabled={busy}
        >
          <RefreshCw />
        </button>
      </div>
      {feed && feed.authors.length > 0 && (
        <>
          <div className="mp-people">
            {feed.authors.map((name) => (
              <a key={name} href={profileRoute(name)}>
                <Initial name={name} />@{name}
              </a>
            ))}
          </div>
          <p className="mp-private">
            <LockKeyhole />
            Only you can see this list.
          </p>
          <h2>Latest studies</h2>
        </>
      )}
      <StudyList
        rows={feed?.rows ?? []}
        catalog={catalog}
        clone={clone}
        empty={
          feed?.authors.length ? (
            <>
              <h2>No studies yet</h2>
              <p>New publications from these authors will appear here.</p>
            </>
          ) : (
            <>
              <h2>Find your first author</h2>
              <p>
                Open a username on a study and choose Follow. Their public
                studies will appear here.
              </p>
              <a className="ms-btn" href={profileRoute(featured.author)}>
                View @{featured.author}
              </a>
            </>
          )
        }
        next={feed?.next ?? null}
        older={() => refresh(feed?.next ?? undefined)}
        loading={busy}
        message={error}
        retry={() => refresh(request.before)}
      />
    </section>
  );
}

function BioEditor({
  account,
  current,
  done,
}: {
  account: Account;
  current: string;
  done: (bio?: string) => void;
}) {
  const [bio, change] = useState(current),
    [busy, wait] = useState(false),
    [error, problem] = useState("");
  return (
    <form
      className="mp-edit"
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        problem("");
        try {
          const result = await accountRequest("bio", account, { bio });
          done(result.bio);
        } catch (e) {
          problem((e as Error).message);
        } finally {
          wait(false);
        }
      }}
    >
      <label>
        Public bio
        <textarea
          rows={3}
          maxLength={240}
          placeholder="What civic questions do you investigate?"
          value={bio}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      <div className="ma-tools">
        <span>{bio.length} / 240</span>
        <button type="button" onClick={() => done()} disabled={busy}>
          Cancel
        </button>
        <button className="ms-btn solid" disabled={busy}>
          Save profile
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
