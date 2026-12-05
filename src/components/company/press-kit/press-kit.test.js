import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { PressKit } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("PressKit: sections only for what is given; logos, colours with codes, facts, contact", async () => {
  const m = mount(() => h(PressKit, { name: "HADİ", download: "/kit.zip",
    logos: [{ name: "Wordmark", src: "/w.svg", background: "dark", files: [{ label: "SVG", href: "/w.svg" }] }],
    colors: [{ name: "Orange", color: "brand-orange", codes: ["#FF6A2C", "rgb(255 106 44)"] }],
    facts: [{ label: "Founded", value: "2024" }], contact: { name: "Ece Demir", email: "press@example.com" } }));
  await tick();
  assert.equal(m.el.querySelector(".m-press-title").textContent, "HADİ press kit");
  assert.deepEqual([...m.el.querySelectorAll(".m-press-h")].map((x) => x.textContent), ["Logos", "Colours", "Facts", "Press contact"]);
  assert.ok(m.el.querySelector(".m-press-logo.is-dark"));
  assert.equal(m.el.querySelectorAll(".m-press-code").length, 2);
  assert.ok([...m.el.querySelectorAll("a")].some((a) => a.getAttribute("href") === "/kit.zip"));
  assert.ok([...m.el.querySelectorAll("a")].some((a) => a.getAttribute("href") === "mailto:press@example.com"));
  m.dispose();
});

test("PressKit: the about text switches between short and long", async () => {
  const m = mount(() => h(PressKit, { name: "HADİ", about: { short: "Short one.", long: "The long story." } }));
  await tick();
  assert.equal(m.el.querySelector(".m-press-about").textContent, "Short one.");
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Long").click();
  await tick();
  assert.equal(m.el.querySelector(".m-press-about").textContent, "The long story.");
  m.dispose();
});
