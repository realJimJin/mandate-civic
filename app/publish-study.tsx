import { useState } from "react";
import { Check, ChevronRight, Plus, Send } from "lucide-react";
import {
  accountRequest,
  canWrite,
  home,
  listing,
  prepare,
  topicsFrom,
  type Listing,
} from "../lib/public-library";
import { encodeShare, snapshot, routeFor, type Study } from "../lib/studies";
import type { Catalog } from "./public-library";
import { Authenticate, useAccount } from "./mandate-account";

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
        Readers can discover and fork a published study. Sign in to Mandate to
        publish your edition.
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
  const user = useAccount();
  const [summary, describe] = useState(
    study.chapters[0].body.replace(/\s+/g, " ").slice(0, 240),
  );
  const [topics, tag] = useState("");
  const [consent, agree] = useState(false);
  const [busy, wait] = useState(false);
  const [error, problem] = useState("");
  const [result, finish] = useState<Listing>();
  const draft = prepare(study, summary, topicsFrom(topics));
  function reset() {
    agree(false);
    problem("");
  }
  const sources = new Set(
    study.chapters.flatMap((c) => c.sources.map((s) => s.url)),
  ).size;
  if (!canWrite()) {
    const code = encodeShare(snapshot(study));
    return (
      <>
        <h3>{study.title}</h3>
        <p>
          Publish from the Mandate app. Your original draft and private notes
          stay here.
        </p>
        {code ? (
          <>
            <p>
              This link carries your chapters and sources to a review screen and
              can remain in browser history. You choose whether to publish.
            </p>
            <a
              className="ms-btn solid"
              rel="noreferrer"
              target="_blank"
              href={home + "#studies/submit/" + code}
            >
              Continue on Mandate
            </a>
          </>
        ) : (
          <>
            <p>
              For this longer study, choose Share and download the JSON without
              notes. Import that file on Mandate to publish.
            </p>
            <a
              className="ms-btn solid"
              href={home + "#studies"}
              target="_blank"
              rel="noreferrer"
            >
              Open Mandate
            </a>
          </>
        )}
      </>
    );
  }
  if (!user)
    return (
      <>
        <h3>{study.title}</h3>
        <p>
          Sign in or create a free Mandate account to review and publish this
          study. Your draft stays private until you publish.
        </p>
        <Authenticate done={() => {}} />
      </>
    );
  if (result)
    return (
      <div className="mc-confirm" role="status">
        <strong>
          <Check />
          Published as @{result.author}
        </strong>
        <p>
          {result.study.title} is now public. You can withdraw it from your
          account.
        </p>
        <a className="ms-btn solid" href={routeFor(result.study)}>
          View public study
        </a>
        <label>
          Public link
          <input
            readOnly
            value={home + routeFor(result.study)}
            onFocus={(e) => e.target.select()}
          />
        </label>
      </div>
    );
  return (
    <>
      <h3>{study.title}</h3>
      <p>
        Publishing as <strong>@{user.username}</strong>
      </p>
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
        Anyone can read and fork your title, summary, topics, chapters and
        sources. Your username and any parent study link will appear with this
        edition. Remove private details and sensitive links.
      </p>
      <label className="ms-check">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => agree(e.target.checked)}
        />
        I have permission to publish this material and let others fork it.
      </label>
      {draft.error && <p role="status">{draft.error}</p>}
      {error && <p role="alert">{error}</p>}
      <button
        className="ms-btn solid"
        disabled={busy || !consent || !draft.data}
        onClick={async () => {
          if (!draft.data || !consent || busy) return;
          wait(true);
          problem("");
          try {
            const publication = listing(
              await accountRequest("publish", user, {
                edition: draft.data,
                consent: true,
              }),
            );
            finish(publication);
            catalog.refresh();
          } catch (e) {
            problem((e as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        <Send />
        {busy ? "Publishing…" : "Publish study"}
      </button>
    </>
  );
}
