// Bundle the same archive and editor with the Cloudflare D1 publication API.
const fs = require("node:fs");
const esbuild = require("esbuild");
const path = require("node:path");
process.chdir(path.resolve(__dirname, ".."));
const html = fs.readFileSync("preview-out/index.html", "utf8");
if (!html.includes("Create Mandate account"))
  throw Error("Build the latest preview first");
esbuild.buildSync({
  entryPoints: ["server/worker.ts"],
  bundle: true,
  format: "esm",
  target: "es2022",
  platform: "browser",
  minify: true,
  define: { APP_HTML: JSON.stringify(html) },
  outfile: "preview-out/worker.js",
});
