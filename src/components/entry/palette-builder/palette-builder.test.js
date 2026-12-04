import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";

const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { PaletteBuilder, harmonyColors, oklchOf, colorToHex, contrastRatio, contrastGrade, exportPalette } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const seeded = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const hueGap = (a, b) => { const d = Math.abs(oklchOf(a).h - oklchOf(b).h) % 360; return Math.min(d, 360 - d); };

test("harmony maths: hues in OKLCH, the base first, shades from light to dark, gamut kept", () => {
  const tri = harmonyColors("#3a7bd5", "triadic", 3);
  assert.equal(tri[0], colorToHex("#3a7bd5"));
  assert.ok(Math.abs(hueGap(tri[0], tri[1]) - 120) < 6 && Math.abs(hueGap(tri[0], tri[2]) - 120) < 6, `triadic hues ${tri}`);
  assert.ok(Math.abs(hueGap(...harmonyColors("#f2801f", "complementary", 2)) - 180) < 6);
  const shades = harmonyColors("#3a7bd5", "shades", 7);
  assert.equal(shades.length, 7);
  for (let i = 1; i < 7; i++) assert.ok(oklchOf(shades[i]).l < oklchOf(shades[i - 1]).l, "lighter first");
  assert.ok(shades.includes(colorToHex("#3a7bd5")), "the base is one of the steps");
  for (const c of harmonyColors("#00ff00", "tetradic", 8)) assert.match(c, /^#[0-9a-f]{6}$/);
  assert.equal(Math.round(contrastRatio("#ffffff", "#000000")), 21);
  assert.deepEqual([contrastGrade(7.1), contrastGrade(4.6), contrastGrade(3.2), contrastGrade(2)], ["AAA", "AA", "AA large", "fail"]);
  assert.equal(exportPalette(["#112233", "#445566"], "css"), ":root {\n  --palette-1: #112233;\n  --palette-2: #445566;\n}");
  assert.deepEqual(JSON.parse(exportPalette(["#112233"], "tokens", "brand", ["main"])), { primary: "#112233", brand: { "brand-main": { color: "#112233" } } });
});

test("PaletteBuilder: generates the value, switching the harmony regenerates, a lock survives Shuffle", async () => {
  const value = signal([]);
  const { el, dispose } = mount(() => h(PaletteBuilder, { value, base: "#3a7bd5", count: 4, random: seeded(7), motion: false, contrast: false, export: false }));
  assert.equal(value().length, 4);
  assert.equal(value()[0], colorToHex("#3a7bd5"));
  assert.equal(el.querySelectorAll(".m-pal-swatch").length, 4);
  const before = [...value()];
  // lock the third colour, shuffle: it stays, the base changes (it is not locked)
  el.querySelectorAll(".m-pal-lock")[2].click();
  assert.equal(el.querySelectorAll(".m-pal-lock")[2].getAttribute("aria-pressed"), "true");
  [...el.querySelectorAll("button")].find((b) => b.textContent.includes("Shuffle")).click();
  await tick();
  assert.equal(value()[2], before[2], "locked colour kept");
  assert.notEqual(value()[0], before[0], "the unlocked base is drawn again");
  // the swatch tells its colour and its lock
  assert.match(el.querySelectorAll(".m-pal-swatch")[2].getAttribute("aria-label"), /Colour 3: #[0-9a-f]{6}, locked/);
  dispose();
});

test("PaletteBuilder: a given value is shown as it is; the harmony switcher regenerates the unlocked colours", async () => {
  const value = signal(["#ff0000", "#00ff00", "#0000ff"]);
  const modes = [];
  const { el, dispose } = mount(() => h(PaletteBuilder, { value, count: 3, locked: [1], motion: false, contrast: false, export: false, onModeChange: (m) => modes.push(m) }));
  assert.deepEqual(value(), ["#ff0000", "#00ff00", "#0000ff"]);
  const chip = [...el.querySelectorAll(".m-pal-modes label")].find((b) => b.textContent === "Complementary");
  const radio = chip.querySelector("input");
  radio.checked = true;
  radio.dispatchEvent(new Event("change", { bubbles: true }));
  await tick();
  assert.deepEqual(modes, ["complementary"]);
  assert.equal(value()[1], "#00ff00", "locked");
  assert.notEqual(value()[2], "#0000ff");
  dispose();
});

test("PaletteBuilder: contrast matrix and export follow the palette", async () => {
  const { el, dispose } = mount(() => h(PaletteBuilder, { value: ["#ffffff", "#000000"], count: 2, motion: false, textColors: ["#000000"] }));
  const cells = el.querySelectorAll(".m-pal-cell");
  assert.equal(cells.length, 2);
  assert.match(cells[0].textContent, /21\.00.*AAA/);
  assert.match(cells[1].textContent, /1\.00.*Fail/);
  assert.match(el.querySelector(".m-pal-code").textContent, /--palette-1: #ffffff;/);
  [...el.querySelectorAll(".m-pal-export [role=radio]")].find((b) => b.textContent === "JSON").click();
  await tick();
  assert.deepEqual(JSON.parse(el.querySelector(".m-pal-code").textContent), { "palette-1": "#ffffff", "palette-2": "#000000" });
  dispose();
});

test("PaletteBuilder: editing a colour (ColorInput) sets and locks it; motion is replaceable", async () => {
  const value = signal(["#3a7bd5", "#d53a7b", "#7bd53a"]);
  const moves = [];
  const { el, dispose } = mount(() => h(PaletteBuilder, { value, count: 3, editor: "input", contrast: false, export: false, motion: (_el, i, from, to) => moves.push([i, from, to]) }));
  el.querySelectorAll(".m-pal-swatch")[1].click();
  await tick();
  const input = el.querySelector(".m-pal-editor input.m-color-text, .m-pal-editor input[type=text], .m-pal-editor input:not([type=color])");
  assert.ok(input, "ColorInput opened");
  input.value = "#123456";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  await tick();
  assert.equal(value()[1], "#123456");
  assert.equal(el.querySelectorAll(".m-pal-lock")[1].getAttribute("aria-pressed"), "true", "an edited colour is locked");
  assert.deepEqual(moves.at(-1), [1, "#d53a7b", "#123456"]);
  dispose();
});
