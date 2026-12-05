import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { CvBuilder, emptyCv } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const CV = { ...emptyCv(), name: "Ayşe Yılmaz", title: "Product designer", email: "ayse@example.com",
  experience: [{ id: "a", role: "Designer", org: "HADİ", start: "2022", end: "" }], skills: ["Figma", "Research"] };

test("CvBuilder: the paper shows the CV; adding a job writes bind:value", async () => {
  const cv = signal(CV);
  const m = mount(() => h(CvBuilder, { get value() { return cv(); }, setValue: (v) => cv.set(v) }));
  await tick();
  assert.equal(m.el.querySelector(".m-pp-flow .m-cv-name").textContent, "Ayşe Yılmaz");
  assert.match(m.el.querySelector(".m-pp-flow .m-cv-item").textContent, /Designer.*HADİ.*2022 – Present/);
  assert.deepEqual([...m.el.querySelectorAll(".m-pp-flow .m-cv-tag")].map((x) => x.textContent), ["Figma", "Research"]);
  [...m.el.querySelectorAll("button")].find((b) => b.textContent.includes("Add a job")).click();
  await tick();
  assert.equal(cv().experience.length, 2);
  [...m.el.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Remove Designer").click();
  await tick();
  assert.equal(cv().experience.length, 1);
  m.dispose();
});

test("CvBuilder: template and accent change the sheet; preview view hides the editor", async () => {
  const tpl = signal("classic"), view = signal("both");
  const m = mount(() => h(CvBuilder, { value: CV, get template() { return tpl(); }, setTemplate: (v) => tpl.set(v), accent: "brand-green", get view() { return view(); }, setView: (v) => view.set(v) }));
  await tick();
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Modern").click();
  await tick();
  assert.equal(tpl(), "modern");
  const sheet = m.el.querySelector(".m-pp-flow .m-cv-sheet");
  assert.ok(sheet.classList.contains("is-modern"));
  assert.ok(sheet.querySelector(".m-cv-side .m-cv-contact"), "modern puts the contact in the side column");
  assert.equal(sheet.style.getPropertyValue("--m-cv-c"), "var(--m-brand-green)");
  view.set("preview");
  await tick();
  assert.equal(m.el.querySelector(".m-cv-editor"), null);
  assert.ok(m.el.querySelector(".m-cv-sheet"));
  m.dispose();
});
