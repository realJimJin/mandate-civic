/* Package a self-contained Pages build with local-only keyword search and the archived district example. */
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const esbuild = require("esbuild");
process.chdir(root);
const read = (p) => fs.readFileSync(p, "utf8");
const b64 = (p) => fs.readFileSync(p).toString("base64");
const repo = "https://github.com/realJimJin/mandate-civic";
const fontdir = "node_modules/@fontsource-variable/inter/";
const fonts = read(fontdir + "index.css").replace(
  /url\(\.\/(files\/[^)]+)\)/g,
  (_, file) => "url(data:font/woff2;base64," + b64(fontdir + file) + ")",
);
const css =
  fonts +
  (
    read("app/style.css") +
    read("app/studies.css") +
    read("app/public-library.css") +
    read("app/accounts.css") +
    read("app/author-pages.css")
  ).replace(
    "url(/capitol.jpg)",
    "url(data:image/jpeg;base64," + b64("public/capitol.jpg") + ")",
  );
const grantSample = read("app/api/districts/route.ts").match(
  /(\{\s+matched: "700 BOYLSTON[\s\S]+?archived: true,\s+\})/,
)[1];
const files = {
  "intelligence.tsx": read("app/intelligence.tsx")
    .replace(/,\n    \[busy, B\][\s\S]*?\[address, A\] = useState\(""?\);/, ";")
    .replace(
      /  async function lookup[\s\S]*?\n  return \(\n    <div className="intel">[\s\S]*?\{result \? \(/,
      '  return (\n    <div className="intel"><small>Massachusetts</small><h1>Find my government</h1><p>Search by name or district, or explore an archived address match. Live address lookup is off in this preview.</p><section className="panel"><h3>Boston Public Library</h3><p>{sampleAddress}</p><button className="example" onClick={()=>{Q("");set(district.parse(' +
        grantSample +
        '))}}>Try Boston Public Library</button>{" · "}<Link url="https://geocoding.geo.census.gov/geocoder/">Census Geocoder</Link></section>\n      {result ? (',
    )
    .replaceAll("disabled={busy}", ""),
  "research.tsx": read("app/research.tsx")
    .replace(/    try \{[\s\S]*?    const docs =/, "    const docs =")
    .replace(
      /    S\(\n      scores.length[\s\S]+?\n    \);/,
      '    S("Keyword search · Historical archive");',
    )
    .replace(
      /A local model retrieves[\s\S]+?server only\./,
      "This preview searches archived records by keyword. Questions stay in your browser.",
    ),
  "page.tsx": read("app/page.tsx")
    .replace(
      '() => S((localStorage.getItem("saved") || "").split(",").filter(Boolean)),',
      '() => { try { S((localStorage.getItem("mandate-civic-preview.saved") || "").split(",").filter(Boolean)); } catch {} },',
    )
    .replace(
      'localStorage.setItem("saved", list.join(","));',
      'try {localStorage.setItem("mandate-civic-preview.saved", list.join(","));} catch {}',
    )
    .replace("<i /> Historical archive", "<i /> Preview · Historical archive")
    .replace(
      "<h2>Research methodology</h2>",
      '<h2>Research methodology</h2><p>Mandate Civic · Massachusetts pilot · Archived release, December 19, 2026. This preview uses local keyword search and a sample district match. <a className="ref" target="_blank" rel="noreferrer" href="' +
        repo +
        '">Source code ↗</a></p>',
    ),
};
if (
  Object.values(files).some((s) => s.includes("fetch(")) ||
  !files["intelligence.tsx"].includes("Try Boston Public Library")
)
  throw Error("Review preview adapters");
if (
  !files["intelligence.tsx"].includes("Try Boston Public Library") ||
  !files["research.tsx"].includes("Questions stay in your browser")
)
  throw Error("Static preview adaptations failed");
const bundle = async () => {
  const build = await esbuild.build({
    stdin: {
      contents:
        'import {createRoot} from "react-dom/client"; import Page from "./app/page"; createRoot(document.getElementById("app")).render(<Page/>);',
      resolveDir: root,
      loader: "tsx",
    },
    bundle: true,
    write: false,
    platform: "browser",
    target: "es2022",
    minify: true,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [
      {
        name: "local-preview",
        setup(b) {
          b.onLoad(
            { filter: /\/app\/(intelligence|research|page)\.tsx$/ },
            (x) => ({
              contents: files[path.basename(x.path)],
              loader: "tsx",
              resolveDir: path.dirname(x.path),
            }),
          );
        },
      },
    ],
    metafile: true,
  });

  if (
    !build.outputFiles[0].text.includes("mandate-civic.studies.v1.") ||
    build.outputFiles[0].text.includes("/api/districts") ||
    build.outputFiles[0].text.includes("/api/research")
  )
    throw Error("Unexpected preview contents");
  const notices = [
    "Mandate Civic preview with Studies. The preview bundles client-side components, limits address lookup to the sample, and uses local keyword search.",
    repo,
    read("NOTICE"),
    read("LICENSE"),
    ...[
      "react",
      "react-dom",
      "scheduler",
      "lucide-react",
      "@fontsource-variable/inter",
      "zod",
    ].map((k) => k + "\n" + read("node_modules/" + k + "/LICENSE")),
  ].join("\n\n");
  const html =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; font-src data:; connect-src \'self\' https://mandate-civic.realjemeny246.chatgpt.site/api/mandate/; base-uri \'none\'; form-action \'none\'"><title>Mandate Civic · Massachusetts pilot</title><meta name="description" content="Track political promises, follow public money, and check the original government records. Explore the Massachusetts pilot in English and Chinese."><style>' +
    css +
    '</style></head><body><div id="app"></div><noscript>Open this preview in a browser with JavaScript enabled.</noscript><script>' +
    build.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") +
    '</script><template id="licenses"><pre>' +
    notices.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
    "</pre></template></body></html>";
  fs.mkdirSync("preview-out", { recursive: true });
  fs.writeFileSync("preview-out/index.html", html);
  console.log(Buffer.byteLength(html) + " bytes");
};
bundle().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
