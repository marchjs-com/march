import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { SettingsTransfer, diffSettings, checkSettings } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const button = (el, text) => [...el.querySelectorAll("button")].find((b) => b.textContent.includes(text));
const flip = (input) => { input.checked = !input.checked; input.dispatchEvent(new globalThis.Event("change", { bubbles: true })); };
const paste = async (el, text, go = "Compare") => {
  const area = el.querySelector("textarea");
  area.value = text;
  area.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  await tick();
  button(el, go).click();
  await tick();
};

test("diffSettings: added, changed, removed per top-level key; nested values by content", () => {
  const a = { theme: "light", font: 14, nav: { compact: true, items: [1, 2] }, old: 1 };
  const b = { font: 16, theme: "light", nav: { items: [1, 2], compact: true }, sound: false };
  assert.deepEqual(diffSettings(a, b), [
    { key: "font", kind: "change", before: 14, after: 16 },
    { key: "sound", kind: "add", after: false },
    { key: "old", kind: "remove", before: 1 },
  ]);
  assert.deepEqual(diffSettings({ x: { y: 1 } }, { x: { y: 2 } }), [{ key: "x", kind: "change", before: { y: 1 }, after: { y: 2 } }]);
  assert.deepEqual(diffSettings(null, {}), []);
});

test("checkSettings: unknown keys and wrong types against the current values or a schema", () => {
  const cur = { theme: "light", font: 14, tags: [], extra: null };
  const r = checkSettings({ theme: "dark", font: "16", tags: ["a"], extra: 5, nope: 1 }, cur);
  assert.deepEqual(r.values, { theme: "dark", tags: ["a"], extra: 5 });
  assert.deepEqual(r.problems, [{ kind: "type", key: "font", expected: "number", got: "string" }, { kind: "unknown", key: "nope" }]);
  const s = checkSettings({ font: 30 }, cur, { font: (v) => typeof v === "number" && v <= 24 });
  assert.equal(s.problems[0].kind, "type");
  assert.deepEqual(checkSettings([1], cur).problems, [{ kind: "shape", got: "array" }]);
  assert.deepEqual(checkSettings({ nope: 1 }, cur, null, true).values, { nope: 1 });
});

test("SettingsTransfer: export writes pretty JSON (own hook can skip the download)", async () => {
  const got = [];
  const m = mount(() => h(SettingsTransfer, { value: { theme: "light", font: 14 }, fileName: "my.json", wrap: (v) => ({ version: 1, settings: v }),
    onExport: (text, name) => { got.push([text, name]); return false; } }));
  const sec = m.el.querySelector(".m-stransfer");
  assert.equal(sec.getAttribute("aria-label"), "Import and export settings");
  button(sec, "Export settings").click();
  assert.equal(got[0][1], "my.json");
  assert.equal(got[0][0], JSON.stringify({ version: 1, settings: { theme: "light", font: 14 } }, null, 2));
  m.dispose();
});

test("SettingsTransfer: paste → problems + per-key diff with checkboxes → apply the picked ones", async () => {
  setReducedMotion(true);
  const cur = signal({ theme: "light", font: 14, sound: true, lang: "tr" });
  const applied = [];
  const m = mount(() => h(SettingsTransfer, { value: cur, keyLabel: (k) => k.toUpperCase(),
    onApply: async (next, changes) => { applied.push([next, changes.map((c) => c.key)]); cur.set(next); } }));
  const el = m.el;
  await paste(el, "{ not json");
  assert.match(el.querySelector(".m-stransfer-alert").textContent, /This is not valid JSON/);
  assert.equal(el.querySelector(".m-stransfer-alert").getAttribute("role"), "alert");
  await paste(el, JSON.stringify({ theme: "dark", font: "big", sound: true, unknownKey: 1 }));
  const alert = el.querySelector(".m-stransfer-alert");
  assert.match(alert.textContent, /2 settings were skipped/);
  assert.match(alert.textContent, /Unknown setting “UNKNOWNKEY” is skipped/);
  assert.match(alert.textContent, /“FONT” should be number, not string/);
  const rows = [...el.querySelectorAll(".m-stransfer-row")];
  assert.deepEqual(rows.map((r) => r.dataset.key), ["theme", "font", "lang"].filter((k) => k !== "font"), "theme changed, lang removed (font skipped)");
  assert.ok(rows[0].classList.contains("is-change") && rows[0].classList.contains("is-picked"));
  assert.equal(rows[0].querySelector(".m-stransfer-old").textContent, "light");
  assert.equal(rows[0].querySelector(".m-stransfer-new").textContent, "dark");
  assert.ok(rows[1].classList.contains("is-remove") && !rows[1].classList.contains("is-picked"), "removals start unticked");
  assert.equal(el.querySelector(".m-stransfer-count").textContent, "1 of 2 selected");
  // tick the removal too, then apply
  flip(rows[1].querySelector("input[type=checkbox]"));
  await tick();
  assert.equal(el.querySelector(".m-stransfer-count").textContent, "2 of 2 selected");
  button(el, "Apply selected (2)").click();
  await tick(); await tick();
  assert.deepEqual(applied, [[{ theme: "dark", font: 14, sound: true }, ["theme", "lang"]]]);
  assert.match(el.querySelector(".m-stransfer-alert").textContent, /2 settings applied/);
  assert.equal(el.querySelector(".m-stransfer-row"), null, "the comparison closes after applying");
  m.dispose();
  setReducedMotion(null);
});

test("SettingsTransfer: select all, same settings, failed apply, labels, removals off, own motion", async () => {
  const played = [];
  const m = mount(() => h(SettingsTransfer, { value: { a: 1, b: 2 }, removals: false, exportable: false,
    motion: (row, i) => { played.push(i); }, onApply: () => Promise.reject(new Error("server down")),
    labels: { compare: "Karşılaştır", selectAll: "Hepsi", apply: (n) => `Uygula ${n}`, changed: "Değişti" } }));
  const el = m.el;
  assert.equal(button(el, "Export settings"), undefined, "exportable false: no export part");
  await paste(el, JSON.stringify({ a: 1, b: 2 }), "Karşılaştır");
  assert.match(el.textContent, /The imported settings are the same as yours/);
  button(el, "Cancel").click();
  await tick();
  await paste(el, JSON.stringify({ a: 5 }), "Karşılaştır");
  assert.equal(el.querySelectorAll(".m-stransfer-row").length, 1, "removals off: b is not listed");
  assert.deepEqual(played, [0], "own motion per row");
  assert.equal(el.querySelector(".m-stransfer-kind").textContent, "Değişti");
  const all = el.querySelector(".m-stransfer-all input");
  flip(all);
  await tick();
  assert.ok(button(el, "Uygula 0").disabled, "nothing picked: Apply is off");
  flip(all);
  await tick();
  button(el, "Uygula 1").click();
  await tick(); await tick();
  assert.match(el.textContent, /Could not apply the settings: server down/);
  m.dispose();
});

test("SettingsTransfer: an import handed over by the app (source) is compared each time it changes", async () => {
  const src = signal(null), seen = [];
  const m = mount(() => h(SettingsTransfer, { value: { theme: "light", font: 14 }, source: src, paste: false, onCompare: (c) => seen.push(c.map((x) => x.key)) }));
  assert.equal(m.el.querySelector("textarea"), null, "paste false: no paste box");
  src.set({ theme: "dark", font: 14 });
  await tick();
  assert.deepEqual([...m.el.querySelectorAll(".m-stransfer-row")].map((r) => r.dataset.key), ["theme"]);
  src.set('{"font": 16}');
  await tick();
  assert.deepEqual(seen, [["theme"], ["font", "theme"]]);
  m.dispose();
});
