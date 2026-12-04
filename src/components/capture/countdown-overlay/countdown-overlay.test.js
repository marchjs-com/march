import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { CountdownOverlay, countdown } = await import("./index.ts");
const { locale: march_locale } = await import("../../../core/i18n.ts");
march_locale.set("en");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };

test("CountdownOverlay: hidden at null, shows and announces each number, hides at 0", () => {
  const count = signal(null);
  const [el, dispose] = mount(() => h(CountdownOverlay, { count, label: "Smile!", ring: true, flash: true }));
  const root = el.querySelector(".m-countdown");
  const center = root.querySelector(".m-countdown-center");
  assert.equal(root.getAttribute("role"), "timer");
  assert.equal(center.hidden, true);
  count.set(3);
  assert.equal(center.hidden, false);
  assert.ok(root.classList.contains("is-on"));
  assert.equal(root.querySelector(".m-countdown-num").textContent, "3");
  assert.equal(root.querySelector("[aria-live=polite]").textContent, "3");
  assert.equal(root.querySelector(".m-countdown-label").textContent, "Smile!");
  assert.equal(root.querySelectorAll(".m-countdown-tick").length, 12);
  assert.equal(root.querySelector(".m-countdown-ring").hasAttribute("hidden"), false);
  count.set(2);
  assert.equal(root.querySelector(".m-countdown-num").textContent, "2");
  count.set(0);
  assert.equal(center.hidden, true);
  assert.equal(root.querySelector("[aria-live=polite]").textContent, "");
  dispose();
});

test("CountdownOverlay: own animation function, no ring, no veil, no label, class", () => {
  const count = signal(5), seen = [];
  const [el, dispose] = mount(() => h(CountdownOverlay, { count, animation: (node, o) => { seen.push([node.textContent, o.duration]); }, veil: false, class: "mine", interval: 500 }));
  const root = el.querySelector(".m-countdown");
  assert.ok(root.classList.contains("mine"));
  assert.ok(!root.classList.contains("is-veiled"));
  assert.equal(!!root.querySelector(".m-countdown-label"), false);
  assert.equal(root.querySelector(".m-countdown-ring").hasAttribute("hidden"), true);
  count.set(4);
  assert.deepEqual(seen, [["5", 300], ["4", 300]]);
  dispose();
});

test("countdown(): ticks down to 0 and resolves true; abort resolves false", async () => {
  const ticks = [];
  assert.equal(await countdown(3, { onTick: (n) => ticks.push(n), interval: 5 }), true);
  assert.deepEqual(ticks, [3, 2, 1, 0]);
  const ctl = new AbortController(), seen = [];
  const p = countdown(5, { onTick: (n) => { seen.push(n); if (n === 4) ctl.abort(); }, interval: 5, signal: ctl.signal });
  assert.equal(await p, false);
  assert.deepEqual(seen, [5, 4]);
});
