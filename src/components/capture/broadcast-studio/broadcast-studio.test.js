import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { BroadcastStudio, studioLayers } = await import("./index.ts");

locale.set("en");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const until = async (ok, ms = 3000) => { const end = Date.now() + ms; while (!ok()) { if (Date.now() > end) throw new Error("timed out"); await new Promise((r) => setTimeout(r, 10)); } };
const key = (el, k, o = {}) => el.dispatchEvent(Object.assign(new globalThis.Event("keydown", { bubbles: true, cancelable: true }), { key: k, ...o }));
const proto = Object.getPrototypeOf(document.createElement("canvas"));
const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === "measureText" ? () => ({ width: 10 }) : String(k).startsWith("create") ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
proto.getContext = function () { return ctx; };

test("studioLayers: solo, pip, grid (centred last row, mirrored), set with the keyer", () => {
  const p = (id, kind = "camera") => ({ id, name: id.toUpperCase(), kind, src: {} });
  assert.deepEqual(studioLayers("solo", [p("a")], { aspect: 16 / 9 }).map((l) => l.id), ["a"]);
  const pip = studioLayers("pip", [p("s", "screen"), p("c")], { aspect: 16 / 9, names: true });
  assert.equal(pip[0].fit, "contain");
  assert.ok(pip[1].x > 0.7 && pip[1].shape === "rounded");
  assert.equal(pip[2].text, "C", "a name tag under the camera");
  const grid = studioLayers("grid", [p("a"), p("b"), p("c")], { aspect: 16 / 9 });
  assert.equal(grid.length, 3);
  assert.ok(Math.abs(grid[2].x + grid[2].w / 2 - 0.5) < 1e-9, "the odd last tile is centred");
  const rtl = studioLayers("grid", [p("a"), p("b")], { aspect: 16 / 9, rtl: true });
  assert.ok(rtl[0].x > rtl[1].x, "the first tile on the right, right to left");
  const keyer = { type: "chroma-key", params: {} }, set = {};
  const vs = studioLayers("set", [p("a")], { aspect: 16 / 9, keyer, set });
  assert.deepEqual(vs.map((l) => l.id), ["set:bg", "a"]);
  assert.deepEqual(vs[1].fx, [keyer]);
  assert.equal(vs[1].fxInputs.set, set);
});

test("BroadcastStudio: start screen, no camera → the message and Use demo", async () => {
  const m = mount(() => h(BroadcastStudio, {}));
  try {
    const root = m.el.querySelector(".m-bs");
    assert.equal(root.getAttribute("aria-label"), "Broadcast studio");
    assert.match(root.querySelector(".m-bs-start-title").textContent, /studio is ready/);
    root.querySelector(".m-bs-go").click();
    await until(() => root.querySelector(".m-bs-start.is-off"));
    assert.match(root.querySelector(".m-bs-start-title").textContent, /no camera/);
    root.querySelector(".m-bs-demo").click();
    await until(() => root.classList.contains("is-started"));
    assert.equal(!!root.querySelector(".m-bs-start"), false);
  } finally { m.dispose(); }
});

test("BroadcastStudio: demo scenes, preview by key, take, overlays, record and go live", async () => {
  class MR {
    static isTypeSupported(t) { return t === "video/webm"; }
    constructor() { this.state = "inactive"; }
    start() { this.state = "recording"; } pause() {} resume() {}
    stop() { this.state = "inactive"; this.ondataavailable({ data: new Blob(["pgm"]) }); this.onstop(); }
  }
  const hadCap = proto.captureStream;
  proto.captureStream = function () { const tr = { stop() {}, addEventListener() {}, enabled: true }; return { getTracks: () => [tr], getVideoTracks: () => [tr], getAudioTracks: () => [], addTrack() {} }; };
  globalThis.MediaRecorder = MR;
  let programs = [], recorded = null, wentLive = null, stopped = false;
  const m = mount(() => h(BroadcastStudio, { demo: true, motion: false, lowerThird: { name: "Ada", title: "Host" }, ticker: "Hello", script: "Welcome.",
    destinations: [{ id: "a", name: "Site A" }, { id: "b", name: "Site B", on: false }],
    onProgramChange: (id) => programs.push(id), onRecording: (f) => { recorded = f; },
    onGoLive: (stream, to) => { wentLive = to.map((d) => d.id); return () => { stopped = true; }; } }));
  try {
    const root = m.el.querySelector(".m-bs");
    await until(() => root.classList.contains("is-started"));
    const scenes = root.querySelectorAll(".m-bs-scene");
    assert.deepEqual([...scenes].map((s) => s.querySelector(".m-bs-scene-name").textContent.slice(1)), ["Camera", "Screen + camera", "Screen", "Everyone"]);
    assert.equal(scenes[0].getAttribute("aria-current"), "true", "the first scene is on air");
    assert.equal(scenes[1].getAttribute("aria-selected"), "true", "the second waits in preview");
    key(root, "3");
    assert.equal(root.querySelectorAll(".m-bs-scene")[2].getAttribute("aria-selected"), "true");
    key(root, "Enter");
    assert.deepEqual(programs, ["screen"]);
    key(root, "2", { shiftKey: true });
    assert.deepEqual(programs, ["screen", "pip"]);
    assert.ok(root.querySelectorAll("[role=tab]").length >= 4, "sources, overlays, prompter, output");
    key(root, "r");
    await until(() => root.classList.contains("is-recording"));
    assert.ok(root.querySelector(".m-bs-pill.is-rec"));
    root.querySelector(".m-bs-record").click();
    await until(() => recorded);
    assert.ok(recorded instanceof Blob);
    root.querySelector(".m-bs-golive").click();
    await until(() => root.classList.contains("is-live"));
    assert.deepEqual(wentLive, ["a"]);
    root.querySelector(".m-bs-golive").click();
    assert.equal(stopped, true);
  } finally { m.dispose(); delete globalThis.MediaRecorder; proto.captureStream = hadCap; }
});
