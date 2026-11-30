// i18n builds (the compiler's `i18n` option): what is shown goes through _tr / _trf; the data stays as it is. A locale
// switch writes only the shown texts again: nothing is drawn again, state is kept.
import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { installDom } from "../src/testing/dom.ts";

const { document } = installDom({ url: "http://localhost/" });
const { compile } = await import("../compiler/index.js");
const march = await import("../src/index.ts");
const tick = () => new Promise((r) => setTimeout(r, 0));

// compile a component with i18n and load it (its "march" import is this repo's)
async function load(src) {
  const r = compile(src, { filename: "a.tsx", i18n: true });
  const dir = mkdtempSync(join(tmpdir(), "m-i18n-"));
  const file = join(dir, "a.mjs");
  writeFileSync(file, r.code.replace(/from "march"/g, `from ${JSON.stringify(pathToFileURL(join(process.cwd(), "src/index.ts")).href)}`));
  const mod = await import(pathToFileURL(file).href);
  return { mod, r, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test("i18n: texts, attributes, values from data and sentences with values follow the locale; state is kept; data is untouched", async () => {
  const { mod, r, done } = await load(`
const moods = [{ id: "sun", label: "Enerjik" }, { id: "cloud", label: "Sakin" }]
export function Pick() {
  let $sent = 0
  let $mood = "sun"
  const chosen = () => moods.find((m) => m.id === $mood)
  return <div title="Ruh hali">
    <button on:click={() => $sent++}>Gönder ({$sent})</button>
    <p>{chosen().label}</p>
    <p>{chosen().label === "Enerjik" ? "eşit" : "farklı"}</p>
    <span>42</span>
  </div>
}`);
  assert.match(r.code, /_\$tr\(/);
  const host = document.createElement("div"); document.body.append(host);
  const dispose = march.render(() => march.h(mod.Pick, {}), host);
  const div = host.firstElementChild, btn = host.querySelector("button");
  btn.click(); btn.click();
  await tick();
  assert.equal(btn.textContent, "Gönder (2)");
  march.messages("en", { "Gönder ({0})": "Sent {0} times", "Enerjik": "Energetic", "Ruh hali": "Mood", "eşit": "equal" });
  march.locale.set("en");
  await tick();
  assert.equal(host.querySelector("button"), btn, "nothing drawn again");
  assert.equal(btn.textContent, "Sent 2 times", "the value kept, placed where the translation says");
  assert.equal(div.getAttribute("title"), "Mood");
  assert.equal(host.querySelectorAll("p")[0].textContent, "Energetic", "a label from data, shown in the locale");
  assert.equal(host.querySelectorAll("p")[1].textContent, "equal", "the data is a string: the comparison holds");
  assert.equal(host.querySelector("span").textContent, "42");
  btn.click(); await tick();
  assert.equal(btn.textContent, "Sent 3 times");
  march.locale.set("tr"); await tick();
  assert.equal(btn.textContent, "Gönder (3)");
  assert.equal(div.getAttribute("title"), "Ruh hali");
  dispose(); done();
});

test("i18n off (default): the compiled code has no _tr", () => {
  const r = compile(`export const A = () => <b title="Başlık">Merhaba {name}</b>`, { filename: "a.tsx" });
  assert.doesNotMatch(r.code, /_\$tr/);
});

test("march build with i18n: the app's files show texts in the active locale, i18n-keys.json lists them; an excluded folder stays plain", async () => {
  const esbuild = await import("esbuild");
  const { march: plugin } = await import("../compiler/esbuild.js");
  const { readFileSync, mkdirSync } = await import("node:fs");
  const dir = mkdtempSync(join(tmpdir(), "m-i18n-build-"));
  mkdirSync(join(dir, "bench"));
  try {
    writeFileSync(join(dir, "main.tsx"), `import { Row } from "./bench/row.tsx";\nexport const App = () => <main title="Vitrin"><h1>Merhaba dünya</h1><Row /></main>;\n`);
    writeFileSync(join(dir, "bench", "row.tsx"), `export const Row = () => <p>Ölçüm satırı</p>;\n`);
    const build = (i18n) => esbuild.build({ entryPoints: [join(dir, "main.tsx")], absWorkingDir: dir, bundle: true, format: "esm", write: false, logLevel: "silent", charset: "utf8",
      external: ["march", "march/*"], plugins: [plugin({ i18nOut: join(dir, "keys.json"), ...(i18n ? { i18n } : {}) })] });
    const plain = (await build(null)).outputFiles[0].text;
    assert.doesNotMatch(plain, /_tr/, "off by default: the code is as before");
    assert.deepEqual(JSON.parse(readFileSync(join(dir, "keys.json"), "utf8")), [], "off: no shown texts listed");
    const on = (await build({ exclude: ["bench/"] })).outputFiles[0].text;
    // a template's fixed texts stay template data, its clone handed to _trt (i18n templates); else each goes through _tr
    const row = on.slice(on.indexOf("// bench/row.tsx"), on.indexOf("// main.tsx"));
    const app = on.slice(on.indexOf("// main.tsx"));
    assert.ok(/_trt\b/.test(app) || /_tr\w*\("Merhaba dünya"\)/.test(app), "the app's texts follow the locale");
    assert.ok(/_trt\b/.test(app) || /_tr\w*\("Vitrin"\)/.test(app), "a read attribute too");
    assert.match(row, /"Ölçüm satırı"/);
    assert.doesNotMatch(row, /_tr/, "an excluded folder stays plain");
    const keys = JSON.parse(readFileSync(join(dir, "keys.json"), "utf8"));
    assert.ok(keys.includes("Merhaba dünya") && keys.includes("Vitrin"), `listed: ${keys}`);
    assert.ok(!keys.includes("Ölçüm satırı"), "an excluded file's texts are not listed");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
