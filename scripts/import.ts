import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { parseMA, parseVote, review } from "../lib/engine";
import { z } from "zod";
function get(url: string, file: string) {
  return process.env.CACHE
    ? readFileSync(process.env.CACHE + "/" + file, "utf8")
    : execFileSync(
        "curl",
        ["-fsS", "--max-time", "40", "--max-filesize", "25000000", url],
        { encoding: "utf8", maxBuffer: 25000000 },
      );
}
const states = ["CRF1", "D_S1", "EAR1", "M_C3"].map((id) => {
  const url =
    "https://malegislature.gov/api/GeneralCourts/193/LegislativeMembers/" + id;
  return { ...parseMA(get(url, id), id), url };
});
const roster =
  "https://unitedstates.github.io/congress-legislators/legislators-current.json";
const federal = z
  .array(
    z.object({
      id: z.object({ bioguide: z.string() }),
      name: z.object({ official_full: z.string().optional() }),
      terms: z.array(
        z.object({
          type: z.string(),
          start: z.string(),
          district: z.number().optional(),
          state: z.string(),
          party: z.string().optional(),
        }),
      ),
    }),
  )
  .parse(JSON.parse(get(roster, "us")))
  .flatMap((p) => {
    const term = p.terms.find(
      (t) => t.state === "MA" && t.type === "rep" && t.start === "2023-01-03",
    );
    return term
      ? [
          {
            id: p.id.bioguide,
            name: z.string().parse(p.name.official_full),
            party: z.string().parse(term.party),
            since: p.terms.find((t) => t.type === "rep")!.start,
            district: "MA-0" + term.district,
            url: roster,
            bills: [] as string[][],
          },
        ]
      : [];
  });
if (federal.length !== 9) throw Error("Review roster");
const rolls = Array.from({ length: 103 }, (_, i) => {
  const n = 515 - i * 5,
    file = String(n).padStart(3, "0") + ".xml",
    url = "https://clerk.house.gov/evs/2024/roll" + file;
  const row = parseVote(get(url, "rolls/" + file), n);
  for (const p of federal) if (!row.votes[p.id]) throw Error("Missing " + p.id);
  return { ...row, url };
});
const path = "data/snapshot.json",
  data = { people: [...federal, ...states], rolls };
const old = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
const status = review(
  (old && JSON.stringify({ people: old.people, rolls: old.rolls })) ||
    undefined,
  JSON.stringify(data),
  new Date().toISOString(),
);
writeFileSync(
  status === "conflict" ? "data/review.json" : path,
  JSON.stringify(
    { ...data, retrieved: new Date().toISOString().slice(0, 10) },
    null,
    2,
  ),
);
if (status === "conflict") throw Error("Review changes in data/review.json");
