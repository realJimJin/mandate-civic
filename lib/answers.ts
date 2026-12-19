import data from "../data/snapshot.json";
import records from "../data/records.json";
import { pledge, billURL, money, hudURL } from "./pledge";
import { cases, grants, climate, gbhURL } from "./cases";
import { z } from "zod";
export const question = z
  .object({
    id: z.string().refine((s) => records.delegation.some((p) => p.id === s)),
    q: z.string().trim().min(2).max(220),
  })
  .strict();
export const ranked = z
  .array(
    z.object({
      index: z.number().int().nonnegative(),
      score: z.number().finite().min(-1.01).max(1.01),
    }),
  )
  .max(180);
export function corpus(id: string) {
  const m = records.delegation.find((x) => x.id === id)!;
  const name = data.people.find((x) => x.id === id)!.name;
  return [
    ...data.rolls.map((r) => ({
      kind: "Vote",
      date: r.date,
      title: r.bill + " · " + r.title,
      body:
        name +
        " recorded “" +
        (r.votes as Record<string, string>)[id] +
        "” on “" +
        r.question +
        "”. House result · " +
        r.result +
        ".",
      link: "House Clerk · Roll " + r.n,
      url: r.url,
      terms: r.issue + " " + r.n,
    })),
    ...m.measures.map((b) => ({
      kind: b.kind,
      date: b.date,
      title: b.code + " " + b.number + " · " + b.title,
      body:
        name +
        " · " +
        b.kind +
        ". Introduced " +
        b.date +
        ". Latest archived action on " +
        b.updated +
        " · " +
        b.action,
      link: "Congress.gov · " + b.congress + "th Congress",
      url: billURL(b),
      terms: "legislation bills " + b.kind,
    })),
    ...m.cycles.map((c) => ({
      kind: "Campaign finance",
      date: c.end,
      title: name + " · " + c.year + " campaign receipts",
      body:
        "Reported receipts totaled " +
        money(c.receipts) +
        " and disbursements totaled " +
        money(c.spent) +
        " from " +
        c.start +
        " to " +
        c.end +
        ". Itemized individual contributions totaled " +
        money(c.individual) +
        ".",
      link: "Federal Election Commission",
      url:
        "https://www.fec.gov/data/candidate/" +
        m.fec +
        "/?cycle=" +
        c.year +
        "&election_full=false",
      terms:
        "fundraising donations raise money campaign financing contributions",
    })),
    ...records.hud.map((h) => ({
      kind: "Public spending",
      date: "FY " + h.year,
      title: "National HUD budget · FY " + h.year,
      body:
        "Housing and Urban Development recorded " +
        money(h.obligations) +
        " in obligations and " +
        money(h.outlays) +
        " in outlays nationwide. These totals are independent of any single representative.",
      link: "USAspending · Agency 086",
      url: hudURL,
      terms: "national agency spending department federal expenses housing",
    })),
    ...(id === "P000617"
      ? [
          ...grants.map((g, i) => ({
            kind: "Project award",
            date: g.signed,
            title: cases[i].title + " · " + g.id.split("_")[2],
            body:
              "Signed " +
              g.signed +
              " · As of " +
              g.retrieved +
              ", " +
              g.amount +
              " " +
              (i === 0
                ? "This does not verify renovation completion."
                : "HHS describes services for seniors. Construction funding remains unresolved."),
            url: g.url,
            link: "USAspending · " + g.agency,
            terms:
              i === 0
                ? "childcare classrooms chinatown education bcnc renovations payments outlays"
                : "pryde housing senior services payments outlays",
          })),
          {
            kind: "Project outcome",
            date: "2025-10-02",
            title: "The Pryde · Occupancy",
            body: "GBH reported that the 74 units filled shortly after opening in June 2024. The report cannot establish the effect of a later federal grant.",
            url: gbhURL,
            link: "GBH · Updated 2025-10-14",
            terms: "pryde senior housing",
          },
          {
            kind: "Climate position",
            date: "2023-03-29",
            title: "Green New Deal · Campaign platform",
            body:
              "Page updated. Exact statement date unknown. “" +
              climate.quote +
              "”",
            url: climate.campaign,
            link: "Campaign platform",
            terms: "climate commitment promise",
          },
          {
            kind: "Climate position",
            date: "2023-04-24",
            title: "Green New Deal · H.Res.319",
            body: climate.action,
            url: climate.resolution,
            link: "Congress.gov · 118th Congress",
            terms: "climate commitment promise",
          },
        ]
      : []),
    ...(id === "P000617"
      ? pledge.steps.map((s, i) => ({
          kind: "Commitment",
          date: s.date,
          title: "Housing · " + s.label,
          body: i ? s.body : "“" + pledge.quote + "”",
          link: i ? "Congressional office" : "Campaign platform",
          url: s.url,
          terms:
            "housing affordable rent investments promise pledge commitments project The Pryde",
        }))
      : []),
  ];
}
export type Entry = ReturnType<typeof corpus>[number];
const stop = new Set(
  "what where which when whose about this with were that they these how has have did does and the for why who from voted vote votes show official representative tell her his she him record records funding done much".split(
    " ",
  ),
);
export function matches(
  q: string,
  docs: Entry[],
  scores: z.infer<typeof ranked> = [],
) {
  const words = Array.from(
    new Set(
      (q.toLowerCase().match(/[a-z0-9]+/g) || []).filter(
        (w) => w.length >= 3 && !stop.has(w),
      ),
    ),
  );
  const year = q.match(/\b20\d\d\b/)?.[0];
  const project = /chinatown|bcnc|唐人街|华埠|華埠/i.test(q)
    ? "chinatown"
    : /pryde/i.test(q)
      ? "pryde"
      : /green new deal|气候|氣候|climate.*(promise|commitment)/i.test(q)
        ? "green new deal"
        : "";
  const intent = project
    ? ""
    : /\b(votes?|voted|roll call)\b/i.test(q)
      ? "Vote"
      : /\b(hud|agency budget|public spending)\b/i.test(q)
        ? "Public spending"
        : /\b(fec|donations?|fundraising|raise[ds]?|campaign finance|receipts|contributions?)\b/i.test(
              q,
            )
          ? "Campaign finance"
          : /promis|pledge|commitment|pryde/i.test(q)
            ? "Commitment"
            : /cosponsor/i.test(q)
              ? "Cosponsored"
              : /sponsor/i.test(q)
                ? "Sponsored"
                : "";
  const sim = new Map(scores.map((x) => [x.index, x.score]));
  return docs
    .flatMap((r, i) => {
      if ((intent && intent !== r.kind) || (year && !r.date.includes(year)))
        return [];
      const text = [r.title, r.terms, r.date, r.kind].join(" ").toLowerCase();
      if (project && !text.includes(project)) return [];
      const hits =
        (project ? 1 : 0) + words.filter((w) => text.includes(w)).length;
      const ai = sim.get(i) ?? 0;
      if (!hits && ai < 0.46) return [];
      return [{ ...r, score: hits + ai, semantic: !hits }];
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
}
