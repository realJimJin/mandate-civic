import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  Plus,
  RefreshCw,
} from "lucide-react";
import {
  featured,
  prepare,
  repoIssues,
  topicsFrom,
} from "../lib/public-library";
import { routeFor, type Study } from "../lib/studies";
import type { Catalog } from "./public-library";

export function PickDraft({
  drafts,
  pick,
  start,
}: {
  drafts: Study[];
  pick: (s: Study) => void;
  start: () => void;
}) {
  return (
    <>
      <p>
        {drafts.length
          ? "Choose a draft to review before publishing."
          : "You don’t have a local draft yet. Create a study or fork a public one, then choose Publish in the editor."}
      </p>
      {drafts.map((study) => (
        <button key={study.id} className="mc-pick" onClick={() => pick(study)}>
          {study.title}
          <ChevronRight />
        </button>
      ))}
      <button className="ms-btn solid" onClick={start}>
        <Plus /> New study
      </button>
      <p>
        Readers can discover and fork a published study. A free GitHub account
        is required for the final step.
      </p>
    </>
  );
}
export function Publish({
  study,
  catalog,
}: {
  study: Study;
  catalog: Catalog;
}) {
  const seed = study.id === "chinatown";
  const [summary, describe] = useState(
    seed
      ? featured.summary
      : study.chapters[0].body.replace(/\s+/g, " ").slice(0, 240),
  );
  const [topics, tag] = useState(seed ? featured.topics.join(", ") : "");
  const [consent, agree] = useState(false);
  const [copied, copy] = useState(false);
  const [attempt, begin] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const draft = prepare(study, summary, topicsFrom(topics));
  const existing =
    draft.data &&
    catalog.rows.find(
      (row) =>
        row.number &&
        row.study.title === study.title &&
        row.summary === draft.data.summary &&
        JSON.stringify(row.topics) === JSON.stringify(draft.data.topics) &&
        row.study.origin === study.origin &&
        JSON.stringify(row.study.chapters) === JSON.stringify(study.chapters),
    );
  const { refresh } = catalog;
  useEffect(() => {
    if (!attempt || existing) return;
    const check = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [attempt, existing, refresh]);
  function reset() {
    agree(false);
    copy(false);
    begin(false);
  }
  const sources = new Set(
    study.chapters.flatMap((c) => c.sources.map((s) => s.url)),
  ).size;
  return (
    <>
      <h3>{study.title}</h3>
      {existing ? (
        <div className="mc-confirm" role="status">
          <strong>
            <Check />
            Matching publication found
          </strong>
          <p>
            @{existing.author} published this edition. To update your post or
            withdraw it, edit or close the issue on GitHub.
          </p>
          <a className="ms-btn solid" href={routeFor(existing.study)}>
            Open public study
          </a>
          <a
            href={repoIssues + "/" + existing.number}
            target="_blank"
            rel="noreferrer"
          >
            View GitHub post #{existing.number} ↗
          </a>
        </div>
      ) : (
        <>
          <p>
            {study.chapters.length}{" "}
            {study.chapters.length === 1 ? "chapter" : "chapters"} · {sources}{" "}
            {sources === 1 ? "source" : "sources"} · All private notes excluded
          </p>
          <label>
            Public summary
            <textarea
              rows={3}
              maxLength={240}
              value={summary}
              onChange={(e) => {
                describe(e.target.value.replace(/[\r\n]/g, " "));
                reset();
              }}
            />
          </label>
          <label>
            Topics (1–3, comma separated)
            <input
              maxLength={100}
              placeholder="Public spending, Education, Boston"
              value={topics}
              onChange={(e) => {
                tag(e.target.value);
                reset();
              }}
            />
          </label>
          <details className="mc-inspect">
            <summary>Review all chapters and source links</summary>
            {study.chapters.map((c, i) => (
              <div className="ms-review" key={c.id}>
                <strong>
                  {i + 1}. {c.title}
                </strong>
                <p>{c.body}</p>
                {c.sources.map((s, k) => (
                  <p key={k}>
                    {s.name} · {s.url}
                  </p>
                ))}
              </div>
            ))}
          </details>
          {!sources && (
            <p>
              There are no source links in this study. Consider adding a public
              record so readers can verify your claims.
            </p>
          )}
          <p>
            Your title, summary, topics, chapters, sources and any parent study
            link will be public under your GitHub username. Anyone can read and
            fork them. Avoid personal information and private links. Continuing
            sends the draft to GitHub and can put its contents in browser
            history.
          </p>
          <label className="ms-check">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => agree(e.target.checked)}
            />
            I have permission to share this material publicly and let others
            fork it.
          </label>
          {draft.error && <p role="status">{draft.error}</p>}
          {draft.body && (
            <details className="mc-inspect" open={draft.paste || undefined}>
              <summary>
                {draft.paste
                  ? "Copy this longer study for GitHub"
                  : "View or copy the GitHub post"}
              </summary>
              <textarea
                ref={field}
                aria-label="Public post"
                rows={4}
                readOnly
                value={draft.body}
                onFocus={(e) => e.target.select()}
              />
              <button
                className="ms-btn"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(draft.body);
                    copy(true);
                  } catch {
                    field.current?.focus();
                    field.current?.select();
                  }
                }}
              >
                <Copy />
                {copied ? "Copied" : "Copy post"}
              </button>
            </details>
          )}
          <p>
            {draft.paste
              ? "Paste the copied post into the description on GitHub. "
              : "On GitHub, check that the description is filled in. "}
            Choose Create to publish, then return here to find your study.
            Closing an issue removes its listing. Copies and history can remain
            public.
          </p>
          {draft.url && consent ? (
            <a
              className="ms-btn solid"
              target="_blank"
              rel="noreferrer"
              href={draft.url}
              onClick={() => begin(true)}
            >
              Continue to GitHub <ExternalLink />
            </a>
          ) : (
            <button className="ms-btn solid" disabled>
              Continue to GitHub <ExternalLink />
            </button>
          )}
          {attempt && (
            <div role="status">
              <p>
                {catalog.loading
                  ? "Looking for your study…"
                  : catalog.error ||
                    "No matching publication yet. After you create the issue, it may take a moment to appear."}
              </p>
              <button
                className="ms-btn"
                disabled={catalog.loading}
                onClick={() => refresh()}
              >
                <RefreshCw />
                Check publication
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
