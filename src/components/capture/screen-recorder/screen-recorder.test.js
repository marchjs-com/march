import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { ScreenRecorder, recorderLayers } = await import("./index.ts");

locale.set("en");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const until = async (ok, ms = 3000) => { const end = Date.now() + ms; while (!ok()) { if (Date.now() > end) throw new Error("timed out"); await new Promise((r) => setTimeout(r, 10)); } };
const liveOf = (root) => [...root.children].find((e) => e.classList.contains("m-sr-only") && e.getAttribute("aria-live") === "polite");

test("recorderLayers: screen fitted, the bubble in its corner (mirrored right to left), camera only full", () => {
  const s = {}, c = {};
  const two = recorderLayers({ what: "screen-camera", screen: s, camera: c, corner: "bottom-end", shape: "circle", size: 0.2, aspect: 16 / 9 });
  assert.equal(two.length, 2);
  assert.equal(two[0].fit, "contain");
  const b = two[1];
  assert.equal(b.shape, "circle");
  assert.ok(b.x > 0.7 && b.y > 0.5, "bottom end");
  assert.ok(Math.abs(b.h - b.w * 16 / 9) < 1e-9, "a round bubble in pixels");
  const rtl = recorderLayers({ what: "screen-camera", screen: s, camera: c, corner: "bottom-end", shape: "rounded", size: 0.2, aspect: 16 / 9, rtl: true });
  assert.ok(rtl[1].x < 0.1, "the end is on the left right to left");
  assert.deepEqual(recorderLayers({ what: "camera", screen: s, camera: c, corner: "top-start", shape: "circle", size: 0.2, aspect: 1 }).map((l) => l.id), ["camera"]);
  assert.deepEqual(recorderLayers({ what: "screen", screen: s, camera: c, corner: "top-start", shape: "circle", size: 0.2, aspect: 1 }).map((l) => l.id), ["screen"]);
});

test("ScreenRecorder: setup options, no screen sharing → the message and Use demo", async () => {
  const m = mount(() => h(ScreenRecorder, {}));
  try {
  const root = m.el.querySelector(".m-sr");
  assert.equal(root.getAttribute("aria-label"), "Screen recorder");
  assert.equal(root.querySelectorAll(".m-sr-what [role=radio]").length, 3);
  assert.ok(root.querySelector(".m-sr-corner"), "the bubble options for screen + camera");
  assert.match(root.querySelector(".m-sr-hint").textContent, /Nothing is shared/);
  root.querySelector(".m-sr-start").click();
  await until(() => root.querySelector(".m-sr-problem"));
  assert.match(root.querySelector(".m-sr-problem-msg").textContent, /screen sharing/);
  assert.ok(root.querySelector(".m-sr-demo"));
  } finally { m.dispose(); }
});

test("ScreenRecorder: with a recorder, demo sources record and the take is reviewed", async () => {
  class MR {
    static isTypeSupported(t) { return t === "video/webm"; }
    constructor() { this.state = "inactive"; }
    start() { this.state = "recording"; } pause() { this.state = "paused"; } resume() { this.state = "recording"; }
    stop() { this.state = "inactive"; this.ondataavailable({ data: new Blob(["take"]) }); this.onstop(); }
  }
  const proto = Object.getPrototypeOf(document.createElement("canvas"));
  const had = proto.captureStream, hadCtx = proto.getContext;
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === "measureText" ? () => ({ width: 10 }) : k.startsWith?.("create") ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  proto.getContext = function () { return ctx; };
  proto.captureStream = function () { const tr = { stop() {}, addEventListener() {}, enabled: true }; return { getTracks: () => [tr], getVideoTracks: () => [tr], getAudioTracks: () => [], addTrack() {} }; };
  globalThis.MediaRecorder = MR;
  globalThis.URL.createObjectURL ??= () => "blob:x";
  globalThis.URL.revokeObjectURL ??= () => {};
  let stopped = null, saved = null, m = null;
  try {
    m = mount(() => h(ScreenRecorder, { screen: "demo", camera: "demo", mic: false, countdown: 0, motion: false, onStop: (f, meta) => { stopped = meta; }, onSave: (f) => { saved = f; } }));
    const root = m.el.querySelector(".m-sr");
    root.querySelector(".m-sr-start").click();
    await until(() => root.classList.contains("is-rec")).catch((e) => { throw new Error(root.className + " | " + liveOf(root)?.textContent); });
    assert.ok(root.querySelector(".m-sr-bar [role=timer]"));
    root.querySelector(".m-sr-pause").click();
    assert.ok(root.classList.contains("is-paused"));
    assert.match(liveOf(root).textContent + "", /|Paused/);
    root.querySelector(".m-sr-stop").click();
    await until(() => root.classList.contains("is-review"));
    assert.equal(stopped.what, "screen-camera");
    assert.equal(stopped.mic, false);
    assert.ok(root.querySelector("a.m-sr-download").getAttribute("download").endsWith(".webm"));
    root.querySelector(".m-sr-save").click();
    assert.ok(saved instanceof Blob);
    root.querySelector(".m-sr-again").click();
    assert.ok(root.classList.contains("is-setup"));
  } finally { m?.dispose(); delete globalThis.MediaRecorder; proto.captureStream = had; proto.getContext = hadCtx; }
});
