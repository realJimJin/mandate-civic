// Run the deployable bundle against disposable SQLite. No access to the hosted DB.
import { testIdentity } from "./test-identity.mjs";
import { createServer } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
const sqlite = new DatabaseSync(":memory:");
for (const file of readdirSync("server/drizzle")
  .filter((s) => s.endsWith(".sql"))
  .sort())
  sqlite.exec(readFileSync("server/drizzle/" + file, "utf8"));
const DB = {
  prepare: (sql) => ({
    bind: (...params) => ({
      first: async () => sqlite.prepare(sql).get(...params) ?? null,
      all: async () => ({ results: sqlite.prepare(sql).all(...params) }),
      run: async () => sqlite.prepare(sql).run(...params),
    }),
  }),
};
const local = testIdentity(true);
globalThis.fetch = local.send;
const src = readFileSync("preview-out/worker.js").toString("base64");
const { default: worker } = await import("data:text/javascript;base64," + src);
createServer(async (req, res) => {
  try {
    if (!["127.0.0.1:49389", "localhost:49389"].includes(req.headers.host)) {
      res.writeHead(403).end();
      return;
    }
    const chunks = [];
    let length = 0;
    for await (const chunk of req) {
      length += chunk.length;
      if (length > 125000) {
        res.writeHead(413).end();
        return;
      }
      chunks.push(chunk);
    }
    const request = new Request("http://" + req.headers.host + req.url, {
      method: req.method,
      headers: req.headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    });
    const response = await worker.fetch(request, {
      DB,
      FIREBASE_PROJECT: local.project,
      FIREBASE_API_KEY: "local-only",
    });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(500).end();
  }
}).listen(49389, "127.0.0.1", () => {
  console.log(
    "Temporary Mandate library (use fictional accounts only, auto-verified locally, email delivery simulated) at http://127.0.0.1:49389/#studies",
  );
});
