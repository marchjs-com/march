import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { LevelIndicator } = await import("./index.ts");
const { locale: march_locale } = await import("../../../core/i18n.ts");
march_locale.set("en");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };

test("LevelIndicator: rotates with roll, snaps level within the tolerance, names the tilt", () => {
  const roll = signal(4), pitch = signal(null);
  const [el, dispose] = mount(() => h(LevelIndicator, { roll, pitch, tolerance: 2, class: "mine", color: "success" }));
  const root = el.querySelector(".m-level");
  assert.equal(root.getAttribute("role"), "img");
  assert.ok(root.classList.contains("mine"));
  assert.equal(root.getAttribute("data-m-color"), "success");
  assert.equal(root.getAttribute("aria-label"), "Tilted 4° to the right");
  const line = root.querySelector(".m-level-line");
  assert.equal(line.style.getPropertyValue("transform"), "rotate(-4deg)");
  roll.set(-7.4);
  assert.equal(root.getAttribute("aria-label"), "Tilted 7° to the left");
  roll.set(1.2);
  assert.ok(root.classList.contains("is-level"));
  assert.equal(root.getAttribute("aria-label"), "Level");
  assert.equal(line.style.getPropertyValue("transform"), "rotate(0deg)");
  const dot = root.querySelector(".m-level-dot");
  assert.equal(dot.hidden, true);
  pitch.set(10);
  assert.equal(dot.hidden, false);
  assert.equal(dot.style.getPropertyValue("transform"), "translateY(12px)");
  dispose();
});

test("LevelIndicator: own label; device source shows a start button and the unsupported message", async () => {
  const [el, dispose] = mount(() => h(LevelIndicator, { roll: 3, label: (r, ok) => (ok ? "Düz" : `${r}°`) }));
  assert.equal(el.querySelector(".m-level").getAttribute("aria-label"), "3°");
  dispose();
  const [el2, dispose2] = mount(() => h(LevelIndicator, { source: "device", startLabel: "Start level" }));
  const btn = el2.querySelector(".m-level-status button");
  assert.ok(btn);
  assert.match(btn.textContent, /Start level/);
  btn.click();
  await new Promise((r) => setTimeout(r, 10));
  // no DeviceOrientationEvent in the test DOM: unsupported, with a readable message
  assert.match(el2.querySelector(".m-level-msg")?.textContent ?? "", /motion sensors/);
  dispose2();
});
