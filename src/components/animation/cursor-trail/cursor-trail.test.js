import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { CursorTrail } = await import("./index.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const move = (el, x, y, pointerType = "mouse") => { const e = new Event("pointermove", { bubbles: true }); Object.assign(e, { clientX: x, clientY: y, pointerType }); el.dispatchEvent(e); };

test("CursorTrail: dots in the brand colours follow the pointer and settle; decoration only", async () => {
  setReducedMotion(false);
  const m = mount(() => h(CursorTrail, { count: 4, size: 10 }, h("p", null, "Area")));
  const area = m.el.querySelector(".m-trail"), layer = area.querySelector(".m-trail-layer");
  assert.equal(layer.getAttribute("aria-hidden"), "true");
  const dots = [...layer.querySelectorAll(".m-trail-dot")];
  assert.equal(dots.length, 4);
  assert.deepEqual(dots.map((d) => d.getAttribute("data-m-color")), ["brand-orange", "brand-blue", "brand-green", "brand-purple"]);
  move(area, 0, 0);
  move(area, 100, 50);
  assert.ok(layer.classList.contains("is-active"));
  await tick(400);
  assert.ok(dots[0].style.transform.startsWith("translate(100.0px, 50.0px)") || dots[0].style.transform.startsWith("translate(99."), dots[0].style.transform);
  area.dispatchEvent(new Event("pointerleave"));
  await tick();
  assert.ok(!layer.classList.contains("is-active"));
  m.dispose();
  setReducedMotion(null);
});

test("CursorTrail: touch shows nothing; reduced motion has no pieces; line and emoji kinds", async () => {
  setReducedMotion(true);
  const r = mount(() => h(CursorTrail, {}, "x"));
  assert.equal(r.el.querySelectorAll(".m-trail-dot").length, 0);
  r.dispose();
  setReducedMotion(false);
  const t = mount(() => h(CursorTrail, { kind: "emoji", emoji: ["🎈"], count: 3 }, "x"));
  const area = t.el.querySelector(".m-trail");
  move(area, 5, 5, "touch");
  assert.ok(!area.querySelector(".m-trail-layer").classList.contains("is-active"));
  assert.equal(area.querySelector(".m-trail-dot.is-emoji").textContent, "🎈");
  t.dispose();
  const l = mount(() => h(CursorTrail, { kind: "line" }, "x"));
  assert.ok(l.el.querySelector("polyline"));
  l.dispose();
  setReducedMotion(null);
});
