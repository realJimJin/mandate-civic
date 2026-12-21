import { view, visible, type Row } from "./publications";
import { profile, relationship, following } from "./profiles";
import { z } from "zod";
import {
  accountSchema,
  featured,
  home,
  bioSchema,
  editionSchema,
  handle,
  passwordMin,
  passwordMax,
  legacyFormat,
  recoveryEmail,
} from "../lib/public-library";

import {
  type Identity,
  type Provider,
  RetryLater,
  ProviderUnavailable,
} from "./identity";
const loginFields = z.strictObject({
  username: handle,
  password: z.string().min(1).max(passwordMax),
});
const signupFields = loginFields.extend({
  email: recoveryEmail,
  password: z
    .string()
    .min(passwordMin)
    .refine((s) => s.trim().length >= passwordMin),
});
const upgradeFields = signupFields.extend({ legacy: legacyFormat });
type Scalar = string | number | null;
export interface Database {
  prepare(sql: string): {
    bind(...params: Scalar[]): {
      first<T>(): Promise<T | null>;
      all<T>(): Promise<{ results: T[] }>;
      run(): Promise<unknown>;
    };
  };
}
const reserved =
  /^(?:mandate.*|real_?jim_?jin|jimjin|admin(?:istrator)?|moderator|support|official|staff|system|root|help|security|deleted|anonymous)$/i;
const id = z.string().regex(/^m-[1-9]\d{0,9}$/);
const auth = z.strictObject({ account: accountSchema });
const edit = z.strictObject({
  account: accountSchema,
  id: z.union([id, z.literal("chinatown")]),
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
const invalid = () => problem("Check your username and password.", 401);
const taken = () => problem("That username is taken. Choose another.", 409);
const expired = () =>
  problem("Sign in again to continue. Your local draft is safe.", 401);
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
export async function service(
  req: Request,
  db: Database,
  provider: Provider,
  ownerSetupEmail?: string,
): Promise<Response> {
  try {
    const u = new URL(req.url);
    const action = u.pathname.slice("/api/mandate/".length);
    if (req.method === "GET") {
      if (action === "profile") {
        const result = await profile(db, u.searchParams);
        return result
          ? json(result)
          : problem("This profile is unavailable.", 404);
      }
      if (action === "feed") {
        const page = Number(u.searchParams.get("page") ?? 1);
        if (!Number.isSafeInteger(page) || page < 1 || page > 100000)
          return problem("Invalid page.");
        const { results } = await db
          .prepare(view + " AND p.id>0 ORDER BY p.id DESC LIMIT 26 OFFSET ?")
          .bind((page - 1) * 25)
          .all<Row>();
        const original = await db
          .prepare(view + " AND p.id=?")
          .bind(-1)
          .first<Row>();
        return json({
          original: original ? visible(original) : null,
          rows: results.slice(0, 25).map(visible),
          more: results.length > 25,
        });
      }
      if (action === "study") {
        const parsed = z
          .union([id, z.literal("chinatown")])
          .safeParse(u.searchParams.get("id"));
        if (!parsed.success) return missing();
        const row = await db
          .prepare(view + " AND p.id=?")
          .bind(parsed.data === "chinatown" ? -1 : Number(parsed.data.slice(2)))
          .first<Row>();
        return row ? json(visible(row)) : missing();
      }
      return missing();
    }
    if (req.method !== "POST") return problem("Unsupported method.", 405);
    if (
      ![u.origin, new URL(home).origin].includes(
        req.headers.get("origin") || "",
      ) ||
      req.headers.get("content-type")?.split(";")[0] !== "application/json"
    )
      return problem("Please use the Mandate app.", 403);
    const body = await readBody(req).catch(() => null);
    const client = req.headers.get("cf-connecting-ip") || "shared";
    if (await throttle(db, "attempt", client, 120)) return limited();
    if (action === "reset") {
      const fields = z.strictObject({ email: recoveryEmail }).safeParse(body);
      if (!fields.success) return problem("Enter a valid recovery email.");
      const email = fields.data.email.toLowerCase();
      if (await throttle(db, "reset-client", client, 8)) return limited();
      const reply = () => json({ accepted: true });
      if (await throttle(db, "reset-address", email, 2)) return reply();
      // A deployment owner can provision the original byline once. Only a newly
      // created Firebase identity is eligible. Never adopt an existing identity.
      if (ownerSetupEmail && email === ownerSetupEmail) {
        const target = await db
          .prepare(
            "SELECT id FROM authors WHERE username=? AND auth_uid IS NULL AND key_hash='' AND suspended=0",
          )
          .bind(featured.author)
          .first<{ id: number }>();
        if (target) {
          const fresh = await provider.create(
            email,
            crypto.randomUUID() + crypto.randomUUID() + "Aa1!",
          );
          if (!fresh || fresh.email !== email) return reply();
          const linked = await db
            .prepare(
              "UPDATE authors SET auth_uid=?,recovery_email=? WHERE id=? AND auth_uid IS NULL AND suspended=0 RETURNING id",
            )
            .bind(fresh.uid, email, target.id)
            .first();
          if (!linked) return reply();
        }
      }
      // The provider handles unknown addresses with the same response as members.
      // Never reveal which recovery addresses have accounts.
      await provider.reset(email);
      return reply();
    }
    if (["register", "upgrade", "login", "resend"].includes(action)) {
      const signup = action === "register" || action === "upgrade";
      const result = (
        action === "upgrade"
          ? upgradeFields
          : signup
            ? signupFields
            : loginFields
      ).safeParse(body);
      if (!result.success)
        return problem(
          signup
            ? "Use a valid username, recovery email and a password of 15–128 characters. Check your old key if upgrading."
            : "Enter your username and password.",
        );
      const { username, password } = result.data;
      const name = username.toLowerCase();
      if (await throttle(db, "login-pair", client + "/" + name, 12))
        return limited();
      const current = await db
        .prepare(
          "SELECT id,username,auth_uid,recovery_email,key_hash,suspended FROM authors WHERE username=?",
        )
        .bind(name)
        .first<{
          id: number;
          username: string;
          auth_uid: string | null;
          recovery_email: string | null;
          key_hash: string;
          suspended: number;
        }>();
      const checkMail = async (identity: Identity, send: boolean) => {
        if (!send) return json({ verify: true });
        if (await throttle(db, "verification", identity.uid, 3))
          return limited();
        try {
          await provider.verify(identity.token);
          return json({ verify: true, sent: true });
        } catch {
          return json({ verify: true, sent: false });
        }
      };
      const signedIn = async (identity: Identity, handle: string) => {
        // Registration alone is not proof of a confirmed email.
        await db
          .prepare(
            "UPDATE authors SET profile_active=1 WHERE auth_uid=? AND profile_active=0 AND suspended=0",
          )
          .bind(identity.uid)
          .run();
        return json({
          username: handle,
          token: identity.token,
          expires: identity.expires,
        });
      };
      if (!signup) {
        if (!current?.auth_uid || current.suspended || !current.recovery_email)
          return invalid();
        const identity = await provider.login(current.recovery_email, password);
        if (
          !identity ||
          identity.uid !== current.auth_uid ||
          identity.email !== current.recovery_email
        )
          return invalid();
        if (!identity.verified) return checkMail(identity, action === "resend");
        return await signedIn(identity, current.username);
      }
      const upgrading = action === "upgrade";
      if (upgrading) {
        const oldHash = await digest("mandate/v1/" + name + "/" + body.legacy);
        if (
          !current ||
          current.auth_uid ||
          current.suspended ||
          current.key_hash !== oldHash
        )
          return problem(
            "Check your original username and key, or sign in if you already upgraded.",
            401,
          );
      } else {
        if (reserved.test(name))
          return problem("That username is reserved. Choose another.", 409);
        if (current) return taken();
      }
      if (await throttle(db, "signup", client, 12)) return limited();
      const email = body.email.toLowerCase();
      if (ownerSetupEmail && email === ownerSetupEmail)
        return problem("This email is already linked. Try signing in.", 409);
      if (await throttle(db, "enroll", email, 5)) return limited();
      // Allow a verified, previously unlinked identity to finish an interrupted
      // signup. Knowing just the email is never sufficient to link an author.
      const identity =
        (await provider.create(email, password)) ??
        (await provider.login(email, password));
      if (!identity || identity.email !== email)
        return problem(
          "Couldn’t create this account. If you’ve signed up before, sign in or reset your password.",
          409,
        );
      if (upgrading && !identity.verified) return checkMail(identity, true);
      // Never retire a legacy verifier until its replacement email is confirmed.
      const account = upgrading
        ? await db
            .prepare(
              "UPDATE OR IGNORE authors SET auth_uid=?,recovery_email=?,key_hash='' WHERE id=? AND auth_uid IS NULL AND key_hash=? AND suspended=0 RETURNING username",
            )
            .bind(identity.uid, email, current!.id, current!.key_hash)
            .first<{ username: string }>()
        : await db
            .prepare(
              "INSERT INTO authors(username,key_hash,auth_uid,recovery_email,created_at) VALUES(?,'',?,?,?) ON CONFLICT DO NOTHING RETURNING username",
            )
            .bind(username, identity.uid, email, now())
            .first<{ username: string }>();
      if (!account)
        return problem(
          "That username or email is already linked. Try signing in.",
          409,
        );
      if (!identity.verified) return checkMail(identity, true);
      return await signedIn(identity, account.username);
    }
    const session = accountSchema.safeParse(body?.account);
    if (!session.success) return expired();
    const { username, token } = session.data;
    const identity = await provider.inspect(token);
    if (!identity?.verified || identity.expires <= Date.now()) return expired();
    const user = await db
      .prepare(
        "SELECT id,username FROM authors WHERE username=? AND auth_uid=? AND recovery_email=? AND suspended=0",
      )
      .bind(username, identity.uid, identity.email)
      .first<{ id: number; username: string }>();
    if (!user) return expired();

    if (action === "bio") {
      const parsed = auth.extend({ bio: bioSchema }).safeParse(body);
      if (
        !parsed.success ||
        parsed.data.bio.includes(token) ||
        /mc_[A-Za-z0-9_-]{32}/.test(parsed.data.bio)
      )
        return problem(
          "Check your bio. Use up to 240 characters and remove any sign-in keys.",
        );
      await db
        .prepare("UPDATE authors SET bio=? WHERE id=? AND suspended=0")
        .bind(parsed.data.bio, user.id)
        .run();
      return json({ bio: parsed.data.bio });
    }
    if (action === "following") {
      const feed = await following(db, user.id, body);
      return feed ? json(feed) : problem("Invalid feed request.");
    }
    if (
      action === "relationship" ||
      action === "follow" ||
      action === "unfollow"
    ) {
      if (
        action !== "relationship" &&
        (await throttle(db, "follows", String(user.id), 60))
      )
        return limited();
      const result = await relationship(db, user.id, action, body);
      if (!result) return problem("This profile is unavailable.", 404);
      if (result.error) return problem(result.error);
      return json(result);
    }
    if (action === "mine") {
      const rows = await db
        .prepare(
          view + " AND p.author_id=? ORDER BY p.id=-1 DESC,p.id DESC LIMIT 100",
        )
        .bind(user.id)
        .all<Row>();
      const archived = await db
        .prepare(
          "SELECT revision FROM publications WHERE id=-1 AND author_id=? AND state='withdrawn'",
        )
        .bind(user.id)
        .first<{ revision: number }>();
      return json({
        rows: rows.results.map(visible),
        ...(archived ? { archived: archived.revision } : {}),
      });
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
      if (content.includes(token) || /mc_[A-Za-z0-9_-]{32}/.test(content))
        return problem("Remove private credentials before publishing.");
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
    if (action === "restore") {
      const parsed = edit.safeParse(body);
      if (!parsed.success || parsed.data.id !== "chinatown") return missing();
      const row = await db
        .prepare(
          "UPDATE publications SET state='public', revision=revision+1,updated_at=? WHERE id=-1 AND author_id=? AND revision=? AND state='withdrawn' RETURNING id",
        )
        .bind(now(), user.id, parsed.data.revision)
        .first();
      return row ? json({ restored: true }) : missing();
    }
    if (action === "revise") {
      const parsed = submit
        .extend({
          revision: z.number().int().positive(),
          id: z.literal("chinatown"),
        })
        .safeParse(body);
      if (!parsed.success)
        return problem("Review titles, topics and sources before publishing.");
      const { edition, revision } = parsed.data;
      const content = JSON.stringify(edition);
      if (
        edition.origin ||
        edition.chapters.length !== featured.study.chapters.length ||
        edition.chapters.some(
          (c, i) => c.id !== featured.study.chapters[i].id || !c.sources.length,
        ) ||
        content.includes(token) ||
        /mc_[A-Za-z0-9_-]{32}/.test(content)
      )
        return problem(
          "Keep the five original chapter links, include sources and remove any credentials.",
        );
      if (await throttle(db, "publish", String(user.id), 10)) return limited();
      const row = await db
        .prepare(
          "UPDATE publications SET edition=?,revision=revision+1,updated_at=? WHERE id=-1 AND author_id=? AND state='public' AND revision=? RETURNING id",
        )
        .bind(content, now(), user.id, revision)
        .first();
      if (!row)
        return problem(
          "This edition changed or is unavailable. Reopen My publications.",
          409,
        );
      const entry = await db
        .prepare(view + " AND p.id=-1 AND p.author_id=?")
        .bind(user.id)
        .first<Row>();
      return entry ? json(visible(entry)) : missing();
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
          parsed.data.id === "chinatown" ? -1 : Number(parsed.data.id.slice(2)),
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
          parsed.data.id === "chinatown" ? -1 : Number(parsed.data.id.slice(2)),
        )
        .run();
      return json({ received: true });
    }
    return missing();
  } catch (error) {
    if (error instanceof RetryLater) return limited();
    if (error instanceof ProviderUnavailable) {
      console.error("Mandate identity", error.reason, error.status);
      return json(
        {
          error: "Sign-in is temporarily unavailable. Please try again.",
          reference: error.reason + (error.status || ""),
        },
        503,
      );
    }
    return problem(
      "Mandate is temporarily unavailable. Please try again.",
      503,
    );
  }
}
