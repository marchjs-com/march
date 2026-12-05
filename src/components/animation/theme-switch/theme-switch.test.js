import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { ThemeSwitch } = await import("./index.ts");
const { theme } = await import("../../../ui/theme.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("ThemeSwitch: a named switch that sets the page theme (at once without View Transitions) and shows the night", async () => {
  setReducedMotion(true);
  theme.set("light");
  const m = mount(() => h(ThemeSwitch, {}));
  const sw = m.el.querySelector("[role=switch]");
  assert.equal(sw.getAttribute("aria-label"), "Dark theme");
  assert.equal(sw.getAttribute("aria-checked"), "false");
  sw.click();
  await tick();
  assert.equal(theme(), "dark");
  assert.equal(document.documentElement.getAttribute("data-theme"), "dark");
  assert.equal(sw.getAttribute("aria-checked"), "true");
  assert.ok(m.el.querySelector(".m-tswitch").classList.contains("is-dark"));
  sw.click();
  await tick();
  assert.equal(theme(), "light");
  m.dispose();
  setReducedMotion(null);
});

test("ThemeSwitch: the icon variant with its own value leaves the page alone; names say what it does", async () => {
  theme.set("light");
  const mode = signal("light"), seen = [];
  const m = mount(() => h(ThemeSwitch, { variant: "icon", shape: "none", get value() { return mode(); }, onChange: (v) => { seen.push(v); mode.set(v); } }));
  const btn = m.el.querySelector("button");
  assert.equal(btn.getAttribute("aria-label"), "Switch to the dark theme");
  assert.ok(btn.querySelector(".m-tswitch-rays"), "the sun is drawn");
  btn.click();
  await tick();
  assert.deepEqual(seen, ["dark"]);
  assert.equal(theme(), "light", "the page is left alone");
  assert.equal(btn.getAttribute("aria-pressed"), "true");
  assert.equal(btn.getAttribute("aria-label"), "Switch to the light theme");
  m.dispose();
});
