import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { Camera, CAMERA_MODES } = await import("./index.ts");

locale.set("en");
const proto = Object.getPrototypeOf(document.createElement("canvas"));
const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === "measureText" ? () => ({ width: 10 }) : String(k).startsWith("create") ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
proto.getContext = function () { return ctx; };
proto.toBlob = function (cb, type) { cb(new Blob(["img"], { type })); };
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const until = async (ok, ms = 3000) => { const end = Date.now() + ms; while (!ok()) { if (Date.now() > end) throw new Error("timed out"); await new Promise((r) => setTimeout(r, 10)); } };
const feed = () => { const c = document.createElement("canvas"); c.width = 640; c.height = 480; return c; };
const key = (el, k) => el.dispatchEvent(Object.assign(new globalThis.Event("keydown", { bubbles: true, cancelable: true }), { key: k }));
const liveOf = (root) => [...root.children].find((e) => e.classList.contains("m-sr-only") && e.getAttribute("aria-live") === "polite");

test("Camera: a canvas source is live; the dial, the looks and a photo with its meta", async () => {
  let shot = null, mode = null;
  const m = mount(() => h(Camera, { source: feed(), motion: false, haptics: false, onPhoto: (b, meta) => { shot = { b, meta }; }, onModeChange: (x) => { mode = x; } }));
  try {
    const root = m.el.querySelector(".m-cam");
    assert.equal(root.getAttribute("aria-label"), "Camera");
    assert.equal(!!root.querySelector(".m-cam-empty"), false, "live at once");
    assert.equal(CAMERA_MODES.length, 7);
    assert.ok(root.querySelectorAll(".m-cam-look").length >= 6, "the built-in looks");
    root.querySelectorAll(".m-cam-look button")[1].click();
    root.querySelector(".m-cam-shutter").click();
    await until(() => shot);
    assert.ok(shot.b instanceof Blob);
    assert.equal(shot.meta.mode, "photo");
    assert.equal(shot.meta.filter, "vivid");
    await until(() => /Photo taken/.test(liveOf(root).textContent));
    key(root, "g");
    assert.ok(root.querySelector(".m-cam-grid"), "G shows the grid");
    assert.ok(root.querySelector(".m-cam-grid-btn[aria-pressed=true]"));
  } finally { m.dispose(); }
});

test("Camera: QR mode reads a code through the hook and shows it; parts off", async () => {
  let code = null;
  const m = mount(() => h(Camera, { source: feed(), mode: "qr", modes: ["photo", "qr"], motion: false, haptics: false, flash: false, level: false, filtersBar: false,
    detectCode: async () => ({ text: "https://example.com", points: [{ x: 10, y: 10 }, { x: 100, y: 10 }, { x: 100, y: 100 }, { x: 10, y: 100 }] }), onCode: (t) => { code = t; } }));
  try {
    const root = m.el.querySelector(".m-cam");
    assert.equal(!!root.querySelector(".m-cam-flash-btn"), false);
    assert.equal(!!root.querySelector(".m-cam-level-btn"), false);
    assert.equal(!!root.querySelector(".m-cam-looks"), false);
    await until(() => code);
    assert.equal(code, "https://example.com");
    await until(() => root.querySelector(".m-cam-code"));
    assert.match(root.querySelector(".m-cam-code").textContent, /example\.com/);
  } finally { m.dispose(); }
});

test("Camera: no camera in this browser → the message and Use demo; own texts", async () => {
  const m = mount(() => h(Camera, { labels: { start: "Kamerayı aç", camera: "Kamera" } }));
  try {
    const root = m.el.querySelector(".m-cam");
    assert.equal(root.getAttribute("aria-label"), "Kamera");
    const open = root.querySelector(".m-cam-start");
    assert.match(open.textContent, /Kamerayı aç/);
    open.click();
    await until(() => root.querySelector(".m-cam-empty.is-off"));
    assert.match(root.querySelector(".m-cam-empty-title").textContent, /no camera support/);
    assert.ok(root.querySelector(".m-cam-demo"));
  } finally { m.dispose(); }
});
