// The CDN build (tools/build-cdn.js → cdn.marchjs.com): every browser entry as a module, one march.css with the tokens,
// an import map with absolute URLs, the file list deploys keep older versions with; no latest/ copy (the Worker redirects it).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";

const root = new URL("../", import.meta.url);
const { version } = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
const at = (p) => new URL(`cdn/dist/${p}`, root);

test("CDN build: modules, march.css, import map, file list, no latest/ copy", () => {
  execFileSync(process.execPath, [new URL("tools/build-cdn.js", root).pathname.replace(/^\/(\w:)/, "$1"), "--base", "https://cdn.example"], { stdio: "pipe" });
  for (const f of ["march.js", "ui.js", "app-ui.js", "icons.js", "behaviors/drag.js", "march.css", "css/tokens.css"]) assert.ok(existsSync(at(`${version}/${f}`)), f);
  // a wildcard export of a folder (march/image/ops/*, march/vfx/filters/*, march/afx/effects/*): one entry per module
  for (const f of ["image/ops/brightness.js", "vfx/filters/vhs.js", "vfx/transitions/fade.js", "afx/effects/compressor.js"]) assert.ok(existsSync(at(`${version}/${f}`)), f);
  assert.ok(!existsSync(at(`${version}/testing.js`)) && !existsSync(at(`${version}/compiler.js`)), "node-only entries stay out");
  // css/font.css points at ../fonts/; a module a barrel re-exports from is an entry of its own (march/mod/<path>)
  assert.ok(existsSync(at(`${version}/fonts/inter-latin.woff2`)), "the fonts");
  assert.ok(existsSync(at(`${version}/mod/ui/theme.js`)), "march/mod/ui/theme");
  // every stylesheet the package exports as a file is on the CDN at its export path (march/motion/motion.css holds
  // the theme waves: a page importing it got a 404 and its waves never showed)
  const pkg = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
  for (const key of Object.keys(pkg.exports).filter((k) => k.endsWith(".css"))) assert.ok(existsSync(at(`${version}/${key.slice(2)}`)), key);
  assert.match(readFileSync(at(`${version}/motion/motion.css`), "utf8"), /data-m-wave/, "the theme waves' rules");
  // names.json: an entry's names; the smallest entry per name of a barrel
  const names = JSON.parse(readFileSync(at(`${version}/names.json`), "utf8"));
  assert.ok(names.exports["march/components/actions/button"].includes("Button"));
  assert.equal(names.best["march/ui"].Button, "march/components/actions/button");
  const css = readFileSync(at(`${version}/march.css`), "utf8");
  assert.match(css, /^\/\*! MarchJS v/);
  assert.match(css, /--m-accent:/, "the tokens are in");
  assert.match(css, /\.m-btn\{/, "the components' styles are in");
  assert.match(css, /\.m-color-danger\{/, "the sx utilities are in");
  // css.json: every source stylesheet a sheet of its own, in one order; an entry's sheets, what it is made of first
  // (StatsBand after Reveal, Counter and StatTile: its `.m-stats { display: grid }` wins over `.m-reveal-box`)
  const sheets = JSON.parse(readFileSync(at(`${version}/css.json`), "utf8"));
  const sb = sheets.entries["march/components/landing/stats-band"].map((i) => sheets.sheets[i]);
  const rank = (p) => sb.indexOf(`components/${p}`);
  for (const dep of ["landing/reveal/reveal.css", "landing/counter/counter.css", "data/stat-tile/stat-tile.css"]) assert.ok(rank(dep) >= 0 && rank(dep) < rank("landing/stats-band/stats-band.css"), dep);
  assert.equal(sheets.named, "rank");
  assert.ok(sheets.sheets.every((s, i) => existsSync(at(`${version}/s/${i}.css`))), "every sheet is published, named by its rank");
  for (const [spec, list] of Object.entries(sheets.entries)) assert.deepEqual(list, [...list].sort((a, b) => a - b), `${spec}: its sheets in order`);
  const sbCss = readFileSync(at(`${version}/components/landing/stats-band.css`), "utf8");
  assert.ok(sbCss.indexOf(".m-reveal-box{") >= 0 && sbCss.indexOf(".m-reveal-box{") < sbCss.indexOf(".m-stats{display:grid"), "stats-band.css: Reveal's rules before its own");
  const map = JSON.parse(readFileSync(at(`${version}/importmap.json`), "utf8")).imports;
  assert.equal(map["march"], `https://cdn.example/${version}/march.js`);
  assert.equal(map["march/ui"], `https://cdn.example/${version}/ui.js`);
  assert.ok(!existsSync(at("latest")), "latest/ is a redirect of the Worker, not a copy");
  const { files } = JSON.parse(readFileSync(at(`${version}/files.json`), "utf8"));
  assert.ok(files.includes("march.js") && files.includes("files.json") && files.every((f) => existsSync(at(`${version}/${f}`))), "files.json lists every file");
  // the modules share their chunks and import them relatively (no bare specifier left for a browser)
  assert.doesNotMatch(readFileSync(at(`${version}/ui.js`), "utf8"), /from"march/);
  // the license notice heads every file a page imports (entries); the shared chunks they load carry none: a notice per
  // chunk cost the core ~2 bytes per file for each digit the version grew (0.3.0 → 0.3.59: +55 B over 26 files)
  for (const f of ["march.js", "ui.js", "behaviors/drag.js"]) assert.match(readFileSync(at(`${version}/${f}`), "utf8"), /^\/\*! MarchJS v[\d.]+ \| MIT \| marchjs\.com \*\/\n/, f);
  const chunks = files.filter((f) => /^_\/.*\.js$/.test(f));
  assert.ok(chunks.length > 10 && chunks.every((f) => !readFileSync(at(`${version}/${f}`), "utf8").startsWith("/*!")), "no notice in the chunks");
});
