import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { TextOnPath, textPathD } = await import("./index.ts");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("TextOnPath: SVG text on a path with one accessible name; the shape and text are live", async () => {
  const text = signal("Merhaba"), shape = signal("arc");
  const m = mount(() => h(TextOnPath, { text, shape, motion: false }));
  await tick();
  const root = m.el.querySelector(".m-tpath");
  assert.equal(root.getAttribute("role"), "img");
  assert.equal(root.getAttribute("aria-label"), "Merhaba");
  const path = root.querySelector("path"), tp = root.querySelector("textPath");
  assert.equal(tp.namespaceURI, "http://www.w3.org/2000/svg");
  assert.equal(tp.getAttribute("href"), `#${path.getAttribute("id")}`);
  assert.equal(tp.textContent, "Merhaba");
  assert.equal(tp.getAttribute("startOffset"), "50.00%");
  assert.match(path.getAttribute("d"), /^M .* Q /);
  shape.set("circle");
  await tick();
  assert.match(path.getAttribute("d"), / a /);
  assert.equal(tp.getAttribute("startOffset"), "0.00%", "a circle starts at the start");
  assert.ok(root.classList.contains("m-tpath-circle"));
  text.set("Hi");
  await tick();
  assert.equal(root.getAttribute("aria-label"), "Hi");
  m.dispose();
});

test("TextOnPath: repeat with a separator, own path, guide, own label", async () => {
  const m = mount(() => h(TextOnPath, { text: "AB", repeat: 3, separator: " / ", shape: "M 0 0 L 100 0", showPath: true, label: "Badge", animation: "none" }));
  await tick();
  const root = m.el.querySelector(".m-tpath");
  assert.equal(root.querySelector("textPath").textContent, "AB / AB / AB");
  assert.equal(root.querySelector("path").getAttribute("d"), "M 0 0 L 100 0");
  assert.ok(root.querySelector(".m-tpath-guide.is-shown"));
  assert.equal(root.getAttribute("aria-label"), "Badge");
  assert.ok(root.classList.contains("m-tpath-custom"));
  m.dispose();
});

test("textPathD: built-in shapes stay in the box and bend both ways", () => {
  assert.match(textPathD("line", 400, 160), /^M 8 90 L 392 90$/);
  assert.notEqual(textPathD("wave", 400, 160, 0.5), textPathD("wave", 400, 160, -0.5));
  assert.notEqual(textPathD("arc", 400, 160, 1), textPathD("arc", 400, 160, -1));
});
