import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { UnsavedChangesBar } = await import("./index.ts");
const { dirtyState, configureDirty, disposeDirty } = await import("../../../managers/dirty/index.ts");
const { hotkeys } = await import("../../../managers/hotkey/index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const buttons = (el) => [...el.querySelectorAll("button")];

test("UnsavedChangesBar: hidden with nothing changed; shows the count, Discard and Save; registers with the dirty manager", async () => {
  setReducedMotion(true);
  const n = signal(0), log = [];
  const m = mount(() => h(UnsavedChangesBar, { count: n, id: "prefs", name: "Preferences", onSave: () => { log.push("save"); n.set(0); }, onDiscard: () => { log.push("discard"); n.set(0); }, savedFor: 0 }));
  const bar = m.el.querySelector(".m-unsaved");
  assert.equal(bar.tagName, "SECTION");
  assert.equal(bar.getAttribute("aria-label"), "Unsaved changes");
  assert.equal(bar.hidden, true);
  assert.equal(dirtyState().is("prefs"), false);
  n.set(3);
  await tick();
  assert.equal(bar.hidden, false);
  assert.ok(bar.classList.contains("is-open"));
  assert.equal(bar.querySelector(".m-unsaved-text").textContent, "You have 3 unsaved changes");
  assert.equal(bar.querySelector(".m-unsaved-text").getAttribute("role"), "status");
  assert.equal(dirtyState().is("prefs"), true, "dirty while something is unsaved");
  assert.equal(dirtyState().list()[0].label, "Preferences");
  n.set(1);
  await tick();
  assert.equal(bar.querySelector(".m-unsaved-text").textContent, "You have 1 unsaved change");
  buttons(bar).find((b) => b.textContent.includes("Discard")).click();
  await tick();
  assert.deepEqual(log, ["discard"]);
  assert.equal(bar.hidden, true);
  assert.equal(dirtyState().is("prefs"), false);
  m.dispose();
  setReducedMotion(null);
});

test("UnsavedChangesBar: async save is busy, shows an error, then saved; Ctrl+S saves through the hotkey manager", async () => {
  setReducedMotion(true);
  const n = signal(2), errors = [];
  let fail = true, release;
  const m = mount(() => h(UnsavedChangesBar, { count: n, dirty: false, onError: (e) => errors.push(e.message),
    onSave: () => new Promise((ok, no) => { release = () => (fail ? no(new Error("offline")) : (n.set(0), ok())); }) }));
  const bar = m.el.querySelector(".m-unsaved");
  const save = bar.querySelector(".m-unsaved-save");
  assert.match(save.getAttribute("title"), /Save \(.+S\)/);
  save.click();
  await tick();
  assert.ok(bar.classList.contains("is-busy"));
  assert.equal(bar.querySelector(".m-unsaved-text").textContent, "Saving…");
  release();
  await tick(); await tick();
  assert.ok(bar.classList.contains("is-error"));
  assert.equal(bar.querySelector(".m-unsaved-error").textContent, "Could not save: offline");
  assert.equal(bar.querySelector(".m-unsaved-error").getAttribute("role"), "alert");
  assert.deepEqual(errors, ["offline"]);
  fail = false;
  assert.equal(hotkeys.trigger("mod+s"), true, "the shortcut is bound while dirty");
  await tick();
  release();
  await tick(); await tick();
  assert.ok(bar.classList.contains("is-saved"));
  assert.equal(bar.querySelector(".m-unsaved-text").textContent, "All changes saved");
  m.dispose();
  setReducedMotion(null);
});

test("UnsavedChangesBar: a refused leave draws the eye (own attention); own labels; motion off and own motion", async () => {
  configureDirty({ warnOnUnload: false, guardRoutes: false, confirm: () => false });
  const n = signal(0), seen = [], played = [];
  const m = mount(() => [
    h(UnsavedChangesBar, { count: n, id: "doc", placement: "inline", motion: false, onSave: () => {}, attention: (el) => { seen.push(el.className.includes("m-unsaved")); },
      labels: { message: (c) => `${c} değişiklik`, save: "Kaydet", discard: "At", bar: "Taslak" }, onDiscard: () => {} }),
    h(UnsavedChangesBar, { count: n, dirty: false, hotkey: false, motion: (el, shown) => { played.push(shown); } }),
  ]);
  const [a, b] = m.el.querySelectorAll(".m-unsaved");
  assert.ok(a.classList.contains("m-unsaved-inline"));
  n.set(2);
  await tick();
  assert.equal(a.hidden, false);
  assert.equal(a.getAttribute("aria-label"), "Taslak");
  assert.equal(a.querySelector(".m-unsaved-text").textContent, "2 değişiklik");
  assert.ok(buttons(a).some((x) => x.textContent.includes("At")));
  assert.equal(b.querySelector(".m-unsaved-save"), null, "no onSave: no Save button");
  const left = await dirtyState().confirmLeave();
  assert.equal(left, false);
  await tick();
  assert.deepEqual(seen, [true], "own attention ran when the leave was refused");
  assert.ok(a.classList.contains("is-alert"), "a still cue too");
  n.set(0);
  await tick();
  assert.deepEqual(played, [true, false], "own motion on show and hide");
  assert.equal(a.hidden, true, "motion off: hidden at once");
  m.dispose();
  disposeDirty();
  configureDirty({ warnOnUnload: true, guardRoutes: true, confirm: null });
});
