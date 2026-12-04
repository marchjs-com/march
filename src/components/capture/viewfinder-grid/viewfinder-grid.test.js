import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { ViewfinderGrid, gridLines } = await import("./index.ts");
const { locale: march_locale } = await import("../../../core/i18n.ts");
march_locale.set("en");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };

test("ViewfinderGrid: thirds by default, decorative, kinds switch the lines", () => {
  const kind = signal(undefined);
  const [el, dispose] = mount(() => h(ViewfinderGrid, { kind, opacity: 0.3, color: "brand-blue", class: "mine" }));
  const svg = el.querySelector("svg.m-vf-grid");
  assert.equal(svg.getAttribute("aria-hidden"), "true");
  assert.ok(svg.classList.contains("mine"));
  assert.equal(svg.getAttribute("data-m-color"), "brand-blue");
  assert.equal(svg.style.getPropertyValue("opacity"), "0.3");
  assert.equal(svg.querySelectorAll("line").length, 4);
  kind.set("diagonal");
  assert.equal(svg.getAttribute("data-kind"), "diagonal");
  assert.equal(svg.querySelectorAll("line").length, 2);
  kind.set("none");
  assert.equal(svg.querySelectorAll("line").length, 0);
  kind.set("crosshair");
  assert.equal(svg.querySelectorAll("line").length, 2);
  dispose();
});

test("gridLines: golden ratio and a centred square on landscape and portrait frames", () => {
  assert.equal(gridLines("golden")[0][0].toFixed(1), "38.2");
  const land = gridLines("square", 2);
  assert.deepEqual(land.map((s) => s[0]), [25, 75]);
  const port = gridLines("square", 0.5);
  assert.deepEqual(port.map((s) => s[1]), [25, 75]);
});
