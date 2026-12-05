import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { ShortcutRecorder, shortcutKeys } = await import("./index.ts");
const { command, disposeCommands } = await import("../../../managers/command/index.ts");
const { hotkeys, disposeHotkeys } = await import("../../../managers/hotkey/index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k, init = {}) => { const e = new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init }); el.dispatchEvent(e); return e; };
const caps = (el) => [...el.querySelectorAll(".m-shrec-keys kbd")].map((k) => k.textContent);

test("shortcutKeys: one cap per key, written for Windows / Linux here", () => {
  assert.deepEqual(shortcutKeys("ctrl+shift+k"), ["Ctrl", "Shift", "K"]);
  assert.deepEqual(shortcutKeys("alt+f4"), ["Alt", "F4"]);
  assert.deepEqual(shortcutKeys(""), []);
});

test("ShortcutRecorder: focus records, the combination becomes the normalized value and Kbd caps; held modifiers show; page shortcuts do not run", async () => {
  const v = signal(""), ran = [];
  const m = mount(() => h(ShortcutRecorder, { "bind:value": v }));
  const off = hotkeys.bind("ctrl+shift+k", () => ran.push("page"));
  const field = m.el.querySelector(".m-shrec-field");
  assert.equal(field.getAttribute("role"), "textbox");
  assert.equal(field.getAttribute("aria-label"), "Shortcut");
  assert.equal(m.el.querySelector(".m-shrec-placeholder").textContent, "Not set");
  field.dispatchEvent(new globalThis.FocusEvent("focus"));
  await tick();
  assert.ok(m.el.querySelector(".m-shrec").classList.contains("is-recording"));
  assert.equal(m.el.querySelector(".m-shrec-placeholder").textContent, "Press keys…");
  assert.equal(m.el.querySelector(".m-shrec-hint").textContent, "Escape cancels · Backspace clears");
  key(field, "Control", { ctrlKey: true });
  key(field, "Shift", { ctrlKey: true, shiftKey: true });
  await tick();
  assert.deepEqual(caps(m.el), ["Ctrl", "Shift"], "held modifiers");
  const e = key(field, "K", { code: "KeyK", ctrlKey: true, shiftKey: true });
  await tick();
  assert.ok(e.defaultPrevented);
  assert.deepEqual(ran, [], "the page's shortcut did not run");
  assert.equal(v(), "ctrl+shift+k");
  assert.deepEqual(caps(m.el), ["Ctrl", "Shift", "K"]);
  assert.ok(!m.el.querySelector(".m-shrec").classList.contains("is-recording"));
  assert.equal(m.el.querySelector(".m-live-status").textContent, "Shortcut set to Ctrl+Shift+K");
  off();
  disposeHotkeys();
  m.dispose();
});

test("ShortcutRecorder: plain letters need a modifier; Escape cancels; Backspace and the clear button clear", async () => {
  const v = signal("alt+f4");
  const m = mount(() => h(ShortcutRecorder, { "bind:value": v, labels: { clear: "Sil" } }));
  const field = m.el.querySelector(".m-shrec-field");
  assert.deepEqual(caps(m.el), ["Alt", "F4"]);
  const clearBtn = m.el.querySelector(".m-shrec-clear");
  assert.equal(clearBtn.getAttribute("aria-label"), "Sil");
  key(field, "Enter");
  await tick();
  key(field, "a", { code: "KeyA" });
  await tick();
  assert.equal(v(), "alt+f4", "a plain letter is refused");
  assert.equal(m.el.querySelector(".m-shrec-hint").textContent, "Use Ctrl or Alt with this key");
  assert.equal(field.getAttribute("aria-invalid"), "true");
  key(field, "F2", { code: "F2" });
  await tick();
  assert.equal(v(), "f2", "a function key alone is fine");
  key(field, "Enter");
  key(field, "Escape");
  await tick();
  assert.equal(v(), "f2", "Escape keeps the value");
  assert.ok(!m.el.querySelector(".m-shrec").classList.contains("is-recording"));
  key(field, "Backspace");
  await tick();
  assert.equal(v(), "");
  v.set("ctrl+k");
  await tick();
  m.el.querySelector(".m-shrec-clear").click();
  assert.equal(v(), "");
  m.dispose();
});

test("ShortcutRecorder: conflicts with commands and `taken` warn or block; own command and portable mod", async () => {
  const save = command({ id: "doc.save", title: "Save", shortcut: "ctrl+s", run: () => {} });
  const a = signal(""), b = signal(""), c = signal(""), d = signal(""), hits = [];
  const m = mount(() => [
    h(ShortcutRecorder, { "bind:value": a, onConflict: (k, by) => hits.push([k, by]) }),
    h(ShortcutRecorder, { "bind:value": b, conflicts: "block", taken: [{ keys: "ctrl+p", label: "Print" }] }),
    h(ShortcutRecorder, { "bind:value": c, commandId: "doc.save" }),
    h(ShortcutRecorder, { "bind:value": d, portable: true, motion: false }),
  ]);
  const [fa, fb, fc, fd] = m.el.querySelectorAll(".m-shrec-field");
  const [ra, rb] = m.el.querySelectorAll(".m-shrec");
  key(fa, "Enter"); key(fa, "s", { code: "KeyS", ctrlKey: true });
  await tick();
  assert.equal(a(), "ctrl+s", "warn: kept");
  assert.equal(ra.querySelector(".m-shrec-hint").textContent, "Already used by Save");
  assert.ok(ra.classList.contains("is-warning"));
  assert.deepEqual(hits, [["ctrl+s", "Save"]]);
  key(fb, "Enter"); key(fb, "p", { code: "KeyP", ctrlKey: true });
  await tick();
  assert.equal(b(), "", "block: refused");
  assert.equal(rb.querySelector(".m-shrec-hint").textContent, "Already used by Print");
  key(fc, "Enter"); key(fc, "s", { code: "KeyS", ctrlKey: true });
  await tick();
  assert.equal(c(), "ctrl+s", "the command's own shortcut is no conflict");
  key(fd, "Enter"); key(fd, "k", { code: "KeyK", ctrlKey: true, altKey: true });
  await tick();
  assert.equal(d(), "mod+alt+k");
  save.dispose();
  disposeCommands();
  m.dispose();
});

test("ShortcutRecorder: disabled never records; own motion and own key caps", async () => {
  const played = [];
  const v = signal("");
  const m = mount(() => [
    h(ShortcutRecorder, { value: "ctrl+k", disabled: true }),
    h(ShortcutRecorder, { "bind:value": v, motion: (el) => { played.push(el.className); }, renderKey: (s) => h("b", { class: "own" }, s) }),
  ]);
  const [f1, f2] = m.el.querySelectorAll(".m-shrec-field");
  assert.equal(f1.getAttribute("aria-disabled"), "true");
  assert.equal(m.el.querySelectorAll(".m-shrec-clear").length, 0, "no clear button while disabled or empty");
  key(f1, "Enter");
  await tick();
  assert.ok(!m.el.querySelector(".m-shrec").classList.contains("is-recording"));
  setReducedMotion(false);
  key(f2, "Enter"); key(f2, "j", { code: "KeyJ", ctrlKey: true });
  await tick(); await tick();
  setReducedMotion(true);
  assert.deepEqual([...f2.querySelectorAll("b.own")].map((x) => x.textContent), ["Ctrl", "J"]);
  assert.deepEqual(played, ["m-shrec-keys"]);
  m.dispose();
});
