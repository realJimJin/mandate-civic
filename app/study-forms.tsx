import { useState, useRef, useEffect, type ReactNode } from "react";
import {
  Check,
  Copy,
  Download,
  Plus,
  X,
  Trash2,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import {
  type Study,
  fork,
  type Note,
  type Chapter,
  kinds,
  uid,
  chapterSchema,
  noteSchema,
  encodeShare,
  routeFor,
  snapshot,
  serialize,
  maxFile,
  parseStudy,
  decodeShare,
  additions,
} from "../lib/studies";
import { home, publicId } from "../lib/public-library";
import { ResearchNote } from "./study-board";

export function Sheet({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const sheet = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = sheet.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="ms-sheet"
      aria-label={title}
      ref={sheet}
      onCancel={close}
    >
      <div className="ms-between">
        <h2>{title}</h2>
        <button type="button" aria-label="Close study dialog" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function NameForm({
  value,
  action,
  submit,
}: {
  value: string;
  action: string;
  submit: (title: string) => void;
}) {
  const [title, change] = useState(value);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim()) submit(title.trim());
      }}
    >
      <label>
        Study title
        <input
          required
          maxLength={110}
          placeholder="What do you want to investigate?"
          value={title}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      <p>
        Saved on this browser. Use Share to exchange a copy or download a
        backup.
      </p>
      <button className="ms-btn solid" disabled={!title.trim()}>
        {action}
      </button>
    </form>
  );
}
export function ChapterForm({
  initial,
  submit,
  first,
  studyTitle = "",
}: {
  initial?: Chapter;
  submit: (chapter: Chapter, title: string) => void;
  first?: boolean;
  studyTitle?: string;
}) {
  const [sources, set] = useState(initial?.sources || []);
  const [error, err] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const result = chapterSchema.safeParse({
          id: initial?.id || uid(),
          title: data.get("title"),
          body: data.get("body"),
          sources,
        });
        const name = String(data.get("study") || "").trim();
        if (!result.success || (first && !name))
          return err(
            "Enter a title and text. Each source needs a label and a full https:// link without credentials.",
          );
        submit(result.data, name);
      }}
    >
      {first && (
        <label>
          Study title
          <input
            name="study"
            defaultValue={studyTitle}
            required
            maxLength={110}
            placeholder="Your investigation question"
          />
        </label>
      )}
      <label>
        {first ? "First chapter title" : "Chapter title"}
        <input
          name="title"
          required
          maxLength={90}
          defaultValue={initial?.title}
        />
      </label>
      <label>
        Chapter text
        <textarea
          name="body"
          rows={6}
          maxLength={3500}
          defaultValue={initial?.body}
          required
          placeholder="What did you find? What still needs evidence?"
        />
      </label>
      {sources.map((s, i) => (
        <div className="ms-src-edit" key={i}>
          <div className="ms-between">
            <strong>Source {i + 1}</strong>
            <button
              type="button"
              aria-label={"Remove source " + (i + 1)}
              onClick={() => set(sources.filter((_, j) => j !== i))}
            >
              <Trash2 />
            </button>
          </div>
          <label>
            Record name
            <input
              value={s.name}
              maxLength={100}
              required
              onChange={(e) =>
                set(
                  sources.map((s, j) =>
                    j === i ? { ...s, name: e.target.value } : s,
                  ),
                )
              }
            />
          </label>
          <label>
            Source URL
            <input
              type="url"
              required
              maxLength={1200}
              placeholder="https://"
              value={s.url}
              onChange={(e) =>
                set(
                  sources.map((s, j) =>
                    j === i ? { ...s, url: e.target.value } : s,
                  ),
                )
              }
            />
          </label>
        </div>
      ))}
      <button
        className="ms-btn"
        type="button"
        disabled={sources.length >= 10}
        onClick={() => set([...sources, { name: "", url: "" }])}
      >
        <Plus />
        Add source
      </button>
      {error && <p role="alert">{error}</p>}
      <button className="ms-btn solid">
        {first ? "Create study" : "Save chapter"}
      </button>
    </form>
  );
}
export function AnnotationForm({
  chapter,
  initial,
  quote,
  submit,
}: {
  chapter: Chapter;
  initial?: Note;
  quote: string;
  submit: (note: Note) => void;
}) {
  const [kind, select] = useState<Note["kind"]>(initial?.kind || "Note");
  const [error, err] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const parsed = noteSchema.safeParse({
          id: uid(),
          chapter: chapter.id,
          kind,
          author: String(f.get("name")).trim() || "Anonymous",
          body: f.get("body"),
          url: String(f.get("url")).trim() || undefined,
          quote: quote || undefined,
        });
        if (!parsed.success)
          return err(
            "Write a note. Source links must start with https:// and contain no credentials.",
          );
        submit(parsed.data);
      }}
    >
      <p>{chapter.title}</p>
      {quote && <blockquote>{quote}</blockquote>}
      <label>
        Annotation type
        <select
          value={kind}
          onChange={(e) => select(e.target.value as Note["kind"])}
        >
          {kinds.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <label>
        {kind}
        <textarea
          name="body"
          required
          rows={4}
          maxLength={1400}
          defaultValue={initial?.body}
          placeholder={
            kind === "Evidence"
              ? "Which record and date? What does it establish?"
              : "Write a chapter annotation…"
          }
        />
      </label>
      <label>
        Source URL{kind !== "Evidence" && " (optional)"}
        <input
          name="url"
          required={kind === "Evidence"}
          type="url"
          defaultValue={initial?.url}
          maxLength={1200}
          placeholder="https://"
        />
      </label>
      <label>
        Display name (optional)
        <input
          name="name"
          maxLength={50}
          defaultValue={initial?.author}
          placeholder="Anonymous"
        />
      </label>
      <p>
        Local until shared. Leave out personal details, addresses and
        information about children.
      </p>
      {error && <p role="alert">{error}</p>}
      <button className="ms-btn solid">Save note</button>
    </form>
  );
}
export function Organize({
  study,
  apply,
}: {
  study: Study;
  apply: (s: Study) => void;
}) {
  const [chapters, set] = useState(study.chapters);
  function shift(i: number, delta: number) {
    const list = chapters.slice();
    list.splice(i + delta, 0, ...list.splice(i, 1));
    set(list);
  }
  const removed = study.notes.filter(
    (n) => !chapters.some((c) => c.id === n.chapter),
  ).length;
  return (
    <>
      <p>Change the chapter order or remove chapters from this copy.</p>
      {chapters.map((c, i) => (
        <div key={c.id} className="ms-sort">
          <strong>{c.title}</strong>
          <button
            disabled={!i}
            aria-label={"Move " + c.title + " up"}
            onClick={() => shift(i, -1)}
          >
            <ArrowUp />
          </button>
          <button
            disabled={i === chapters.length - 1}
            aria-label={"Move " + c.title + " down"}
            onClick={() => shift(i, 1)}
          >
            <ArrowDown />
          </button>
          <button
            disabled={chapters.length === 1}
            aria-label={"Remove " + c.title}
            onClick={() => set(chapters.filter((v) => v !== c))}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      {chapters.length < study.chapters.length && (
        <p role="alert">
          Saving removes {study.chapters.length - chapters.length} chapter(s)
          and {removed} attached note(s) from this copy.
        </p>
      )}
      <button
        className="ms-btn solid"
        onClick={() =>
          apply({
            ...study,
            chapters,
            notes: study.notes.filter((n) =>
              chapters.some((c) => c.id === n.chapter),
            ),
          })
        }
      >
        Save changes
      </button>
    </>
  );
}
function download(study: Study) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(
    new Blob([serialize(study)], { type: "application/json" }),
  );
  link.href = url;
  link.download = "mandate-" + study.id + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function SharePanel({
  study,
  chapter,
}: {
  study: Study;
  chapter: Chapter;
}) {
  const [selected, change] = useState<string[]>([]),
    [notice, notify] = useState("");
  const shared = snapshot(study, selected);
  const choose = (ids: string[]) => {
    change(ids);
    notify("");
  };
  const published = publicId.test(study.id);
  const canonical =
    published || (study.id === "chinatown" && !shared.notes.length);
  const code = canonical ? "" : encodeShare(shared);
  const fragment = canonical
    ? routeFor(study, chapter.id)
    : "#studies/shared/" + chapter.id + "/" + code;
  const url =
    canonical || window.location.protocol === "file:"
      ? home
      : window.location.href.split("#")[0];
  const shareLink = url + fragment;
  const input = useRef<HTMLTextAreaElement>(null);
  return (
    <>
      <p>
        <strong>{chapter.title}</strong> ·{" "}
        {canonical
          ? "This link opens the public chapter."
          : "This snapshot includes the entire study and the notes you select. Anyone with the link or file can read it. Changes do not sync automatically."}
      </p>
      {study.notes.length > 0 && (
        <label className="ms-check">
          <input
            type="checkbox"
            checked={selected.length === study.notes.length}
            onChange={(e) =>
              choose(e.target.checked ? study.notes.map((n) => n.id) : [])
            }
          />
          {study.notes.length === 1
            ? "Include 1 note and its display name"
            : `Include all ${study.notes.length} study notes and display names`}
        </label>
      )}
      {study.notes.length > 1 && (
        <details className="ms-choose">
          <summary>
            Choose individual notes · {selected.length} selected
          </summary>
          {study.notes.map((n) => (
            <div className="ms-review" key={n.id}>
              <label className="ms-check">
                <input
                  type="checkbox"
                  checked={selected.includes(n.id)}
                  onChange={(e) =>
                    choose(
                      e.target.checked
                        ? [...selected, n.id]
                        : selected.filter((id) => id !== n.id),
                    )
                  }
                />
                {study.chapters.find((c) => c.id === n.chapter)?.title}
              </label>
              <ResearchNote note={n} />
            </div>
          ))}
        </details>
      )}
      {canonical || code ? (
        <>
          <label>
            Chapter link
            <textarea
              rows={2}
              readOnly
              value={shareLink}
              ref={input}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <button
            className="ms-btn solid"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(shareLink);
                notify("Copied");
              } catch {
                input.current?.focus();
                input.current?.select();
                notify("Select and copy the link above.");
              }
            }}
          >
            {notice === "Copied" ? <Check /> : <Copy />}
            {notice === "Copied" ? "Copied" : "Copy link"}
          </button>
          <span role="status">{notice !== "Copied" && notice}</span>
        </>
      ) : (
        <p>This study exceeds the link limit. Share the JSON file instead.</p>
      )}
      <button
        className="ms-btn"
        onClick={() =>
          download(published ? fork(shared, shared.title) : shared)
        }
      >
        <Download />
        Download study JSON
      </button>
      <hr />
      {published ? (
        <p>
          Share this public link to the current chapter. Downloading saves an
          independent copy with a link back to the original.
        </p>
      ) : (
        <>
          <h3>Work with a contributor</h3>
          <p>
            Send the link or file. Your collaborator can add notes and share a
            new copy with notes included. Open that copy to review individual
            additions. Long links may be cut off in messaging apps.
          </p>
          <p>
            Snapshots are readable by anyone who gets a copy. Share only public
            information.
          </p>
        </>
      )}
    </>
  );
}
export function ImportPanel({ open }: { open: (s: Study) => void }) {
  const [error, err] = useState(""),
    [value, set] = useState("");
  return (
    <>
      <p>
        Open a Mandate study for review. Nothing is saved until you choose what
        to keep.
      </p>
      <label>
        Study JSON file
        <input
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              if (file.size > maxFile) throw Error();
              open(parseStudy(await file.text()));
            } catch {
              err(
                "Invalid study. Choose a valid Mandate JSON file up to 750 KB.",
              );
            }
          }}
        />
      </label>
      <label>
        Or paste a snapshot link
        <textarea
          rows={3}
          value={value}
          onChange={(e) => set(e.target.value)}
          placeholder="https://…/#studies/shared/…"
        />
      </label>
      <button
        disabled={!value.trim()}
        className="ms-btn solid"
        onClick={() => {
          try {
            const parts = value.trim().split("#studies/shared/");
            if (parts.length !== 2) throw Error();
            open(decodeShare(parts[1].split("/")[1]));
          } catch {
            err(
              "Use a complete shared snapshot link. Public chapter links can be opened directly in your browser.",
            );
          }
        }}
      >
        Review snapshot
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
export function Review({
  incoming,
  target,
  commit,
}: {
  incoming: Study;
  target?: Study;
  commit: (s: Study, openId?: string) => void;
}) {
  const candidates = target ? additions(target, incoming) : incoming.notes;
  const [ids, update] = useState<string[]>([]);
  const chosen = candidates.filter((n) => ids.includes(n.id));
  const destination = target || { ...incoming, notes: [] };
  return (
    <>
      <h3>{incoming.title}</h3>
      <p>
        {target
          ? "Only new notes on matching chapters can be merged. Your chapter text and existing notes stay unchanged."
          : "Keep an editable copy with the chapters and sources below."}{" "}
        Anyone can supply a display name or URL. Check each source.
      </p>
      <details>
        <summary>
          Inspect {incoming.chapters.length}{" "}
          {incoming.chapters.length === 1 ? "chapter" : "chapters"}
        </summary>
        {incoming.chapters.map((c) => (
          <div key={c.id} className="ms-review">
            <strong>{c.title}</strong>
            <p>{c.body}</p>
            {c.sources.map((s, i) => (
              <p key={i}>
                <a href={s.url} target="_blank" rel="noreferrer">
                  {s.name} · {new URL(s.url).hostname} ↗
                </a>
              </p>
            ))}
          </div>
        ))}
      </details>
      <p>
        {candidates.length} new{" "}
        {candidates.length === 1 ? "annotation" : "annotations"} available ·{" "}
        {ids.length} selected
      </p>
      {candidates.map((n) => (
        <div className="ms-review" key={n.id}>
          <label className="ms-check">
            <input
              type="checkbox"
              checked={ids.includes(n.id)}
              onChange={(e) =>
                update(
                  e.target.checked
                    ? [...ids, n.id]
                    : ids.filter((id) => id !== n.id),
                )
              }
            />
            {incoming.chapters.find((c) => c.id === n.chapter)?.title}
          </label>
          <ResearchNote note={n} />
        </div>
      ))}
      <button
        className="ms-btn solid"
        disabled={!!target && !ids.length}
        onClick={() =>
          commit(
            { ...destination, notes: [...destination.notes, ...chosen] },
            chosen[0]?.chapter,
          )
        }
      >
        {target ? "Accept selected notes" : "Save to library"}
      </button>
    </>
  );
}
