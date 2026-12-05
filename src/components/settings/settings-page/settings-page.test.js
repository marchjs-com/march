import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { SettingsPage } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const typeIn = async (input, text) => { input.value = text; input.dispatchEvent(new globalThis.Event("input", { bubbles: true })); await tick(); };

const SECTIONS = [
  { id: "look", title: "Appearance", description: "How the app looks", rows: [
    { key: "theme", label: "Theme", description: "Light, dark or the system's", kind: "choice", options: [{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }], default: "light", keywords: "night mode" },
    { key: "fontSize", label: "Font size", kind: "number", min: 10, max: 24, unit: "px", default: 14 },
  ] },
  { id: "sound", title: "Sounds", rows: [
    { key: "sounds", label: "Play sounds", default: true },
    { key: "volume", label: "Volume", kind: "select", options: ["low", "high"], default: "low", hidden: (v) => v.sounds === false },
  ] },
  { id: "account", title: "Account", rows: [
    { key: "name", label: "Display name", placeholder: "Your name", default: "" },
    { key: "color", label: "Colour", default: "blue", control: (p) => h("output", { class: "own-control", id: p.id, "aria-labelledby": p.labelledby }, () => String(p.value())) },
  ] },
];

test("SettingsPage: sections, rows with built-in and own controls, labels and descriptions wired for ARIA", async () => {
  setReducedMotion(true);
  const v = signal({ theme: "dark" });
  const m = mount(() => h(SettingsPage, { sections: SECTIONS, value: v, nav: "side" }));
  const page = m.el.querySelector(".m-setp");
  assert.equal(page.tagName, "SECTION");
  assert.equal(page.getAttribute("aria-label"), "Settings");
  const secs = [...page.querySelectorAll(".m-setp-sec")];
  assert.equal(secs.length, 3);
  assert.equal(secs[0].querySelector("h2").textContent, "Appearance");
  assert.equal(secs[0].getAttribute("aria-labelledby"), secs[0].querySelector("h2").id);
  const nav = page.querySelector(".m-setp-nav");
  assert.equal(nav.getAttribute("aria-label"), "Settings sections");
  assert.equal(nav.querySelectorAll("[role=tab]").length, 3);
  assert.equal(nav.querySelector("[role=tablist]").getAttribute("aria-orientation"), "vertical");
  assert.equal(nav.querySelector("[role=tab]").getAttribute("aria-selected"), "true", "the first section is active");
  const theme = page.querySelector('[data-key="theme"]');
  assert.equal(theme.querySelector(".m-setp-name").textContent, "Theme");
  assert.equal(theme.querySelector(".m-setp-desc").textContent, "Light, dark or the system's");
  assert.ok(page.querySelector('[data-key="sounds"] [role=switch]'), "boolean default: a toggle");
  assert.equal(page.querySelector('[data-key="sounds"] [role=switch]').getAttribute("aria-labelledby"), page.querySelector('[data-key="sounds"] .m-setp-name').id);
  assert.equal(page.querySelector('[data-key="color"] .own-control').textContent, "blue", "own control gets the default");
  // theme differs from its default: the reset button is there and says the default
  const reset = theme.querySelector(".m-freset");
  assert.ok(!reset.classList.contains("is-idle"));
  assert.equal(reset.getAttribute("title"), "Reset to: Light");
  assert.ok(page.querySelector('[data-key="fontSize"] .m-freset').classList.contains("is-idle"));
  m.dispose();
  setReducedMotion(null);
});

test("SettingsPage: editing writes bind:value; changed rows and sections are marked; reset puts the default back", async () => {
  setReducedMotion(true);
  const v = signal({ sounds: true });
  const m = mount(() => h(SettingsPage, { sections: SECTIONS, value: v, nav: "tabs" }));
  const page = m.el.querySelector(".m-setp");
  const sw = page.querySelector('[data-key="sounds"] [role=switch]');
  sw.click();
  await tick();
  assert.equal(v().sounds, false);
  assert.ok(page.querySelector('[data-key="sounds"]').classList.contains("is-changed"));
  assert.ok(page.querySelector('[data-key="sounds"] .m-setp-dot'));
  assert.ok(page.querySelector('[data-key="volume"]').hidden, "hidden(values): the volume goes with the sounds");
  assert.ok(page.querySelector('[data-tab="sound"] .m-tab-dirty'), "the section's tab shows a change");
  page.querySelector('[data-key="sounds"] .m-freset').click();
  await tick();
  assert.equal(v().sounds, true);
  assert.ok(!page.querySelector('[data-key="sounds"]').classList.contains("is-changed"));
  m.dispose();
  setReducedMotion(null);
});

test("SettingsPage: search filters across sections, marks the words, says no results and clears", async () => {
  const found = [];
  const m = mount(() => h(SettingsPage, { sections: SECTIONS, value: {}, nav: "side", onSearch: (q) => found.push(q) }));
  const page = m.el.querySelector(".m-setp");
  const input = page.querySelector(".m-setp-search input");
  assert.equal(input.getAttribute("aria-label") ?? input.getAttribute("placeholder"), "Search settings");
  await typeIn(input, "night");
  const visible = [...page.querySelectorAll(".m-setp-row")].filter((r) => !r.hidden).map((r) => r.dataset.key);
  assert.deepEqual(visible, ["theme"], "keywords match");
  assert.deepEqual([...page.querySelectorAll(".m-setp-sec")].map((s) => s.hidden), [false, true, true]);
  assert.equal(page.querySelector(".m-sr-only").textContent, "1 setting found");
  assert.equal(page.querySelector(".m-setp-nav"), null, "one section left: no nav");
  await typeIn(input, "font");
  assert.equal(page.querySelector('[data-key="fontSize"] .m-setp-name mark').textContent, "Font");
  await typeIn(input, "zzz");
  assert.match(page.querySelector(".m-setp-empty").textContent, /No settings match “zzz”/);
  page.querySelector(".m-setp-clear").click();
  await tick();
  assert.equal([...page.querySelectorAll(".m-setp-sec")].filter((s) => !s.hidden).length, 3, "cleared: everything again");
  assert.equal(found.at(-1), "");
  m.dispose();
});

test("SettingsPage: deep link (focus prop and api) clears a hiding search, flashes the row and focuses its control; api reset", async () => {
  const target = signal(null), flashed = [];
  let api;
  const v = signal({ theme: "dark", fontSize: 18 });
  const m = mount(() => h(SettingsPage, { sections: SECTIONS, value: v, focus: target, api: (a) => { api = a; }, motion: (row) => { flashed.push(row.dataset.key); } }));
  const page = m.el.querySelector(".m-setp");
  api.search("theme");
  await tick();
  assert.ok(page.querySelector('[data-key="name"]').hidden);
  target.set("name");
  await tick(); await tick();
  assert.ok(!page.querySelector('[data-key="name"]').hidden, "the search was cleared");
  assert.deepEqual(flashed, ["name"]);
  assert.ok(page.querySelector('[data-key="name"]').classList.contains("is-target"));
  assert.equal(document.activeElement, page.querySelector('[data-key="name"] input'));
  assert.deepEqual(api.changes(), []);
  api.reset("theme");
  await tick();
  assert.equal(v().theme, "light");
  assert.deepEqual(api.changes(), ["theme"], "changed against the values at start");
  api.resetAll();
  assert.equal(v().fontSize, 14);
  m.dispose();
});

test("SettingsPage: own labels, select nav, saved values, motion off, no search, no reset buttons, header and footer", async () => {
  setReducedMotion(true);
  const m = mount(() => h(SettingsPage, { sections: SECTIONS, value: { theme: "dark" }, saved: { theme: "dark" }, nav: "select", search: false, resetButtons: false, motion: false,
    header: h("h1", { class: "own-head" }, "Preferences"), footer: h("div", { class: "own-foot" }, "foot"),
    labels: { page: "Tercihler", nav: "Bölümler", changed: "değişti" } }));
  const page = m.el.querySelector(".m-setp");
  assert.equal(page.getAttribute("aria-label"), "Tercihler");
  assert.equal(page.querySelector(".m-setp-search"), null);
  assert.ok(page.querySelector(".own-head") && page.querySelector(".m-setp-body .own-foot"));
  assert.ok(page.querySelector(".m-setp-nav-select"), "select nav");
  assert.equal(page.querySelector(".m-freset"), null);
  assert.ok(!page.querySelector('[data-key="theme"]').classList.contains("is-changed"), "same as saved: not changed");
  m.dispose();
  setReducedMotion(null);
});
