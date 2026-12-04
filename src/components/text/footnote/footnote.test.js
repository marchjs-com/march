import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { Footnote } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("Footnote: numbers count in reading order inside their scope; narrow side notes open in place", async () => {
  const m = mount(() => h("article", { "data-m-notes": "" },
    h("p", null, "A ", h(Footnote, { note: "first" }, "word"), " and ", h(Footnote, { note: "second" }), "."),
    h("p", null, h(Footnote, { note: "own", marker: "*" }))));
  await tick();
  const [a, b, c] = m.el.querySelectorAll(".m-fn");
  assert.equal(a.querySelector(".m-fn-btn").textContent, "1");
  assert.equal(b.querySelector(".m-fn-btn").textContent, "2");
  assert.equal(c.querySelector(".m-fn-btn").textContent, "*");
  const btn = a.querySelector(".m-fn-btn");
  assert.equal(btn.getAttribute("aria-label"), "Note 1");
  assert.equal(btn.getAttribute("aria-expanded"), "false");
  assert.equal(a.querySelector(".m-fn-note"), null, "no matchMedia: narrow, closed");
  btn.click();
  const note = a.querySelector(".m-fn-note");
  assert.ok(note, "opens in place");
  assert.equal(note.getAttribute("role"), "note");
  assert.match(note.textContent, /first/);
  assert.equal(btn.getAttribute("aria-expanded"), "true");
  assert.equal(btn.getAttribute("aria-controls"), note.id);
  btn.click();
  assert.equal(a.querySelector(".m-fn-note"), null);
  m.dispose();
});

test("Footnote: inline mode with bind:open, own labels; hover lights the word", async () => {
  const open = signal(false), seen = [];
  const m = mount(() => h(Footnote, { mode: "inline", note: "inline note", open, setOpen: (v) => open.set(v), onOpenChange: (v) => seen.push(v), labels: { ref: (n) => `Dipnot ${n}` }, motion: false }, "x"));
  await tick();
  const root = m.el.querySelector(".m-fn"), btn = root.querySelector(".m-fn-btn");
  assert.equal(btn.getAttribute("aria-label"), "Dipnot 1");
  btn.click();
  assert.equal(open(), true);
  assert.ok(root.querySelector(".m-fn-inline"));
  open.set(false);
  assert.equal(root.querySelector(".m-fn-inline"), null);
  btn.dispatchEvent(new globalThis.Event("pointerenter"));
  assert.ok(root.querySelector(".m-fn-anchor.is-lit"));
  assert.deepEqual(seen, [true]);
  m.dispose();
});

test("Footnote: tip mode opens a popover panel with the note", async () => {
  const m = mount(() => h(Footnote, { mode: "tip", note: "floating" }));
  await tick();
  const btn = m.el.querySelector(".m-fn-btn");
  assert.equal(btn.getAttribute("aria-haspopup"), "dialog");
  btn.click();
  await tick();
  const tip = document.querySelector(".m-fn-pop-note");
  assert.ok(tip);
  assert.equal(tip.textContent, "floating");
  m.dispose();
});
