import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { FocusReticle, tapPoint } = await import("./index.ts");
const { locale: march_locale } = await import("../../../core/i18n.ts");
march_locale.set("en");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const key = (el, k, extra = {}) => el.dispatchEvent(Object.assign(new globalThis.Event("keydown", { bubbles: true, cancelable: true }), { key: k, shiftKey: false, ...extra }));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test("FocusReticle: hidden without a point, lands at it, fades after hideAfter, lock keeps it with a tag", async () => {
  const at = signal(null), locked = signal(false);
  const [el, dispose] = mount(() => h(FocusReticle, { at, locked, hideAfter: 30, class: "mine" }));
  const root = el.querySelector(".m-focus");
  assert.ok(root.classList.contains("is-off"));
  assert.ok(root.classList.contains("mine"));
  at.set({ x: 0.25, y: 0.6 });
  assert.ok(!root.classList.contains("is-off"));
  const spot = root.querySelector(".m-focus-spot");
  assert.equal(spot.style.getPropertyValue("left"), "25%");
  assert.equal(spot.style.getPropertyValue("top"), "60%");
  assert.equal(root.querySelector(".m-focus-slider").hidden, true, "no slider without exposure");
  for (let i = 0; i < 40 && !root.classList.contains("is-faded"); i++) await wait(20);
  assert.ok(root.classList.contains("is-faded"));
  locked.set(true);
  assert.ok(!root.classList.contains("is-faded"));
  const tag = root.querySelector(".m-focus-lock");
  assert.equal(tag.hidden, false);
  assert.equal(tag.textContent, "AE/AF LOCK");
  at.set({ x: 0.9, y: 0.5 });
  assert.ok(spot.classList.contains("is-flip"), "slider moves to the other side near the right edge");
  dispose();
});

test("FocusReticle: exposure slider (ARIA, arrows, Home/End), own texts, no tag", () => {
  const seen = [];
  const exposure = signal(0);
  const [el, dispose] = mount(() => h(FocusReticle, { at: { x: 0.5, y: 0.5 }, exposure, onExposure: (v) => { seen.push(v); exposure.set(v); }, exposureLabel: "Brightness", lockLabel: false, locked: true, size: 90 }));
  const root = el.querySelector(".m-focus");
  const s = root.querySelector("[role=slider]");
  assert.equal(s.hidden, false);
  assert.equal(s.getAttribute("aria-label"), "Brightness");
  assert.equal(s.getAttribute("aria-valuenow"), "0");
  key(s, "ArrowUp");
  assert.deepEqual(seen, [0.1]);
  assert.equal(s.getAttribute("aria-valuetext"), "+0.1 EV");
  key(s, "End");
  assert.equal(exposure(), 2);
  key(s, "Home");
  assert.equal(exposure(), -2);
  assert.equal(root.querySelector(".m-focus-lock").hidden, true);
  assert.equal(root.querySelector(".m-focus-spot").style.getPropertyValue("--m-focus-size"), "90px");
  dispose();
});

test("tapPoint: 0–1 inside the element, mirrored for a selfie view", () => {
  const el = { getBoundingClientRect: () => ({ left: 100, top: 50, width: 200, height: 100 }) };
  assert.deepEqual(tapPoint({ clientX: 150, clientY: 75 }, el), { x: 0.25, y: 0.25 });
  assert.deepEqual(tapPoint({ clientX: 150, clientY: 75 }, el, true), { x: 0.75, y: 0.25 });
  assert.deepEqual(tapPoint({ clientX: 999, clientY: 0 }, el), { x: 1, y: 0 });
});
