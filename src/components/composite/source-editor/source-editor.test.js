// SourceEditor's shell (the engine itself needs a real browser layout: the site's browser checks run it).
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { SourceEditor } = await import("./index.ts");

test("SourceEditor: a frame with the engine's host and a Skeleton until the engine is there", () => {
  const el = document.createElement("div");
  const dispose = render(() => h(SourceEditor, { value: "let a = 1", height: "12rem", class: "mine" }), el);
  const frame = el.querySelector(".m-source-editor");
  assert.ok(frame, "frame");
  assert.ok(frame.classList.contains("mine"));
  assert.ok(frame.querySelector(".m-source-editor-body .m-source-editor-host"), "host");
  assert.ok(frame.querySelector(".m-source-editor-cover .m-skel-lines[aria-busy=true]"), "placeholder while loading");
  assert.match(String(frame.style.getPropertyValue?.("--m-source-editor-h") ?? frame.getAttribute("style") ?? ""), /12rem/);
  dispose();
});

test("SourceEditor: readonly and disabled reach the frame", () => {
  const el = document.createElement("div");
  const dispose = render(() => h(SourceEditor, { readonly: true, disabled: true }), el);
  const frame = el.querySelector(".m-source-editor");
  assert.ok(frame.className.includes("readonly") || frame.className.includes("disabled") || frame.getAttribute("aria-disabled"), frame.className);
  dispose();
});
