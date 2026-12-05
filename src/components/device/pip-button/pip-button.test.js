import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { PipButton, canPip } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("PipButton: no video or no API → disabled with the reason; hidden when asked", async () => {
  const video = document.createElement("video");
  assert.equal(canPip(video), false);
  const m = mount(() => h(PipButton, { video }));
  await tick();
  const btn = m.el.querySelector("button");
  assert.equal(btn.disabled, true);
  assert.equal(btn.getAttribute("aria-label"), "Picture in picture is not available here");
  m.dispose();
  const hid = mount(() => h(PipButton, { video: null, unsupported: "hide" }));
  await tick();
  assert.equal(hid.el.querySelector("button").hidden, true);
  hid.dispose();
});

test("PipButton: enters picture in picture and back; the window's own close is followed", async () => {
  const video = document.createElement("video"), log = [];
  let current = null;
  Object.defineProperty(document, "pictureInPictureElement", { configurable: true, get: () => current });
  video.requestPictureInPicture = async () => { current = video; video.dispatchEvent(new Event("enterpictureinpicture")); };
  document.exitPictureInPicture = async () => { current = null; video.dispatchEvent(new Event("leavepictureinpicture")); };
  const m = mount(() => h(PipButton, { video: () => video, onChange: (x) => log.push(x) }));
  await tick();
  const btn = m.el.querySelector("button");
  assert.equal(btn.disabled, false);
  assert.equal(btn.getAttribute("aria-label"), "Picture in picture");
  btn.click();
  await tick();
  assert.equal(btn.getAttribute("aria-pressed"), "true");
  assert.equal(btn.getAttribute("aria-label"), "Back to the page");
  // the floating window's own close button
  current = null;
  video.dispatchEvent(new Event("leavepictureinpicture"));
  await tick();
  assert.equal(btn.getAttribute("aria-pressed"), "false");
  assert.deepEqual(log, [true, false]);
  m.dispose();
  delete document.exitPictureInPicture;
});
