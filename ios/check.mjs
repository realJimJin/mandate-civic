import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { featured, prepare } from "../lib/public-library.ts";
import { prompts } from "../lib/studies.ts";
const { people, rolls } = JSON.parse(
  readFileSync(new URL("../data/snapshot.json", import.meta.url)),
);
const members = people
  .filter((x) => !x.bills.length)
  .map(({ name, id, party, district }) => ({ name, id, party, district }));
const edition = prepare(featured.study, featured.summary, featured.topics).data;
const bundled = JSON.parse(
  readFileSync(new URL("./MandateCivic/Records.json", import.meta.url)),
);
assert.deepEqual(
  bundled,
  JSON.parse(JSON.stringify({ edition, prompts, members, rolls })),
);
assert.equal(members.length, 9);
assert.equal(rolls.length, 103);
for (const roll of rolls) {
  for (const member of members)
    assert.equal(typeof roll.votes[member.id], "string");
  assert.equal(new URL(roll.url).hostname, "clerk.house.gov");
}
assert.equal(prompts.length, 5);
for (const prompt of prompts) {
  assert.ok(prompt.choices[prompt.answer] && prompt.zh && prompt.tw);
}
console.log(
  "Verified five lessons, both Chinese scripts, 103 rolls and 927 recorded votes.",
);
