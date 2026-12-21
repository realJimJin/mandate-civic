import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Send,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Languages as LanguagesIcon,
  GitFork,
  Library,
  ListOrdered,
  MessageSquare,
  NotebookPen,
  Pencil,
  Plus,
  Share2,
  Trash2,
  Upload,
  ExternalLink,
} from "lucide-react";
import {
  chinatown,
  fork,
  decodeShare,
  parseStudy,
  serialize,
  routeFor,
  uid,
  type Study,
  type Chapter,
  type Note,
} from "../lib/studies";
import { Body, LedgerGraphic, Quiz, ResearchNote } from "./study-board";
import {
  Sheet,
  NameForm,
  ChapterForm,
  AnnotationForm,
  SharePanel,
  Organize,
  ImportPanel,
  Review,
} from "./study-forms";

import {
  Discovery,
  PublicContext,
  parentName,
  usePublicLibrary,
} from "./public-library";
import { PickDraft, Publish } from "./publish-study";
import { AccountBar, AccountPanel, Authenticate } from "./mandate-account";
import { AuthorProfile, FollowingPage } from "./author-pages";
import {
  canWrite,
  publicId,
  profileRoute,
  featured,
} from "../lib/public-library";

const key = "mandate-civic.studies.v1.";
function load() {
  const list: Study[] = [chinatown];
  let warning = "";
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k?.startsWith(key)) continue;
      try {
        const study = parseStudy(localStorage.getItem(k)!);
        if (k !== key + study.id) throw Error();
        if (study.id === chinatown.id) list[0] = study;
        else list.push(study);
      } catch {
        warning =
          "Some saved studies could not be read. Their data is still on this device.";
      }
    }
  } catch {
    warning =
      "Browser storage unavailable. Download a copy before closing this page.";
  }
  return { list, warning };
}
const navigate = (hash: string) => {
  if (window.location.hash !== hash) window.location.hash = hash;
  window.scrollTo(0, 0);
};
const two = (v: number) => String(v).padStart(2, "0");
function idName(title: string) {
  return ("Copy of " + title).slice(0, 110);
}
function loadChecks(): string[] {
  try {
    const items = JSON.parse(
      localStorage.getItem("mandate-civic.checks") || "[]",
    );
    return Array.isArray(items)
      ? items.filter((x) => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

export function Studies({ hash }: { hash: string }) {
  const [storage, store] = useState(load);
  const { list, warning } = storage;
  const [modal, popup] = useState(""),
    [problem, setProblem] = useState("");
  const [quote, select] = useState(""),
    [edited, edit] = useState<Note>();
  const [incoming, receive] = useState<Study>();
  const [language, setLanguage] = useState(0);
  const [checked, setChecked] = useState(loadChecks);
  const [deletion, remove] = useState<Study>();
  const [, id, chapterId, payload] = hash.split("/");
  const catalog = usePublicLibrary(id);
  const author = id?.startsWith("@") ? id.slice(1) : undefined;
  const section = ["mine", "saved", "following"].includes(id) ? id : "public";
  const arrival = useMemo(() => {
    if (id !== "submit" || !chapterId || !canWrite()) return;
    try {
      const source = decodeShare(chapterId);
      if (source.id.startsWith("s-") && !source.notes.length) return source;
    } catch {}
  }, [id, chapterId]);
  const joining =
    canWrite() && (id === "signin" || id === "signup" || id === "reset");
  const initial = arrival ? "publish" : joining ? id : "";

  const [subject, setSubject] = useState<Study>();
  const target = subject ?? chinatown;
  const publication = publicId.test(id || "");
  const shared = id === "shared";
  const readOnly = shared || publication;
  const drafts = list.filter((s) => s.id !== "chinatown");
  const personal = list.filter((s) => s.id !== "chinatown" || s.notes.length);
  function startFork(source: Study) {
    setSubject(source);
    popup("fork");
  }
  function publish(source: Study) {
    setSubject(source);
    popup("publish");
  }
  const decoded = useMemo(() => {
    if (shared)
      try {
        return decodeShare(payload);
      } catch {
        return undefined;
      }
  }, [payload, shared]);
  const active = useMemo(
    () =>
      shared
        ? decoded
        : id === "chinatown"
          ? catalog.item
            ? { ...catalog.item.study, notes: list[0].notes }
            : list[0].notes.length
              ? list[0]
              : undefined
          : publication
            ? catalog.item?.study
            : list.find((s) => s.id === id),
    [shared, decoded, id, catalog.item, list, publication],
  );
  const study = active || chinatown;
  const original = study.id === chinatown.id;
  const current = list.find((s) => s.id === study.id);
  const idx = Math.max(
    0,
    study.chapters.findIndex((c) => c.id === chapterId),
  );
  const chapter = study.chapters[idx];
  const entries = study.notes.filter((n) => n.chapter === chapter.id);
  const editable = !readOnly && !original;
  const shareSuffix = shared ? "/" + payload : "";
  const open = (s: Study, c?: string) => navigate(routeFor(s, c));
  const move = (i: number) => {
    if (study.chapters[i])
      navigate(
        shared
          ? "#studies/shared/" + study.chapters[i].id + shareSuffix
          : routeFor(study, study.chapters[i].id),
      );
  };
  const close = () => {
    if (initial) navigate("#studies");
    setSubject(undefined);
    popup("");
    setProblem("");
    edit(undefined);
    select("");
    receive(undefined);
    remove(undefined);
  };
  function save(next: Study, openId?: string) {
    let raw;
    try {
      raw = serialize(next);
    } catch {
      setProblem(
        "Could not save. Check the size and fields. A study holds 40 chapters, 250 notes and up to 750 KB.",
      );
      return;
    }
    let msg = warning;
    try {
      const stored = localStorage.getItem(key + next.id);
      const prior = list.find((s) => s.id === next.id);
      if (
        stored &&
        (!prior || serialize(parseStudy(stored)) !== serialize(prior))
      ) {
        setProblem(
          "This study changed in another tab. Reopen it to review the latest version before adding your changes.",
        );
        return;
      }
      localStorage.setItem(key + next.id, raw);
    } catch {
      msg =
        "Storage unavailable or full. Download a copy with notes included before leaving Studies.";
    }
    store({
      list: list.some((s) => s.id === next.id)
        ? list.map((s) => (s.id === next.id ? next : s))
        : [...list, next],
      warning: msg,
    });
    close();
    open(next, openId || chapter.id);
  }
  function annotation(selection = "", note?: Note) {
    select(selection);
    edit(note);
    popup("note");
  }
  function review(incoming: Study) {
    receive(incoming);
    popup("review");
  }
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key?.startsWith(key) && !modal) store(load());
    };
    const onHistory = () => {
      if (window.location.hash.startsWith("#studies")) window.scrollTo(0, 0);
      popup("");
      setSubject(undefined);
      edit(undefined);
      select("");
      receive(undefined);
      setProblem("");
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("hashchange", onHistory);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("hashchange", onHistory);
    };
  }, [modal]);
  useEffect(() => {
    if (!active || modal) return;
    const arrows = (e: KeyboardEvent) => {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        (e.target as HTMLElement)?.closest(
          "input,button[role=slider],textarea,select,dialog,[contenteditable]",
        )
      )
        return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const next = active.chapters[idx + (e.key === "ArrowLeft" ? -1 : 1)];
        if (next)
          navigate(
            shared
              ? "#studies/shared/" + next.id + "/" + payload
              : routeFor(active, next.id),
          );
      }
    };
    window.addEventListener("keydown", arrows);
    return () => window.removeEventListener("keydown", arrows);
  }, [idx, active, modal, shared, payload]);
  function sheet(title: string, children: ReactNode) {
    return (
      <Sheet key={modal} title={title} close={close}>
        {children}
        {problem && <p role="alert">{problem}</p>}
      </Sheet>
    );
  }
  function writeChapter(next: Chapter, title: string) {
    if (modal === "new")
      save(
        { id: "s-" + uid(), version: 1, title, chapters: [next], notes: [] },
        next.id,
      );
    else
      save(
        {
          ...study,
          chapters:
            modal === "edit"
              ? study.chapters.map((c) => (c === chapter ? next : c))
              : [...study.chapters, next],
        },
        next.id,
      );
  }
  const local = (
    <>
      <p>
        Drafts and annotations are stored in this browser. Use Share for a
        backup or Publish to make an edition public.
      </p>
      {!personal.length && (
        <div className="mc-empty">
          <h2>No local studies yet</h2>
          <p>
            Fork a public study, add a chapter note or start a new
            investigation.
          </p>
          <button className="ms-btn solid" onClick={() => popup("new")}>
            <Plus />
            New study
          </button>
        </div>
      )}
      {personal.map((s) => (
        <div className="ms-list" key={s.id}>
          <button onClick={() => open(s)}>
            <BookOpen />
            <span>
              <strong>{s.title}</strong>
              <span>
                {s.id === chinatown.id ? "Public study · " : "Local copy · "}
                {s.chapters.length}{" "}
                {s.chapters.length === 1 ? "chapter" : "chapters"} ·{" "}
                {s.notes.length} {s.notes.length === 1 ? "note" : "notes"}
              </span>
            </span>
            <ChevronRight />
          </button>
          {s.id !== chinatown.id && (
            <button
              className="ms-btn"
              aria-label={"Publish " + s.title}
              onClick={() => publish(s)}
            >
              <Send />
              Publish
            </button>
          )}
          {s.id !== chinatown.id && (
            <button
              aria-label={"Delete " + s.title}
              onClick={() => {
                remove(s);
                popup("delete");
              }}
            >
              <Trash2 />
            </button>
          )}
        </div>
      ))}
    </>
  );
  const table = (
    <div className="ms-chapters">
      <div className="ms-between">
        <h3>
          <ListOrdered /> Chapters
        </h3>
        <span>
          {two(idx + 1)} / {two(study.chapters.length)}
        </span>
      </div>
      <div className="ms-track">
        {study.chapters.map((c, i) => (
          <button
            aria-current={idx === i ? "step" : undefined}
            onClick={() => move(i)}
            key={c.id}
          >
            <span>
              {original && checked.includes(c.id) ? (
                <Check aria-label="Answered" />
              ) : (
                two(i + 1)
              )}
            </span>
            {c.title}
            {idx === i && <ChevronRight />}
          </button>
        ))}
      </div>
      {editable && (
        <div className="ms-actionline">
          <button
            disabled={study.chapters.length >= 40}
            onClick={() => popup("append")}
          >
            <Plus />
            Chapter
          </button>
          <button onClick={() => popup("order")}>
            <ListOrdered />
            Reorder
          </button>
        </div>
      )}
    </div>
  );
  const pager = (
    <div className="ms-pager">
      <button className="ms-btn" disabled={!idx} onClick={() => move(idx - 1)}>
        <ChevronLeft />
        Previous
      </button>
      <span>
        {idx + 1} of {study.chapters.length}
      </span>
      {idx + 1 === study.chapters.length ? (
        <button className="ms-btn solid" onClick={() => navigate("#studies")}>
          <Library />
          Library
        </button>
      ) : (
        <button className="ms-btn solid" onClick={() => move(idx + 1)}>
          Next chapter
          <ChevronRight />
        </button>
      )}
    </div>
  );
  const issues = "https://github.com/realJimJin/mandate-civic/issues";
  const thread = "[Chinatown study] " + chapter.title;
  const browseLink =
    issues + "?q=" + encodeURIComponent('is:issue in:title "' + thread + '"');
  const inviteLink =
    issues +
    "/new?title=" +
    encodeURIComponent(thread) +
    "&body=" +
    encodeURIComponent(
      "Chapter " +
        chapter.id +
        "\n\nWhat should change?\n\nPublic record URL, identifier and date\n\nWhat does it establish? What is uncertain?\n\nPlease omit personal details and information about children.",
    );
  const workspace = (
    <>
      <div className="ms-title">
        <div>
          <button className="ms-back" onClick={() => navigate("#studies")}>
            <ArrowLeft />
            Study library
          </button>
          <h1>
            {study.title}
            {editable && (
              <button aria-label="Rename study" onClick={() => popup("rename")}>
                <Pencil />
              </button>
            )}
          </h1>
          <div className="ms-sub">
            {original
              ? "Boston · MA-07  /  FY 2024  /  Mandate Civic"
              : publication
                ? "Public study"
                : shared
                  ? "Shared snapshot · Unreviewed"
                  : "Local study · Saved in this browser"}
            {(original || publication) && !shared && (
              <span>
                {" "}
                ·{" "}
                <a
                  className="mp-author"
                  href={profileRoute(catalog.item?.author ?? featured.author)}
                >
                  @{catalog.item?.author ?? featured.author}
                </a>
              </span>
            )}
            {study.origin && (
              <a className="ms-origin" href={"#studies/" + study.origin}>
                <GitFork /> Based on {parentName(study.origin, catalog)}
              </a>
            )}
          </div>
        </div>
        <div className="ms-actions">
          {editable && (
            <button className="ms-btn solid" onClick={() => publish(study)}>
              <Send />
              Publish
            </button>
          )}
          <button className="ms-btn" onClick={() => startFork(study)}>
            <GitFork />
            Fork study
          </button>
          <button
            className={editable ? "ms-btn" : "ms-btn solid"}
            onClick={() => popup("share")}
          >
            <Share2 />
            Share
          </button>
        </div>
      </div>
      {original && !catalog.item && !shared && (
        <p role="status">
          Offline archive with your local notes. The live edition is
          unavailable.
        </p>
      )}
      {catalog.item && <PublicContext item={catalog.item} catalog={catalog} />}
      {shared && (
        <div className="ms-alert">
          <span>Read-only snapshot. Treat contributions as unverified.</span>
          {current && (
            <button
              className="ms-btn"
              onClick={() => open(current, chapter.id)}
            >
              Open my copy
            </button>
          )}
          <button className="ms-btn" onClick={() => review(study)}>
            {current ? "Review notes" : "Save to library"}
          </button>
        </div>
      )}
      <div className="ms-layout">
        <div className="ms-reading">
          {original && <LedgerGraphic index={idx} select={move} />}
          <div className="ms-mobile-nav">
            <select
              aria-label="Choose chapter"
              value={idx}
              onChange={(e) => move(+e.target.value)}
            >
              {study.chapters.map((c, i) => (
                <option value={i} key={c.id}>
                  {two(i + 1)} · {c.title}
                </option>
              ))}
            </select>
            <button
              aria-label="Previous chapter"
              disabled={!idx}
              onClick={() => move(idx - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              aria-label="Next chapter"
              disabled={idx === study.chapters.length - 1}
              onClick={() => move(idx + 1)}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="ms-text">
            <Body
              key={chapter.id}
              original={original}
              chapter={chapter}
              index={idx}
              language={language}
              setLanguage={setLanguage}
              annotate={readOnly ? undefined : annotation}
            />
            <div className="ms-actionline">
              {!readOnly && (
                <button onClick={() => annotation()}>
                  <NotebookPen />
                  Add note
                </button>
              )}
              {editable && (
                <button onClick={() => popup("edit")}>
                  <Pencil />
                  Edit chapter
                </button>
              )}
              {original && (
                <a href="#chinatown">
                  <LanguagesIcon />
                  Family lesson
                </a>
              )}
            </div>
          </div>
          {original && (
            <Quiz
              key={chapter.id}
              index={idx}
              done={checked.includes(chapter.id)}
              onComplete={() => {
                const ids = Array.from(new Set([...checked, chapter.id]));
                setChecked(ids);
                try {
                  localStorage.setItem(
                    "mandate-civic.checks",
                    JSON.stringify(ids),
                  );
                } catch {}
              }}
            />
          )}
          {pager}
        </div>
        <div className="ms-side">
          {table}
          {!publication && (
            <div className="ms-notes">
              <div className="ms-between">
                <h3>
                  <MessageSquare />
                  Chapter notes
                </h3>
                <span>{entries.length}</span>
              </div>
              {!entries.length && (
                <p>
                  {shared
                    ? "No annotations shared for this chapter."
                    : "Add a question, a source or a translation. Your notes stay in this browser until you share them."}
                </p>
              )}
              {entries.map((n) => (
                <div key={n.id} className="ms-thread">
                  <ResearchNote note={n} />
                  {!readOnly && (
                    <div className="ms-actionline">
                      <button onClick={() => annotation(n.quote, n)}>
                        Edit
                      </button>
                      <button
                        onClick={() => {
                          edit(n);
                          popup("deleteNote");
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {!readOnly && (
                <button className="ms-btn" onClick={() => annotation()}>
                  <Plus />
                  Add note
                </button>
              )}
            </div>
          )}
          <div className="ms-help">
            <h3>
              <CircleHelp />
              Work together
            </h3>
            {publication ? (
              <button onClick={() => startFork(study)}>
                <GitFork />
                Fork to add your own evidence
              </button>
            ) : (
              <button onClick={() => popup("import")}>
                <Upload />
                Import a collaborator’s notes
              </button>
            )}
            {original && (
              <>
                <a href={browseLink} target="_blank" rel="noreferrer">
                  Browse public contributions <ExternalLink />
                </a>
                <a href={inviteLink} target="_blank" rel="noreferrer">
                  Suggest a public correction <ExternalLink />
                </a>
                <p>
                  Opens a draft on GitHub. Only the chapter name and ID are
                  included. Submitted issues are public.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
  return (
    <div className="ms">
      <AccountBar popup={popup} />
      {warning && (
        <div className="ms-alert" role="status">
          {warning}
        </div>
      )}
      {catalog.storageError && (
        <p role="alert">Could not save the bookmark. Check browser storage.</p>
      )}
      {author !== undefined && (
        <AuthorProfile
          key={author + ":" + catalog.version}
          username={author}
          catalog={catalog}
          clone={startFork}
          popup={popup}
        />
      )}
      <Discovery
        section={section}
        following={
          <FollowingPage catalog={catalog} clone={startFork} popup={popup} />
        }
        catalog={catalog}
        clone={startFork}
        popup={popup}
        local={local}
        personal={personal.length}
        visible={!active && author === undefined}
        unavailable={
          !id || !!initial || section !== "public"
            ? undefined
            : publication || id === "chinatown"
              ? catalog.resolving
                ? "Looking up the public study…"
                : catalog.error
                  ? "The study couldn’t be loaded. Refresh the library to retry."
                  : "This public study is unavailable. It may have been withdrawn."
              : "This study is unavailable here. Check the full link or import a shared copy."
        }
      />
      {active && workspace}
      {(modal === "signin" || modal === "signup" || joining) &&
        sheet(
          "Mandate account",
          <Authenticate
            register={modal === "signup" || id === "signup"}
            recover={id === "reset"}
            done={close}
          />,
        )}
      {modal === "account" &&
        sheet(
          "My publications",
          <AccountPanel catalog={catalog} close={close} />,
        )}
      {arrival &&
        sheet(
          "Publish to the library",
          <Publish study={arrival} catalog={catalog} />,
        )}
      {modal === "choosePublish" &&
        sheet(
          "Publish a study",
          <PickDraft
            drafts={drafts}
            pick={publish}
            start={() => popup("new")}
          />,
        )}
      {modal === "publish" &&
        subject &&
        sheet(
          "Publish to the library",
          <Publish study={subject} catalog={catalog} />,
        )}
      {modal === "share" &&
        sheet("Share study", <SharePanel study={study} chapter={chapter} />)}
      {modal === "import" &&
        sheet("Import a study", <ImportPanel open={review} />)}
      {modal === "review" &&
        incoming &&
        sheet(
          "Review contributions",
          <Review
            incoming={incoming}
            target={list.find((s) => s.id === incoming.id)}
            commit={(s, c) =>
              save(
                s,
                c ||
                  (shared && s.id === study.id ? chapter.id : s.chapters[0].id),
              )
            }
          />,
        )}
      {modal === "fork" &&
        sheet(
          "Fork study",
          <>
            <p>
              Save an editable copy of the text, sources and notes in this
              browser. You can publish your own edition with a link back to the
              public study.
            </p>
            <NameForm
              value={idName(target.title)}
              action="Create fork"
              submit={(title) =>
                save(
                  fork(target, title),
                  active && study.id === target.id
                    ? chapter.id
                    : target.chapters[0].id,
                )
              }
            />
          </>,
        )}
      {modal === "rename" &&
        sheet(
          "Rename study",
          <NameForm
            value={study.title}
            action="Rename"
            submit={(title) => save({ ...study, title })}
          />,
        )}
      {modal === "order" &&
        sheet(
          "Organize chapters",
          <Organize
            study={study}
            apply={(s) =>
              save(
                s,
                s.chapters.find((c) => c.id === chapter.id)?.id ||
                  s.chapters[0].id,
              )
            }
          />,
        )}
      {["new", "append", "edit"].includes(modal) &&
        sheet(
          modal === "new"
            ? "New study"
            : modal === "append"
              ? "Add chapter"
              : "Edit chapter",
          <ChapterForm
            first={modal === "new"}
            initial={modal === "edit" ? chapter : undefined}
            submit={writeChapter}
          />,
        )}
      {modal === "note" &&
        sheet(
          edited ? "Edit annotation" : "Add a chapter note",
          <AnnotationForm
            quote={quote}
            chapter={chapter}
            initial={edited}
            submit={(note) =>
              save({
                ...study,
                notes: edited
                  ? study.notes.map((n) => (n === edited ? note : n))
                  : [...study.notes, note],
              })
            }
          />,
        )}
      {modal === "deleteNote" &&
        edited &&
        sheet(
          "Remove this note?",
          <>
            <ResearchNote note={edited} />
            <button
              className="ms-btn solid"
              onClick={() =>
                save({
                  ...study,
                  notes: study.notes.filter((n) => n !== edited),
                })
              }
            >
              Remove local note
            </button>
          </>,
        )}
      {modal === "delete" &&
        deletion &&
        sheet(
          "Delete local study?",
          <>
            <p>
              This removes “{deletion.title}” and its notes from this browser.
              Download a copy first if you need a backup.
            </p>
            <button
              className="ms-btn solid"
              onClick={() => {
                try {
                  localStorage.removeItem(key + deletion.id);
                } catch {
                  setProblem("Unable to delete this copy from your browser.");
                  return;
                }
                store({
                  ...storage,
                  list: list.filter((s) => s.id !== deletion.id),
                });
                close();
              }}
            >
              Delete local study
            </button>
          </>,
        )}
    </div>
  );
}
