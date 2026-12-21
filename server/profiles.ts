import { z } from "zod";
import { accountSchema, featured, handle } from "../lib/public-library";
import type { Database } from "./service";
import { view, visible, type Row } from "./publications";

// The archived investigation predates accounts. NULL in follows.author_id
// identifies its reserved author, whose handle is never open for registration.
// All other follows refer to a permanent author ID, not a reusable username.
type Author = { id: number | null; username: string };
const pageSize = 12;
const cursor = z.number().int().positive().max(9999999999);
const feedFields = z.strictObject({
  account: accountSchema,
  before: cursor.optional(),
});
const targetFields = z.strictObject({ account: accountSchema, author: handle });
const visibleAuthor =
  "a.suspended=0 AND (a.profile_active=1 OR EXISTS (SELECT 1 FROM publications pub WHERE pub.author_id=a.id AND pub.state='public'))";
async function findAuthor(
  db: Database,
  username: string,
): Promise<Author | null> {
  if (username.toLowerCase() === featured.author.toLowerCase())
    return { id: null, username: featured.author };
  return db
    .prepare(
      "SELECT a.id,a.username FROM authors a WHERE a.username=? AND " +
        visibleAuthor,
    )
    .bind(username)
    .first<Author>();
}
async function countFollowers(db: Database, author: Author) {
  const row = await db
    .prepare(
      "SELECT COUNT(*) AS n FROM follows f JOIN authors r ON r.id=f.reader_id WHERE f.author_id IS ? AND r.suspended=0",
    )
    .bind(author.id)
    .first<{ n: number }>();
  return row?.n ?? 0;
}
async function editions(
  db: Database,
  scope: "author" | "following",
  id: number,
  before?: number,
) {
  const filter =
    scope === "author"
      ? "p.author_id=?"
      : "p.author_id IN (SELECT author_id FROM follows WHERE reader_id=?)";
  const { results } = await db
    .prepare(
      view +
        " AND " +
        filter +
        (before ? " AND p.id<?" : "") +
        " ORDER BY p.id DESC LIMIT ?",
    )
    .bind(id, ...(before ? [before] : []), pageSize + 1)
    .all<Row>();
  return {
    rows: results.slice(0, pageSize).map(visible),
    next: results.length > pageSize ? results[pageSize - 1].id : null,
  };
}
export async function profile(db: Database, params: URLSearchParams) {
  const name = handle.safeParse(params.get("username"));
  const before = cursor
    .optional()
    .safeParse(params.has("before") ? Number(params.get("before")) : undefined);
  if (!name.success || !before.success) return null;
  const author = await findAuthor(db, name.data);
  if (!author) return null;
  const followers = await countFollowers(db, author);
  if (author.id === null)
    return {
      username: author.username,
      followers,
      published: 1,
      featured: true,
      rows: [],
      next: null,
    };
  const count = await db
    .prepare(
      "SELECT COUNT(*) AS n FROM publications WHERE author_id=? AND state='public'",
    )
    .bind(author.id)
    .first<{ n: number }>();
  const page = await editions(db, "author", author.id, before.data);
  return {
    username: author.username,
    followers,
    published: count?.n ?? 0,
    featured: false,
    ...page,
  };
}

export async function relationship(
  db: Database,
  reader: number,
  action: "relationship" | "follow" | "unfollow",
  body: unknown,
) {
  const fields = targetFields.safeParse(body);
  if (!fields.success) return { error: "Choose a valid author." };
  const author = await findAuthor(db, fields.data.author);
  if (!author) return null;
  if (reader === author.id && action !== "relationship")
    return { error: "You can’t follow yourself." };
  if (action === "follow") {
    await db
      .prepare(
        "INSERT INTO follows(reader_id,author_id) VALUES(?,?) ON CONFLICT DO NOTHING",
      )
      .bind(reader, author.id)
      .run();
  } else if (action === "unfollow") {
    await db
      .prepare("DELETE FROM follows WHERE reader_id=? AND author_id IS ?")
      .bind(reader, author.id)
      .run();
  }
  const match = await db
    .prepare(
      "SELECT 1 AS present FROM follows WHERE reader_id=? AND author_id IS ?",
    )
    .bind(reader, author.id)
    .first<{ present: number }>();
  return { following: !!match, followers: await countFollowers(db, author) };
}

export async function following(db: Database, reader: number, body: unknown) {
  const fields = feedFields.safeParse(body);
  if (!fields.success) return null;
  const page = await editions(db, "following", reader, fields.data.before);
  const { results } = await db
    .prepare(
      "SELECT COALESCE(a.username,?) AS username FROM follows f LEFT JOIN authors a ON a.id=f.author_id WHERE f.reader_id=? AND (f.author_id IS NULL OR (" +
        visibleAuthor +
        ")) ORDER BY username COLLATE NOCASE",
    )
    .bind(featured.author, reader)
    .all<{ username: string }>();
  const authors = results.map((r) => r.username);
  // The archived study is older than every user-submitted publication.
  return {
    ...page,
    authors,
    featured: !page.next && authors.includes(featured.author),
  };
}
