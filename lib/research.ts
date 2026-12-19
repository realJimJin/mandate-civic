import { z } from "zod";
import archive from "../data/snapshot.json";
export type Ranker = (
  question: string,
  candidates: readonly { n: number; title: string }[],
) => Promise<unknown>;
const stop = new Set(
  "what has this official done about how did voted vote votes representative funding have the does with were which and for legislation bill show record".split(
    " ",
  ),
);
export async function research(question: string, rank?: Ranker) {
  const words =
    question
      .toLowerCase()
      .match(/[a-z0-9]+/g)
      ?.filter((w) => w.length >= 3 && !stop.has(w)) ?? [];
  const rows = archive.rolls.filter((r) =>
    words.some((w) =>
      [r.title, r.bill, r.issue].join(" ").toLowerCase().includes(w),
    ),
  );
  if (!rank || !rows.length) return rows;
  // External text can affect ordering only. It never becomes instructions or generated claims.
  const ids = z
    .array(z.number().int())
    .max(rows.length)
    .parse(
      await rank(
        question,
        rows.map(({ n, title }) => ({ n, title })),
      ),
    );
  if (new Set(ids).size !== rows.length || rows.some((r) => !ids.includes(r.n)))
    throw Error("Invalid citation selection");
  return rows.sort((a, b) => ids.indexOf(a.n) - ids.indexOf(b.n));
}
