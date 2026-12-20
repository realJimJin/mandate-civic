import { z } from "zod";
import { chapterSchema, chinatown, type Study } from "./studies";

export const repoIssues = "https://github.com/realJimJin/mandate-civic/issues";
export const apiIssues =
  "https://api.github.com/repos/realJimJin/mandate-civic/issues";
export const home = "https://realjimjin.github.io/mandate-civic/";
export const publicId = /^p-[1-9]\d{0,9}$/;
export const prefix = "[Mandate Study] ";
const marker = "<!-- mandate-study:v1 -->";
const fence = "~~~";
const maxBody = 64000;
const oneLine = (limit: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(limit)
    .regex(/^[^\r\n\u202a-\u202e\u2066-\u2069]+$/);
const editionSchema = z
  .strictObject({
    title: oneLine(110),
    summary: oneLine(240),
    topics: z.array(oneLine(32)).min(1).max(3),
    origin: z
      .union([z.literal("chinatown"), z.string().regex(publicId)])
      .optional(),
    chapters: z.array(chapterSchema).min(1).max(40),
  })
  .refine(
    (s) => new Set(s.chapters.map((c) => c.id)).size === s.chapters.length,
  );
type Edition = z.infer<typeof editionSchema>;

export type Listing = {
  study: Study;
  summary: string;
  topics: string[];
  author: string;
  number: number;
  created: string;
  updated: string;
  comments: number;
};
export const featured: Listing = {
  study: chinatown,
  summary:
    "Follow a Boston child care grant from the first request to a site visit. What do the records prove about the work at the center?",
  topics: ["Public spending", "Education", "Boston"],
  author: "Mandate Civic",
  number: 0,
  created: "",
  updated: "",
  comments: 0,
};
export function topicsFrom(value: string) {
  const topics = value
    .split(/[,，]/)
    .map((t) => t.trim())
    .filter(Boolean);
  return topics.filter(
    (t, i) =>
      topics.findIndex((v) => v.toLowerCase() === t.toLowerCase()) === i,
  );
}
export function prepare(study: Study, summary: string, topics: string[]) {
  // Whitelist fields. Never pass a draft, shared URL, display name or notebook through.
  const result = editionSchema.safeParse({
    title: study.title,
    summary,
    topics,
    origin: study.origin,
    chapters: study.chapters,
  });
  if (!result.success)
    return {
      error:
        "Add a short summary and one to three topics of up to 32 characters each. Use a single line for each field.",
    } as const;
  const data = result.data;
  const title =
    prefix + data.title.replace(/[@#]/g, (c) => (c === "@" ? "＠" : "＃"));
  const body = [
    ...(study.id === chinatown.id
      ? [
          "[Read the Chinatown funding investigation](" +
            home +
            "#studies/chinatown)",
        ]
      : []),
    "[Open Mandate Studies](" +
      home +
      "#studies) · " +
      data.chapters.length +
      (data.chapters.length === 1 ? " chapter" : " chapters"),
    ...(data.origin
      ? ["[View the source study](" + home + "#studies/" + data.origin + ")"]
      : []),
    "Use this thread to discuss the evidence and suggest corrections. Please leave out personal information.",
    "<details><summary>Public study and source links</summary>",
    marker +
      "\n" +
      fence +
      "json\n" +
      JSON.stringify(data, null, 2) +
      "\n" +
      fence,
    "</details>",
  ].join("\n\n");
  if (body.length > maxBody)
    return {
      error:
        "This edition is too large for one public post. Shorten the chapters or split the investigation into parts.",
    } as const;
  const start = repoIssues + "/new?" + new URLSearchParams({ title });
  const full = start + "&" + new URLSearchParams({ body });
  // Browsers and GitHub limit the length of pre-filled URLs.
  const paste = full.length > 6500;
  return { title, body, data, paste, url: paste ? start : full } as const;
}

const ghIssue = z.object({
  number: z.number().int().positive().max(9999999999),
  state: z.literal("open"),
  title: z.string().startsWith(prefix),
  body: z.string().max(65536),
  user: z.object({
    login: z.string().regex(/^[a-z0-9-]+$/i),
    id: z.number().int().positive(),
  }),
  created_at: z.iso.datetime(),
  updated_at: z.iso.datetime(),
  comments: z.number().int().nonnegative(),
  pull_request: z.never().optional(),
  labels: z.array(z.object({ name: z.string() })).optional(),
});
export function parsePublication(raw: unknown): Listing | undefined {
  const result = ghIssue.safeParse(raw);
  if (!result.success) return;
  const issue = result.data;
  if (
    issue.labels?.some((l) =>
      ["spam", "invalid", "hidden", "duplicate"].includes(l.name.toLowerCase()),
    )
  )
    return;
  const lines = issue.body
    .replaceAll("\r\n", "\n")
    .split(marker + "\n" + fence + "json\n");
  if (lines.length !== 2) return;
  const data = lines[1].split("\n" + fence);
  if (data.length !== 2) return;
  let edition: Edition;
  try {
    edition = editionSchema.parse(JSON.parse(data[0]));
  } catch {
    return;
  }
  const { summary, topics, ...content } = edition;
  const id = "p-" + issue.number;
  if (
    content.origin === id ||
    (content.origin?.startsWith("p-") &&
      Number(content.origin.slice(2)) >= issue.number)
  )
    return;
  // Only the official publisher can connect the unchanged teaching edition
  // to the interactive lesson. No contributor-supplied author or verified flag.
  const lesson =
    issue.user.id === 51539585 &&
    !content.origin &&
    content.title === chinatown.title &&
    JSON.stringify(content.chapters) === JSON.stringify(chinatown.chapters);
  return {
    study: lesson ? chinatown : { ...content, id, version: 1, notes: [] },
    summary,
    topics,
    author: issue.user.login,
    number: issue.number,
    created: issue.created_at,
    updated: issue.updated_at,
    comments: issue.comments,
  };
}
export function libraryWithSeed(rows: Listing[]) {
  const byId = new Map<string, Listing>();
  for (const item of rows) byId.set(item.study.id, item);
  if (!byId.has("chinatown")) byId.set("chinatown", featured);
  return [...byId.values()];
}
export function searchLibrary(
  rows: Listing[],
  query: string,
  topic: string,
  order: string,
) {
  const terms = query.trim().normalize("NFKC").toLowerCase().split(/\s+/);
  const found = rows.filter((item) => {
    if (
      topic &&
      !item.topics.some((t) => t.toLowerCase() === topic.toLowerCase())
    )
      return false;
    if (!query.trim()) return true;
    const words = [
      item.study.title,
      item.summary,
      "@" + item.author,
      ...item.topics,
      ...(item.study.id === "chinatown"
        ? ["Mandate Civic 华埠 唐人街 波士顿 波士頓"]
        : []),
      ...item.study.chapters.flatMap((c) => [
        c.title,
        c.body,
        ...c.sources.flatMap((s) => [s.name, s.url]),
      ]),
    ]
      .join(" ")
      .normalize("NFKC")
      .toLowerCase();
    return terms.every((t) => words.includes(t));
  });
  return found.sort((a, b) =>
    order === "title"
      ? a.study.title.localeCompare(b.study.title)
      : order === "updated"
        ? b.updated.localeCompare(a.updated)
        : b.created.localeCompare(a.created),
  );
}
export async function loadPublic(page: number, signal: AbortSignal) {
  const url =
    apiIssues +
    "?state=open&sort=created&direction=desc&per_page=100&page=" +
    page;
  const res = await fetch(url, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
  });
  if (!res.ok) throw Error(String(res.status));
  const items: unknown = await res.json();
  if (!Array.isArray(items)) throw Error("Invalid feed");
  const rows = items.map(parsePublication).filter((x): x is Listing => !!x);
  const more =
    res.headers.get("link")?.includes('rel="next"') ?? items.length === 100;
  return { rows, more };
}
export async function loadOne(id: string, signal: AbortSignal) {
  if (!publicId.test(id)) return;
  const res = await fetch(apiIssues + "/" + id.slice(2), {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
  });
  if (res.status === 404 || res.status === 410) return;
  if (!res.ok) throw Error(String(res.status));
  const item = parsePublication(await res.json());
  if (item?.number === Number(id.slice(2))) return item;
}
