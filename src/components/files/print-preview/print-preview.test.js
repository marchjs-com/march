import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { PrintPreview, sheetSize } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("sheetSize: A4 portrait / landscape and margins in CSS pixels", () => {
  assert.deepEqual(sheetSize("a4", "portrait", "normal"), { width: 794, height: 1123, margin: 76 });
  assert.deepEqual(sheetSize("letter", "landscape", "none"), { width: 1056, height: 816, margin: 0 });
});

test("PrintPreview: sheets with page names and footers; controls write the paper back; Print adds the print state and the title", async () => {
  const paper = signal("a4"), printed = [];
  // the test DOM has no layout: give the flow a height of 2.5 printable pages
  const m = mount(() => h(PrintPreview, { get paper() { return paper(); }, setPaper: (v) => paper.set(v), title: "Invoice 42",
    header: (p) => `Head ${p}`, onAfterPrint: () => printed.push("after") }, h("p", null, "Hello print")));
  const flow = m.el.querySelector(".m-pp-flow");
  Object.defineProperty(flow, "scrollHeight", { configurable: true, get: () => Math.round((1123 - 2 * 76) * 2.5) });
  // nudge a redraw the way a resize would
  paper.set("a5"); await tick(); paper.set("a4"); await tick(10);
  const sheets = () => [...m.el.querySelectorAll(".m-pp-sheet")];
  assert.equal(sheets().length, 3);
  assert.equal(sheets()[1].getAttribute("aria-label"), "Page 2 of 3");
  assert.equal(sheets()[2].querySelector(".m-pp-footer").textContent, "3 / 3");
  assert.equal(sheets()[0].querySelector(".m-pp-header").textContent, "Head 1");
  assert.ok(sheets()[0].textContent.includes("Hello print"));
  assert.equal(m.el.querySelector(".m-pp-count").textContent, "3 pages");
  const letter = [...m.el.querySelectorAll(".m-pp-bar button")].find((b) => b.textContent === "Letter");
  letter.click();
  assert.equal(paper(), "letter");
  let during = null;
  globalThis.print = () => { during = [document.documentElement.classList.contains("m-pp-printing"), document.title]; };
  [...m.el.querySelectorAll("button")].find((b) => b.textContent.includes("Print")).click();
  await tick(5);
  assert.deepEqual(during, [true, "Invoice 42"]);
  assert.equal(document.documentElement.classList.contains("m-pp-printing"), false, "the page comes back after printing");
  assert.deepEqual(printed, ["after"]);
  m.dispose();
});

test("PrintPreview: onPrint false stops printing; no controls; footer false", async () => {
  let called = false;
  globalThis.print = () => { called = true; };
  const s = mount(() => h(PrintPreview, { onPrint: () => false }, "x"));
  [...s.el.querySelectorAll("button")].find((b) => b.textContent.includes("Print")).click();
  assert.equal(called, false);
  s.dispose();
  const m = mount(() => h(PrintPreview, { controls: false, footer: false }, "x"));
  await tick();
  assert.equal(m.el.querySelector(".m-pp-bar"), null);
  assert.equal(m.el.querySelector(".m-pp-footer"), null);
  assert.equal(m.el.querySelectorAll(".m-pp-sheet").length, 1);
  m.dispose();
});
