import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { EffectPanel, controlOf, formatParam, humanize, isDefault, withParam, fxDef, fxTypes } = await import("./index.ts");
const { compressor } = await import("../../../afx/effects/compressor.ts");
const { vhs } = await import("../../../vfx/filters/vhs.ts");
const { chromaKey } = await import("../../../vfx/filters/chroma-key.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type) => { const e = new Event(type, { bubbles: true, cancelable: true }); el.dispatchEvent(e); return e; };
const slide = (el, v) => { el.value = String(v); fire(el, "input"); };
const num = (s) => s.replace(/[−]/g, "-").replace(",", ".");

test("defs: one view over both engines (definition, control kind, value text, keys)", () => {
  assert.equal(fxDef("audio", "compressor").label, "Compressor");
  assert.equal(fxDef("video", "vhs").group, "retro");
  assert.equal(fxDef("audio", "no-such"), undefined);
  assert.ok(fxTypes("audio").includes("compressor") && fxTypes("video").includes("vhs"));
  assert.equal(controlOf({ min: 0, max: 1 }, 0.5), "number");
  assert.equal(controlOf({ kind: "choice", options: ["a"] }, "a"), "choice");
  assert.equal(controlOf(undefined, true), "bool");
  assert.equal(controlOf({ kind: "color" }, "#ffffff"), "color");
  assert.equal(controlOf({ kind: "data" }, []), "none");
  assert.equal(controlOf(undefined, 3), "none", "a number without a range has no slider");
  assert.equal(num(formatParam(-12.5, { step: 0.5, unit: "dB" }, "en")), "-12.5 dB");
  assert.equal(formatParam(4, { step: 0.1, unit: ":1" }, "en"), "4.0:1");
  assert.equal(humanize("preDelay"), "Pre delay");
  const s = { type: "compressor", params: { ratio: 4 } }, s2 = withParam(s, "ratio", 8);
  assert.notEqual(s, s2);
  assert.equal(s2.params.ratio, 8);
  assert.ok(isDefault(fxDef("audio", "compressor"), "ratio", 4) && !isDefault(fxDef("audio", "compressor"), "ratio", 8));
});

test("EffectPanel: a slider per number param, value with its unit, writes a new step", () => {
  const step = signal(compressor({ threshold: -20 }));
  const { el } = mount(() => h(EffectPanel, { kind: "audio", value: step, motion: false }));
  const root = el.querySelector(".m-fx-panel");
  assert.equal(root.getAttribute("aria-label"), "Compressor");
  assert.equal(el.querySelector(".m-fxp-desc").textContent, "Evens out loud and quiet parts.");
  const rows = el.querySelectorAll(".m-fxp-row");
  assert.deepEqual([...rows].map((r) => r.dataset.param), ["threshold", "ratio", "knee", "attack", "release", "makeup"]);
  const thr = el.querySelector('[data-param="threshold"] input[type=range]');
  assert.equal(thr.getAttribute("aria-label"), "Threshold");
  assert.equal(num(thr.getAttribute("aria-valuetext")), "-20.0 dB");
  assert.ok(!rows[0].classList.contains("is-default") && rows[1].classList.contains("is-default"), "the moved param is marked");
  const before = step();
  slide(thr, -30);
  assert.equal(step().params.threshold, -30);
  assert.notEqual(step(), before, "a new object");
  assert.equal(step().params.ratio, 4, "other params kept");
});

test("EffectPanel: reset all and double click put params back to their defaults (no motion: at once)", () => {
  const step = signal(compressor({ threshold: -40, ratio: 10 }));
  const { el } = mount(() => h(EffectPanel, { kind: "audio", value: step, motion: false }));
  fire(el.querySelector('[data-param="ratio"]'), "dblclick");
  assert.equal(step().params.ratio, 4);
  assert.equal(step().params.threshold, -40);
  const reset = el.querySelector(".m-fxp-foot button");
  assert.equal(reset.textContent, "Reset all");
  fire(reset, "click");
  assert.equal(step().params.threshold, -24);
  assert.ok(reset.disabled, "nothing left to reset");
});

test("EffectPanel: video filter controls by kind: choice, switch, colour, text; only and custom", () => {
  const step = signal(chromaKey());
  const { el } = mount(() => h(EffectPanel, { kind: "video", value: step, motion: false }));
  assert.ok(el.querySelector('[data-param="key"] input'), "colour input");
  assert.ok(el.querySelector('[data-param="bg"] [role=radio], [data-param="bg"] [role=radiogroup], [data-param="bg"] select, [data-param="bg"] input'), "a picker for the choice");
  assert.ok(el.querySelector('[data-param="background"] input'), "text input for the input name");

  const v = signal(vhs());
  const { el: e2 } = mount(() => h(EffectPanel, { kind: "video", value: v, only: ["noise", "tracking"], description: false, reset: false, motion: false,
    custom: { tracking: (c) => h("output", { class: "own" }, () => `${c.label}=${c.value()}`) } }));
  assert.deepEqual([...e2.querySelectorAll(".m-fxp-row")].map((r) => r.dataset.param), ["noise", "tracking"]);
  assert.equal(e2.querySelector(".own").textContent, "Tracking=0.3");
  assert.equal(e2.querySelector(".m-fxp-desc"), null);
  assert.equal(e2.querySelector(".m-fxp-foot"), null);
  const { el: e3 } = mount(() => h(EffectPanel, { kind: "video", value: vhs(), custom: { noise: false }, motion: false }));
  assert.equal(e3.querySelector('[data-param="noise"]'), null, "hidden by custom: false");
});

test("EffectPanel: own texts, locked controls, unknown type", () => {
  const step = signal(compressor());
  const { el } = mount(() => h(EffectPanel, { value: step, disabled: true, motion: false,
    labels: { reset: "Varsayılan", param: (k) => k.toUpperCase(), value: (n) => `${n}!` } }));
  assert.ok(el.querySelector(".m-fx-panel").classList.contains("is-locked"));
  const thr = el.querySelector('[data-param="threshold"] input[type=range]');
  assert.ok(thr.disabled);
  assert.equal(thr.getAttribute("aria-label"), "THRESHOLD");
  assert.equal(thr.getAttribute("aria-valuetext"), "-24!");
  slide(thr, -10);
  assert.equal(step().params.threshold, -24, "locked: not written");
  assert.equal(el.querySelector(".m-fxp-foot button").textContent, "Varsayılan");
  const { el: e2 } = mount(() => h(EffectPanel, { value: { type: "not-loaded", params: {} }, labels: { empty: "Bekleyin" } }));
  assert.equal(e2.querySelector(".m-fxp-empty").textContent, "Bekleyin");
});
