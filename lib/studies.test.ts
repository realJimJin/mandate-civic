import test from "node:test";
import assert from "node:assert/strict";
import {
  additions,
  chinatown as seed,
  paid,
  stages,
  prompts,
  encodeShare,
  fork,
  snapshot,
  decodeShare,
  serialize,
  parseStudy,
  routeFor,
  noteSchema,
  link,
  type Study,
  type Note,
} from "./studies";
const n: Note = {
  id: "test",
  chapter: "outlays",
  author: "Contributor",
  kind: "Evidence",
  body: "华埠 · check the grant 🧾",
  url: "https://example.org/report",
};
const study = { ...seed, notes: [n] };
const local: Study = { ...study, id: "s-copy", title: "Draft" };
test("a chapter links directly to the archived records and individual exercises", () => {
  assert.equal(seed.chapters.length, 5);
  assert.equal(prompts.length, seed.chapters.length);
  assert.deepEqual(
    stages.map((v) => v[1]),
    [425000, 425000, 425000, 183614],
  );
  assert.equal(paid, "43.2%");
  assert.equal(routeFor(seed, "outlays"), "#studies/chinatown/outlays");
  assert.equal(seed.chapters[1].sources[0].name.includes("2024_6672"), true);
  assert.ok(
    seed.chapters[3].sources[0].url.includes("ASST_NON_B-24-CP-MA-0982_086"),
  );
  assert.ok(seed.chapters[4].sources[0].url.startsWith("https://bcnc.net/"));
  prompts.forEach((p) => assert.ok(p.choices[p.answer] && p.zh && p.tw));
});
test("Unicode round trips through snapshots, forks and JSON", () => {
  for (const s of [local, study]) {
    assert.deepEqual(parseStudy(serialize(s)), s);
    assert.deepEqual(decodeShare(encodeShare(s)), s);
  }
  assert.equal(serialize({ ...study, notes: [] }).includes(n.body), false);
  assert.ok(!serialize(study).includes("chapters"));
});
test("forks retain the path back to Chinatown and share only selected notes", () => {
  const draft = fork(
    {
      ...study,
      notes: [
        n,
        { ...n, id: "draft", author: "Private name", body: "Private question" },
      ],
    },
    "Field notes",
  );
  assert.notEqual(draft.id, study.id);
  assert.equal(fork(draft, "Another copy").origin, "chinatown");
  assert.deepEqual(snapshot(draft).notes, []);
  const shared = decodeShare(encodeShare(snapshot(draft, [n.id])));
  assert.deepEqual(shared.notes, [n]);
  assert.equal(shared.origin, "chinatown");
  assert.ok(!serialize(shared).includes("Private"));
  assert.equal(draft.notes.length, 2);
});
test("import cannot forge curated records, duplicate IDs or mix unrelated notes", () => {
  for (const value of [
    study,
    { ...local, chapters: [...local.chapters, local.chapters[0]] },
    { ...local, notes: [n, n] },
    { ...local, notes: [{ ...n, chapter: "ghost" }] },
    { ...local, version: 2 },
  ]) {
    assert.throws(() => parseStudy(JSON.stringify(value)));
  }
  assert.throws(() => decodeShare("$%^demo"));
  assert.throws(() => decodeShare("Z".repeat(25000)));
  assert.throws(() => parseStudy("a".repeat(750001)));
});
test("merge is opt-in, deduplicated, scoped to matching records", () => {
  assert.deepEqual(additions(seed, study), [n]);
  assert.deepEqual(additions(study, study), []);
  assert.deepEqual(additions(study, local), []);
  assert.deepEqual(
    additions(
      {
        ...local,
        notes: [],
        chapters: local.chapters.map((c) => ({ ...c, title: "Other topic" })),
      },
      local,
    ),
    [],
  );
});
test("evidence requires safe links and display names are bounded", () => {
  for (const url of [
    "javascript:alert(1)",
    "data:text/html,a",
    "https://login@example.org",
    "http://example.org",
    "//example.org",
    "https://fake.com\u202e",
  ]) {
    assert.equal(link.safeParse(url).success, false);
  }
  assert.equal(noteSchema.safeParse({ ...n, url: undefined }).success, false);
  assert.equal(
    noteSchema.safeParse({ ...n, author: "a".repeat(51) }).success,
    false,
  );
  assert.equal(
    noteSchema.safeParse({ ...n, kind: "Note", url: undefined }).success,
    true,
  );
});
test("large valid workbooks retain file export when a link would truncate", () => {
  const long = {
    ...local,
    notes: Array.from({ length: 20 }, (_, i) => ({
      ...n,
      body: "x".repeat(1400),
      id: "n-" + i,
    })),
  };
  assert.equal(encodeShare(long), "");
  assert.equal(parseStudy(serialize(long)).notes.length, 20);
});
