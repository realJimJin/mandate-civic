import { z } from "zod";
import { chapterSchema, chinatown, type Study } from "./studies";

export const repoIssues = "https://github.com/realJimJin/mandate-civic/issues";
export const home = "https://mandatecivic.org/";
export const hosted = "https://mandate-civic.realjemeny246.chatgpt.site/";
export const bioSchema = z
  .string()
  .trim()
  .max(240)
  .regex(/^[^\u202a-\u202e\u2066-\u2069]*$/);
export const publicId = /^(?:p-1|m-[1-9]\d{0,9})$/;
export const canWrite = () =>
  typeof window !== "undefined" &&
  [
    new URL(home).origin,
    new URL(hosted).origin,
    "http://localhost:49389",
    "http://127.0.0.1:49389",
  ].includes(window.location.origin);
export const handle = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{2,23}$/);
export const legacyFormat = z.string().regex(/^mc_[A-Za-z0-9_-]{32}$/);
export const accountSchema = z.strictObject({
  username: handle,
  token: z.string().min(32).max(8192),
});
export type Account = z.infer<typeof accountSchema>;
export const passwordMin = 15;
export const passwordMax = 128;
export const recoveryEmail = z.email().max(254);
const oneLine = (limit: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(limit)
    .regex(/^[^\r\n\u202a-\u202e\u2066-\u2069]+$/);
export const editionSchema = z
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
export type Edition = z.infer<typeof editionSchema>;

export type Listing = {
  study: Study;
  summary: string;
  topics: string[];
  author: string;
  number: number;
  created: string;
  updated: string;
  comments: number;
  revision?: number;
};
export const featured: Listing = {
  study: chinatown,
  summary:
    "Follow a Boston child care grant from the first request to a site visit. What do the records prove about the work at the center?",
  topics: ["Public spending", "Education", "Boston"],
  author: "realJimJin",
  number: 1,
  created: "2026-12-20T13:38:37Z",
  updated: "2026-12-20T13:38:37Z",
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
  if (new TextEncoder().encode(JSON.stringify(data)).length > 120000)
    return { error: "Split this study into parts of up to 120 KB." } as const;
  return { data } as const;
}

export const entrySchema = z.strictObject({
  id: z.union([z.literal("chinatown"), z.string().regex(/^m-[1-9]\d{0,9}$/)]),
  author: handle,
  edition: editionSchema,
  revision: z.number().int().positive(),
  created: z.iso.datetime(),
  updated: z.iso.datetime(),
});
export function listing(raw: unknown): Listing {
  const {
    id,
    author,
    edition: { summary, topics, ...content },
    created,
    updated,
    revision,
  } = entrySchema.parse(raw);
  return {
    study: { ...content, id, version: 1, notes: [] },
    summary,
    topics,
    author,
    number: id === "chinatown" ? 1 : 0,
    created,
    updated,
    comments: 0,
    revision,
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
const endpoint = () =>
  new URL(
    "/api/mandate/",
    canWrite() && window.location.origin.startsWith("http:")
      ? window.location.origin
      : hosted,
  ).href;
export async function loadPublic(page: number, signal: AbortSignal) {
  const res = await fetch(endpoint() + "feed?page=" + page, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
  });
  if (!res.ok) throw Error(String(res.status));
  const data = await res.json();
  return {
    rows: (data.rows as unknown[]).map(listing),
    more: data.more === true,
    original:
      data.original === null
        ? null
        : data.original
          ? listing(data.original)
          : featured,
  };
}
export async function loadOne(id: string, signal: AbortSignal) {
  if (!publicId.test(id)) return;
  if (id === "p-1") id = "chinatown";
  const res = await fetch(endpoint() + "study?id=" + id, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
  });
  if (res.status === 404 || res.status === 410) return;
  if (!res.ok) throw Error(String(res.status));
  const item = listing(await res.json());
  if (item.study.id === id) return item;
}
export const profileRoute = (name: string) => "#studies/@" + handle.parse(name);
const count = z.number().int().nonnegative();
const collection = z.object({
  rows: z.array(entrySchema),
  next: z.number().positive().int().nullable(),
  featured: z.boolean(),
});
const profileSchema = collection.extend({
  username: handle,
  bio: bioSchema.optional(),
  published: count,
  followers: count,
});
const followingSchema = collection.extend({ authors: z.array(handle) });
const relationshipSchema = z.object({
  following: z.boolean(),
  followers: count,
});
function readPage<T extends z.infer<typeof collection>>(data: T) {
  const rows = data.rows.map(listing);
  if (data.featured) rows.push(featured);
  return { ...data, rows } as Omit<T, "rows"> & { rows: Listing[] };
}
export async function loadProfile(
  username: string,
  before?: number,
  signal?: AbortSignal,
) {
  if (!handle.safeParse(username).success) return null;
  const params = new URLSearchParams({ username });
  if (before) params.set("before", String(before));
  const res = await fetch(endpoint() + "profile?" + params, {
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    signal: signal ?? AbortSignal.timeout(15000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw Error("Couldn’t load this profile.");
  const profile = profileSchema.parse(await res.json());
  if (profile.username.toLowerCase() !== username.toLowerCase())
    throw Error("Wrong author.");
  return readPage(profile);
}
export async function loadFollowing(account: Account, before?: number) {
  return readPage(
    followingSchema.parse(await post("following", { account, before })),
  );
}
export async function relationship(
  account: Account,
  author: string,
  action: "follow" | "unfollow" | "relationship" = "relationship",
) {
  return relationshipSchema.parse(await post(action, { account, author }));
}

export function accountRequest(
  path:
    | "bio"
    | "revise"
    | "restore"
    | "publish"
    | "withdraw"
    | "mine"
    | "report"
    | "close",
  account: Account,
  fields: Record<string, unknown> = {},
) {
  return post(path, { account, ...fields });
}
export function authenticate(
  path: "register" | "login" | "reset" | "upgrade" | "resend",
  fields: Record<string, string>,
) {
  return post(path, fields);
}
async function post(path: string, body: Record<string, unknown>) {
  if (!canWrite()) throw Error("Open the Mandate app to continue.");
  let response;
  try {
    response = await fetch(endpoint() + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      referrerPolicy: "origin",
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw Error(
      "Could not reach Mandate. Check your connection and try again.",
    );
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw Error(
      result?.error || "Mandate is unavailable. Please try again later.",
    );
  return result;
}
