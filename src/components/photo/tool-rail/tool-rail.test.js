import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { ToolRail } = await import("./index.ts");

const TOOLS = [
  { id: "crop", label: "Crop", icon: "✂", shortcut: "c" },
  { id: "adjust", label: "Adjust", icon: "☀", shortcut: "a", badge: 3 },
  { id: "filters", label: "Filters", icon: "◐", shortcut: "f" },
  { id: "brush", label: "Brush", icon: "✎", disabled: true },
];
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k, more = {}) => el.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...more }));
const tick = () => new Promise((r) => setTimeout(r, 0));

test("ToolRail: a named toolbar of pressed tools; one Tab stop on the active tool", () => {
  const v = signal("adjust");
  const { el, dispose } = mount(() => h(ToolRail, { tools: TOOLS, "bind:value": v, motion: false }));
  const rail = el.querySelector(".m-rail");
  assert.equal(rail.getAttribute("role"), "toolbar");
  assert.equal(rail.getAttribute("aria-orientation"), "vertical");
  assert.equal(rail.getAttribute("aria-label"), "Tools");
  const own = mount(() => h(ToolRail, { tools: TOOLS, labels: { rail: "Brushes" }, shortcuts: false }));
  assert.equal(own.el.querySelector(".m-rail").getAttribute("aria-label"), "Brushes", "labels.rail names the rail");
  own.dispose();
  const btns = el.querySelectorAll("[data-tool]");
  assert.deepEqual(btns.map((b) => b.getAttribute("aria-pressed")), ["false", "true", "false", "false"]);
  assert.deepEqual(btns.map((b) => b.getAttribute("tabindex")), ["-1", "0", "-1", "-1"]);
  assert.equal(btns[0].getAttribute("aria-label"), "Crop (C)", "the shortcut is part of the name");
  assert.equal(btns[0].getAttribute("aria-keyshortcuts"), "c");
  assert.equal(btns[3].disabled, true);
  assert.ok(btns[1].querySelector(".m-rail-badge"), "a badge on the corner");
  btns[2].click();
  assert.equal(v(), "filters");
  assert.equal(btns[2].getAttribute("aria-pressed"), "true");
  dispose();
});

test("ToolRail: arrows / Home / End move focus (disabled tools skipped), shortcuts pick from anywhere but not while typing", () => {
  const v = signal("crop"), seen = [];
  const { el, dispose } = mount(() => [h(ToolRail, { tools: TOOLS, "bind:value": v, onChange: (id) => seen.push(id), motion: false }), h("input", { class: "typing" })]);
  const btns = el.querySelectorAll("[data-tool]");
  btns[0].focus();
  key(btns[0], "ArrowDown");
  assert.equal(document.activeElement, btns[1]);
  assert.equal(btns[1].getAttribute("tabindex"), "0", "the Tab stop follows focus");
  key(btns[1], "End");
  assert.equal(document.activeElement, btns[2], "End stops at the last tool that can be picked");
  key(btns[2], "Home");
  assert.equal(document.activeElement, btns[0]);
  key(document.body, "f");
  assert.equal(v(), "filters");
  key(el.querySelector(".typing"), "a");
  assert.equal(v(), "filters", "typing in a field does not switch tools");
  key(document.body, "a", { ctrlKey: true });
  assert.equal(v(), "filters", "a shortcut without its modifier does not match");
  key(document.body, "a");
  assert.deepEqual(seen, ["filters", "adjust"]);
  dispose();
});

test("ToolRail: horizontal, labels shown, size, own name, shortcuts off, no indicator", async () => {
  const v = signal(null), tools = signal(TOOLS.slice(0, 2));
  const { el, dispose } = mount(() => h(ToolRail, { tools: () => tools(), "bind:value": v, orientation: "horizontal", labelMode: "show", size: "lg", label: "Editor", labels: { rail: "Ignored" }, shortcuts: false, indicator: false, class: "mine" }));
  const rail = el.querySelector(".m-rail");
  assert.ok(rail.classList.contains("m-rail-h") && rail.classList.contains("m-rail-lg") && rail.classList.contains("m-rail-labels-show") && rail.classList.contains("mine") && rail.classList.contains("is-plain"));
  assert.equal(rail.getAttribute("aria-orientation"), "horizontal");
  assert.equal(rail.getAttribute("aria-label"), "Editor");
  assert.equal(rail.querySelector(".m-rail-ind"), null);
  assert.deepEqual(el.querySelectorAll(".m-rail-text").map((x) => x.textContent), ["Crop", "Adjust"]);
  assert.equal(el.querySelector("[data-tool]").getAttribute("tabindex"), "0", "no active tool: the first is the Tab stop");
  key(document.body, "c");
  assert.equal(v(), null, "shortcuts are off");
  tools.set(TOOLS);
  await tick();
  assert.equal(el.querySelectorAll("[data-tool]").length, 4, "the tools are live");
  dispose();
});
