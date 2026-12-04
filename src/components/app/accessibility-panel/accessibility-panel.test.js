import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { a11y, configureA11y, disposeA11y } = await import("../../../managers/accessibility/index.ts");
const { AccessibilityPanel, AccessibilitySettings } = await import("./index.ts");
const ui = await import("../../../managers/accessibility/ui.ts");
configureA11y({ storage: null });
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose: () => { dispose(); el.remove(); } }; };
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const root = () => document.documentElement;
const sw = (el, part) => el.querySelector(`[data-part=${part}] [role=switch]`);

test("AccessibilityPanel inline: groups, switches and sliders set the manager and <html>", async () => {
  a11y.reset();
  const seen = [];
  const m = mount(() => h(AccessibilityPanel, { view: "inline", motion: false, speak: false, onChange: (p) => seen.push(p) }));
  const region = m.el.querySelector("[role=region]");
  assert.equal(region.getAttribute("aria-label"), "Accessibility");
  assert.deepEqual([...m.el.querySelectorAll("[data-section]")].map((s) => s.dataset.section), ["text", "color", "reading", "motion"], "no speech group without a voice");
  sw(m.el, "bigCursor").click();
  assert.equal(a11y.prefs().bigCursor, true);
  assert.ok(root().hasAttribute("data-m-a11y-cursor"));
  assert.equal(sw(m.el, "bigCursor").getAttribute("aria-checked"), "true");
  sw(m.el, "dyslexiaFont").click();
  assert.ok(root().hasAttribute("data-m-a11y-font"));
  assert.match(root().style.getPropertyValue("--m-a11y-font"), /Verdana/);
  const lh = m.el.querySelector("[data-part=lineHeight] input[type=range]");
  assert.equal(m.el.querySelector(`label[for="${lh.id}"]`).textContent, "Line height");
  lh.value = "1.8"; lh.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  assert.equal(a11y.prefs().lineHeight, 1.8);
  assert.equal(root().style.getPropertyValue("--m-a11y-lh"), "1.8");
  lh.value = "1"; lh.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  assert.equal(a11y.prefs().lineHeight, 0, "the lowest step is the page's own");
  assert.equal(root().hasAttribute("data-m-a11y-lh"), false);
  sw(m.el, "motion").click();
  assert.equal(a11y.prefs().motion, "reduce", "stop animations = the reduced-motion preference");
  assert.equal(seen.length, 5);
  // reset all
  [...m.el.querySelectorAll("button")].find((b) => b.textContent.includes("Reset all")).click();
  assert.equal(a11y.prefs().bigCursor, false);
  assert.equal(root().hasAttribute("data-m-a11y-cursor"), false);
  m.dispose();
});

test("colour filter cards: the pick goes to <html>, SVG matrices are loaded for the colour-vision types", async () => {
  a11y.reset();
  const m = mount(() => h(AccessibilityPanel, { view: "inline", motion: false, speak: false }));
  const card = [...m.el.querySelectorAll("[data-part=colorFilter] input[type=radio]")];
  assert.equal(card.length, 6);
  const deut = card.find((c) => c.closest("label").textContent.includes("Green-blind"));
  deut.checked = true; deut.dispatchEvent(new globalThis.Event("change", { bubbles: true }));
  assert.equal(a11y.prefs().colorFilter, "deuteranopia");
  assert.equal(root().getAttribute("data-m-a11y-filter"), "deuteranopia");
  await wait(60);
  const f = document.getElementById("m-a11y-deuteranopia");
  assert.ok(f, "the filter is in the page");
  assert.equal(f.querySelector("feColorMatrix").getAttribute("values").split(" ").length, 20);
  a11y.set({ colorFilter: "grayscale" });
  assert.equal(root().getAttribute("data-m-a11y-filter"), "grayscale");
  m.dispose();
  a11y.reset();
  await wait(60);
  assert.equal(document.getElementById("m-a11y-deuteranopia"), null, "taken away when no one needs them");
});

test("reading ruler: a band in an fx layer that follows the pointer", async () => {
  a11y.reset();
  a11y.set({ readingRuler: true });
  await wait(60);
  const band = document.querySelector(".m-a11y-ruler");
  assert.ok(band && band.closest("[data-layer=fx]"));
  document.dispatchEvent(new globalThis.MouseEvent("pointermove", { clientY: 120, bubbles: true }));
  assert.match(band.style.getPropertyValue("transform"), /translateY\(120px\)/, "first move: placed at once");
  a11y.set({ readingRuler: false });
  await wait(60);
  assert.equal(document.querySelector(".m-a11y-ruler"), null);
});

test("read aloud: the speak hook reads the preview and the page; own texts; hidden parts", async () => {
  a11y.reset();
  const said = [];
  const main = document.createElement("main"); main.textContent = "Hello   page"; document.body.appendChild(main);
  const m = mount(() => h(AccessibilityPanel, { view: "inline", motion: false, speak: (s) => { said.push(s); }, hide: ["bigCursor", "reset"], labels: { title: "Erişim", readPage: "Oku" } }));
  assert.equal(m.el.querySelector(".m-a11y-panel-title").textContent, "Erişim");
  assert.equal(m.el.querySelector("[data-part=bigCursor]"), null);
  assert.equal([...m.el.querySelectorAll("button")].some((b) => b.textContent.includes("Reset all")), false);
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Oku").click();
  await wait();
  assert.equal(said[0], "Hello page");
  m.el.querySelector(".m-a11y-panel-say").click();
  await wait();
  assert.match(said[1], /How the page reads/);
  m.dispose(); main.remove();
});

test("popover view: an IconButton opens the panel; the old exports still work", async () => {
  const m = mount(() => h(AccessibilityPanel, { motion: false, speak: false }));
  const btn = m.el.querySelector("button.m-a11y-panel-trigger");
  assert.equal(btn.getAttribute("aria-label"), "Accessibility settings");
  btn.click();
  await wait();
  assert.ok(document.querySelector(".m-a11y-panel-pop .m-a11y-panel-body"));
  m.dispose();
  assert.equal(ui.AccessibilitySettings, AccessibilitySettings);
  assert.equal(typeof ui.openAccessibilityPanel, "function");
  const s = mount(() => h(AccessibilitySettings, { motion: false, speak: false }));
  assert.equal(s.el.querySelector(".m-a11y-panel-preview"), null, "AccessibilitySettings: no preview card");
  assert.ok(s.el.querySelector("[data-part=fontScale]"));
  s.dispose();
  disposeA11y();
});
