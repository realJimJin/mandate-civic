import { test } from "node:test";
import assert from "node:assert/strict";
import { corpus, matches, question, ranked } from "./answers";
import { parseDistricts } from "./districts";
import data from "../data/records.json";
import { billURL } from "./pledge";
test("Census handles varying vintages and rejects ambiguous or out-of-state results", () => {
  const geographies = {
    States: [{ GEOID: "25", NAME: "Massachusetts" }],
    "120th Congressional Districts": [{ NAME: "Congressional District 8" }],
    "2026 State Legislative Districts - Upper": [
      { NAME: "Third Suffolk District" },
    ],
  };
  const result = {
    addressMatches: [
      { geographies, matchedAddress: "700 BOYLSTON ST, BOSTON, MA, 02116" },
    ],
  };
  assert.equal(
    parseDistricts({ result }, "700 Boylston St, Boston, MA 02116").federal,
    "MA-08",
  );
  assert.equal(
    parseDistricts({ result }, "700 Boylston St, Boston, MA 02116").senate,
    "Third Suffolk",
  );
  assert.throws(() =>
    parseDistricts(
      {
        result: {
          addressMatches: result.addressMatches.concat(result.addressMatches),
        },
      },
      "700 Boylston St, Boston, MA 02116",
    ),
  );
  assert.throws(() =>
    parseDistricts({ result }, "700 Boylston St, Boston, MA 02108"),
  );
  geographies.States[0].GEOID = "33";
  assert.throws(() =>
    parseDistricts({ result }, "700 Boylston St, Boston, MA 02116"),
  );
});
test("roster, finance, and measure integrity", () => {
  assert.equal(data.ma.length, 197);
  assert.equal(data.council.length, 13);
  assert.equal(
    data.ma.find((x) => x.district === "Third Suffolk")?.name,
    "Lydia Edwards",
  );
  assert.equal(data.delegation.length, 9);
  for (const p of data.delegation) {
    assert.deepEqual(
      p.cycles.map((x) => x.year),
      [2020, 2022, 2024],
    );
    assert.equal(p.measures.length, 50);
    for (const m of p.measures)
      assert.match(
        billURL(m),
        /^https:\/\/www.congress.gov\/bill\/\d+th-congress\/house-[a-z-]+\/\d+$/,
      );
  }
});
test("answers preserve identity, dates and evidence boundaries", () => {
  const docs = corpus("P000617");
  assert.equal(
    matches("education votes", docs)[0].link,
    "House Clerk · Roll 510",
  );
  assert.match(
    matches("campaign receipts in 2024", docs)[0].body,
    /1,432,055.24/,
  );
  assert.equal(matches("Housing commitment", docs).length, 4);
  assert.equal(matches("Housing commitment", corpus("M001196")).length, 0);
  assert.equal(matches("unknowntopic", docs).length, 0);
  assert.equal(
    question.safeParse({ q: "education", id: "unlisted" }).success,
    false,
  );
  assert.throws(() => ranked.parse([{ index: 1, score: 2 }]));
});

test("grant and project evidence stays scoped to the selected records", () => {
  const docs = corpus("P000617");
  assert.ok(docs.length <= 180);
  const child = matches("华埠", docs);
  assert.equal(child.length, 1);
  assert.match(child[0].body, /183,614.00/);
  assert.match(child[0].url, /B-24-CP-MA-0982/);
  const housing = matches("The Pryde", docs);
  assert.ok(
    housing.some(
      (x) =>
        x.url.includes("90CFPC0026") && x.body.includes("services for seniors"),
    ),
  );
  assert.ok(housing.some((x) => x.url.includes("wgbh.org")));
  assert.equal(
    matches("氣候", docs).filter((x) => x.kind === "Climate position").length,
    2,
  );
  assert.ok(
    !matches("Pryde", corpus("M001196")).some(
      (x) => x.kind === "Project award",
    ),
  );
});
