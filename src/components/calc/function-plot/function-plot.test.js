import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { FunctionPlot, compileExpression, sampleFunction } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("compileExpression: operators, implicit multiplication, functions, constants, parameters", () => {
  assert.equal(compileExpression("2x + 1")({ x: 3 }), 7);
  assert.equal(compileExpression("2^3^2")({}), 512, "power is right to left");
  assert.equal(compileExpression("-x^2")({ x: 3 }), -9);
  assert.ok(Math.abs(compileExpression("sin(pi/2) + cos 0")({}) - 2) < 1e-12);
  assert.equal(compileExpression("y = |x| * 3(x+1)")({ x: -2 }), -6);
  assert.equal(compileExpression("max(1, x, 4)")({ x: 9 }), 9);
  const f = compileExpression("a cos(b x)");
  assert.deepEqual([...f.vars].sort(), ["a", "b", "x"]);
  assert.equal(f({ a: 2, b: 0, x: 5 }), 2);
  assert.throws(() => compileExpression("sin(x"), SyntaxError);
  assert.throws(() => compileExpression("2 +"), SyntaxError);
});

test("sampleFunction: nulls where the value is not finite and across a pole", () => {
  const pts = sampleFunction((x) => 1 / x, -1, 1, 21);
  assert.equal(pts.length, 21);
  assert.equal(pts[10].x, 0);
  assert.equal(pts[10].y, null, "1/0 is not finite");
  const tan = sampleFunction(Math.tan, 1.4, 1.75, 30);
  assert.ok(tan.some((p) => p.y === null), "the jump of tan at π/2 is cut");
});

test("FunctionPlot: one row per formula, an error for a wrong one, add and remove through bind:functions", async () => {
  const fs = signal(["sin(x)", "x^2 +"]);
  const errors = [];
  const m = mount(() => h(FunctionPlot, { get functions() { return fs(); }, setFunctions: (v) => fs.set(v), onError: (i, e) => errors.push([i, e]) }));
  await tick();
  const rows = () => [...m.el.querySelectorAll(".m-fplot-row")];
  assert.equal(rows().length, 2);
  assert.ok(rows()[1].classList.contains("is-invalid"));
  assert.match(rows()[1].querySelector(".m-fplot-error").textContent, /^Cannot read this formula/);
  assert.deepEqual(errors.map((e) => e[0]), [1]);
  assert.ok(m.el.querySelector(".m-fplot-chart svg"), "the LineChart is drawn");
  [...m.el.querySelectorAll("button")].find((b) => b.textContent.includes("Add formula")).click();
  await tick();
  assert.deepEqual(fs(), ["sin(x)", "x^2 +", ""]);
  [...m.el.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Remove formula 2").click();
  await tick();
  assert.deepEqual(fs(), ["sin(x)", ""]);
  m.dispose();
});

test("FunctionPlot: parameters get sliders; zoom buttons write bind:domain", async () => {
  const dom = signal([-10, 10]);
  const m = mount(() => h(FunctionPlot, { functions: ["a x + b"], get domain() { return dom(); }, setDomain: (v) => dom.set(v) }));
  await tick();
  assert.equal(m.el.querySelectorAll(".m-fplot-param").length, 2, "a and b");
  [...m.el.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Zoom in").click();
  assert.deepEqual(dom(), [-5, 5]);
  [...m.el.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Reset view").click();
  assert.deepEqual(dom(), [-10, 10]);
  m.dispose();
});
