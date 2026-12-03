import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { curveTable } = await import("../../../image/color.ts");
const { CurveEditor, curvePoints, identityCurves } = await import("./index.ts");

const key = (el, k, o = {}) => el.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, ...o }));
const mount = (props) => {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => h(CurveEditor, { motion: false, ...props }), el);
  return { el, dispose, knobs: () => el.querySelectorAll(".m-ce-knob") };
};

test("curvePoints: sorted, inside 0–1, an empty channel is the straight line", () => {
  assert.deepEqual(curvePoints({ rgb: [[1, 1], [0.5, 1.4], [0, -0.2]] }, "rgb"), [[0, 0], [0.5, 1], [1, 1]]);
  assert.deepEqual(curvePoints({ r: [] }, "r"), [[0, 0], [1, 1]]);
  assert.deepEqual(curvePoints(null, "g"), [[0, 0], [1, 1]]);
});

test("CurveEditor: points are sliders; arrows move the focused point, Delete removes, + adds; the drawn curve is the op's spline", () => {
  const v = signal({ ...identityCurves(), rgb: [[0, 0], [0.5, 0.5], [1, 1]] });
  const commits = [];
  const { el, dispose, knobs } = mount({ "bind:value": v, onCommit: (x) => commits.push(x) });
  assert.equal(el.querySelector(".m-ce").getAttribute("role"), "group");
  assert.equal(el.querySelector(".m-ce-plot").getAttribute("aria-label"), "Curve RGB");
  assert.equal(knobs().length, 3);
  assert.equal(knobs()[1].getAttribute("role"), "slider");
  assert.equal(knobs()[1].getAttribute("aria-label"), "Point 2 of 3");
  assert.equal(knobs()[1].getAttribute("aria-valuetext"), "input 128 → output 128");
  assert.deepEqual(knobs().map((k) => k.getAttribute("tabindex")), ["0", "-1", "-1"], "one tab stop (roving)");
  key(knobs()[1], "ArrowUp", { shiftKey: true });
  assert.equal(knobs()[1].getAttribute("aria-valuetext"), "input 128 → output 138");
  assert.ok(Math.abs(v().rgb[1][1] - 138 / 255) < 1e-3, "keys step on the 0–255 scale");
  assert.equal(commits.length, 1);
  key(knobs()[1], "ArrowLeft");
  assert.equal(knobs()[1].getAttribute("aria-valuetext"), "input 127 → output 138");
  // the curve drawn = curveTable of the points (what the op applies)
  const tab = curveTable(v().rgb, 257), d = el.querySelector(".m-ce-curve").getAttribute("d");
  const y128 = +d.split("L")[128].split(" ")[1];
  assert.ok(Math.abs(y128 - (100 - tab[128] * 100)) < 1e-3, `${y128} vs ${100 - tab[128] * 100}`);
  key(knobs()[1], "+");
  assert.equal(v().rgb.length, 4, "+ adds a point after the focused one");
  key(knobs()[2], "Delete");
  assert.equal(v().rgb.length, 3);
  key(knobs()[0], "Delete");
  assert.equal(v().rgb.length, 3, "the end points stay");
  dispose();
});

test("CurveEditor: channel picker writes bind:channel, histogram behind, reset straightens the channel", () => {
  const v = signal({ ...identityCurves(), r: [[0, 0], [0.5, 0.7], [1, 1]] });
  const ch = signal("rgb");
  const bins = new Uint32Array(256).map((_, i) => 100 + i);
  const { el, dispose } = mount({ "bind:value": v, "bind:channel": ch, histogram: { r: bins, g: bins, b: bins, l: bins, total: 1, clipLow: 0, clipHigh: 0 } });
  const radios = el.querySelectorAll(".m-ce-channels [role=radio]");
  assert.deepEqual(radios.map((b) => b.textContent), ["RGB", "Red", "Green", "Blue"]);
  assert.ok(el.querySelector(".m-ce-hist"), "histogram drawn");
  assert.equal(el.querySelectorAll(".m-ce-ghost").length, 1, "the changed red curve shows faintly behind RGB");
  const reset = el.querySelectorAll("button").find((b) => b.getAttribute("aria-label") === "Reset curve");
  assert.equal(reset.disabled, true, "nothing to reset on a straight channel");
  radios[1].click();
  assert.equal(ch(), "r");
  assert.ok(el.querySelector(".m-ce").classList.contains("is-ch-r"));
  assert.equal(el.querySelectorAll(".m-ce-knob").length, 3);
  assert.equal(reset.disabled, false);
  reset.click();
  assert.deepEqual(v().r, [[0, 0], [1, 1]]);
  assert.deepEqual(v().rgb, [[0, 0], [1, 1]], "other channels untouched");
  dispose();
});

test("CurveEditor: parts off, own texts, readonly locks edits", () => {
  const v = signal({ ...identityCurves(), rgb: [[0, 0], [0.25, 0.4], [1, 1]] });
  const { el, dispose, knobs } = mount({
    "bind:value": v, channels: false, reset: false, readout: false, grid: false, readonly: true, class: "mine",
    labels: { editor: "Curves", curve: (c) => `Plot ${c}`, point: (n, k) => `P${n}/${k}`, pointValue: (a, b) => `${a}>${b}`, rgb: "All", hint: "Keys" },
  });
  const root = el.querySelector(".m-ce");
  assert.ok(root.classList.contains("mine") && root.classList.contains("is-readonly"));
  assert.equal(root.getAttribute("aria-label"), "Curves");
  assert.equal(el.querySelector(".m-ce-channels"), null);
  assert.equal(el.querySelector(".m-ce-readout"), null);
  assert.equal(el.querySelector(".m-ce-bar"), null);
  assert.equal(el.querySelectorAll(".m-ce-grid").length, 0);
  assert.equal(el.querySelector(".m-ce-plot").getAttribute("aria-label"), "Plot All");
  assert.equal(knobs()[1].getAttribute("aria-label"), "P2/3");
  assert.equal(knobs()[1].getAttribute("aria-valuetext"), "64>102");
  assert.equal(knobs()[1].getAttribute("aria-disabled"), "true");
  assert.equal(el.querySelector(".m-sr-only").textContent, "Keys");
  key(knobs()[1], "ArrowUp");
  key(knobs()[1], "Delete");
  assert.deepEqual(v().rgb, [[0, 0], [0.25, 0.4], [1, 1]], "readonly: nothing changes");
  dispose();
});
