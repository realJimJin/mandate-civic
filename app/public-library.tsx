import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  CircleAlert,
  Globe2,
  Users,
  Library,
  MessageSquare,
  GitFork,
  RefreshCw,
  Search,
  X,
  ExternalLink,
  ChevronRight,
  Plus,
  Upload,
  Send,
} from "lucide-react";
import { chinatown, routeFor, type Study } from "../lib/studies";
import {
  libraryWithSeed,
  loadPublic,
  loadOne,
  publicId,
  profileRoute,
  handle,
  repoIssues,
  searchLibrary,
  type Listing,
} from "../lib/public-library";
import { Report } from "./mandate-account";
import { Gate } from "./study-board";

const favoritesKey = "mandate-civic.public-bookmarks.v1";
function savedIds(): string[] {
  try {
    const arr = JSON.parse(localStorage.getItem(favoritesKey) || "[]");
    return Array.isArray(arr)
      ? arr.filter(
          (id) =>
            typeof id === "string" && (id === "chinatown" || publicId.test(id)),
        )
      : [];
  } catch {
    return [];
  }
}
export function usePublicLibrary(id: string | undefined) {
  const [feed, setFeed] = useState<{
    rows: Listing[];
    original?: Listing | null;
    more: boolean;
    error: string;
    page: number;
  }>({ rows: [], more: false, error: "", page: 0 });
  const [request, requestPage] = useState({ page: 1 });
  const [loading, busy] = useState(true);
  const [version, changed] = useState(0);
  const [saved, save] = useState(savedIds);
  const [storageError, warn] = useState(false);
  const [direct, resolve] = useState<{
    id: string;
    entry?: Listing;
    error?: boolean;
  }>();
  const rows = useMemo(() => {
    if (feed.original === null) return feed.rows;
    return libraryWithSeed(
      feed.original ? [...feed.rows, feed.original] : feed.rows,
    );
  }, [feed]);
  const found = rows.find(
    (item) =>
      item.study.id === id || (item.number && "p-" + item.number === id),
  );
  const needId = !found && id && publicId.test(id) && !loading ? id : "";
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 14000);
    let stale = false;
    loadPublic(request.page, controller.signal)
      .then(({ rows, more, original }) => {
        if (stale) return;
        setFeed((previous) => ({
          rows: request.page === 1 ? rows : [...previous.rows, ...rows],
          more,
          original,
          error: "",
          page: request.page,
        }));
      })
      .catch((error) => {
        if (!stale)
          setFeed((old) => ({
            ...old,
            error: /^(403|429)$/.test(error.message)
              ? "The public request limit was reached. Try again later."
              : "Couldn’t update the public library. The built-in study and local drafts are still available.",
          }));
      })
      .finally(() => {
        clearTimeout(timeout);
        if (!stale) busy(false);
      });
    return () => {
      stale = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [request]);
  useEffect(() => {
    if (!needId) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 14000);
    let stale = false;
    loadOne(needId, controller.signal)
      .then((entry) => {
        if (!stale) resolve({ id: needId, entry });
      })
      .catch(() => {
        if (!stale) resolve({ id: needId, error: true });
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      stale = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [needId, request]);
  const item =
    found || (needId && direct?.id === needId ? direct.entry : undefined);
  function refresh(page = 1) {
    if (page === 1) changed((v) => v + 1);
    busy(true);
    resolve(undefined);
    requestPage({ page });
  }
  function toggle(id: string) {
    const previous = savedIds();
    const next = previous.includes(id)
      ? previous.filter((v) => v !== id)
      : [...previous, id];
    try {
      localStorage.setItem(favoritesKey, JSON.stringify(next));
      save(next);
      warn(false);
    } catch {
      warn(true);
    }
  }
  return {
    rows,
    item,
    saved,
    toggle,
    storageError,
    version,
    loading,
    more: feed.more,
    error:
      feed.error ||
      (needId && direct?.id === needId && direct.error
        ? "Couldn’t load this public study."
        : ""),
    resolving: loading || !!(needId && direct?.id !== needId),
    refresh,
    older: () => refresh(feed.page + 1),
  };
}
export type Catalog = ReturnType<typeof usePublicLibrary>;

export function BookmarkButton({
  catalog,
  id,
}: {
  catalog: Catalog;
  id: string;
}) {
  const active = catalog.saved.includes(id);
  return (
    <button
      className="mc-bookmark"
      aria-label={active ? "Remove bookmark" : "Bookmark study"}
      title={active ? "Remove bookmark" : "Bookmark study"}
      aria-pressed={active}
      onClick={() => catalog.toggle(id)}
    >
      <Bookmark fill={active ? "currentColor" : "none"} />
    </button>
  );
}

export function parentName(id: string, catalog: Catalog) {
  return (
    catalog.rows.find((row) => row.study.id === id)?.study.title ||
    "Study #" + id.slice(2)
  );
}
export function PublicContext({
  item,
  catalog,
}: {
  item: Listing;
  catalog: Catalog;
}) {
  const children = catalog.rows.filter((v) => v.study.origin === item.study.id);
  return (
    <div className="mc-context">
      <div className="ms-actionline">
        {item.number > 0 && (
          <a
            href={repoIssues + "/" + item.number}
            rel="noreferrer"
            target="_blank"
          >
            <MessageSquare />
            Discuss on GitHub ({item.comments}) <ExternalLink />
          </a>
        )}
        <BookmarkButton catalog={catalog} id={item.study.id} />
        {item.study.id.startsWith("m-") && <Report item={item} />}
      </div>
      {item.study.id !== "chinatown" && (
        <p>
          Check the sources before relying on community claims. Fork to edit or
          annotate a personal copy.
        </p>
      )}
      {children.length > 0 && (
        <details>
          <summary>
            {children.length} public {children.length === 1 ? "fork" : "forks"}
          </summary>
          {children.map((child) => (
            <a key={child.study.id} href={routeFor(child.study)}>
              <GitFork />
              {child.study.title} · @{child.author}
            </a>
          ))}
        </details>
      )}
    </div>
  );
}
function cardDate(date: string) {
  return date
    ? new Date(date).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "";
}
export function Card({
  item,
  catalog,
  clone,
  filter,
  updated,
}: {
  item: Listing;
  catalog: Catalog;
  clone: (study: Study) => void;
  filter: (topic: string) => void;
  updated: boolean;
}) {
  const { study, author, number, topics } = item;
  const featured = study.id === chinatown.id;
  const n = study.chapters.length;
  const sources = new Set(
    study.chapters.flatMap((c) => c.sources.map((s) => s.url)),
  ).size;
  const children = catalog.rows.filter((v) => v.study.origin === study.id);
  return (
    <div className={"mc-card" + (featured ? " mc-feature" : "")}>
      <div className="mc-intro">
        {featured && <Gate />}
        <div className="ms-between">
          <small>
            {featured
              ? "Featured investigation"
              : study.origin
                ? "Community fork"
                : "Community study"}
          </small>
          <BookmarkButton catalog={catalog} id={study.id} />
        </div>
        <h2>
          <a href={routeFor(study)}>{study.title}</a>
        </h2>
        <div className="mc-by">
          <a className="mp-author" href={profileRoute(author)}>
            @{author}
          </a>
          {item.created && (
            <span>
              · {updated ? "Updated " : ""}
              {cardDate(updated ? item.updated : item.created)}
            </span>
          )}
        </div>
        <p>{item.summary}</p>
        <div className="mc-topics">
          {topics.map((topic, i) => (
            <button key={i} onClick={() => filter(topic)}>
              {topic}
            </button>
          ))}
        </div>
        {study.origin && (
          <a className="mc-parent" href={"#studies/" + study.origin}>
            <GitFork />
            Based on {parentName(study.origin, catalog)}
          </a>
        )}
      </div>
      <div className="mc-contents">
        <div className="ms-between">
          <small>
            {n} {n === 1 ? "chapter" : "chapters"} · {sources}{" "}
            {sources === 1 ? "source" : "sources"}
          </small>
          {number > 0 && (
            <a
              className="mc-talk"
              href={repoIssues + "/" + number}
              target="_blank"
              rel="noreferrer"
              title="Discuss on GitHub"
              aria-label={"Discuss on GitHub · " + item.comments + " comments"}
            >
              <MessageSquare />
              {item.comments}
            </a>
          )}
        </div>
        <ol>
          {study.chapters.slice(0, 5).map((c, i) => (
            <li key={c.id}>
              <a href={routeFor(study, c.id)}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {c.title}
                <ChevronRight />
              </a>
            </li>
          ))}
        </ol>
        {n > 5 && (
          <a className="mc-more" href={routeFor(study, study.chapters[5].id)}>
            + {n - 5} more
          </a>
        )}
        <div className="ms-actions">
          <a className="ms-btn solid" href={routeFor(study)}>
            Open study <ArrowRight />
          </a>
          <button className="ms-btn" onClick={() => clone(study)}>
            <GitFork /> Fork study
          </button>
          {!!children.length && (
            <a className="mc-more" href={routeFor(study)}>
              {children.length} {children.length === 1 ? "fork" : "forks"}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

export function Discovery({
  catalog,
  clone,
  popup,
  local,
  personal,
  unavailable,
  visible,
  section,
  following,
}: {
  catalog: Catalog;
  clone: (study: Study) => void;
  popup: (s: string) => void;
  local: ReactNode;
  personal: number;
  unavailable?: string;
  visible: boolean;
  section: string;
  following: ReactNode;
}) {
  const [query, search] = useState(""),
    [topic, filter] = useState(""),
    [order, sort] = useState("newest");
  const bookmarks = section === "saved";
  const mine = section === "mine";
  const topics = useMemo(
    () =>
      Array.from(
        new Map(
          catalog.rows
            .flatMap((row) => row.topics)
            .map((t) => [t.toLowerCase(), t]),
        ).values(),
      ).sort((a, b) => a.localeCompare(b)),
    [catalog.rows],
  );
  const shown = useMemo(
    () =>
      searchLibrary(
        bookmarks
          ? catalog.rows.filter((row) => catalog.saved.includes(row.study.id))
          : catalog.rows,
        query,
        topic,
        order,
      ),
    [bookmarks, catalog.rows, catalog.saved, query, topic, order],
  );
  const reset = () => {
    search("");
    filter("");
  };
  if (!visible) return null;
  return (
    <>
      <div className="ms-title mc-title">
        <div>
          <h1>Mandate Studies</h1>
          <p>Explore a public investigation, fork it or publish your own.</p>
        </div>
        <div className="ms-actions">
          <button className="ms-btn" onClick={() => popup("import")}>
            <Upload />
            Import
          </button>
          <button className="ms-btn" onClick={() => popup("choosePublish")}>
            <Send />
            Publish
          </button>
          <button className="ms-btn solid" onClick={() => popup("new")}>
            <Plus />
            New study
          </button>
        </div>
      </div>
      {unavailable && (
        <div role="status" className="ms-alert">
          {unavailable}
          <a href="#studies">Public library</a>
        </div>
      )}
      <nav className="mc-tabs" aria-label="Study collections">
        {(
          [
            ["public", "Public library", Globe2, catalog.rows.length],
            ["following", "Following", Users, null],
            ["saved", "Saved", Bookmark, catalog.saved.length],
            ["mine", "My studies", Library, personal],
          ] as const
        ).map(([id, label, Icon, num]) => (
          <a
            key={id}
            href={id === "public" ? "#studies" : "#studies/" + id}
            aria-current={section === id ? "page" : undefined}
            onClick={reset}
          >
            <Icon />
            {label}
            {num !== null && <span>{num}</span>}
          </a>
        ))}
      </nav>
      {section === "following" ? (
        following
      ) : mine ? (
        local
      ) : (
        <>
          <div className="mc-bar">
            <label>
              <Search />
              <input
                type="search"
                aria-label="Search public studies"
                placeholder="Search studies, sources or @author"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {query && (
                <button aria-label="Clear search" onClick={() => search("")}>
                  <X />
                </button>
              )}
            </label>
            <select
              aria-label="Filter by topic"
              value={topic}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">All topics</option>
              {topics.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <select
              aria-label="Sort studies"
              value={order}
              onChange={(e) => sort(e.target.value)}
            >
              <option value="newest">Newest first</option>
              <option value="updated">Recently updated</option>
              <option value="title">Title A–Z</option>
            </select>
            <button
              className="ms-btn"
              disabled={catalog.loading}
              onClick={() => catalog.refresh()}
              aria-label="Refresh public library"
              title="Refresh public library"
            >
              <RefreshCw />
            </button>
          </div>
          {query.trim().startsWith("@") &&
            handle.safeParse(query.trim().slice(1)).success && (
              <a
                className="mp-lookup"
                href={profileRoute(query.trim().slice(1))}
              >
                <Users />
                View profile for {query.trim()}
              </a>
            )}
          {catalog.error && (
            <div className="ms-alert" role="status">
              <CircleAlert />
              {catalog.error}
              <button onClick={() => catalog.refresh()}>Retry</button>
            </div>
          )}
          {bookmarks && (
            <p>
              Bookmarks stay in this browser. A withdrawn study may no longer be
              available.
            </p>
          )}
          {(query || topic) && (
            <div className="ms-between mc-results">
              <span aria-live="polite">
                {shown.length} {shown.length === 1 ? "result" : "results"}
              </span>
              <button onClick={reset}>
                Clear filters <X />
              </button>
            </div>
          )}
          <div className="mc-grid">
            {shown.map((row) => (
              <Card
                key={row.study.id}
                item={row}
                catalog={catalog}
                clone={clone}
                filter={filter}
                updated={order === "updated"}
              />
            ))}
          </div>
          {!shown.length && !catalog.loading && (
            <div className="mc-empty">
              <BookOpen />
              <h2>
                {bookmarks && !query && !topic
                  ? "No saved studies yet"
                  : "No matching studies"}
              </h2>
              <p>
                {bookmarks && !query && !topic
                  ? "Use the bookmark on any public study to save it here."
                  : "Try another topic, author or source."}
              </p>
              <a className="ms-btn" href="#studies" onClick={reset}>
                Browse all studies
              </a>
            </div>
          )}
          {catalog.loading && <p role="status">Checking public studies…</p>}
          {catalog.more && (
            <>
              <p>
                Search and fork counts cover loaded studies. Load earlier
                entries to include them.
              </p>
              <button
                className="ms-btn"
                disabled={catalog.loading}
                onClick={catalog.older}
              >
                Load older studies
              </button>
            </>
          )}
          <div className="mc-bottom">
            <div>
              <strong>Have a question about a public record?</strong>
              <p>
                Create a free Mandate account to publish. Reading and forking
                are open to everyone.
              </p>
            </div>
            <button className="ms-btn" onClick={() => popup("new")}>
              <Plus />
              Start a study
            </button>
          </div>
          <details className="mc-about">
            <summary>How the public library works</summary>
            <p>
              Open an author’s username to see their public studies. Follow them
              to see their work in Following. Your list of authors is private.
              Search runs in your browser. Drafts, bookmarks and private notes
              stay on this device. Open your account to see your publications or
              withdraw an edition. Others may have made copies.
            </p>
            <p>
              Community studies are unreviewed. Check the source links and
              report concerns from the study. The Chinatown project also retains
              its original public discussion on GitHub.
            </p>
          </details>
        </>
      )}
    </>
  );
}
