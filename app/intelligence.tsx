import { useState } from "react";
import { ArrowRight, Landmark, ExternalLink } from "lucide-react";
import records from "../data/records.json";
import archive from "../data/snapshot.json";
import { Family } from "./family";
import { pledge, billURL, hudURL, money } from "../lib/pledge";
import { sampleAddress, district } from "../lib/districts";
import type { z } from "zod";
type Member = (typeof records.delegation)[number];
type Person = (typeof archive.people)[number];
const federal = archive.people
  .filter((p) => !p.bills.length)
  .sort((a, b) => a.district.localeCompare(b.district));
export const memberFor = (id: string) =>
  records.delegation.find((r) => r.id === id);
function Link({ url, children }: { url: string; children: React.ReactNode }) {
  return (
    <a className="ref" href={url} target="_blank" rel="noreferrer">
      {children} <ExternalLink size={13} />
    </a>
  );
}
export function Finder({ choose }: { choose: (person: Person) => void }) {
  const [result, set] = useState<z.infer<typeof district> | null>(null),
    [query, Q] = useState(""),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [address, A] = useState("");
  const searched = query.trim().toLowerCase();
  const state = records.ma.filter((x) =>
    result
      ? x.district.toLowerCase() ===
        (x.chamber === "House" ? result.house : result.senate).toLowerCase()
      : searched &&
        [x.name, x.district].some((s) => s.toLowerCase().includes(searched)),
  );
  const reps = federal.filter((p) =>
    result
      ? result.federal === p.district
      : !searched ||
        [p.name, p.district, "MA-" + Number(p.district.slice(-1))].some((s) =>
          s.toLowerCase().includes(searched),
        ),
  );
  async function lookup(input: string) {
    B(true);
    E("");
    set(null);
    Q("");
    try {
      const r = await fetch("/api/districts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ address: input }),
      });
      if (!r.ok) throw Error();
      set(district.parse(await r.json()));
      A("");
    } catch {
      E(
        "No unique Massachusetts match or Census is unavailable. Check the street and ZIP, or use the offline district search below.",
      );
    } finally {
      B(false);
    }
  }
  return (
    <div className="intel">
      <small>Massachusetts</small>
      <h1>Find my government</h1>
      <p>
        Match an address to legislative districts, or explore the archive by
        district or name.
      </p>
      <section className="panel">
        <h3>Street address</h3>
        <p>
          Choosing Look up sends your address through Mandate to the U.S. Census
          Bureau. Mandate does not save it. Include town, MA and a five-digit
          ZIP.
        </p>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            lookup(address);
          }}
        >
          <input
            aria-label="Street address"
            autoComplete="off"
            disabled={busy}
            required
            minLength={6}
            maxLength={160}
            value={address}
            onChange={(e) => {
              A(e.target.value);
              set(null);
              E("");
            }}
            placeholder={sampleAddress}
          />
          <button disabled={busy} className="btn primary">
            {busy ? "Looking up…" : "Look up"}
            <ArrowRight />
          </button>
        </form>
        <button
          className="example"
          disabled={busy}
          onClick={() => {
            A(sampleAddress);
            lookup(sampleAddress);
          }}
        >
          Try Boston Public Library
        </button>{" "}
        ·{" "}
        <Link url="https://geocoding.geo.census.gov/geocoder/">
          Census Geocoder
        </Link>
        {error && <p role="alert">{error}</p>}
      </section>
      {result ? (
        <section className="panel" aria-live="polite">
          <div className="row">
            <h3>
              {result.town || "Massachusetts"} · {result.federal}
            </h3>
            <button onClick={() => set(null)}>Clear match</button>
          </div>
          <p>
            {result.archived
              ? "Archived Census example · 2026-12-19"
              : "Check the Census match before relying on it"}
            <br />
            <strong>{result.matched}</strong>
            <br />
            State House · {result.house || "Unresolved"}
            <br />
            State Senate · {result.senate || "Unresolved"}
          </p>
          <small>{result.vintage}</small>
          <p>
            Boundaries and terms may differ from the snapshots below. Confirm
            your representatives with{" "}
            <Link url="https://malegislature.gov/Search/FindMyLegislator">
              the state legislature
            </Link>
            .
          </p>
        </section>
      ) : (
        <div className="panel">
          <h3>Offline directory</h3>
          <p>
            Search {records.ma.length} state legislators and nine House profiles
            without sharing an address.
          </p>
          <input
            disabled={busy}
            aria-label="District or legislator"
            placeholder="MA-07, Third Suffolk, or a name"
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
        </div>
      )}
      <section className="panel">
        <h3>U.S. House · Historical profiles</h3>
        {reps.map((p) => (
          <button className="item" key={p.id} onClick={() => choose(p)}>
            <strong>{p.district}</strong>
            {p.name}
            <ArrowRight />
          </button>
        ))}
        {!reps.length && <p>No matching House profiles.</p>}
        <p>
          <Link url="https://www.senate.gov/states/MA/intro.htm">
            Both Massachusetts senators
          </Link>{" "}
          ·{" "}
          <Link url="https://www.house.gov/representatives/find-your-representative">
            Verify current House district
          </Link>
        </p>
      </section>
      {(result || searched) && (
        <section className="panel">
          <h3>Massachusetts General Court</h3>
          {state.map((s) => (
            <div className="item" key={s.id}>
              <strong>
                {s.chamber} · {s.district}
              </strong>
              <Link
                url={"https://malegislature.gov/Legislators/Profile/" + s.id}
              >
                {s.name}
              </Link>
            </div>
          ))}
          {(!state.length || (result && state.length < 2)) && (
            <p>
              Incomplete match. Vacancies, district names and boundaries can
              change.
            </p>
          )}
          <p>
            <Link url="https://malegislature.gov/Legislators/Members/House">
              House roster
            </Link>{" "}
            ·{" "}
            <Link url="https://malegislature.gov/Legislators/Members/Senate">
              Senate roster
            </Link>{" "}
            · {records.retrieved}
          </p>
        </section>
      )}
      {!result || result.town === "Boston" ? (
        <section className="panel">
          <h3>Boston · Municipal directory</h3>
          <p>
            Local coverage is limited to Boston.{" "}
            <Link url="https://www.boston.gov/departments/city-council/who-my-boston-city-councilor">
              Check your council district
            </Link>
          </p>
          <details>
            <summary>Mayor and city council</summary>
            <div className="item">
              <strong>Mayor</strong>
              <Link url="https://www.boston.gov/departments/mayors-office">
                Michelle Wu
              </Link>
            </div>
            {records.council.map((c) => (
              <div key={c.url} className="item">
                <strong>{c.seat}</strong>
                <Link url={c.url}>{c.name}</Link>
              </div>
            ))}
          </details>
          <Link url="https://www.boston.gov/departments/city-council">
            Council roster · {records.retrieved}
          </Link>
        </section>
      ) : (
        <p>
          Outside Boston, municipal offices aren’t indexed.{" "}
          <Link url="https://www.mass.gov/lists/massachusetts-city-and-town-websites">
            Find your town website
          </Link>
        </p>
      )}
    </div>
  );
}
export function Ledger() {
  return (
    <>
      {" "}
      <Family start={1} />{" "}
      <section className="panel intel">
        <small>MA-07 · Ayanna Pressley · Housing</small>
        <h2>{pledge.title}</h2>
        <span className="tag">Advocacy documented</span>{" "}
        <span className="tag">District outcome · Insufficient evidence</span>
        <blockquote>“{pledge.quote}”</blockquote>
        <Link url={pledge.url}>Campaign platform · Updated Mar 29, 2023</Link>
        <h2>The Pryde · Boston</h2>
        <p>
          One example of related activity. The campaign pledge named no specific
          project.
        </p>
        <div className="trail">
          {pledge.steps.map((s) => (
            <div key={s.url}>
              <small>{s.date}</small>
              <h3>{s.label}</h3>
              <p>{s.body}</p>
              <Link url={s.url}>
                {s.url.includes("house.gov")
                  ? "Congressional office"
                  : "Campaign"}{" "}
                record
              </Link>
            </div>
          ))}
        </div>
        <p>{pledge.limit}</p>
        <small>Source review · {records.retrieved}</small>
      </section>
    </>
  );
}
export function History({ member: m }: { member: Member }) {
  return (
    <section className="panel intel">
      <small>Federal profile · Snapshot {records.retrieved}</small>
      <h2>House assignments</h2>
      {m.committees.map((c) => (
        <p key={c.name}>
          <Link url={c.url}>{c.name}</Link>
        </p>
      ))}
      {!m.committees.length && <p>No assignments in this snapshot.</p>}
      <Link url="https://unitedstates.github.io/congress-legislators/committee-membership-current.json">
        Membership file
      </Link>{" "}
      · <Link url={m.office}>Official office</Link>
      <details>
        <summary>{m.terms.length} recorded House terms</summary>
        {m.terms
          .slice()
          .reverse()
          .map((t) => (
            <div className="item" key={t.start}>
              MA-{t.district} · {t.start} – {t.end}
            </div>
          ))}
        <p>
          End dates include scheduled terms. District boundaries can change.
        </p>
        <Link url="https://unitedstates.github.io/congress-legislators/legislators-current.json">
          Congress Legislators roster
        </Link>
      </details>
    </section>
  );
}
export function Bills({ member: m }: { member: Member }) {
  const [kind, K] = useState("Sponsored"),
    [q, Q] = useState(""),
    [all, A] = useState(false);
  const list = m.measures.filter(
    (b) =>
      b.kind === kind &&
      (b.code + " " + b.number + " " + b.title)
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <section className="panel intel">
      <div className="row">
        <h3>Legislation</h3>
        <Link
          url={
            "https://www.congress.gov/member/" +
            archive.people
              .find((p) => p.id === m.id)!
              .name.toLowerCase()
              .replace(/[^a-z]+/g, "-") +
            "/" +
            m.id
          }
        >
          Congress.gov
        </Link>
      </div>
      <p>
        Up to 25 recent titled measures per role · {records.retrieved}. Dates
        show introduction and latest recorded action. Cosponsorship may start
        after introduction.
      </p>
      <div className="tabs">
        {["Sponsored", "Cosponsored"].map((s) => (
          <button
            key={s}
            aria-pressed={kind === s}
            onClick={() => {
              K(s);
              A(false);
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <input
        aria-label="Search measures"
        placeholder="Filter by number or title"
        value={q}
        onChange={(e) => Q(e.target.value)}
      />
      {list.slice(0, all ? 25 : 4).map((b) => (
        <div className="measure" key={billURL(b)}>
          <small>
            {b.date} · {b.congress}th Congress · {b.code} {b.number}
          </small>
          <Link url={billURL(b)}>{b.title}</Link>
          <p>
            {b.updated} · {b.action}
          </p>
        </div>
      ))}
      {!list.length && <p>No matching measures in this selection.</p>}
      {list.length > 4 && (
        <button className="btn" onClick={() => A(!all)}>
          {all ? "Show fewer" : "View all " + list.length}
        </button>
      )}
    </section>
  );
}
export function Finance({
  id,
  standalone = false,
}: {
  id: string;
  standalone?: boolean;
}) {
  const [who, W] = useState(memberFor(id)?.id ?? "P000617"),
    [year, Y] = useState(2024),
    [fy, F] = useState(2024);
  const m = memberFor(standalone ? who : id)!;
  const c = m.cycles.find((x) => x.year === year)!;
  const h = records.hud.find((x) => x.year === fy)!;
  return (
    <div className="intel">
      {standalone && (
        <>
          <h1>Follow the money</h1>
          <p>Explore campaign accounts separately from public spending.</p>
          <select
            aria-label="Campaign"
            value={who}
            onChange={(e) => W(e.target.value)}
          >
            {federal.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.district}
              </option>
            ))}
          </select>
        </>
      )}
      <section className="panel">
        <div className="row">
          <h3>Campaign receipts</h3>
          <Link
            url={
              "https://www.fec.gov/data/candidate/" +
              m.fec +
              "/?cycle=" +
              year +
              "&election_full=false"
            }
          >
            FEC · {m.fec}
          </Link>
        </div>
        <p>Choose an election cycle to inspect the filing totals.</p>
        {m.cycles.map((x) => (
          <button
            key={x.year}
            className="bar"
            aria-pressed={year === x.year}
            onClick={() => Y(x.year)}
          >
            {x.year}
            <span>
              <i
                style={{
                  width:
                    (100 * x.receipts!) /
                      Math.max(...m.cycles.map((y) => y.receipts!)) +
                    "%",
                }}
              />
            </span>
            {money(x.receipts)}
          </button>
        ))}
        <h2>{c.year} filing totals</h2>
        <small>
          {c.start} – {c.end}
        </small>
        {Object.entries({
          "Total receipts": c.receipts,
          "Itemized individual contributions": c.individual,
          "Other political committee contributions": c.committees,
          "Total disbursements": c.spent,
          "Closing cash": c.cash,
        }).map(([k, v]) => (
          <div className="line" key={k}>
            {k}
            <strong>{money(v)}</strong>
          </div>
        ))}
        <p>
          Selected contribution categories do not cover all receipts. Financial
          relationships alone cannot establish influence.
        </p>
      </section>
      <section className="panel">
        <div className="row">
          <h3>
            <Landmark size={16} /> Federal housing budget
          </h3>
          <select
            value={fy}
            aria-label="Fiscal year"
            onChange={(e) => F(+e.target.value)}
          >
            {records.hud.map((x) => (
              <option value={x.year} key={x.year}>
                FY {x.year}
              </option>
            ))}
          </select>
        </div>
        <p>
          Nationwide Department of Housing and Urban Development totals. These
          amounts cannot be attributed to a single representative or project.
        </p>
        {Object.entries({
          "Budgetary resources": h.resources,
          Obligations: h.obligations,
          Outlays: h.outlays,
        }).map(([k, v]) => (
          <div className="line" key={k}>
            {k}
            <strong>{money(v)}</strong>
          </div>
        ))}
        <p>
          Resources reflect available authority. Obligations commit funds.
          Outlays are payments and may reflect earlier obligations.
        </p>
        <Link url={hudURL}>
          USAspending · HUD · Retrieved {records.retrieved}
        </Link>
      </section>
      {m.id === "P000617" && <Ledger />}
    </div>
  );
}
