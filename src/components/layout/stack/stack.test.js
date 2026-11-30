import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const mount = (fn) => { const host = document.createElement("div"); document.body.appendChild(host); const dispose = render(fn, host); return { host, dispose }; };
const { Stack, Toolbar, Divider } = await import("./index.ts");

test("Stack: direction, gap, alignment and wrap classes; as picks the element", () => {
  const el = h(Stack, { direction: "row", gap: 2, align: "center", justify: "between", wrap: true, as: "ul" }, h("li", {}, "x"));
  assert.equal(el.tagName.toLowerCase(), "ul");
  const cls = el.getAttribute("class");
  for (const c of ["m-stack", "m-stack-row", "m-gap-2", "m-stack-wrap", "m-align-center", "m-justify-between"]) assert.match(cls, new RegExp(`\\b${c}\\b`));
  assert.match(h(Stack, {}).getAttribute("class"), /m-gap-3/);
});

test("Toolbar and Divider: roles and labels", () => {
  const { host, dispose } = mount(() => h(Toolbar, { label: "Tools", end: "E" }, "S"));
  const bar = host.querySelector('[role="toolbar"]');
  assert.equal(bar.getAttribute("aria-label"), "Tools");
  assert.equal(host.querySelector(".m-toolbar-end").textContent, "E");
  dispose();
  const d = mount(() => h(Divider, { label: "or" }));
  assert.equal(d.host.querySelector('[role="separator"]').textContent, "or");
  d.dispose();
  const v = h(Divider, { vertical: true });
  assert.equal(v.getAttribute("aria-orientation"), "vertical");
});

test("Divider: class on every form", () => {
  assert.equal(h(Divider, { class: "mine" }).getAttribute("class"), "m-divider mine");
  assert.equal(h(Divider, { vertical: true, class: "mine" }).getAttribute("class"), "m-divider m-divider-v mine");
  assert.equal(h(Divider, { label: "or", class: "mine" }).getAttribute("class"), "m-divider m-divider-label mine");
  assert.equal(h(Divider, {}).getAttribute("class"), "m-divider");
});

test("Stack: every align / justify value it offers has a CSS rule", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../../../ui/display.css", import.meta.url), "utf8");
  for (const v of ["start", "center", "end", "stretch", "baseline", "between"]) {
    assert.match(css, new RegExp(`\\.m-align-${v}\\b`), `align="${v}"`);
    assert.match(css, new RegExp(`\\.m-justify-${v}\\b`), `justify="${v}"`);
  }
});
