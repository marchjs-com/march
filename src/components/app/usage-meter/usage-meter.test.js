import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal, setLocale } = await import("../../../index.ts");
const { UsageMeter, formatUsage, usageLevel } = await import("./index.ts");

setLocale("en");
const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };

test("UsageMeter: one resource is a meter with used / limit, what is left and a live level", () => {
  const used = signal(5 * 1024 ** 3);
  const [el, dispose] = mount(() => h(UsageMeter, { label: "Storage", used, limit: 10 * 1024 ** 3, format: "bytes", motion: false }));
  const m = el.querySelector("[role=meter]");
  assert.equal(m.getAttribute("aria-label"), "Storage");
  assert.equal(m.getAttribute("aria-valuetext"), "5 GB of 10 GB, 50%");
  assert.equal(el.querySelector(".m-um-nums").textContent, "5 GB of 10 GB");
  assert.equal(el.querySelector(".m-um-rest").textContent, "5 GB left");
  assert.ok(m.classList.contains("is-ok"));
  assert.ok(!el.querySelector(".m-um-badge"));
  used.set(9.5 * 1024 ** 3);
  assert.ok(m.classList.contains("is-danger"));
  assert.equal(el.querySelector(".m-um-badge").textContent, "Almost out");
  assert.ok(el.querySelector(".m-progress2").classList.contains("m-progress2-danger"));
  used.set(11 * 1024 ** 3);
  assert.equal(el.querySelector(".m-um-badge").textContent, "Limit reached");
  assert.equal(el.querySelector(".m-um-rest").textContent, "Over by 1 GB");
  dispose();
});

test("UsageMeter: parts draw a stacked bar of Progress layers and a legend; thresholds and onLevel", () => {
  const parts = signal([{ label: "Photos", value: 30 }, { label: "Videos", value: 20, color: "brand-blue" }]);
  const seen = [];
  const [el, dispose] = mount(() => h(UsageMeter, { label: "Disk", parts, limit: 100, thresholds: [40, 80], motion: false, onLevel: (l) => seen.push(l) }));
  const layers = el.querySelectorAll(".m-um-layer");
  assert.equal(layers.length, 2);
  assert.ok(layers[0].classList.contains("m-um-layer-base"));
  assert.equal(layers[1].getAttribute("data-m-color"), "cat-1");
  assert.equal(layers[0].getAttribute("data-m-color"), "brand-blue");
  assert.deepEqual([...el.querySelectorAll(".m-um-key-label")].map((x) => x.textContent), ["Photos", "Videos"]);
  assert.equal(el.querySelector("[role=meter]").getAttribute("aria-valuenow"), "50");
  assert.ok(el.querySelector(".m-um-item").classList.contains("is-warn"));
  parts.set([{ label: "Photos", value: 70 }, { label: "Videos", value: 20 }]);
  assert.deepEqual(seen, ["danger"]);
  dispose();
});

test("UsageMeter: several items, title, ring variant, resets line, upgrade button and own texts", () => {
  let clicks = 0;
  const [el, dispose] = mount(() => h(UsageMeter, {
    title: "Plan", variant: "ring", motion: false, upgrade: "warn", onUpgrade: () => clicks++, resetsAt: Date.now() + 3 * 86400000 + 60000,
    items: [{ label: "API calls", used: 8200, limit: 10000 }, { label: "Seats", used: 2, limit: null }],
    labels: { of: (u, l) => `${u}/${l}`, upgrade: "More", unlimited: "No cap", warn: "Careful" },
  }));
  assert.equal(el.querySelector(".m-um").getAttribute("aria-label"), "Plan");
  assert.equal(el.querySelectorAll("[role=meter]").length, 2);
  assert.equal(el.querySelectorAll(".m-ring").length, 2);
  assert.equal(el.querySelector(".m-um-nums").textContent, "8.2K/10K");
  assert.equal(el.querySelectorAll(".m-um-nums")[1].textContent, "2 · No cap");
  assert.equal(el.querySelector(".m-um-badge").textContent, "Careful");
  assert.equal(el.querySelector(".m-um-resets").textContent, "Resets in 3 days");
  const up = el.querySelector(".m-um-upgrade");
  assert.equal(up.textContent, "More");
  up.click();
  assert.equal(clicks, 1);
  dispose();
});

test("UsageMeter: values glide on the engine when motion is on; formats", async () => {
  const used = signal(10);
  const [el, dispose] = mount(() => h(UsageMeter, { label: "Tokens", used, limit: 100, format: "number" }));
  used.set(90);
  // the text follows the spring, not the jump (the meter's ARIA value is the real one at once)
  assert.equal(el.querySelector("[role=meter]").getAttribute("aria-valuenow"), "90");
  assert.equal(formatUsage(1536, "bytes"), "1.5 KB");
  assert.equal(formatUsage(12500), "13K");
  assert.equal(usageLevel(80), "warn");
  dispose();
});
