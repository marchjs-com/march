import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, setLocale, extend } = await import("../../../index.ts");
const { ghostText, ghostTextExtension, GhostText } = await import("./index.ts");
const { TextInput } = await import("../../forms/text-input/index.ts");

setLocale("en");
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
// wait until `ok()` (a loaded machine runs timers late)
const until = async (ok, ms = 3000) => { const end = Date.now() + ms; while (!ok() && Date.now() < end) await tick(5); };
const type = (el, text) => { el.value = text; el.dispatchEvent(new Event("input", { bubbles: true })); };
const key = (el, k, more = {}) => { const e = new Event("keydown", { bubbles: true, cancelable: true }); Object.assign(e, { key: k }, more); el.dispatchEvent(e); return e; };
const field = (tag = "textarea") => { const box = document.createElement("div"); document.body.appendChild(box); const el = document.createElement(tag); box.appendChild(el); return [box, el]; };

test("GhostText: asks after typing, draws the suggestion after the caret, never changes the value; described and announced", async () => {
  const [box, el] = field();
  const asked = [];
  const stop = ghostText(el, { debounce: 0, suggest: (ctx) => { asked.push(ctx); return Promise.resolve("lo world"); } });
  type(el, "Hel");
  await until(() => box.querySelector(".m-ghost-text-hint")?.textContent);
  assert.equal(asked.length, 1);
  assert.equal(asked[0].text, "Hel");
  assert.equal(asked[0].caret, 3);
  assert.ok(asked[0].signal instanceof AbortSignal);
  const layer = box.querySelector(".m-ghost-text");
  assert.ok(layer.classList.contains("is-shown"));
  assert.equal(layer.getAttribute("aria-hidden"), "true");
  assert.equal(layer.querySelector(".m-ghost-text-hint").textContent, "lo world");
  assert.equal(el.value, "Hel");
  const hint = box.querySelector(".m-live-status-help");
  assert.equal(hint.textContent, "Tab to accept the suggestion, Escape to dismiss it.");
  assert.ok(el.getAttribute("aria-describedby").split(" ").includes(hint.id));
  assert.equal(box.querySelector(".m-live-status").textContent, "Suggestion: lo world");
  stop();
  assert.equal(box.querySelector(".m-ghost-text"), null);
  assert.equal(el.getAttribute("aria-describedby"), null);
});

test("GhostText: Tab takes it all as an ordinary edit; Ctrl+→ takes one word; typing what it says shrinks it", async () => {
  const [box, el] = field();
  let edits = 0;
  el.addEventListener("input", () => edits++);
  const taken = [];
  ghostText(el, { debounce: 0, suggest: ({ text }) => (text.endsWith("sea") ? "" : " big blue sea"), onAccept: (s, how) => taken.push([s, how]) });
  type(el, "A");
  await until(() => box.querySelector(".m-ghost-text-hint")?.textContent);
  const hint = () => box.querySelector(".m-ghost-text-hint").textContent;
  const e = key(el, "ArrowRight", { ctrlKey: true });
  assert.ok(e.defaultPrevented);
  assert.equal(el.value, "A big");
  assert.equal(hint(), " blue sea");
  type(el, "A big b");
  assert.equal(hint(), "lue sea");
  const tab = key(el, "Tab");
  assert.ok(tab.defaultPrevented);
  assert.equal(el.value, "A big blue sea");
  assert.deepEqual(taken, [[" big", "word"], ["lue sea", "all"]]);
  assert.ok(edits >= 4);
  // no ghost: Tab leaves the field as usual
  await tick();
  assert.equal(key(el, "Tab").defaultPrevented, false);
});

test("GhostText: Escape drops it without reaching a dialog; a newer keystroke aborts the question before", async () => {
  const [box, el] = field("input");
  const signals = [];
  let dismissed = null;
  ghostText(el, { debounce: 0, suggest: ({ signal, before }) => { signals.push(signal); return new Promise((r) => setTimeout(() => r(before === "ab" ? "cd" : "zz"), 10)); }, onDismiss: (s) => { dismissed = s; } });
  let outside = 0;
  box.addEventListener("keydown", () => outside++);
  type(el, "a");
  await tick(2);
  type(el, "ab");
  await until(() => box.querySelector(".m-ghost-text-hint")?.textContent);
  assert.equal(signals[0].aborted, true);
  assert.equal(box.querySelector(".m-ghost-text-hint").textContent, "cd");
  const esc = key(el, "Escape");
  assert.ok(esc.defaultPrevented);
  assert.equal(outside, 0);
  assert.equal(dismissed, "cd");
  assert.equal(box.querySelector(".m-ghost-text").classList.contains("is-shown"), false);
  assert.equal(el.value, "ab");
});

test("GhostText: one line in an input, own texts, motion off; the action form", async () => {
  const box = document.createElement("div"); document.body.appendChild(box);
  render(() => h("input", { "use:ghost": [ghostText, { debounce: 0, motion: false, suggest: () => "one\ntwo", labels: { hint: "Tab: al", announce: (s) => `Öneri ${s}` } }] }), box);
  const el = box.querySelector("input");
  type(el, "x");
  await until(() => box.querySelector(".m-ghost-text-hint")?.textContent);
  assert.equal(box.querySelector(".m-ghost-text-hint").textContent, "one");
  assert.ok(box.querySelector(".m-ghost-text-line"));
  assert.equal(box.querySelector(".m-live-status-help").textContent, "Tab: al");
  assert.equal(box.querySelector(".m-live-status").textContent, "Öneri one");
});

test("GhostText: the extension gives TextInput a ghost prop; GhostText draws over any field", async () => {
  const off = extend([TextInput], ghostTextExtension);
  const box = document.createElement("div"); document.body.appendChild(box);
  const dispose = render(() => h(TextInput, { ghost: () => "ward", ariaLabel: "Word" }), box);
  const el = box.querySelector("input");
  type(el, "for");
  await until(() => box.querySelector(".m-ghost-text-hint")?.textContent);
  assert.equal(box.querySelector(".m-ghost-text-hint").textContent, "ward");
  key(el, "Tab");
  assert.equal(el.value, "forward");
  dispose();
  off();
  const [b2, f2] = field();
  f2.value = "Hi";
  render(() => h(GhostText, { field: f2, text: () => " there", motion: false, class: "mine" }), b2);
  assert.equal(b2.querySelector(".m-ghost-text.mine .m-ghost-text-hint").textContent, " there");
});

test("GhostText: without a field it draws an empty layer and does not throw", () => {
  const box = document.createElement("div"); document.body.appendChild(box);
  const dispose = render(() => h(GhostText, { text: "x" }), box);
  assert.ok(box.querySelector(".m-ghost-text"));
  assert.equal(box.querySelector(".m-ghost-text").getAttribute("aria-hidden"), "true");
  dispose();
});
