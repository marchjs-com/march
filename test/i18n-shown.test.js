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
async function load(src, opts = {}) {
  const r = compile(src, { filename: "a.tsx", i18n: true, ...opts });
  const dir = mkdtempSync(join(tmpdir(), "m-i18n-"));
  const file = join(dir, "a.mjs");
  const at = (p) => JSON.stringify(pathToFileURL(join(process.cwd(), p)).href);
  writeFileSync(file, r.code.replace(/from "march"/g, `from ${at("src/index.ts")}`).replace(/from "march\/i18n"/g, `from ${at("src/i18n/index.ts")}`));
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

test("i18n: a plain name shown as a child ({group} from a map) follows the locale too; a node in a name stays as it is", async () => {
  const { mod, done } = await load(`
const groups = ["Form kurma", "Seçim"]
export function Groups() {
  const note = <em>not</em>
  return <div>{groups.map((g) => <h2>{g}</h2>)}{note}</div>
}`);
  march.locale.set("tr");
  const host = document.createElement("div"); document.body.append(host);
  const dispose = march.render(() => march.h(mod.Groups, {}), host);
  const h2 = host.querySelector("h2");
  assert.equal(h2.textContent, "Form kurma");
  march.messages("en", { "Form kurma": "Building forms", "Seçim": "Choice" });
  march.locale.set("en"); await tick();
  assert.deepEqual([...host.querySelectorAll("h2")].map((e) => e.textContent), ["Building forms", "Choice"]);
  assert.equal(host.querySelector("h2"), h2, "the same heading, its text written again");
  assert.equal(host.querySelector("em")?.textContent, "not", "an element held in a name is inserted as it is");
  march.locale.set("tr"); await tick();
  assert.equal(h2.textContent, "Form kurma");
  dispose(); done();
});

test("i18n: a getter written as an arrow ({() => (on ? \"Açık\" : \"Kapalı\")}) shows its text in the locale; a node it returns stays as it is", async () => {
  const { mod, done } = await load(`
export function Note() {
  let $on = true
  return <div><span class="t">{() => ($on ? "Bildirimler açık" : "Sessiz")}</span><span class="n">{() => <b>kalın</b>}</span><button onClick={() => { $on = !$on }}>x</button></div>
}`);
  march.locale.set("tr");
  const host = document.createElement("div"); document.body.append(host);
  const dispose = march.render(() => march.h(mod.Note, {}), host);
  const span = host.querySelector(".t");
  assert.equal(span.textContent, "Bildirimler açık");
  march.messages("en", { "Bildirimler açık": "Notifications on", "Sessiz": "Muted" });
  march.locale.set("en"); await tick();
  assert.equal(span.textContent, "Notifications on");
  host.querySelector("button").click(); await tick();
  assert.equal(span.textContent, "Muted", "the getter is still followed");
  assert.equal(host.querySelector(".n b")?.textContent, "kalın", "a node from the getter is inserted as it is");
  march.locale.set("tr"); await tick();
  assert.equal(span.textContent, "Sessiz");
  dispose(); done();
});

test("i18n: a text written as a template with values is looked up with {0} where the values go (props and children)", async () => {
  const { mod, r, done } = await load(`
function Head(props) { return <h2>{props.title}</h2> }
export function Page() {
  let $n = "22.594"
  return <div><Head title={\`\${$n} ikonluk bir ikon kütüphanesi\`} /><p>{\`\${$n} bileşen\`}</p><i>{\` \${$n} test\`}</i><button onClick={() => { $n = "23.000" }}>x</button></div>
}`);
  assert.ok(r.texts?.includes?.("{0} ikonluk bir ikon kütüphanesi") ?? true);
  march.locale.set("tr");
  const host = document.createElement("div"); document.body.append(host);
  const dispose = march.render(() => march.h(mod.Page, {}), host);
  assert.equal(host.querySelector("h2").textContent, "22.594 ikonluk bir ikon kütüphanesi");
  march.messages("en", { "{0} ikonluk bir ikon kütüphanesi": "An icon library of {0} icons", "{0} bileşen": "{0} components" });
  march.locale.set("en"); await tick();
  assert.equal(host.querySelector("h2").textContent, "An icon library of 22.594 icons");
  assert.equal(host.querySelector("p").textContent, "22.594 components");
  host.querySelector("button").click(); await tick();
  assert.equal(host.querySelector("p").textContent, "23.000 components", "the values are still followed");
  // the spaces written around such a text stay where they are (` ${n} test · …` after a badge)
  assert.equal(host.querySelector("i").textContent, " 23.000 test");
  march.locale.set("tr"); await tick();
  dispose(); done();
});

test("i18n: a component's text props (lead, heading, caption…) are shown in the locale; other props stay as written", async () => {
  const { mod, r, done } = await load(`
function Card(props) { return <section data-v={props.variant}><h3>{props.heading}</h3><p>{props.lead}</p></section> }
export function Page() { return <Card heading="Formlar" lead="Alanlar ve doğrulama." variant="Formlar" /> }`);
  assert.ok(r.texts.includes("Alanlar ve doğrulama.") && r.texts.includes("Formlar"), "listed for translation");
  march.messages("en", { "Formlar": "Forms", "Alanlar ve doğrulama.": "Fields and validation." });
  march.locale.set("en");
  const host = document.createElement("div"); document.body.append(host);
  const dispose = march.render(() => march.h(mod.Page, {}), host);
  assert.equal(host.querySelector("h3").textContent, "Forms");
  assert.equal(host.querySelector("p").textContent, "Fields and validation.");
  assert.equal(host.querySelector("section").getAttribute("data-v"), "Formlar", "a prop that is not text is passed as written");
  march.locale.set("tr"); await tick();
  assert.equal(host.querySelector("h3").textContent, "Formlar");
  dispose(); done();
});

test("i18n templates (march build): fixed texts and text attributes stay in the template, one _trt per clone keeps them in the locale", async () => {
  const src = `
export function Panel() {
  let $n = 0
  return <section class="p" title="Ayarlar"><h2>Başlık bir</h2><p> Uzun açıklama. </p><input placeholder="Ara…" /><button on:click={() => $n++}>Gönder ({$n})</button></section>
}`;
  const plain = compile(src, { filename: "a.tsx", i18n: true }).code;
  const { mod, r, done } = await load(src, { i18nTemplates: true });
  assert.ok(r.code.length < plain.length * 0.8, `smaller than a _tr per text: ${r.code.length} vs ${plain.length}`);
  assert.match(r.code, /"Başlık bir"/);
  assert.doesNotMatch(r.code, /_\$tr\("Başlık bir"\)/, "a fixed text is template data, not code");
  assert.match(r.code, /import \{ _trt as _\$trt \} from "march\/i18n"/);
  for (const k of ["Başlık bir", "Uzun açıklama.", "Ayarlar", "Ara…"]) assert.ok(r.texts.includes(k), `listed: ${k}`);
  march.locale.set("tr");
  const host = document.createElement("div"); document.body.append(host);
  const dispose = march.render(() => march.h(mod.Panel, {}), host);
  const [h2, p, input, btn, sec] = ["h2", "p", "input", "button", "section"].map((s) => host.querySelector(s));
  assert.equal(h2.textContent, "Başlık bir");
  btn.click(); await tick();
  march.messages("en", { "Başlık bir": "Heading one", "Uzun açıklama.": "A long description.", "Ayarlar": "Settings", "Ara…": "Search…", "Gönder ({0})": "Send ({0})" });
  march.locale.set("en"); await tick();
  assert.equal(host.querySelector("h2"), h2, "nothing drawn again");
  assert.equal(h2.textContent, "Heading one");
  assert.equal(p.textContent, " A long description. ", "the spaces at the ends stay");
  assert.equal(sec.getAttribute("title"), "Settings");
  assert.equal(input.getAttribute("placeholder"), "Search…");
  assert.equal(btn.textContent, "Send (1)", "a text with a value keeps its own path");
  assert.equal(sec.getAttribute("class"), "p", "other attributes untouched");
  march.locale.set("tr"); await tick();
  assert.equal(h2.textContent, "Başlık bir");
  assert.equal(sec.getAttribute("title"), "Ayarlar");
  dispose(); done();
});

test("i18n: a sentence with an inline element is one text, the element a value the translation places; a line break ends it", async () => {
  const src = `
export function Note() {
  return <p><code>sx</code> ve <code>class</code> birlikte çalışır.<br />Yeni satır.</p>
}`;
  const { mod, r, done } = await load(src, { i18nTemplates: true });
  assert.ok(r.texts.includes("{0} ve {1} birlikte çalışır."), `one text with two values: ${r.texts}`);
  assert.ok(r.texts.includes("Yeni satır."), "a <br> ends the sentence");
  assert.ok(!r.texts.includes("ve"), "no piece of the sentence is a text of its own");
  march.locale.set("tr");
  const host = document.createElement("div"); document.body.append(host);
  const dispose = march.render(() => march.h(mod.Note, {}), host);
  const p = host.querySelector("p");
  assert.equal(p.textContent, "sx ve class birlikte çalışır.Yeni satır.");
  march.messages("en", { "{0} ve {1} birlikte çalışır.": "{1} works together with {0}.", "Yeni satır.": "New line." });
  march.locale.set("en"); await tick();
  assert.equal(p.textContent, "class works together with sx.New line.", "the elements where the translation puts them");
  assert.equal(p.querySelectorAll("code").length, 2, "still two code elements");
  assert.ok(p.querySelector("br"), "the line break stays");
  march.locale.set("tr"); await tick();
  assert.equal(p.textContent, "sx ve class birlikte çalışır.Yeni satır.");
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
