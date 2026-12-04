import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { PromptEditor, promptVariables, fillPrompt, wordDiff } = await import("./index.ts");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const until = async (ok, ms = 3000) => { const end = Date.now() + ms; while (!ok() && Date.now() < end) await tick(5); };
const type = (el, text) => { el.value = text; el.dispatchEvent(new Event("input", { bubbles: true })); };

test("prompt helpers: variables in order with inline defaults, filling, a word diff", () => {
  assert.deepEqual(promptVariables("Hi {{name}}, {{tone:warm}}", "{{name}} again {{count}}"), [{ name: "name" }, { name: "tone", default: "warm" }, { name: "count" }]);
  assert.equal(fillPrompt("Hi {{name}} in {{tone:warm}} words; {{missing}}", { name: "Ada" }), "Hi Ada in warm words; {{missing}}");
  const d = wordDiff("the quick fox", "the slow fox");
  assert.deepEqual(d.filter((p) => p.changed).map((p) => p.text.trim()), ["slow"]);
});

test("PromptEditor: placeholders become chips and variable fields, typed by their default; the count follows the filled prompt", () => {
  const user = signal("Write about {{topic}} in {{words:120}} words. Formal: {{formal}}"), vars = signal({});
  const [el, dispose] = mount(() => h(PromptEditor, { user, setUser: (v) => user.set(v), vars, setVars: (v) => vars.set(v), variables: { formal: { default: false } }, motion: false }));
  const chips = el.querySelectorAll(".m-prompt-user .m-prompt-mirror .m-prompt-chip");
  assert.equal(chips.length, 3);
  assert.ok(chips[0].classList.contains("is-empty"), "topic has no value yet");
  const rows = [...el.querySelectorAll(".m-prompt-var")].map((r) => r.dataset.var);
  assert.deepEqual(rows, ["topic", "words", "formal"]);
  assert.ok(el.querySelector('[data-var="words"] input[type=number], [data-var="words"] .m-number-input, [data-var="words"] input'));
  assert.ok(el.querySelector('[data-var="formal"] [role=switch], [data-var="formal"] input[type=checkbox]'), "a boolean default gives a toggle");
  const topic = el.querySelector('[data-var="topic"] input');
  type(topic, "tea");
  assert.equal(vars().topic, "tea");
  assert.ok(!el.querySelector(".m-prompt-user .m-prompt-chip").classList.contains("is-empty"));
  assert.match(el.querySelector(".m-prompt-count").textContent, /characters · ~\d+ tokens/);
  // a new placeholder adds a field; the old rows stay (focus survives typing)
  const before = el.querySelector('[data-var="topic"]');
  user.set(user() + " {{audience}}");
  assert.equal(el.querySelector('[data-var="topic"]'), before);
  assert.ok(el.querySelector('[data-var="audience"]'));
  dispose();
});

test("PromptEditor: Run streams one column per variant through run(), Stop aborts, onRunEnd gets the texts", async () => {
  const seen = [];
  const run = async function* ({ prompt, variant, signal: s }) {
    seen.push({ prompt, id: variant.id });
    for (const w of ["Hello ", "from ", variant.label]) { if (s.aborted) return; await tick(2); yield w; }
  };
  let ended = null;
  const [el, dispose] = mount(() => h(PromptEditor, { user: "Say hi to {{name:Ada}}", systemSection: false, run, motion: false,
    variants: [{ id: "a", label: "Precise" }, { id: "b", label: "Creative" }], onRunEnd: (o) => { ended = o; } }));
  assert.equal(el.querySelectorAll(".m-prompt-col").length, 2);
  el.querySelector(".m-prompt-run-btn").click();
  await until(() => ended);
  assert.deepEqual(seen.map((s) => s.prompt), ["Say hi to Ada", "Say hi to Ada"]);
  assert.deepEqual(ended, { a: "Hello from Precise", b: "Hello from Creative" });
  assert.ok(el.querySelector(".m-prompt-col").classList.contains("is-done"));
  // the diff marks the words of column 2 that are not in column 1
  el.querySelector(".m-prompt-diff-toggle input, .m-prompt-diff-toggle [role=switch]").click();
  await until(() => el.querySelector("mark.m-prompt-diff"));
  assert.equal(el.querySelector("mark.m-prompt-diff").textContent.trim(), "Creative");

  // Stop: the signal aborts, the columns end as stopped
  ended = null;
  const slow = ({ signal: s }) => new Promise((resolve, reject) => { s.addEventListener("abort", () => reject(new Error("aborted"))); });
  dispose();
  const [el2, dispose2] = mount(() => h(PromptEditor, { user: "x", run: slow, motion: false, onRunEnd: (o) => { ended = o; } }));
  el2.querySelector(".m-prompt-run-btn").click();
  await until(() => el2.querySelector(".m-prompt-stop"));
  el2.querySelector(".m-prompt-stop").click();
  await until(() => ended);
  assert.ok(el2.querySelector(".m-prompt-col").classList.contains("is-stopped"));
  dispose2();
});

test("PromptEditor: templates pick and save; own labels; no run part without run()", () => {
  const saved = [], picked = [];
  const templates = [{ id: "t1", name: "Summary", user: "Summarise {{text}}", system: "Be brief" }, { id: "t2", name: "Email", user: "Write to {{who}}" }];
  const [el, dispose] = mount(() => h(PromptEditor, { templates, onPick: (x) => picked.push(x.id), onSave: (x) => saved.push(x), motion: false,
    labels: { system: "Sistem", user: "Kullanıcı", save: "Kaydet", variables: "Değişkenler" } }));
  assert.equal(el.querySelector(".m-prompt-run"), null);
  const chips = el.querySelectorAll(".m-prompt-template button");
  assert.equal(chips.length, 2);
  chips[0].click();
  assert.deepEqual(picked, ["t1"]);
  assert.equal(el.querySelector(".m-prompt-user textarea").value, "Summarise {{text}}");
  assert.equal(el.querySelector(".m-prompt-system textarea").value, "Be brief");
  assert.match(el.querySelector(".m-prompt-save").textContent, /Kaydet/);
  el.querySelector(".m-prompt-save").click();
  assert.equal(saved[0].id, "t1");
  assert.equal(saved[0].user, "Summarise {{text}}");
  assert.match(el.querySelector(".m-prompt-system .m-prompt-section-label, .m-prompt-system").textContent, /Sistem/);
  dispose();
});
