import { z } from "zod";
import { accountSchema, editionSchema } from "../lib/public-library";

type Scalar = string | number;
export interface Database {
  prepare(sql: string): {
    bind(...params: Scalar[]): {
      first<T>(): Promise<T | null>;
      all<T>(): Promise<{ results: T[] }>;
      run(): Promise<unknown>;
    };
  };
}
type Row = {
  id: number;
  username: string;
  edition: string;
  revision: number;
  created_at: string;
  updated_at: string;
};
const view =
  "SELECT p.id,a.username,p.edition,p.created_at,p.updated_at,p.revision FROM publications p JOIN authors a ON a.id=p.author_id WHERE p.state='public' AND a.suspended=0";
const visible = (r: Row) => ({
  id: "m-" + r.id,
  author: r.username,
  edition: JSON.parse(r.edition),
  revision: r.revision,
  created: r.created_at,
  updated: r.updated_at,
});
const reserved =
  /^(?:mandate.*|real_?jim_?jin|jimjin|admin(?:istrator)?|moderator|support|official|staff|system|root|help|security|deleted|anonymous)$/i;
const id = z.string().regex(/^m-[1-9]\d{0,9}$/);
const auth = z.strictObject({ account: accountSchema });
const edit = z.strictObject({
  account: accountSchema,
  id,
  revision: z.number().int().positive(),
});
const submit = z.strictObject({
  account: accountSchema,
  edition: editionSchema,
  consent: z.literal(true),
});
const flag = z.strictObject({
  account: accountSchema,
  id,
  reason: z.enum(["spam", "privacy", "abuse", "source"]),
});
const now = () => new Date().toISOString();
const headers = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Access-Control-Allow-Origin": "*",
};
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers });
const problem = (error: string, status = 400) => json({ error }, status);
const missing = () => problem("This study is unavailable.", 404);
const invalid = () => problem("Check the username and sign-in key.", 401);
const limited = () =>
  problem("Too many requests. Please try again later.", 429);
const bytes = (s: string) => new TextEncoder().encode(s);
async function digest(value: string) {
  const buffer = await crypto.subtle.digest("SHA-256", bytes(value));
  return Array.from(new Uint8Array(buffer), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
async function throttle(
  db: Database,
  scope: string,
  subject: string,
  max: number,
) {
  const minute = Math.floor(Date.now() / 60000),
    window = scope === "signup" ? 60 : 10;
  const expires = minute - (minute % window) + window;
  const bucket = await digest(scope + "/" + expires + "/" + subject);
  const r = await db
    .prepare(
      "INSERT INTO request_counts(bucket,hits,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits",
    )
    .bind(bucket, expires)
    .first<{ hits: number }>();
  if (r?.hits === 1)
    await db
      .prepare("DELETE FROM request_counts WHERE expires<=?")
      .bind(minute)
      .run();
  return !r || r.hits > max;
}
async function readBody(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let raw = "",
    size = 0;
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.byteLength;
    if (size > 125000) {
      await reader.cancel();
      return;
    }
    raw += decoder.decode(part.value, { stream: true });
  }
  return JSON.parse(raw + decoder.decode());
}
export async function service(req: Request, db: Database): Promise<Response> {
  try {
    const u = new URL(req.url);
    const action = u.pathname.slice("/api/mandate/".length);
    if (req.method === "GET") {
      if (action === "feed") {
        const page = Number(u.searchParams.get("page") ?? 1);
        if (!Number.isSafeInteger(page) || page < 1 || page > 100000)
          return problem("Invalid page.");
        const { results } = await db
          .prepare(view + " ORDER BY p.id DESC LIMIT 26 OFFSET ?")
          .bind((page - 1) * 25)
          .all<Row>();
        return json({
          rows: results.slice(0, 25).map(visible),
          more: results.length > 25,
        });
      }
      if (action === "study") {
        const parsed = id.safeParse(u.searchParams.get("id"));
        if (!parsed.success) return missing();
        const row = await db
          .prepare(view + " AND p.id=?")
          .bind(Number(parsed.data.slice(2)))
          .first<Row>();
        return row ? json(visible(row)) : missing();
      }
      return missing();
    }
    if (req.method !== "POST") return problem("Unsupported method.", 405);
    if (
      req.headers.get("origin") !== u.origin ||
      req.headers.get("content-type")?.split(";")[0] !== "application/json"
    )
      return problem("Please use the Mandate app.", 403);
    const body = await readBody(req).catch(() => null);
    const login = accountSchema.safeParse(body?.account);
    if (!login.success)
      return problem(
        "Use a 3–24 character username and a valid Mandate sign-in key.",
      );
    const { username, key } = login.data;
    const name = username.toLowerCase();
    const client = req.headers.get("cf-connecting-ip") || "shared";
    if (await throttle(db, "attempt", client, 120)) return limited();
    // Only random 192-bit credentials produced by the registration screen are supported.
    // The database never holds the credential needed to exercise publication rights.
    const verifier = await digest("mandate/v1/" + name + "/" + key);
    if (action === "register") {
      if (!auth.safeParse(body).success)
        return problem("Invalid registration.");
      if (reserved.test(name))
        return problem("That username is reserved. Choose another.", 409);
      if (await throttle(db, "signup", client, 12)) return limited();
      const account = await db
        .prepare(
          "INSERT INTO authors(username,key_hash,created_at) VALUES(?,?,?) ON CONFLICT(username) DO NOTHING RETURNING username",
        )
        .bind(username, verifier, now())
        .first<{ username: string }>();
      return account
        ? json(account, 201)
        : problem("That username is taken. Choose another.", 409);
    }
    const user = await db
      .prepare(
        "SELECT id,username FROM authors WHERE username=? AND key_hash=? AND suspended=0",
      )
      .bind(name, verifier)
      .first<{ id: number; username: string }>();
    if (!user) return invalid();
    if (action === "login") return json({ username: user.username });
    if (action === "mine") {
      const rows = await db
        .prepare(view + " AND p.author_id=? ORDER BY p.id DESC LIMIT 100")
        .bind(user.id)
        .all<Row>();
      return json({ rows: rows.results.map(visible) });
    }
    if (action === "close") {
      if (!auth.safeParse(body).success) return problem("Invalid request.");
      const row = await db
        .prepare(
          "DELETE FROM authors WHERE id=? AND NOT EXISTS(SELECT 1 FROM publications WHERE author_id=?) AND NOT EXISTS(SELECT 1 FROM flags WHERE reporter=?) RETURNING id",
        )
        .bind(user.id, user.id, user.id)
        .first();
      return row
        ? json({ closed: true })
        : problem("Only unused accounts can be removed here.", 409);
    }
    if (action === "publish") {
      const parsed = submit.safeParse(body);
      if (!parsed.success)
        return problem("Check the chapters, sources and publication consent.");
      const { edition } = parsed.data;
      const content = JSON.stringify(edition);
      if (bytes(content).length > 120000)
        return problem("This study exceeds 120 KB.", 413);
      if (content.includes(key))
        return problem("Remove your personal sign-in key before publishing.");
      if (edition.origin?.startsWith("m-")) {
        const source = await db
          .prepare("SELECT id FROM publications WHERE id=? AND state='public'")
          .bind(Number(edition.origin.slice(2)))
          .first();
        if (!source)
          return problem("The source study is no longer public.", 409);
      }
      const existing = await db
        .prepare(view + " AND p.author_id=? AND p.edition=?")
        .bind(user.id, content)
        .first<Row>();
      if (existing) return json(visible(existing));
      if (await throttle(db, "publish", String(user.id), 10)) return limited();
      const date = now();
      const change = await db
        .prepare(
          "INSERT INTO publications(author_id,edition,created_at,updated_at) VALUES(?,?,?,?) ON CONFLICT(author_id,edition) DO UPDATE SET updated_at=excluded.updated_at,revision=publications.revision+1,state='public' WHERE publications.state='withdrawn' RETURNING id",
        )
        .bind(user.id, content, date, date)
        .first<{ id: number }>();
      const entry = await db
        .prepare(view + " AND p.author_id=? AND p.edition=?")
        .bind(user.id, content)
        .first<Row>();
      return entry
        ? json(visible(entry), change ? 201 : 200)
        : problem("This edition is unavailable for publication.", 409);
    }
    if (action === "withdraw") {
      const parsed = edit.safeParse(body);
      if (!parsed.success) return problem("Invalid edition.");
      const row = await db
        .prepare(
          "UPDATE publications SET state='withdrawn',revision=revision+1,updated_at=? WHERE id=? AND author_id=? AND state='public' AND revision=? RETURNING id",
        )
        .bind(
          now(),
          Number(parsed.data.id.slice(2)),
          user.id,
          parsed.data.revision,
        )
        .first();
      return row ? json({ withdrawn: true }) : missing();
    }
    if (action === "report") {
      const parsed = flag.safeParse(body);
      if (!parsed.success) return problem("Choose a report reason.");
      if (await throttle(db, "report", String(user.id), 10)) return limited();
      await db
        .prepare(
          "INSERT INTO flags(study_id,reporter,reason,created_at) SELECT id,?,?,? FROM publications WHERE id=? AND state='public' ON CONFLICT(study_id,reporter) DO NOTHING",
        )
        .bind(
          user.id,
          parsed.data.reason,
          now(),
          Number(parsed.data.id.slice(2)),
        )
        .run();
      return json({ received: true });
    }
    return missing();
  } catch {
    return problem(
      "Mandate is temporarily unavailable. Please try again.",
      503,
    );
  }
}
