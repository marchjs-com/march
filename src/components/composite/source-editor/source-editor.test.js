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

test("SourceEditor: the foot line (CodeEditor's, a lazy part) shows with a message: dot, text, source chips, copy and shortcuts", async () => {
  const el = document.createElement("div");
  let picked = "";
  const dispose = render(() => h(SourceEditor, {
    message: "Read the code", status: "error", sources: [{ value: "march", label: "March" }, { value: "all", label: "All" }],
    onSourceChange: (v) => { picked = v; },
  }), el);
  const foot = el.querySelector(".m-source-editor-foot");
  assert.ok(foot, "foot bar");
  for (let i = 0; i < 100 && !foot.querySelector(".m-source-editor-msg"); i++) await new Promise((r) => setTimeout(r, 20));
  assert.match(foot.textContent, /Read the code/);
  assert.ok(foot.querySelector(".m-source-editor-msg.is-error"), "error status");
  const chips = [...foot.querySelectorAll(".m-source-editor-sources button, .m-source-editor-sources [role=button], .m-source-editor-sources .m-chip")];
  assert.ok(chips.length >= 2, "source chips");
  chips[chips.length - 1].click?.();
  assert.equal(picked, "all");
  dispose();
});

test("SourceEditor: no foot bar without a message; one line of code has its own look and height", () => {
  const el = document.createElement("div");
  const dispose = render(() => h(SourceEditor, { multiline: false }), el);
  assert.equal(el.querySelector(".m-source-editor-foot"), null);
  const frame = el.querySelector(".m-source-editor.is-one-line");
  assert.ok(frame, "one-line class");
  assert.match(String(frame.style.getPropertyValue?.("--m-source-editor-h") ?? frame.getAttribute("style") ?? ""), /2\.5rem/);
  dispose();
});

test("AppUI's code plugin opens code files in SourceEditor with editor: \"source\"", async () => {
  const { AppUI, codeEditorPlugin, tabs } = await import("../../../app-ui/index.ts");
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => h(AppUI, {
    panels: [{ id: "f", title: "main.ts", file: { path: "main.ts", text: () => "export const a = 1;\n", set: () => {} } }],
    presets: { default: { title: "Default", tree: () => tabs(["f"]) } },
    plugins: [codeEditorPlugin({ editor: "source" })],
  }), el);
  for (let i = 0; i < 50 && !el.querySelector(".m-app-code"); i++) await new Promise((r) => setTimeout(r, 20));
  assert.ok(el.querySelector(".m-app-code.m-source-editor"), "the file's editor is a SourceEditor");
  dispose();
  el.remove();
});

test("sourceEditorOf: undefined outside a SourceEditor and before its engine loads", async () => {
  const { sourceEditorOf } = await import("./index.ts");
  const el = document.createElement("div");
  const dispose = render(() => h(SourceEditor, {}), el);
  assert.equal(sourceEditorOf(el), undefined);
  assert.equal(sourceEditorOf(el.querySelector(".m-source-editor-host")), undefined, "not loaded yet");
  assert.equal(sourceEditorOf(null), undefined);
  dispose();
});
