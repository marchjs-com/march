import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { FullscreenButton, canFullscreen } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("FullscreenButton: without the API it is disabled with the reason; hidden when asked", async () => {
  const board = document.createElement("div");
  board.id = "board";
  document.body.append(board);
  assert.equal(canFullscreen(board), false);
  const m = mount(() => h(FullscreenButton, { target: "#board" }));
  await tick();
  const btn = m.el.querySelector("button");
  assert.equal(btn.disabled, true);
  assert.equal(btn.getAttribute("aria-label"), "Full screen is not available here");
  m.dispose();
  const hid = mount(() => h(FullscreenButton, { target: board, unsupported: "hide" }));
  assert.equal(hid.el.querySelector("button"), null);
  hid.dispose();
});

test("FullscreenButton: enters and leaves full screen for its target; follows Escape (fullscreenchange); onChange", async () => {
  const board = document.createElement("div"), log = [];
  document.body.append(board);
  let current = null;
  Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => current });
  board.requestFullscreen = async () => { current = board; document.dispatchEvent(new Event("fullscreenchange")); };
  document.exitFullscreen = async () => { current = null; document.dispatchEvent(new Event("fullscreenchange")); };
  const m = mount(() => h(FullscreenButton, { target: () => board, onChange: (f) => log.push(f) }));
  await tick();
  const btn = m.el.querySelector("button");
  assert.equal(btn.getAttribute("aria-label"), "Full screen");
  btn.click();
  await tick();
  assert.equal(btn.getAttribute("aria-pressed"), "true");
  assert.equal(btn.getAttribute("aria-label"), "Exit full screen");
  // Escape: the browser leaves full screen by itself
  current = null;
  document.dispatchEvent(new Event("fullscreenchange"));
  await tick();
  assert.equal(btn.getAttribute("aria-pressed"), "false");
  assert.deepEqual(log, [true, false]);
  m.dispose();
  delete document.exitFullscreen;
});
