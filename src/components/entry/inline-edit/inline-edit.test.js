import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { InlineEdit } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k, init = {}) => { const e = new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init }); el.dispatchEvent(e); return e; };
const type = (input, v) => { input.value = v; input.dispatchEvent(new globalThis.Event("input", { bubbles: true })); };

test("InlineEdit: text as a button with its name; click starts, Enter saves, Escape cancels; placeholder when empty", async () => {
  const v = signal("Ada");
  const m = mount(() => h(InlineEdit, { "bind:value": v, label: "Name" }));
  const face = m.el.querySelector(".m-inedit-text");
  assert.equal(face.getAttribute("role"), "button");
  assert.equal(face.getAttribute("aria-label"), "Name: Ada");
  assert.equal(face.getAttribute("aria-description"), "Press Enter to edit");
  assert.equal(m.el.querySelector("input"), null, "no editor until editing starts");
  face.click();
  await tick();
  const input = m.el.querySelector("input");
  assert.ok(m.el.querySelector(".m-inedit").classList.contains("is-editing"));
  assert.equal(input.value, "Ada");
  assert.equal(input.getAttribute("aria-label"), "Name");
  assert.equal(document.activeElement, input, "the editor gets the focus");
  type(input, "Grace");
  key(input, "Enter");
  await tick();
  assert.equal(v(), "Grace");
  assert.equal(m.el.querySelector("input"), null);
  key(face, "F2");
  await tick();
  type(m.el.querySelector("input"), "Nope");
  key(m.el.querySelector("input"), "Escape");
  await tick();
  assert.equal(v(), "Grace", "Escape drops the draft");
  v.set("");
  await tick();
  assert.equal(m.el.querySelector(".m-inedit-value").textContent, "Click to edit");
  assert.ok(m.el.querySelector(".m-inedit-value").classList.contains("is-empty"));
  m.dispose();
});

test("InlineEdit: onSave promise makes it busy; a rejection shows the message and keeps the editor open; validate blocks", async () => {
  const v = signal("one");
  const saved = [];
  let fail = true, resolve;
  const m = mount(() => h(InlineEdit, { "bind:value": v, label: "Title",
    validate: (x) => (x.length < 2 ? "Too short" : null),
    onSave: (x) => new Promise((ok, no) => { saved.push(x); resolve = () => (fail ? no(new Error("Server said no")) : ok()); }) }));
  m.el.querySelector(".m-inedit-text").click();
  await tick();
  let input = m.el.querySelector("input");
  type(input, "x");
  key(input, "Enter");
  await tick();
  assert.equal(m.el.querySelector(".m-inedit-error").textContent, "Too short");
  assert.equal(input.getAttribute("aria-invalid"), "true");
  assert.deepEqual(saved, [], "an invalid draft is not saved");
  type(input, "two");
  assert.equal(m.el.querySelector(".m-inedit-error").hidden, true, "typing clears the error");
  key(input, "Enter");
  await tick();
  assert.ok(m.el.querySelector(".m-inedit").classList.contains("is-busy"));
  assert.ok(m.el.querySelector(".m-inedit-busy"), "a spinner while saving");
  assert.ok(input.hasAttribute("readonly") || input.readOnly);
  resolve();
  await tick(); await tick();
  assert.equal(m.el.querySelector(".m-inedit-error").textContent, "Server said no");
  assert.ok(m.el.querySelector("input"), "still editing after a failure");
  assert.equal(v(), "one");
  fail = false;
  key(m.el.querySelector("input"), "Enter");
  await tick();
  resolve();
  await tick(); await tick();
  assert.equal(v(), "two");
  assert.deepEqual(saved, ["two", "two"]);
  assert.equal(m.el.querySelector("input"), null);
  m.dispose();
});

test("InlineEdit: textarea saves with Ctrl+Enter; blur saves or cancels; buttons, labels, own editor, disabled", async () => {
  const a = signal("line"), b = signal("keep"), c = signal(3), log = [];
  const m = mount(() => [
    h(InlineEdit, { "bind:value": a, editor: "textarea", buttons: true, labels: { save: "Tamam", cancel: "Bırak", placeholder: "Boş" } }),
    h(InlineEdit, { "bind:value": b, blur: "cancel", onCancel: () => log.push("cancel"), onEditingChange: (on) => log.push(on) }),
    h(InlineEdit, { "bind:value": c, display: (n) => `${n} items`, editor: (ctx) => h("input", { type: "number", class: "own", ref: ctx.ref, value: String(ctx.value()), onInput: (e) => ctx.setValue(Number(e.target.value)) }) }),
    h(InlineEdit, { value: "locked", disabled: true }),
  ]);
  const [ta, tb, tc, td] = m.el.querySelectorAll(".m-inedit");
  tc.querySelector(".m-inedit-text").click();
  await tick();
  assert.equal(tc.querySelector(".m-inedit-value").textContent, "3 items");
  const own = tc.querySelector("input.own");
  assert.equal(document.activeElement, own, "ref gets the focus");
  type(own, "5");
  key(own, "Enter");
  await tick();
  assert.equal(c(), 5);
  ta.querySelector(".m-inedit-text").click();
  await tick();
  const area = ta.querySelector("textarea");
  assert.ok(area);
  assert.equal(ta.querySelector(".m-inedit-save").getAttribute("aria-label"), "Tamam");
  assert.equal(ta.querySelector(".m-inedit-cancel").getAttribute("aria-label"), "Bırak");
  type(area, "two\nlines");
  key(area, "Enter");
  await tick();
  assert.equal(a(), "line", "plain Enter is a new line");
  key(area, "Enter", { ctrlKey: true });
  await tick();
  assert.equal(a(), "two\nlines");
  tb.querySelector(".m-inedit-text").click();
  await tick();
  const ib = tb.querySelector("input");
  type(ib, "changed");
  ib.dispatchEvent(new globalThis.FocusEvent("focusout", { bubbles: true, relatedTarget: null }));
  await tick();
  assert.equal(b(), "keep");
  assert.deepEqual(log, [true, false, "cancel"]);
  assert.equal(td.querySelector(".m-inedit-text").getAttribute("aria-disabled"), "true");
  td.querySelector(".m-inedit-text").click();
  await tick();
  assert.equal(td.querySelector("input"), null, "disabled never edits");
  m.dispose();
});

test("InlineEdit: motion off draws nothing extra; own motion runs on start and end", async () => {
  const played = [];
  const m = mount(() => h(InlineEdit, { value: "x", motion: (el, on) => { played.push(on); } }));
  setReducedMotion(false);
  m.el.querySelector(".m-inedit-text").click();
  await tick();
  key(m.el.querySelector("input"), "Escape");
  await tick();
  assert.deepEqual(played, [true, false]);
  setReducedMotion(true);
  m.dispose();
});
