import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  CircleAlert,
  Globe2,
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
  repoIssues,
  searchLibrary,
  type Listing,
} from "../lib/public-library";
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
    more: boolean;
    error: string;
    page: number;
  }>({ rows: [], more: false, error: "", page: 0 });
  const [request, requestPage] = useState({ page: 1 });
  const [loading, busy] = useState(true);
  const [saved, save] = useState(savedIds);
  const [storageError, warn] = useState(false);
  const [direct, resolve] = useState<{
    id: string;
    entry?: Listing;
    error?: boolean;
  }>();
  const rows = useMemo(() => libraryWithSeed(feed.rows), [feed.rows]);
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
      .then(({ rows, more }) => {
        if (stale) return;
        setFeed((previous) => ({
          rows: request.page === 1 ? rows : [...previous.rows, ...rows],
          more,
          error: "",
          page: request.page,
        }));
      })
      .catch((error) => {
        if (!stale)
          setFeed((old) => ({
            ...old,
            error: /^(403|429)$/.test(error.message)
              ? "GitHub’s public request limit was reached. Try again later."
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
      </div>
      {item.study.id !== "chinatown" && (
        <p>
          Community study by @{item.author}. Check the sources before relying on
          its claims. Fork to edit or annotate a personal copy.
        </p>
      )}
      {children.length > 0 && (
        <details>
          <summary>
            {children.length} public {children.length === 1 ? "fork" : "forks"}
          </summary>
          {children.map((child) => (
            <a key={child.number} href={routeFor(child.study)}>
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
function Card({
  item,
  catalog,
  clone,
  filter,
  by,
  updated,
}: {
  item: Listing;
  catalog: Catalog;
  clone: (study: Study) => void;
  filter: (topic: string) => void;
  by: (author: string) => void;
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
          {number ? (
            <button onClick={() => by(author)}>@{author}</button>
          ) : (
            <span>Mandate Civic</span>
          )}
          {number > 0 && (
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
}: {
  catalog: Catalog;
  clone: (study: Study) => void;
  popup: (s: string) => void;
  local: ReactNode;
  personal: number;
  unavailable?: string;
  visible: boolean;
}) {
  const [section, choose] = useState("public");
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
      <div className="mc-tabs">
        {(
          [
            ["public", "Public library", Globe2, catalog.rows.length],
            ["saved", "Saved", Bookmark, catalog.saved.length],
            ["mine", "My studies", Library, personal],
          ] as const
        ).map(([id, label, Icon, num]) => (
          <button
            key={id}
            aria-pressed={section === id}
            onClick={() => {
              choose(id);
              reset();
            }}
          >
            <Icon />
            {label}
            <span>{num}</span>
          </button>
        ))}
      </div>
      {mine ? (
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
                by={(name) => {
                  filter("");
                  search("@" + name);
                }}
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
              <button
                className="ms-btn"
                onClick={() => {
                  reset();
                  choose("public");
                }}
              >
                Browse all studies
              </button>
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
                Start a study in your browser. Publishing takes a free GitHub
                account.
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
              Reading and forking are open to everyone. The library reads
              published studies from{" "}
              <a href={repoIssues} target="_blank" rel="noreferrer">
                GitHub Issues
              </a>
              . Search and filters run in your browser. Authors can edit a post
              on GitHub or close it to withdraw the listing. Earlier versions
              and copies may remain public.
            </p>
            <p>
              Community studies are unreviewed. Check the source links. Use the
              discussion on each post to suggest a correction or GitHub’s report
              menu to flag abuse.
            </p>
          </details>
        </>
      )}
    </>
  );
}
