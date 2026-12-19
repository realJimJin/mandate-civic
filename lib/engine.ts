import { XMLParser } from "fast-xml-parser";
import { z } from "zod";
export function issue(title: string) {
  return (
    Object.entries({
      Education: /school|education/i,
      Housing: /housing|rentals/i,
      Defense: /defense|military/i,
      Environment: /water|wildlife|energy/i,
      Health: /health|medicare/i,
      Budget: /appropriations/i,
    }).find(([, r]) => r.test(title))?.[0] ?? "Unclassified"
  );
}
export function review(
  old: string | undefined,
  next: string,
  retrieved: string,
  now = Date.now(),
) {
  if (!next.trim() || !Number.isFinite(Date.parse(retrieved)))
    return "incomplete";
  if (old !== undefined && old !== next) return "conflict";
  return now - Date.parse(retrieved) > 180 * 86400000 ? "stale" : "imported";
}
export function parseVote(xml: string, n: number) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml) || xml.length > 2000000)
    throw Error("Unsafe XML");
  const root = new XMLParser({
    ignoreAttributes: false,
    parseTagValue: false,
  }).parse(xml)["rollcall-vote"];
  const meta = z
    .object(
      Object.fromEntries(
        [
          "rollcall-num",
          "congress",
          "session",
          "vote-desc",
          "vote-question",
          "vote-result",
          "action-date",
          "legis-num",
        ].map((k) => [k, z.string()]),
      ),
    )
    .parse(root["vote-metadata"]);
  if (
    +meta["rollcall-num"] !== n ||
    meta.congress !== "118" ||
    meta.session !== "2nd"
  )
    throw Error("Wrong session or roll");
  const votes: Record<string, string> = {};
  for (const row of root["vote-data"]["recorded-vote"]) {
    if (row.legislator["@_state"] !== "MA") continue;
    const id = z
      .string()
      .regex(/^[A-Z]\d{6}$/)
      .parse(row.legislator["@_name-id"]);
    if (id in votes) throw Error("duplicate");
    votes[id] = z
      .enum(["Yea", "Nay", "Aye", "No", "Present", "Not Voting"])
      .parse(row.vote);
  }
  const title = meta["vote-desc"] || meta["vote-question"];
  return {
    n,
    date: new Date(meta["action-date"] + " UTC").toISOString().slice(0, 10),
    bill: meta["legis-num"],
    question: meta["vote-question"],
    result: meta["vote-result"],
    title,
    issue: issue(title),
    votes,
  };
}
export function parseMA(raw: string, id: string) {
  const p = z
    .object({
      Name: z.string(),
      Party: z.string(),
      District: z.string(),
      Branch: z.literal("House"),
      GeneralCourtNumber: z.literal(193),
      MemberCode: z.literal(id),
      SponsoredBills: z.array(
        z.object({ DocketNumber: z.string().nullable(), Title: z.string() }),
      ),
    })
    .parse(JSON.parse(raw));
  return {
    id,
    name: p.Name,
    district: p.District,
    party: p.Party,
    bills: p.SponsoredBills.map((b) => [b.DocketNumber ?? "Unknown", b.Title]),
    since: "193rd General Court",
  };
}
