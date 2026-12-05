import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { ShortcutSheet } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
const { hotkeys, disposeHotkeys } = await import("../../../managers/hotkey/index.ts");
const { command, disposeCommands } = await import("../../../managers/command/index.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const press = (k, target = document, extra = {}) => target.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...extra }));
const sheet = () => document.querySelector(".m-shortcuts-dialog");
const type = async (input, text) => { input.value = text; input.dispatchEvent(new globalThis.Event("input", { bubbles: true })); await new Promise((r) => setTimeout(r, 350)); };

test("ShortcutSheet: ? opens a dialog of the hotkeys and commands in groups with Kbd caps; not while typing; search; Escape closes", async () => {
  setReducedMotion(true);
  const offs = [hotkeys.bind("mod+k", () => {}, { description: "Search", group: "General" }), hotkeys.bind("g h", () => {}, { description: "Go home", group: "Navigation" })];
  const cmd = command({ id: "doc.save", title: "Save", shortcut: "mod+s", group: "File", run: () => {} });
  const changes = [];
  const m = mount(() => [h("input", { class: "field" }), h(ShortcutSheet, { onOpenChange: (v) => changes.push(v) })]);
  await tick();
  press("?", m.el.querySelector(".field"));
  await tick();
  assert.equal(sheet(), null, "not while typing in a field");
  press("?");
  await tick(); await tick();
  const dlg = sheet();
  assert.ok(dlg, "? opens it");
  assert.equal(document.getElementById(dlg.getAttribute("aria-labelledby")).textContent, "Keyboard shortcuts");
  assert.deepEqual(changes, [true]);
  const groups = [...dlg.querySelectorAll(".m-shortcuts-group")].map((g) => g.querySelector("h3").textContent);
  assert.ok(groups.includes("General") && groups.includes("Navigation") && groups.includes("File") && groups.includes("Help"), groups.join());
  const search = [...dlg.querySelectorAll(".m-shortcuts-row")].find((r) => r.querySelector("dt").textContent === "Search");
  assert.deepEqual([...search.querySelectorAll("kbd")].map((k) => k.textContent), ["Ctrl+K"]);
  assert.equal(search.querySelector("dd").getAttribute("aria-label"), "Ctrl+K");
  const home = [...dlg.querySelectorAll(".m-shortcuts-row")].find((r) => r.querySelector("dt").textContent === "Go home");
  assert.equal(home.querySelector(".m-shortcuts-combo").textContent, "GthenH");
  const help = [...dlg.querySelectorAll(".m-shortcuts-row")].find((r) => r.querySelector("dt").textContent === "Keyboard shortcuts");
  assert.equal(help.querySelectorAll(".m-shortcuts-combo").length, 2, "? or Ctrl+/ on one row");
  assert.ok(dlg.querySelector(".m-shortcuts-hint kbd"), "the hint names the key");
  // search by key and by action
  const input = dlg.querySelector(".m-shortcuts-search input");
  await type(input, "ctrl k");
  assert.deepEqual([...dlg.querySelectorAll(".m-shortcuts-row dt")].map((d) => d.textContent), ["Search"]);
  await type(input, "save");
  assert.deepEqual([...dlg.querySelectorAll(".m-shortcuts-row dt")].map((d) => d.textContent), ["Save"]);
  await type(input, "zzz");
  assert.equal(dlg.querySelector(".m-shortcuts-empty .m-empty-title").textContent, "No shortcut matches \"zzz\"");
  press("Escape");
  await tick();
  assert.equal(sheet(), null);
  assert.deepEqual(changes, [true, false]);
  m.dispose();
  offs.forEach((f) => f());
  cmd.dispose?.();
  disposeCommands();
  disposeHotkeys();
  setReducedMotion(null);
});

test("ShortcutSheet: inline with own data: sequences, alternatives, group order, inactive hidden, labels, own motion", async () => {
  const played = [];
  const m = mount(() => h(ShortcutSheet, { inline: true, class: "own", groupOrder: ["Editing"], showInactive: false, columnWidth: 200,
    labels: { title: "Kısayollar", then: "→", or: "/", other: "Genel" }, motion: (cols) => { played.push(cols.className); },
    shortcuts: [
      { keys: "mod+z", description: "Undo" },
      { keys: ["mod+shift+z", "mod+y"], description: "Redo", group: "Editing" },
      { keys: "g i", description: "Inbox", group: "Go to" },
      { keys: "x", description: "Hidden", group: "Editing", active: false },
    ] }));
  await tick(); await tick();
  const root = m.el.querySelector(".m-shortcuts");
  assert.ok(root.classList.contains("m-shortcuts-inline") && root.classList.contains("own"));
  assert.equal(m.el.querySelector("section.m-shortcuts-host").getAttribute("aria-labelledby"), root.querySelector("h2").id);
  assert.equal(root.querySelector("h2").textContent, "Kısayollar");
  assert.deepEqual([...root.querySelectorAll(".m-shortcuts-group h3")].map((x) => x.textContent), ["Editing", "Genel", "Go to"]);
  const redo = root.querySelector(".m-shortcuts-row");
  assert.equal(redo.querySelector("dd").textContent, "Ctrl+Shift+Z/Ctrl+Y");
  assert.ok(root.textContent.includes("G→I"));
  assert.ok(!root.textContent.includes("Hidden"), "inactive rows hidden");
  assert.equal(root.querySelector(".m-shortcuts-hint"), null, "no opening key inline");
  assert.equal(root.querySelector(".m-shortcuts-cols").style.getPropertyValue("--m-shortcuts-col"), "200px");
  assert.ok(played.length >= 1 && played[0].includes("m-shortcuts-cols"), "own motion gets the columns");
  press("?");
  await tick();
  assert.equal(sheet(), null, "inline binds no key");
  m.dispose();
  disposeHotkeys();
});

test("ShortcutSheet: bind:open, own keys, no search, Mac notation, empty list", async () => {
  setReducedMotion(true);
  const nav = globalThis.navigator;
  const had = Object.getOwnPropertyDescriptor(nav, "platform");
  Object.defineProperty(nav, "platform", { value: "MacIntel", configurable: true });
  const open = signal(false);
  const m = mount(() => h(ShortcutSheet, { open, setOpen: (v) => open.set(v), openKeys: "f1", search: false, sources: [], shortcuts: () => (open() ? [{ keys: "mod+k", description: "Search" }] : []),
    labels: { hint: (k) => `Basın: ${k}` } }));
  await tick();
  press("F1");
  await tick();
  assert.equal(open(), true, "own key, written back");
  const dlg = sheet();
  assert.equal(dlg.querySelector(".m-shortcuts-search"), null);
  assert.equal(dlg.querySelector("kbd").textContent, "⌘K", "Mac notation");
  assert.equal(dlg.querySelector(".m-shortcuts-hint").textContent, "Basın: F1");
  open.set(false);
  await tick();
  assert.equal(sheet(), null);
  m.dispose();
  const e = mount(() => h(ShortcutSheet, { inline: true, sources: [] }));
  assert.equal(e.el.querySelector(".m-shortcuts-empty .m-empty-title").textContent, "No shortcuts yet");
  e.dispose();
  if (had) Object.defineProperty(nav, "platform", had); else delete nav.platform;
  disposeHotkeys();
  setReducedMotion(null);
});

test("ShortcutSheet: Turkish texts", async () => {
  locale.set("tr");
  const m = mount(() => h(ShortcutSheet, { inline: true, sources: [], shortcuts: [{ keys: "g h", description: "Ana sayfa" }], motion: false }));
  await tick();
  const root = m.el.querySelector(".m-shortcuts");
  assert.equal(root.querySelector("h2").textContent, "Klavye kısayolları");
  assert.equal(root.querySelector(".m-shortcuts-group h3").textContent, "Diğer");
  assert.equal(root.querySelector(".m-shortcuts-combo").textContent, "GsonraH");
  m.dispose();
  locale.set("en");
});
