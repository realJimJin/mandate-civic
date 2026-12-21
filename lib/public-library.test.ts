import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { service, type Database } from "../server/service";
import { chinatown, fork, parseStudy, serialize, routeFor } from "./studies";
import {
  prepare,
  listing,
  libraryWithSeed,
  searchLibrary,
  topicsFrom,
  loadPublic,
  loadProfile,
  profileRoute,
  loadOne,
  featured,
  home,
} from "./public-library";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { firebase } from "../server/identity";
import { testIdentity } from "../scripts/test-identity.mjs";
function setup(verified = true, ownerSetupEmail?: string) {
  const local = testIdentity(verified);
  const layer = firebase(local.project, "fixture", local.send);
  const sqlite = new DatabaseSync(":memory:");
  for (const file of readdirSync("server/drizzle")
    .filter((s) => s.endsWith(".sql"))
    .sort())
    sqlite.exec(readFileSync("server/drizzle/" + file, "utf8"));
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
      layer,
      ownerSetupEmail,
    );
    return { status: res.status, body: await res.json() };
  }
  return { api, sqlite, local };
}
const first = {
  username: "CivicReader",
  email: "reader@example.org",
  password: randomUUID(),
};
const second = {
  username: "Reader2",
  email: "other@example.org",
  password: randomUUID(),
};
const copy = fork(chinatown, "Follow the records · 华埠");
const draft = prepare(copy, "A second reading", ["Education", "华埠"]);
const login = (who = first) => ({
  username: who.username,
  password: who.password,
});
type Session = { username: string; token: string };
async function enrolled() {
  const state = setup();
  async function signup(fields: typeof first) {
    const { body } = await state.api("register", fields);
    assert.ok(body.token);
    return { username: body.username, token: body.token } as Session;
  }
  const reader = await signup(first),
    other = await signup(second);
  const publish = { account: reader, consent: true, edition: draft.data };
  return { ...state, reader, other, publish };
}
test("username sign-in, protected registration and private recovery email", async () => {
  const { api, sqlite } = setup();
  assert.equal(
    (await api("register", first, "https://example.org")).status,
    403,
  );
  assert.equal(
    (await api("register", { ...first, username: "realJimJin" })).status,
    409,
  );
  for (const bad of [
    { email: "nope" },
    { password: "too short" },
    { password: " ".repeat(15) },
    { key: "old" },
  ])
    assert.equal((await api("register", { ...first, ...bad })).status, 400);
  const { body } = await api("register", first);
  assert.equal(body.username, first.username);
  assert.ok(body.token);
  assert.equal(
    (await api("register", { ...second, username: "civicreader" })).status,
    409,
  );
  assert.equal(
    (await api("register", { ...first, username: "secondname" })).status,
    409,
  );
  assert.equal(
    (await api("login", { ...login(), password: second.password })).status,
    401,
  );
  const signed = await api("login", { ...login(), username: "CIVICREADER" });
  assert.equal(signed.body.username, first.username);
  assert.ok(!JSON.stringify(signed.body).includes(first.email));
  const stored = JSON.stringify(sqlite.prepare("SELECT * FROM authors").all());
  assert.ok(!stored.includes(first.password) && !stored.includes(body.token));
  assert.equal(
    (
      await api("close", {
        account: { username: body.username, token: body.token },
      })
    ).status,
    200,
  );
  assert.equal((await api("login", login())).status, 401);
});
test("verification gates access and a reset revokes earlier credentials", async () => {
  const { api, local } = setup(false);
  assert.deepEqual((await api("register", first)).body, {
    verify: true,
    sent: true,
  });
  assert.deepEqual(local.mail, [
    { email: first.email, requestType: "VERIFY_EMAIL" },
  ]);
  assert.deepEqual((await api("login", login())).body, { verify: true });
  assert.equal((await api("resend", login())).body.sent, true);
  local.verify(first.email);
  const logged = (await api("login", login())).body;
  const account = { username: logged.username, token: logged.token };
  assert.equal((await api("mine", { account })).status, 200);
  const expected = await api("reset", { email: first.email });
  assert.equal(expected.status, 200);
  assert.equal(local.mail.at(-1)?.requestType, "PASSWORD_RESET");
  assert.deepEqual(
    await api("reset", { email: "absent@example.org" }),
    expected,
  );
  const next = randomUUID();
  local.changePassword(first.email, next);
  assert.equal((await api("mine", { account })).status, 401);
  assert.equal((await api("login", login())).status, 401);
  assert.ok(
    (await api("login", { username: first.username, password: next })).body
      .token,
  );
  for (let i = 0; i < 3; i++)
    assert.deepEqual(await api("reset", { email: first.email }), expected);
  assert.equal(
    local.mail.filter((m) => m.requestType === "PASSWORD_RESET").length,
    2,
  );
});
test("migrating an author requires the existing key and a verified email, preserving study ownership", async () => {
  const { api, local, sqlite } = setup(false);
  const legacy = "mc_" + randomBytes(24).toString("base64url");
  const oldHash = createHash("sha256")
    .update("mandate/v1/civicreader/" + legacy)
    .digest("hex");
  sqlite
    .prepare(
      "INSERT INTO authors(id,username,key_hash,created_at) VALUES(14,?,?,?)",
    )
    .run(first.username, oldHash, new Date().toISOString());
  sqlite
    .prepare(
      "INSERT INTO publications(author_id,edition,created_at,updated_at) VALUES(14,?,?,?)",
    )
    .run(
      JSON.stringify(draft.data),
      new Date().toISOString(),
      new Date().toISOString(),
    );
  const fields = { ...first, legacy };
  assert.equal(
    (
      await api("upgrade", {
        ...fields,
        legacy: "mc_" + randomBytes(24).toString("base64url"),
      })
    ).status,
    401,
  );
  assert.equal(local.mail.length, 0);
  assert.equal((await api("upgrade", fields)).body.verify, true);
  assert.equal(
    sqlite.prepare("SELECT key_hash FROM authors WHERE id=14").get()?.key_hash,
    oldHash,
  );
  local.verify(first.email);
  const upgraded = (await api("upgrade", fields)).body;
  assert.ok(upgraded.token);
  assert.equal((await api("upgrade", fields)).status, 401);
  assert.equal(
    sqlite.prepare("SELECT key_hash FROM authors WHERE id=14").get()?.key_hash,
    "",
  );
  const entries = (
    await api("mine", {
      account: { username: first.username, token: upgraded.token },
    })
  ).body;
  assert.equal(entries.rows[0].id, "m-1");
  assert.ok(!JSON.stringify(entries).includes(first.email));
});
test("token and username must agree and Google revocations disable publishing", async () => {
  const { api, reader, other, local, publish } = await enrolled();
  assert.equal(
    (
      await api("publish", {
        ...publish,
        account: { ...reader, token: other.token },
      })
    ).status,
    401,
  );
  assert.equal(
    (await api("mine", { account: { ...reader, token: reader.token + "x" } }))
      .status,
    401,
  );
  local.users.get(first.email).validSince = String(
    Math.floor(Date.now() / 1000) + 2,
  );
  assert.equal((await api("publish", publish)).status, 401);
  assert.equal((await api("feed")).body.rows.length, 0);
});
test("only the reviewed edition is sent and no account can publish as another user", async () => {
  const { api, reader, other, publish } = await enrolled();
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
  assert.equal(
    (await api("publish", { ...publish, account: undefined })).status,
    401,
  );
  for (const data of [
    { consent: false },
    { author: "realJimJin" },
    { edition: { ...draft.data, notes: [] } },
    { edition: { ...draft.data, author: other.username } },
    { edition: { ...draft.data, origin: "m-99" } },
    { edition: { ...draft.data, title: reader.token } },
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
  assert.ok(!JSON.stringify(feed).includes(reader.token));
});
test("different readers can find and fork a publication, with parent ID retained after import", async () => {
  const { api, reader, other, publish } = await enrolled();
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
  const { api, sqlite, reader, other, publish } = await enrolled();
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
  const { api, reader, publish } = await enrolled();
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
  assert.deepEqual((await loadOne("p-1", signal))?.study, featured.study);
  assert.equal(await loadOne("../invalid", signal), undefined);
  assert.equal(await loadOne("m-99", signal), undefined);
  assert.equal(urls.length, 4);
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
    assert.ok(
      (
        await api("register", {
          ...first,
          username: "Member" + i,
          email: "member" + i + "@example.org",
        })
      ).body.token,
    );
  assert.equal((await api("register", second)).status, 429);
});

test("public profiles show only published research and aggregate counts", async () => {
  const { api, reader, other, publish, sqlite } = await enrolled();
  const url = "profile?username=CIVICreader";
  assert.deepEqual((await api(url)).body, {
    username: reader.username,
    followers: 0,
    published: 0,
    featured: false,
    rows: [],
    next: null,
  });
  assert.equal((await api("profile?username=MissingPerson")).status, 404);
  assert.equal((await api("profile?username=bad%2Fname")).status, 404);
  const {
    body: { id, revision },
  } = await api("publish", publish);
  const target = { account: other, author: reader.username };
  assert.equal((await api("follow", target)).body.followers, 1);
  const display = (await api(url)).body;
  assert.deepEqual(Object.keys(display).sort(), [
    "featured",
    "followers",
    "next",
    "published",
    "rows",
    "username",
  ]);
  assert.equal(display.rows[0].id, id);
  assert.equal(display.published, 1);
  for (const privateValue of [
    reader.token,
    other.username,
    first.email,
    second.email,
    first.password,
    "recovery_email",
    "auth_uid",
    "key_hash",
  ])
    assert.ok(!JSON.stringify(display).includes(privateValue));
  assert.equal(
    (await api("withdraw", { account: reader, id, revision })).status,
    200,
  );
  assert.equal((await api(url)).body.published, 0);
  assert.equal(
    (await api("following", { account: other })).body.rows.length,
    0,
  );
  await api("publish", publish);
  sqlite.exec("UPDATE publications SET state='hidden'");
  assert.equal((await api(url)).body.published, 0);
  assert.equal(
    (await api("following", { account: other })).body.rows.length,
    0,
  );
  sqlite.exec("UPDATE authors SET suspended=1 WHERE username='CivicReader'");
  assert.equal((await api(url)).status, 404);
  assert.deepEqual(
    (await api("following", { account: other })).body.authors,
    [],
  );
  assert.equal((await api("follow", target)).status, 404);
});
test("follow and unfollow are idempotent, private, authenticated and scoped to the account", async () => {
  const { api, reader, other, publish } = await enrolled();
  const target = { account: other, author: reader.username.toLowerCase() };
  assert.equal((await api("follow")).status, 404);
  assert.equal((await api("following")).status, 404);
  assert.equal((await api("follow", { author: reader.username })).status, 401);
  assert.equal(
    (await api("follow", target, "https://example.org")).status,
    403,
  );
  assert.equal(
    (await api("follow", { ...target, account: reader })).status,
    400,
  );
  assert.equal(
    (await api("follow", { ...target, reader: reader.username })).status,
    400,
  );
  assert.equal(
    (
      await api("follow", {
        ...target,
        account: { ...reader, token: other.token },
      })
    ).status,
    401,
  );
  assert.equal(
    (await api("follow", { ...target, author: "NotHere" })).status,
    404,
  );
  assert.equal((await api("relationship", target)).body.following, false);
  for (let i = 0; i < 2; i++)
    assert.deepEqual((await api("follow", target)).body, {
      following: true,
      followers: 1,
    });
  assert.deepEqual(
    (await api("following", { account: reader })).body.authors,
    [],
  );
  assert.equal(
    (await api("following", { account: reader, username: other.username }))
      .status,
    400,
  );
  const pub = (await api("publish", publish)).body;
  await api("publish", { ...publish, account: other });
  const signed = (await api("login", login(second))).body;
  const account = { username: signed.username, token: signed.token };
  assert.equal(
    (await api("relationship", { ...target, account })).body.following,
    true,
  );
  const feed = (await api("following", { account })).body;
  assert.deepEqual(feed.authors, [reader.username]);
  assert.deepEqual(
    feed.rows.map((r: { id: string }) => r.id),
    [pub.id],
  );
  assert.equal(feed.featured, false);
  for (let i = 0; i < 2; i++)
    assert.deepEqual((await api("unfollow", target)).body, {
      following: false,
      followers: 0,
    });
  assert.deepEqual((await api("following", { account })).body, {
    authors: [],
    rows: [],
    next: null,
    featured: false,
  });
});
test("the reserved Chinatown author is followable and follows do not survive account deletion", async () => {
  const { api, reader, other, sqlite } = await enrolled();
  const featuredURL = "profile?username=realjimjin";
  const target = { account: reader, author: "RealJimJin" };
  assert.equal((await api(featuredURL)).body.username, featured.author);
  assert.equal((await api(featuredURL)).body.published, 1);
  assert.equal((await api(featuredURL)).body.rows[0].id, "chinatown");
  for (let i = 0; i < 2; i++)
    assert.deepEqual((await api("follow", target)).body, {
      following: true,
      followers: 1,
    });
  assert.deepEqual((await api("following", { account: reader })).body, {
    authors: [featured.author],
    next: null,
    rows: (await api(featuredURL)).body.rows,
    featured: false,
  });
  assert.equal((await api("unfollow", target)).body.followers, 0);
  await api("follow", target);
  await api("follow", { account: other, author: reader.username });
  sqlite.exec("UPDATE authors SET suspended=1 WHERE username='CivicReader'");
  assert.equal((await api(featuredURL)).body.followers, 0);
  sqlite.exec("UPDATE authors SET suspended=0 WHERE username='CivicReader'");
  assert.equal((await api("close", { account: reader })).status, 200);
  assert.equal((await api(featuredURL)).body.followers, 0);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM follows").get()?.n, 0);
});
test("unverified accounts remain unavailable until successful verified sign-in", async () => {
  const { api, local } = setup(false);
  await api("register", first);
  const url = "profile?username=" + first.username;
  assert.equal((await api(url)).status, 404);
  await api("login", login());
  assert.equal((await api(url)).status, 404);
  local.verify(first.email);
  await api("login", login());
  assert.equal((await api(url)).status, 200);
});
test("profiles and private feeds paginate independently of library pages, without skipping studies after new publications", async () => {
  const { api, reader, other, sqlite } = await enrolled();
  await api("follow", { account: other, author: reader.username });
  await api("follow", { account: other, author: featured.author });
  const add = sqlite.prepare(
    "INSERT INTO publications(author_id,edition,created_at,updated_at) SELECT id,?,?,? FROM authors WHERE username=?",
  );
  const stamp = new Date().toISOString();
  for (let i = 1; i <= 30; i++)
    add.run(
      JSON.stringify({ ...draft.data, title: "Edition " + i }),
      stamp,
      stamp,
      reader.username,
    );
  const url = "profile?username=" + reader.username;
  const page = (await api(url)).body;
  assert.equal(page.published, 30);
  assert.equal(page.rows.length, 12);
  assert.equal(page.rows[0].id, "m-30");
  const feed = (await api("following", { account: other })).body;
  assert.deepEqual(feed.rows, page.rows);
  assert.equal(feed.featured, false);
  add.run(
    JSON.stringify({ ...draft.data, title: "Added later" }),
    stamp,
    stamp,
    reader.username,
  );
  const older = (await api(url + "&before=" + page.next)).body;
  assert.equal(older.rows[0].id, "m-18");
  const last = (await api("following", { account: other, before: older.next }))
    .body;
  assert.equal(last.rows.length, 7);
  assert.equal(last.rows.at(-2).id, "m-1");
  assert.equal(last.rows.at(-1).id, "chinatown");
  assert.equal(last.featured, false);
  assert.equal(last.next, null);
  assert.equal(
    (await api("following", { account: other, before: -1 })).status,
    400,
  );
});
test("public profile links and the archived author preserve the public identity", async (t) => {
  const { api } = setup();
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(init.credentials, "omit");
    assert.equal(init.referrerPolicy, "no-referrer");
    const { body, status } = await api(url.split("/api/mandate/")[1]);
    return Response.json(body, { status });
  });
  const founder = await loadProfile("REALJIMJIN");
  assert.equal(profileRoute(founder!.username), "#studies/@realJimJin");
  assert.equal(founder?.rows[0].study.id, "chinatown");
  assert.equal(await loadProfile("no/such/person"), null);
});

test("provision once, verify identity, revise and restore the original without changing links", async () => {
  const { api, local, sqlite } = setup(false, first.email);
  const name = featured.author;
  assert.equal((await api("register", first)).status, 409);
  assert.equal(
    (await api("register", { ...second, username: name })).status,
    409,
  );
  await api("reset", { email: first.email });
  const owner = sqlite
    .prepare("SELECT auth_uid,recovery_email FROM authors WHERE username=?")
    .get(name)!;
  assert.equal(owner.auth_uid, local.users.get(first.email)?.localId);
  assert.equal(owner.recovery_email, first.email);
  assert.equal(local.mail.at(-1)?.requestType, "PASSWORD_RESET");
  local.changePassword(first.email, first.password);
  const creds = { username: name, password: first.password };
  assert.equal((await api("login", creds)).body.verify, true);
  local.verify(first.email);
  const { token } = (await api("login", creds)).body;
  const account = { username: name, token };
  const original = (await api("mine", { account })).body.rows[0];
  assert.deepEqual(listing(original).study, chinatown);
  assert.equal((await api("follow", { account, author: name })).status, 400);
  await api("register", second);
  local.verify(second.email);
  const other = {
    username: second.username,
    token: (await api("login", login(second))).body.token,
  };
  assert.equal((await api("mine", { account: other })).body.rows.length, 0);
  assert.equal(
    (
      await api("bio", {
        account: { username: name, token: other.token },
        bio: "unrelated",
      })
    ).status,
    401,
  );
  const bio = "Researching civic records.";
  await api("bio", { account, bio });
  const url = "profile?username=" + name;
  const page = (await api(url)).body;
  assert.equal(page.bio, bio);
  assert.ok(!JSON.stringify(page).includes(first.email));
  const update = {
    account,
    id: "chinatown",
    revision: original.revision,
    consent: true,
    edition: { ...original.edition, summary: "A corrected summary." },
  };
  assert.equal(
    (await api("revise", { ...update, account: other })).status,
    409,
  );
  assert.equal(
    (
      await api("revise", {
        ...update,
        edition: {
          ...update.edition,
          chapters: update.edition.chapters.slice(1),
        },
      })
    ).status,
    400,
  );
  const changed = (await api("revise", update)).body;
  assert.equal(changed.revision, 2);
  assert.equal((await api("revise", update)).status, 409);
  assert.equal(
    (await api("feed")).body.original.edition.summary,
    update.edition.summary,
  );
  await api("follow", { account: other, author: name });
  assert.equal(
    (await api("following", { account: other })).body.rows[0].revision,
    2,
  );
  const remove = { id: "chinatown", account, revision: 2 };
  assert.equal(
    (await api("withdraw", { ...remove, account: other })).status,
    404,
  );
  assert.equal((await api("withdraw", remove)).status, 200);
  assert.equal((await api("feed")).body.original, null);
  assert.equal((await api(url)).body.published, 0);
  assert.equal((await api("study?id=chinatown")).status, 404);
  assert.equal((await api("mine", { account })).body.archived, 3);
  assert.equal(
    (await api("restore", { ...remove, revision: 3, account: other })).status,
    404,
  );
  assert.equal((await api("restore", { ...remove, revision: 3 })).status, 200);
  assert.equal((await api("study?id=chinatown")).body.revision, 4);
  assert.equal((await api("close", { account })).status, 409);
});
test("existing identities cannot claim the founder handle via a reset", async () => {
  const { api, local, sqlite } = setup(true, first.email);
  await local.send(
    "https://identitytoolkit.googleapis.com/v1/accounts:signUp",
    { body: JSON.stringify(first) },
  );
  await api("reset", { email: first.email });
  assert.equal(
    sqlite
      .prepare("SELECT auth_uid FROM authors WHERE username=?")
      .get(featured.author)?.auth_uid,
    null,
  );
  assert.equal(
    (
      await api("login", {
        username: featured.author,
        password: first.password,
      })
    ).status,
    401,
  );
});
