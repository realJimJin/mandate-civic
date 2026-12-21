import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { service, type Database } from "../server/service";
import { chinatown, fork, parseStudy, serialize, routeFor } from "./studies";
import {
  prepare,
  listing,
  libraryWithSeed,
  searchLibrary,
  topicsFrom,
  loadPublic,
  loadOne,
  newKey,
  featured,
  home,
} from "./public-library";
function setup() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync("server/drizzle/0000_accounts.sql", "utf8"));
  const db: Database = {
    prepare: (sql) => ({
      bind: (...params) => ({
        first: async <T>() =>
          (sqlite.prepare(sql).get(...params) ?? null) as T | null,
        all: async <T>() => ({
          results: sqlite.prepare(sql).all(...params) as T[],
        }),
        run: async () => sqlite.prepare(sql).run(...params),
      }),
    }),
  };
  async function api(
    path: string,
    fields?: unknown,
    origin = new URL(home).origin,
  ) {
    const res = await service(
      new Request(
        home + "api/mandate/" + path,
        fields
          ? {
              method: "POST",
              body: JSON.stringify(fields),
              headers: { "content-type": "application/json", origin },
            }
          : {},
      ),
      db,
    );
    return { status: res.status, body: await res.json() };
  }
  return { api, sqlite };
}
const reader = { username: "CivicReader", key: newKey() };
const other = { username: "Reader2", key: newKey() };
const copy = fork(chinatown, "Follow the records · 华埠");
const draft = prepare(copy, "A second reading", ["Education", "华埠"]);
const publish = { account: reader, consent: true, edition: draft.data };
test("signup enforces case-insensitive ownership, reserved names, same origin and valid keys", async () => {
  const { api, sqlite } = setup();
  assert.equal(
    (await api("register", { account: reader }, "https://example.org")).status,
    403,
  );
  assert.equal(
    (await api("register", { account: { ...reader, username: "realJimJin" } }))
      .status,
    409,
  );
  assert.equal(
    (await api("register", { account: { ...reader, key: "a" } })).status,
    400,
  );
  assert.equal((await api("register", { account: reader })).status, 201);
  assert.equal(
    (await api("register", { account: { ...other, username: "civicreader" } }))
      .status,
    409,
  );
  assert.equal(
    (await api("login", { account: { ...reader, key: other.key } })).status,
    401,
  );
  assert.deepEqual(
    (await api("login", { account: { ...reader, username: "CIVICREADER" } }))
      .body,
    { username: reader.username },
  );
  assert.ok(
    !JSON.stringify(sqlite.prepare("select * from authors").all()).includes(
      reader.key,
    ),
  );
  assert.equal((await api("close", { account: reader })).status, 200);
  assert.equal((await api("login", { account: reader })).status, 401);
});
test("only the reviewed edition is sent and no account can publish as another user", async () => {
  const { api } = setup();
  const local = prepare(
    {
      ...copy,
      notes: [
        {
          id: "n",
          chapter: "request",
          author: "Private name",
          kind: "Note",
          body: "Private note",
        },
      ],
    },
    "A second reading",
    ["Education", "华埠"],
  );
  assert.deepEqual(local, draft);
  assert.ok(!JSON.stringify(local).includes(copy.id));
  assert.equal((await api("publish", publish)).status, 401);
  await api("register", { account: reader });
  for (const data of [
    { consent: false },
    { author: "realJimJin" },
    { edition: { ...draft.data, notes: [] } },
    { edition: { ...draft.data, author: other.username } },
    { edition: { ...draft.data, origin: "m-99" } },
    { edition: { ...draft.data, title: reader.key } },
    {
      edition: {
        ...draft.data,
        chapters: [copy.chapters[0], copy.chapters[0]],
      },
    },
    {
      edition: {
        ...draft.data,
        chapters: [
          {
            ...copy.chapters[0],
            sources: [{ name: "Broken", url: "javascript:bad" }],
          },
        ],
      },
    },
  ]) {
    assert.ok((await api("publish", { ...publish, ...data })).status >= 400);
  }
  assert.equal((await api("feed")).body.rows.length, 0);
  assert.equal((await api("publish", publish)).status, 201);
  assert.equal((await api("publish", publish)).status, 200);
  const feed = (await api("feed")).body;
  assert.equal(feed.rows.length, 1);
  assert.equal(listing(feed.rows[0]).author, reader.username);
  assert.ok(!JSON.stringify(feed).includes(reader.key));
});
test("different readers can find and fork a publication, with parent ID retained after import", async () => {
  const { api } = setup();
  await api("register", { account: reader });
  await api("register", { account: other });
  const first = listing((await api("publish", publish)).body);
  assert.equal(first.study.origin, "chinatown");
  assert.equal(routeFor(first.study, "outlays"), "#studies/m-1/outlays");
  const child = parseStudy(serialize(fork(first.study, "A follow-up")));
  assert.equal(child.origin, first.study.id);
  const post = prepare(child, "Another perspective", ["Education"]);
  const second = listing(
    (
      await api("publish", {
        account: other,
        edition: post.data,
        consent: true,
      })
    ).body,
  );
  assert.equal(second.study.origin, "m-1");
  assert.equal(second.author, other.username);
  assert.equal((await api("mine", { account: reader })).body.rows.length, 1);
  const rows = libraryWithSeed((await api("feed")).body.rows.map(listing));
  assert.equal(rows.length, 3);
  assert.equal(
    searchLibrary(rows, "@Reader2", "education", "newest")[0].study.id,
    second.study.id,
  );
  assert.equal(
    searchLibrary(rows, "2024_6672", "Boston", "updated")[0].number,
    1,
  );
  assert.equal(searchLibrary(rows, "唐人街", "Boston", "newest").length, 1);
  assert.equal(searchLibrary(rows, "", "Nonexistent", "newest").length, 0);
});
test("withdrawal is owner-only, revision checked, reversible and respects moderation", async () => {
  const { api, sqlite } = setup();
  await api("register", { account: reader });
  await api("register", { account: other });
  const {
    body: { id, revision },
  } = await api("publish", publish);
  assert.equal((await api("close", { account: reader })).status, 409);
  assert.equal(
    (await api("withdraw", { account: other, id, revision })).status,
    404,
  );
  assert.equal(
    (await api("withdraw", { account: reader, id, revision: 2 })).status,
    404,
  );
  assert.equal(
    (await api("report", { account: other, id, reason: "spam" })).status,
    200,
  );
  assert.equal(
    sqlite.prepare("select reason from flags").get()?.reason,
    "spam",
  );
  assert.equal(
    (await api("withdraw", { account: reader, id, revision })).status,
    200,
  );
  assert.equal((await api("study?id=" + id)).status, 404);
  assert.equal((await api("feed")).body.rows.length, 0);
  const next = (await api("publish", publish)).body;
  assert.equal(next.id, id);
  assert.equal(next.revision, 3);
  sqlite.exec("UPDATE publications SET state='hidden'");
  assert.equal((await api("feed")).body.rows.length, 0);
  assert.equal((await api("publish", publish)).status, 409);
});
test("public URLs preserve the original release and never include authentication", async (t) => {
  const { api } = setup();
  await api("register", { account: reader });
  await api("publish", publish);
  const urls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    urls.push(url);
    assert.equal(init.credentials, "omit");
    assert.equal(init.referrerPolicy, "no-referrer");
    const { status, body } = await api(url.split("/api/mandate/")[1]);
    return Response.json(body, { status });
  });
  const signal = new AbortController().signal;
  assert.equal((await loadPublic(1, signal)).rows.length, 1);
  assert.equal((await loadOne("m-1", signal))?.author, reader.username);
  assert.equal(await loadOne("p-1", signal), featured);
  assert.equal(await loadOne("../invalid", signal), undefined);
  assert.equal(await loadOne("m-99", signal), undefined);
  assert.equal(urls.length, 3);
});
test("draft limits, topic delimiters and duplicate topics", () => {
  assert.deepEqual(topicsFrom("Housing, education，housing,  "), [
    "Housing",
    "education",
  ]);
  const chapters = Array.from({ length: 40 }, (_, i) => ({
    ...copy.chapters[0],
    id: "test-" + i,
    body: "a".repeat(3200),
  }));
  assert.ok(prepare({ ...copy, chapters }, "Test", ["Test"]).error);
  assert.ok(prepare(copy, "", []).error);
});
test("registration throttling applies across usernames", async () => {
  const { api } = setup();
  for (let i = 0; i < 12; i++)
    assert.equal(
      (
        await api("register", {
          account: { username: "Member" + i, key: newKey() },
        })
      ).status,
      201,
    );
  assert.equal((await api("register", { account: other })).status, 429);
});
