import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { EffectChain } = await import("./index.ts");
const { compressor } = await import("../../../afx/effects/compressor.ts");
const { delay } = await import("../../../afx/effects/delay.ts");
const { vhs } = await import("../../../vfx/filters/vhs.ts");
const { strobe } = await import("../../../vfx/filters/strobe.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type) => { const e = new Event(type, { bubbles: true, cancelable: true }); el.dispatchEvent(e); return e; };
const click = (el) => fire(el, "click");
const names = (el) => [...el.querySelectorAll(".m-fxc-row .m-fxc-name")].map((n) => n.textContent);
const tick = () => new Promise((r) => setTimeout(r, 0));

test("EffectChain: a row per step with stable ids, the first one open with its EffectPanel", () => {
  const fx = signal([compressor({ threshold: -20 }), delay()]);
  const { el } = mount(() => h(EffectChain, { value: fx, motion: false }));
  assert.equal(el.querySelector(".m-fxc-list").getAttribute("aria-label"), "Effects");
  assert.deepEqual(names(el), ["Compressor", "Delay"]);
  assert.ok(fx().every((s) => s.id), "steps got ids");
  assert.equal(el.querySelector(".m-fxc-count").textContent, "2");
  const rows = el.querySelectorAll(".m-fxc-row");
  assert.ok(rows[0].classList.contains("is-open") && !rows[1].classList.contains("is-open"));
  const title = rows[0].querySelector(".m-fxc-title");
  assert.equal(title.getAttribute("aria-expanded"), "true");
  const panel = el.querySelector(`#${title.getAttribute("aria-controls")}`);
  assert.equal(panel.getAttribute("aria-label"), "Compressor");
  assert.ok(panel.querySelector(".m-fx-panel"), "EffectPanel inside");
  // the panel edits the step in the chain
  const thr = panel.querySelector('[data-param="threshold"] input[type=range]');
  thr.value = "-35"; fire(thr, "input");
  assert.equal(fx()[0].params.threshold, -35);
  // the second title opens its row and closes the first
  click(rows[1].querySelector(".m-fxc-title"));
  assert.ok(el.querySelectorAll(".m-fxc-row")[1].classList.contains("is-open"));
  assert.equal(el.querySelectorAll(".m-fxc-panel").length, 1);
});

test("EffectChain: reorder with the arrows, bypass, dry / wet and remove write the chain", async () => {
  const fx = signal([compressor(), delay()]);
  const { el } = mount(() => h(EffectChain, { value: fx, motion: false, panel: false }));
  const row0 = el.querySelector(".m-fxc-row");
  assert.ok(row0.querySelector(".m-row-tool-up").disabled, "first row cannot move up");
  click(row0.querySelector(".m-row-tool-down"));
  assert.deepEqual(fx().map((s) => s.type), ["delay", "compressor"]);
  assert.deepEqual(names(el), ["Delay", "Compressor"]);
  const sw = el.querySelector(".m-fxc-row [role=switch]");
  assert.equal(sw.getAttribute("aria-label"), "On: Delay");
  click(sw);
  assert.equal(fx()[0].on, false);
  assert.ok(el.querySelector(".m-fxc-row").classList.contains("is-bypassed"));
  const mix = el.querySelector(".m-fxc-row .m-fxc-mix input[type=range]");
  assert.equal(mix.getAttribute("aria-label"), "Dry / wet: Delay");
  assert.ok(mix.disabled, "a bypassed step's mix is off");
  const mix2 = el.querySelectorAll(".m-fxc-row .m-fxc-mix input[type=range]")[1];
  mix2.value = "0.4"; fire(mix2, "input");
  assert.equal(fx()[1].mix, 0.4);
  assert.equal(mix2.getAttribute("aria-valuetext"), "40%");
  click(el.querySelectorAll(".m-row-tool-remove")[0]);
  await tick();
  assert.deepEqual(fx().map((s) => s.type), ["compressor"]);
});

test("EffectChain: A / B keeps two versions and switches between them; the presets menu is there", () => {
  const fx = signal([compressor()]);
  const sides = [];
  const presets = [{ label: "Echo", desc: "Just a delay", chain: [delay({ time: 0.5 })] }];
  const { el } = mount(() => h(EffectChain, { value: fx, motion: false, presets, onAb: (s) => sides.push(s) }));
  const b = [...el.querySelectorAll(".m-fxc-ab [role=radio]")].find((r) => r.textContent === "B");
  click(b);
  assert.deepEqual(sides, ["b"]);
  // B starts as a copy of A: change it, then go back
  fx.set([...fx(), delay()]);
  click([...el.querySelectorAll(".m-fxc-ab [role=radio]")].find((r) => r.textContent === "A"));
  assert.deepEqual(fx().map((s) => s.type), ["compressor"], "A as it was");
  click([...el.querySelectorAll(".m-fxc-ab [role=radio]")].find((r) => r.textContent === "B"));
  assert.deepEqual(fx().map((s) => s.type), ["compressor", "delay"], "B as it was");
  assert.ok(el.querySelector(".m-fxc-bar").textContent.includes("Presets"));
});

test("EffectChain: video kind, own texts, empty state, flashing rows, locked", () => {
  const fx = signal([]);
  const { el } = mount(() => h(EffectChain, { kind: "video", value: fx, motion: false, ab: false, labels: { empty: "Nothing here", title: "Looks" } }));
  assert.equal(el.querySelector(".m-fxc-empty").textContent, "Nothing here");
  assert.equal(el.querySelector(".m-fxc-heading").textContent, "Looks");
  assert.equal(el.querySelector(".m-fxc-ab"), null);
  fx.set([vhs(), strobe()]);
  assert.equal(el.querySelector(".m-fxc-empty"), null);
  assert.deepEqual(names(el), ["VHS", "Strobe"]);
  assert.ok(el.querySelectorAll(".m-fxc-row")[1].classList.contains("is-flashing"), "a flashing filter is marked");
  const ro = signal([vhs()]);
  const { el: e2 } = mount(() => h(EffectChain, { kind: "video", value: ro, readonly: true, motion: false, add: false }));
  assert.ok(e2.querySelector(".m-row-tool-remove").disabled);
  assert.ok(e2.querySelector("[role=switch]").disabled || e2.querySelector("[role=switch]").getAttribute("aria-disabled") === "true");
  assert.equal(e2.querySelector(".m-fxc-foot"), null);
});
