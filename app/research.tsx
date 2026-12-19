import { useState } from "react";
import { corpus, matches, ranked } from "../lib/answers";
import data from "../data/snapshot.json";
import { pledge } from "../lib/pledge";
export function Research({ initial }: { initial: string }) {
  const [id, select] = useState(initial),
    [q, Q] = useState(""),
    [status, S] = useState(""),
    [rows, R] = useState<ReturnType<typeof matches> | null>(null);
  const busy = status === "Searching…";
  async function ask(text: string) {
    Q(text);
    S("Searching…");
    R(null);
    let scores: ReturnType<typeof ranked.parse> = [];
    try {
      const res = await fetch("/api/research", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ q: text, id }),
        signal: AbortSignal.timeout(25000),
      });
      if (res.ok) scores = ranked.parse(await res.json());
    } catch {}
    const docs = corpus(id);
    R(matches(text, docs, scores));
    S(
      scores.length
        ? "Local AI + keyword search"
        : "Keyword search · Local model unavailable or busy",
    );
  }
  return (
    <div className="intel">
      <h1>Research assistant</h1>
      <p>
        Ask about the selected official’s sampled votes, legislation, finances
        or documented commitments. A local model retrieves related evidence.
        Answers use archived fields and reviewed summaries. Questions go to this
        server only.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q.trim());
        }}
        className="controls row"
      >
        <select
          aria-label="Official"
          value={id}
          disabled={busy}
          onChange={(e) => {
            select(e.target.value);
            S("");
            R(null);
          }}
        >
          {data.people
            .filter((p) => !p.bills.length)
            .map((p) => (
              <option value={p.id} key={p.id}>
                {p.name}
              </option>
            ))}
        </select>
        <input
          name="question"
          placeholder="How did this member vote on education?"
          aria-label="Research question"
          required
          value={q}
          onChange={(e) => {
            Q(e.target.value);
            S("");
            R(null);
          }}
          disabled={busy}
          minLength={2}
          maxLength={220}
        />
        <button className="btn primary" disabled={busy}>
          Research
        </button>
      </form>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {[
          "Education votes",
          "Campaign receipts in 2024",
          "HUD budget 2024",
          ...(id === "P000617"
            ? [
                "Housing commitment",
                "Chinatown · 华埠",
                "The Pryde",
                "Green New Deal",
              ]
            : []),
        ].map((s) => (
          <button
            className="btn"
            disabled={busy}
            key={s}
            onClick={() => ask(s)}
          >
            {s}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <p>{status}</p>
        {rows &&
          (!rows.length ? (
            <p>
              Insufficient evidence in this archive. Try a bill number or a
              different topic.
            </p>
          ) : (
            <>
              <h2>Evidence for “{q}”</h2>
              <p>
                Up to ten related records. Legislative coverage is partial. An
                action cannot establish intent or outcomes. Related matches may
                concern a different question.
              </p>
              {rows.some((r) => r.kind === "Commitment") && (
                <blockquote>{pledge.limit}</blockquote>
              )}
              {rows.map((r, i) => (
                <section className="panel" key={i}>
                  <small>
                    {r.date} · {r.kind}
                    {r.semantic ? " · Related by AI" : ""}
                  </small>
                  <h3>{r.title}</h3>
                  <p>{r.body}</p>
                  <a
                    className="ref"
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {r.link} ↗
                  </a>
                </section>
              ))}
            </>
          ))}
      </div>
    </div>
  );
}
