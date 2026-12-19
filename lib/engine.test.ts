import test from "node:test";
import assert from "node:assert/strict";
import { parseVote, review, issue, parseMA } from "./engine";
import { research } from "./research";
import data from "../data/snapshot.json";
test("rejects entity declarations and wrong identifiers", () => {
  assert.throws(() => parseVote("<!DOCTYPE xml>", 5), /Unsafe/);
  assert.throws(() => parseMA('{"MemberCode":"wrong"}', "CRF1"));
});
test("flags conflict, missing and stale", () => {
  assert.equal(review("Yea", "Nay", "2024-01-01"), "conflict");
  assert.equal(review(undefined, "", "2024-01-01"), "incomplete");
  assert.equal(
    review("Yea", "Yea", "2024-01-01", Date.parse("2025-01-01")),
    "stale",
  );
  assert.equal(issue("Education Act"), "Education");
});
test("every vote maps to all nine members and an official source", () => {
  assert.equal(data.rolls.length, 103);
  data.rolls.forEach((r, i) => {
    assert.equal(r.n, 515 - 5 * i);
    assert.equal(
      r.url,
      "https://clerk.house.gov/evs/2024/roll" +
        String(r.n).padStart(3, "0") +
        ".xml",
    );
    assert.deepEqual(
      Object.keys(r.votes).sort(),
      data.people
        .filter((p) => !p.bills.length)
        .map((p) => p.id)
        .sort(),
    );
  });
  assert.equal(
    data.rolls.filter((r) => r.votes.P000617 === "Not Voting").length,
    3,
  );
});
test("research fails closed on invented citations", async () => {
  assert.ok((await research("education")).some((r) => r.n === 510));
  assert.deepEqual(await research("nonexistent"), []);
  await assert.rejects(research("education", async () => [99999]));
});
