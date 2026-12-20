import test from "node:test";
import assert from "node:assert/strict";
import { chinatown, fork, parseStudy, serialize, routeFor } from "./studies";
import {
  featured,
  prepare,
  parsePublication,
  libraryWithSeed,
  searchLibrary,
  topicsFrom,
  loadPublic,
  loadOne,
  apiIssues,
} from "./public-library";
const posted = prepare(chinatown, featured.summary, featured.topics);
const issue = {
  number: 1,
  user: { login: "realJimJin", id: 51539585 },
  created_at: "2026-12-20T01:00:00Z",
  updated_at: "2026-12-20T02:10:00Z",
  title: posted.title,
  body: posted.body,
  state: "open",
  comments: 3,
  labels: [],
};
const reader = { login: "IndependentReader", id: 123 };
const copy = fork(chinatown, "Follow the records · 华埠");
const edition = prepare(copy, "A second reading", ["Education", "华埠"]);
const community = {
  ...issue,
  number: 2,
  user: reader,
  title: edition.title,
  body: edition.body,
  created_at: "2026-12-21T02:00:00Z",
};
test("publisher posts only the public edition and keeps annotations private", () => {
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
  assert.deepEqual(local, edition);
  assert.ok(local.body && local.url);
  assert.ok(!local.body.includes(copy.id) && !local.body.includes("Private"));
  const url = new URL(local.url);
  assert.equal(url.origin, "https://github.com");
  assert.equal(url.searchParams.get("body"), local.body);
  assert.equal(url.searchParams.get("title"), local.title);
  assert.equal(posted.paste, false);
  assert.deepEqual(topicsFrom("Housing, education，housing,  "), [
    "Housing",
    "education",
  ]);
});
test("only the owner's unchanged edition maps to the interactive lesson", () => {
  const item = parsePublication(issue)!;
  assert.equal(item.study, chinatown);
  assert.equal(parsePublication({ ...issue, user: reader })!.study.id, "p-1");
  assert.equal(
    parsePublication({
      ...issue,
      body: issue.body!.replace("repair the roof", "replace all windows"),
    })!.study.id,
    "p-1",
  );
  assert.equal(libraryWithSeed([item, item]).length, 1);
  assert.equal(libraryWithSeed([])[0].study, chinatown);
});
test("public forks retain the immediate parent, chapter permalinks and attribution after import", () => {
  const p = parsePublication({
    ...community,
    body: community.body!.replaceAll("\n", "\r\n"),
  })!;
  assert.equal(p.author, "IndependentReader");
  assert.equal(p.study.origin, "chinatown");
  assert.equal(routeFor(p.study, "outlays"), "#studies/p-2/outlays");
  const child = fork(p.study, "Third study");
  assert.equal(parseStudy(serialize(child)).origin, "p-2");
  const data = prepare(child, "Example", ["Education"]);
  assert.equal(
    parsePublication({ ...community, body: data.body, number: 3 })!.study
      .origin,
    "p-2",
  );
  assert.equal(
    parsePublication({ ...community, body: data.body, number: 2 }),
    undefined,
  );
});
test("withdrawn, moderated, malformed, injected, duplicate chapter and unrelated records are excluded", () => {
  for (const patch of [
    { state: "closed" },
    { labels: [{ name: "Spam" }] },
    { labels: [{ name: "hidden" }] },
    { pull_request: {} },
    { title: "Ordinary issue" },
    { body: null },
    { body: "Broken" },
    { user: null },
    {
      body: issue
        .body!.replace("https://", "http://")
        .replace("https://pressley.house.gov", "javascript:"),
    },
    { body: issue.body!.replace('"id": "request"', '"id": "outlays"') },
    { body: issue.body!.replace('"topics":', '"author":"staff","topics":') },
    { body: issue.body!.repeat(2) },
  ]) {
    assert.equal(parsePublication({ ...issue, ...patch }), undefined);
  }
});
test("search filters by source, language, topic and GitHub account", () => {
  const rows = libraryWithSeed([
    parsePublication(issue)!,
    parsePublication(community)!,
  ]);
  assert.equal(
    searchLibrary(rows, "@independentreader", "education", "newest")[0].number,
    2,
  );
  assert.equal(
    searchLibrary(rows, "2024_6672", "Boston", "updated")[0].number,
    1,
  );
  assert.equal(searchLibrary(rows, "唐人街", "Boston", "newest").length, 1);
  assert.equal(searchLibrary(rows, "", "Nonexistent", "newest").length, 0);
  assert.deepEqual(
    searchLibrary(rows, "", "", "newest").map((x) => x.number),
    [2, 1],
  );
});
test("long posts use the copy fallback and oversized editions fail before posting", () => {
  const chapters = Array.from({ length: 40 }, (_, i) => ({
    ...copy.chapters[0],
    id: "test-" + i,
    body: "a".repeat(3200),
  }));
  const medium = prepare({ ...copy, chapters: chapters.slice(0, 4) }, "Test", [
    "Test",
  ]);
  assert.ok(medium.paste);
  assert.ok(!medium.url.includes("body="));
  assert.equal(
    parsePublication({ ...community, body: medium.body })?.study.chapters
      .length,
    4,
  );
  assert.ok(prepare({ ...copy, chapters }, "Test", ["Test"]).error);
  assert.ok(prepare(copy, "", []).error);
});
test("anonymous feed reads only the public endpoint, handles pagination and validates deep links", async (t) => {
  const urls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    urls.push(url);
    assert.equal(init.credentials, "omit");
    assert.equal(init.referrerPolicy, "no-referrer");
    if (url.endsWith("/2")) return Response.json(community);
    if (url.endsWith("/8")) return new Response(null, { status: 404 });
    if (url.includes("page=4")) return new Response(null, { status: 403 });
    return Response.json([issue, community, { title: "not a study" }], {
      headers: { Link: '<...>; rel="next"' },
    });
  });
  const signal = new AbortController().signal;
  const list = await loadPublic(1, signal);
  assert.equal(list.more, true);
  assert.equal(list.rows.length, 2);
  assert.equal((await loadOne("p-2", signal))?.author, reader.login);
  assert.equal(await loadOne("p-8", signal), undefined);
  assert.equal(await loadOne("../other/repo", signal), undefined);
  await assert.rejects(() => loadPublic(4, signal));
  assert.equal(urls.length, 4);
  assert.ok(urls.every((u) => u.startsWith(apiIssues)));
});
