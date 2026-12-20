"use client";
import {
  useState,
  useEffect,
  useRef,
  useSyncExternalStore,
  ReactNode,
} from "react";
import {
  Library,
  Users,
  Landmark,
  BookOpen,
  Scale,
  Bookmark,
  ScrollText,
  Search,
  ChevronRight,
  Moon,
  Sun,
  Menu,
  X,
  ArrowUpRight,
  ArrowRight,
  CalendarDays,
  PanelLeft,
  Info,
  ShieldCheck,
  EyeOff,
  Eye,
  ChevronDown,
  Database,
  GraduationCap,
  MapPin,
  BadgeCheck,
  Vote,
  Wallet,
} from "lucide-react";
import data from "../data/snapshot.json";
import { plans, labels, lessons } from "../lib/content";
import {
  Finance,
  Finder,
  History,
  Ledger,
  Bills,
  memberFor,
} from "./intelligence";
import { Studies } from "./studies";
import { Family } from "./family";
import { Research } from "./research";
import { Activity } from "./chart";
type Person = (typeof data.people)[number];
type Roll = (typeof data.rolls)[number];
const first = data.people.find((p) => p.id === "P000617")!;
const fed = (p: Person) => !p.bills.length;
const office = (p: Person) =>
  fed(p) ? "U.S. Representative" : "State Representative";
const choice = (r: Roll, p: Person) =>
  (r.votes as Record<string, string>)[p.id];
const group = (v: string) =>
  ["Yea", "Aye"].includes(v) ? "Yea" : ["Nay", "No"].includes(v) ? "Nay" : v;
const date = (s: string) =>
  new Date(s + "T12:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
const nav = [
  ["Find my government", MapPin],
  ["Officials", Users],
  ["Voting records", Vote],
  ["Follow the money", Wallet],
  ["Promise ledger", ScrollText],
  ["Compare policies", Scale],
  ["Civic academy", GraduationCap],
  ["Research assistant", Search],
  ["Mandate Studies", Library],
  ["Saved officials", Bookmark],
  ["Source library", Database],
] as const;
const match = (s: string, q: string) =>
  s.toLowerCase().includes(q.trim().toLowerCase());
const sample =
  "Every fifth roll call from 5 through 515 in 2024. This historical sample may differ from the full session.";
function Avatar({ p, size = 30 }: { p: Person; size?: number }) {
  return fed(p) ? (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.min(23, size * 0.39) }}
    >
      {p.name
        .split(" ")
        .filter(Boolean)
        .map((part) => part[0])
        .filter((_, i, n) => !i || i === n.length - 1)
        .join("")}
    </span>
  ) : (
    <Landmark size={size} />
  );
}
function Source({
  url,
  kind,
  children,
}: {
  url: string;
  kind: string;
  children: ReactNode;
}) {
  return (
    <>
      <h2>{kind}</h2>
      {children}
      <p>
        Retrieved {data.retrieved} · Initial revision
        <br />
        Publication date unavailable · Check original
      </p>
      <a className="btn" href={url} target="_blank" rel="noreferrer">
        Open original <ArrowUpRight />
      </a>
    </>
  );
}
function Comparison({ person }: { person: Person }) {
  const [reverse, flip] = useState(false),
    [blind, hide] = useState(false),
    [demo, toggle] = useState(true),
    [a, A] = useState(fed(person) ? person.id : first.id),
    [b, B] = useState(data.people[0] === person ? first.id : data.people[0].id),
    [q, Q] = useState("");
  const order = reverse ? [b, a] : [a, b],
    examples = reverse ? [...plans].reverse() : plans;
  return (
    <>
      <div className="row">
        <h1>Compare policies</h1>
        <button
          className="btn"
          onClick={() => {
            if (!blind) flip(Math.random() < 0.5);
            hide(!blind);
          }}
        >
          {blind ? <Eye /> : <EyeOff />}
          {blind ? "Reveal identities & sources" : "Blind comparison"}
        </button>
      </div>
      <div className="tabs">
        {["Housing proposals", "Recorded votes"].map((s, i) => (
          <button
            key={s}
            aria-pressed={demo === (i === 0)}
            onClick={() => toggle(!i)}
          >
            {s}
          </button>
        ))}
      </div>
      <p>
        {demo
          ? "Synthetic example · Fictional candidates for city council. Both proposals address rental affordability. Neither provides observed outcomes."
          : "U.S. House · " +
            sample +
            " A vote alone cannot establish an overall policy position."}
      </p>
      {!demo && (
        <input
          placeholder="Filter by bill or title"
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
      )}
      <section className="panel">
        <div className="pair">
          {order.map((id, i) => (
            <h2 key={i}>
              {blind ? (
                "Option " + (i ? "B" : "A")
              ) : demo ? (
                examples[i].name
              ) : (
                <select
                  aria-label={"Representative " + (i + 1)}
                  value={id}
                  onChange={(e) =>
                    (Boolean(i) !== reverse ? B : A)(e.target.value)
                  }
                >
                  {data.people.filter(fed).map((p) => (
                    <option
                      disabled={p.id === order[1 - i]}
                      key={p.id}
                      value={p.id}
                    >
                      {p.name}
                    </option>
                  ))}
                </select>
              )}
            </h2>
          ))}
        </div>
        {demo ? (
          <>
            {labels.map((l, i) => (
              <div className="pair" key={l}>
                <small>{l}</small>
                {examples.map((p, j) => (
                  <div key={j}>{p.fields[i]}</div>
                ))}
              </div>
            ))}
            {!blind && (
              <div className="pair">
                <small>Original statements · Synthetic · May 1, 2024</small>
                {examples.map((p) => (
                  <div key={p.name}>“{p.text}”</div>
                ))}
              </div>
            )}
          </>
        ) : (
          data.rolls
            .filter((r) => match(r.bill + r.title, q))
            .map((r) => (
              <div className="pair" key={r.n}>
                <small>
                  {r.date} · {r.bill} · {r.title} · {r.question}{" "}
                  {!blind && <a href={r.url}>Clerk ↗</a>}
                </small>
                {order.map((id, i) => (
                  <div key={i}>{(r.votes as Record<string, string>)[id]}</div>
                ))}
              </div>
            ))
        )}
      </section>
    </>
  );
}
function subscribeHash(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}
export default function Page() {
  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash,
    () => "",
  );
  const inStudies = hash === "#studies" || hash.startsWith("#studies/");
  const [p, P] = useState(first),
    [basePage, set] = useState("Overview"),
    page = inStudies
      ? "Mandate Studies"
      : hash === "#chinatown"
        ? "Family civic lab"
        : basePage,
    [query, Q] = useState(""),
    [filter, F] = useState("All"),
    [dark, D] = useState(false),
    [menu, M] = useState(false),
    [saved, S] = useState<string[]>([]),
    [modal, show] = useState<ReactNode>(null),
    [recent, R] = useState([first]),
    [metric, H] = useState("Votes cast");
  const dialog = useRef<HTMLDialogElement>(null);
  const go = (s: string) => {
    if (s === "Mandate Studies") window.location.hash = "studies";
    else if (s === "Family civic lab") window.location.hash = "chinatown";
    else {
      const current = window.location.hash;
      if (
        current === "#studies" ||
        current.startsWith("#studies/") ||
        current === "#chinatown"
      )
        window.location.hash = "";
      set(s);
    }
    M(false);
    Q("");
    F("All");
    show(null);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") M(false);
      if (document.querySelector("dialog[open]")) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        go("Officials");
      }
    };
    window.addEventListener("keydown", key);
    const t = setTimeout(
      () => S((localStorage.getItem("saved") || "").split(",").filter(Boolean)),
      0,
    );
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", key);
    };
  }, []);
  const select = (x: Person) => {
    P(x);
    R([x, ...recent.filter((y) => y !== x)].slice(0, 4));
    go("Overview");
  };
  const tabs = [
    "Overview",
    "Voting records",
    "Legislation",
    "Finance",
    ...(p === first ? ["Commitments"] : []),
    "About",
    "Sources",
  ];
  const profile = tabs.includes(page),
    isSaved = saved.includes(p.id);
  const tally = (s: string) =>
    data.rolls.filter((r) => group(choice(r, p)) === s).length;
  const total = data.rolls.length,
    cast = total - tally("Not Voting");
  const counts = ["Yea", "Nay", "Not Voting", "Present"].map(tally);
  const series = Array.from(
    { length: 12 },
    (_, i) =>
      data.rolls.filter(
        (r) =>
          +r.date.slice(5, 7) === i + 1 &&
          (metric === "Votes cast"
            ? choice(r, p) !== "Not Voting"
            : group(choice(r, p)) === metric),
      ).length,
  );
  const inspect = (r: Roll) =>
    show(
      <Source kind={"House Clerk · Roll " + r.n} url={r.url}>
        <p>Federal · U.S. House · {date(r.date)}</p>
        <h3>
          {r.bill} · {r.title}
        </h3>
        <p>{r.question}</p>
        <blockquote>
          {p.name} · {choice(r, p)}
          <br />
          House result · {r.result}
        </blockquote>
        <p>
          Issue tag · {r.issue} (automatic)
          <br />
          Extracted from recorded vote XML. This question may concern a motion
          or amendment.
        </p>
      </Source>,
    );
  const bio = (
    <Source kind={office(p)} url={p.url}>
      <h3>{p.name}</h3>
      <p>
        Massachusetts · {p.district} · {p.party}
        <br />
        {fed(p)
          ? "First House term began " + p.since + " · 118th Congress snapshot"
          : p.since}
      </p>
      <p>
        {fed(p)
          ? "Congress Legislators · Community roster matched to Clerk records by Bioguide ID"
          : "Massachusetts Legislature · Member and sponsored dockets"}{" "}
        · {p.id}
      </p>
    </Source>
  );
  const method = (
    <>
      <h2>Research methodology</h2>
      <p>{sample}</p>
      <p>
        Participation includes every response except “Not Voting”. Yea includes
        Aye and Nay includes No. Monthly counts reflect the sample. A zero may
        mean no sampled votes.
      </p>
      <p>
        Inspect individual questions before drawing conclusions. A vote to
        advance a bill does not establish implementation or explain motive.
      </p>
      <p>
        Records are validated against expected IDs at import. Changes require
        review. To request a correction, send the project maintainer the roll
        number, disputed field and original record. Accepted changes are
        versioned in Git.
      </p>
      <a href="https://commons.wikimedia.org/wiki/File:US_Capitol_east_side.JPG">
        Capitol · Martin Falbisoner
      </a>{" "}
      ·{" "}
      <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>{" "}
      · cropped grayscale
    </>
  );
  const directory = ["Officials", "Saved officials"].includes(page);
  const rows = data.rolls.filter(
    (r) =>
      match([r.bill, r.title, r.question, r.issue, r.n].join(" "), query) &&
      (filter === "All" || group(choice(r, p)) === filter),
  );
  const overview = page === "Overview";
  const side = (s: string) => (
    <button
      className={
        page === s ||
        (profile && page !== "Voting records" && s === "Officials")
          ? "active"
          : ""
      }
      key={s}
      onClick={() => {
        if (s === "Voting records" && !fed(p)) P(first);
        go(s);
      }}
    >
      {(() => {
        const Icon = nav.find((n) => n[0] === s)![1];
        return <Icon />;
      })()}
      {s}
    </button>
  );
  return (
    <div className={"shell " + (dark ? "dark " : "") + (menu ? "open" : "")}>
      {menu && (
        <button
          className="scrim"
          aria-label="Close navigation"
          onClick={() => M(false)}
        />
      )}
      <aside>
        <button className="logo" onClick={() => select(first)}>
          <svg viewBox="0 0 36 30" fill="currentColor">
            <path d="M0 28 9 2h7L7 28zm11 0L20 2h7l-9 26zm11 0 7-20 7 20z" />
          </svg>
          Mandate
        </button>
        <small>Research</small>
        {nav.slice(0, 8).map(([s]) => side(s))}
        <small>Workspace</small>
        {nav.slice(8).map(([s]) => side(s))}
        {page !== "Compare policies" && (
          <>
            <small>Recent officials</small>
            {recent.map((x) => (
              <button key={x.id} onClick={() => select(x)}>
                <Avatar p={x} size={24} />
                {x.name}
              </button>
            ))}
          </>
        )}
        <div className="foot">
          <button onClick={() => show(method)}>
            <BookOpen />
            Methodology
          </button>
          <div>
            <i /> Historical archive
          </div>
        </div>
      </aside>
      <main>
        <header>
          <button aria-label="Toggle navigation" onClick={() => M(!menu)}>
            <Menu className="mobile" />
            <PanelLeft className="desktop" />
          </button>
          <em />
          <button onClick={() => go("Officials")}>
            {profile ? "Officials" : "Research"}
          </button>
          <ChevronRight size={14} />
          <strong>{profile ? p.name : page}</strong>
          {!inStudies && (
            <button className="ms-launch" onClick={() => go("Mandate Studies")}>
              <Library />
              Studies
            </button>
          )}
          <button
            className="search"
            aria-label="Search directory"
            onClick={() => go("Officials")}
          >
            <Search />
            <span>Search officials...</span>
            <kbd>⌘ K</kbd>
          </button>
          <button
            className="bilingual"
            aria-label="中文 · Family civic lab"
            onClick={() => go("Family civic lab")}
          >
            <span lang="zh-Hans">中文</span>
          </button>
          <button aria-label="Change theme" onClick={() => D(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </button>
        </header>
        <article>
          {inStudies && <Studies hash={hash} />}
          {page === "Family civic lab" && (
            <>
              <a className="btn" href="#studies/chinatown">
                <Library />
                Investigate Chinatown funding
              </a>
              <Family />
            </>
          )}
          {profile && (
            <>
              <div className={"hero " + (fed(p) ? "" : "state")}>
                <Avatar p={p} size={104} />
                <div>
                  <h1>
                    {p.name}
                    <button
                      aria-label="Inspect profile source"
                      onClick={() => show(bio)}
                    >
                      <BadgeCheck />
                    </button>
                  </h1>
                  <div className="role">
                    {office(p)} <span>·</span> Massachusetts{" "}
                    {fed(p)
                      ? p.district.at(-1) +
                        (p.district.endsWith("1")
                          ? "st"
                          : p.district.endsWith("2")
                            ? "nd"
                            : p.district.endsWith("3")
                              ? "rd"
                              : "th") +
                        " District"
                      : p.district}
                  </div>
                  <div className="meta">
                    <b>{p.party}</b>
                    <em />
                    <MapPin />
                    {p.district}
                    <em />
                    <CalendarDays />
                    {fed(p) ? "First term " + p.since.slice(0, 4) : p.since}
                  </div>
                </div>
                <div className="actions">
                  <button
                    className="btn"
                    aria-label={isSaved ? "Unsave official" : "Save official"}
                    onClick={() => {
                      const list = isSaved
                        ? saved.filter((id) => id !== p.id)
                        : [...saved, p.id];
                      S(list);
                      localStorage.setItem("saved", list.join(","));
                    }}
                  >
                    <Bookmark fill={isSaved ? "currentColor" : "none"} />
                    {isSaved ? "Saved" : "Save"}
                  </button>
                  {fed(p) && (
                    <button
                      className="btn primary"
                      onClick={() => go("Compare policies")}
                    >
                      <Scale />
                      Compare
                    </button>
                  )}
                </div>
              </div>
              <div className="tabs">
                {tabs
                  .filter(
                    (t) => fed(p) || !["Voting records", "Finance"].includes(t),
                  )
                  .map((t) => (
                    <button
                      key={t}
                      aria-pressed={page === t}
                      onClick={() => go(t)}
                    >
                      {t === "Voting records" ? "Voting record" : t}
                    </button>
                  ))}
              </div>
              {fed(p) && page === "Finance" && <Finance id={p.id} />}
              {page === "Commitments" && <Ledger />}
              {fed(p) && page === "About" && (
                <History member={memberFor(p.id)!} />
              )}
              {fed(p) && page === "Legislation" && (
                <Bills member={memberFor(p.id)!} />
              )}
              {fed(p) && overview && (
                <>
                  <div className="row title">
                    <h2>Legislative activity</h2>
                    <button onClick={() => show(method)}>
                      2024 sample <Info />
                    </button>
                  </div>
                  <div className="charts">
                    <section className="panel">
                      <div className="row">
                        <h3>Voting activity</h3>
                        <label>
                          <select
                            aria-label="Chart metric"
                            value={metric}
                            onChange={(e) => H(e.target.value)}
                          >
                            {["Votes cast", "Yea", "Nay"].map((s) => (
                              <option key={s}>{s}</option>
                            ))}
                          </select>
                          <ChevronDown />
                        </label>
                      </div>
                      <div className="stat">
                        {series.reduce((a, b) => a + b, 0)}{" "}
                        <span>
                          {metric === "Votes cast"
                            ? "of " + total + " roll calls"
                            : metric + " votes"}
                        </span>
                      </div>
                      <Activity series={series} />
                    </section>
                    <section className="panel">
                      <div className="row">
                        <h3>Vote breakdown</h3>
                        <button
                          aria-label="Vote methodology"
                          onClick={() => show(method)}
                        >
                          <Info />
                        </button>
                      </div>
                      <div className="break">
                        <div className="donut">
                          <svg viewBox="0 0 120 120">
                            {counts.map(
                              (n, i) =>
                                n > 0 && (
                                  <circle
                                    key={i}
                                    cx="60"
                                    cy="60"
                                    r="53"
                                    pathLength="103"
                                    stroke={"var(--c" + i + ")"}
                                    strokeWidth="11"
                                    strokeDasharray={n - 0.55 + " 103"}
                                    strokeDashoffset={
                                      -counts
                                        .slice(0, i)
                                        .reduce((a, b) => a + b, 0)
                                    }
                                    fill="none"
                                  />
                                ),
                            )}
                          </svg>
                          <div>
                            {((100 * cast) / total).toFixed(1)}%
                            <span>Participation</span>
                          </div>
                        </div>
                        <div className="legend">
                          {counts.map(
                            (n, i) =>
                              n > 0 && (
                                <button
                                  key={i}
                                  onClick={() => {
                                    go("Voting records");
                                    F(
                                      ["Yea", "Nay", "Not Voting", "Present"][
                                        i
                                      ],
                                    );
                                  }}
                                >
                                  <i
                                    style={{ background: "var(--c" + i + ")" }}
                                  />
                                  {["Yea", "Nay", "Not voting", "Present"][i]}
                                  <strong>{n}</strong>
                                </button>
                              ),
                          )}
                        </div>
                      </div>
                      <button className="source" onClick={() => go("Sources")}>
                        <Database />
                        U.S. House Clerk <ArrowUpRight />
                      </button>
                    </section>
                  </div>
                </>
              )}
              {fed(p) &&
                ["Overview", "Voting records", "Legislation"].includes(
                  page,
                ) && (
                  <section className="panel records">
                    <div className="row">
                      <h3>
                        {overview
                          ? "Recent votes"
                          : page === "Legislation"
                            ? "Measures in sampled votes"
                            : "Voting record"}
                      </h3>
                      {overview ? (
                        <button onClick={() => go("Voting records")}>
                          View all <ArrowRight />
                        </button>
                      ) : (
                        <button onClick={() => show(method)}>
                          2024 sample <Info />
                        </button>
                      )}
                    </div>
                    {!overview && (
                      <div className="row controls">
                        <input
                          aria-label="Search votes"
                          placeholder="Search bills, issues or roll numbers"
                          value={query}
                          onChange={(e) => Q(e.target.value)}
                        />
                        <select
                          value={filter}
                          aria-label="Vote filter"
                          onChange={(e) => F(e.target.value)}
                        >
                          {["All", "Yea", "Nay", "Not Voting", "Present"].map(
                            (v) => (
                              <option key={v}>{v}</option>
                            ),
                          )}
                        </select>
                      </div>
                    )}
                    <div className="vote heading">
                      <span>Date</span>
                      <span>Bill</span>
                      <span>Legislation</span>
                      <span>Vote</span>
                      <span>Result</span>
                    </div>
                    {rows.slice(0, overview ? 5 : total).map((r) => (
                      <button
                        className="vote"
                        key={r.n}
                        onClick={() => inspect(r)}
                      >
                        <span>{date(r.date)}</span>
                        <strong>{r.bill}</strong>
                        <span>{r.title}</span>
                        <b
                          className={group(choice(r, p)) === "Yea" ? "yes" : ""}
                        >
                          {choice(r, p)}
                        </b>
                        <span>{r.result}</span>
                        <ChevronRight />
                      </button>
                    ))}
                    {!rows.length && <p>No matching roll calls.</p>}
                  </section>
                )}
              {!fed(p) &&
                ["Legislation", "Overview", "Voting records"].includes(
                  page,
                ) && (
                  <section className="panel">
                    <h2>Sponsored dockets</h2>
                    <p>
                      193rd General Court · State votes unavailable in this
                      archive.
                    </p>
                    {p.bills.map(([n, t], i) => (
                      <button
                        className="item"
                        key={i}
                        onClick={() => show(bio)}
                      >
                        <strong>{n}</strong>
                        {t}
                        <ArrowUpRight />
                      </button>
                    ))}
                  </section>
                )}
              {["About", "Sources"].includes(page) && (
                <section className="panel">
                  {bio}
                  {p === first && (
                    <Source
                      kind="Official biography"
                      url="https://pressley.house.gov/about/"
                    >
                      <blockquote>
                        “Prior to being elected to Congress, she served on the
                        Boston City Council for eight years and was the first
                        woman of color elected to the council in its 100-year
                        history.”
                      </blockquote>
                      <p>
                        The office lists Financial Services and Oversight and
                        Accountability. Committee assignments may have changed.
                      </p>
                    </Source>
                  )}
                  {fed(p) && (
                    <>
                      <h2>House Clerk records</h2>
                      <p>{sample}</p>
                      <button
                        className="btn"
                        onClick={() => go("Voting records")}
                      >
                        Inspect roll calls <ArrowRight />
                      </button>
                    </>
                  )}
                  <p>
                    Ethics disclosures and comprehensive outcome coverage are
                    unavailable. Missing records do not establish inaction.
                  </p>
                </section>
              )}
            </>
          )}
          {directory && (
            <>
              <h1>{page}</h1>
              <p>
                Massachusetts · 118th Congress and 193rd General Court ·
                Selected records
              </p>
              <div className="controls row">
                <input
                  autoFocus
                  placeholder="Search by name, district or office"
                  aria-label="Find an official"
                  value={query}
                  onChange={(e) => Q(e.target.value)}
                />
                <select
                  aria-label="Jurisdiction"
                  value={filter}
                  onChange={(e) => F(e.target.value)}
                >
                  <option>All</option>
                  <option>Federal</option>
                  <option>State</option>
                </select>
              </div>
              <section className="panel">
                {data.people
                  .filter(
                    (x) =>
                      (page === "Officials" || saved.includes(x.id)) &&
                      match(
                        x.name + " " + x.district + " " + office(x),
                        query,
                      ) &&
                      (filter === "All" ||
                        filter === (fed(x) ? "Federal" : "State")),
                  )
                  .map((x) => (
                    <button
                      key={x.id}
                      className="item"
                      onClick={() => select(x)}
                    >
                      <Avatar p={x} />
                      <strong>{x.name}</strong>
                      {office(x)} · {x.district}
                      <ChevronRight />
                    </button>
                  ))}
                <p className="empty">
                  No matching officials. Use Save on a profile to add it to your
                  workspace.
                </p>
              </section>
            </>
          )}
          {page === "Compare policies" && <Comparison person={p} />}
          {page === "Find my government" && <Finder choose={select} />}
          {page === "Follow the money" && <Finance standalone id={p.id} />}
          {page === "Promise ledger" && (
            <>
              <h1>Promise ledger</h1>
              <p>Trace a campaign statement through public records.</p>
              <Ledger />
              <h2>Practice ledger</h2>
              <p>
                Synthetic example · Fictional municipal housing records only.
                Last checked in the simulation on October 1, 2025.
              </p>
              {plans.map((x) => (
                <details key={x.name}>
                  <summary>
                    {x.name} · {x.fields[0]} · {x.status}
                  </summary>
                  <blockquote>“{x.text}”</blockquote>
                  <p>Campaign statement · May 1, 2024 · Fictional original</p>
                  <p>
                    {x.fields[1]} · {x.fields[2]} · {x.fields[3]}
                  </p>
                  <p>
                    A councilor can propose funding. Council approval and
                    executive delivery are separate steps.
                  </p>
                  {x.action}
                </details>
              ))}
              <button className="btn" onClick={() => go("Compare policies")}>
                Compare proposals
              </button>
            </>
          )}
          {page === "Research assistant" && (
            <Research initial={fed(p) ? p.id : first.id} />
          )}
          {page === "Civic academy" && (
            <>
              <h1>Civic academy</h1>
              <a className="btn" href="#studies/chinatown">
                <Library />
                Chinatown funding study
              </a>{" "}
              <button className="btn" onClick={() => go("Family civic lab")}>
                中文 · Family civic lab ↗
              </button>
              <p>Politics is not a spectator sport.</p>
              {lessons.map(([s, t, u]) => (
                <details key={s}>
                  <summary>{s}</summary>
                  <p>{t}</p>
                  <a href={u}>Further reading ↗</a>
                </details>
              ))}
            </>
          )}
          {page === "Source library" && (
            <section className="panel">
              {method}
              <h2>Records</h2>
              {[data.people[0], ...data.people.filter((x) => !fed(x))].map(
                (x) => (
                  <a className="item" key={x.id} href={x.url}>
                    {fed(x) ? "Federal roster" : x.name} ↗
                  </a>
                ),
              )}
              {data.rolls.map((r) => (
                <a className="item" key={r.n} href={r.url}>
                  House roll {r.n} · {r.date} · {r.bill} ↗
                </a>
              ))}
            </section>
          )}
        </article>
      </main>
      <dialog
        ref={dialog}
        onCancel={() => show(null)}
        onClick={(e) => {
          if (e.target === dialog.current) show(null);
        }}
      >
        <section>
          <div className="row">
            <strong>
              <ShieldCheck /> Research notes
            </strong>
            <button aria-label="Close" onClick={() => show(null)}>
              <X />
            </button>
          </div>
          {modal}
        </section>
      </dialog>
    </div>
  );
}
