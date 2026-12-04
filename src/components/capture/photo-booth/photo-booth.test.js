import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { PhotoBooth, drawStrip, stripGeometry, brandColors, boothFrame } = await import("./index.ts");
const { locale: march_locale } = await import("../../../core/i18n.ts");
march_locale.set("en");

// a 2D context that records what is drawn (the test DOM has no canvas)
const draws = [];
const ctx = new Proxy({ draws }, {
  get: (o, k) => (k in o ? o[k] : k === "measureText" ? () => ({ width: 10 }) : String(k).startsWith("create") ? () => ({ addColorStop() {} })
    : k === "drawImage" ? (...a) => { if (draws.on) draws.push(a); } : () => {}),
  set: (o, k, v) => { o[k] = v; return true; },
});
const proto = Object.getPrototypeOf(document.createElement("canvas"));
proto.getContext = function () { return ctx; };
proto.toBlob = function (cb, type) { cb(new Blob(["img"], { type })); };

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const feed = () => { const c = document.createElement("canvas"); c.width = 640; c.height = 480; return c; };
const until = async (ok, ms = 3000) => { const end = Date.now() + ms; while (!ok()) { if (Date.now() > end) throw new Error("timed out"); await new Promise((r) => setTimeout(r, 10)); } };
const liveOf = (root) => [...root.children].find((e) => e.classList.contains("m-sr-only") && e.getAttribute("aria-live") === "polite");
const key = (el, k) => el.dispatchEvent(Object.assign(new globalThis.Event("keydown", { bubbles: true, cancelable: true }), { key: k }));

test("PhotoBooth: one press takes every photo, the print is made, Retake / Download / Share appear", async () => {
  let done = null, shotCount = 0, shared = null;
  const m = mount(() => h(PhotoBooth, { source: feed(), shots: 2, countdown: 0, interval: 0, motion: false, onShot: () => shotCount++,
    onDone: (img, shots) => { done = { img, shots }; }, onShare: (b) => { shared = b; } }));
  const root = m.el.querySelector(".m-booth");
  assert.equal(root.getAttribute("role"), "region");
  assert.equal(root.getAttribute("aria-label"), "Photo booth");
  assert.ok(root.querySelector(".m-booth-view canvas.m-booth-feed.is-mirrored"), "a canvas source without a stream is shown itself, mirrored");
  assert.equal(root.querySelectorAll(".m-booth-filters [role=radio], .m-booth-filters input[type=radio]").length, 9, "the nine built-in looks");
  assert.ok(root.querySelector(".m-booth-side canvas.m-booth-strip"), "the strip beside the viewfinder");
  root.querySelector(".m-capture-btn").click();
  await until(() => done);
  assert.equal(shotCount, 2);
  assert.equal(done.shots.length, 2);
  assert.ok(done.img instanceof Blob);
  assert.ok(root.classList.contains("is-done"));
  assert.match(liveOf(root).textContent, /Your photos are ready/);
  const dl = root.querySelector("a.m-booth-download");
  assert.ok(dl, "Download is a link");
  assert.equal(dl.getAttribute("download"), "photo-booth.jpg");
  assert.match(dl.getAttribute("href"), /^blob:/);
  assert.ok(root.querySelector(".m-booth-retake"));
  root.querySelector(".m-booth-share").click();
  await until(() => shared);
  assert.ok(shared instanceof Blob);
  m.dispose();
});

test("PhotoBooth: countdown with prompt and counter, announced; Escape cancels and resets", async () => {
  let reset = 0;
  const m = mount(() => h(PhotoBooth, { source: feed(), shots: 3, countdown: 2, prompts: ["Cheese!"], onReset: () => reset++ }));
  const root = m.el.querySelector(".m-booth");
  key(root, " ");
  await until(() => root.querySelector(".m-booth-badge"));
  assert.equal(root.querySelector(".m-booth-badge").textContent, "1 / 3");
  assert.match(liveOf(root).textContent, /Photo 1 of 3/);
  assert.equal(root.querySelector(".m-countdown-num").textContent, "2");
  assert.equal(root.querySelector(".m-countdown-label").textContent, "Cheese!");
  key(root, "Escape");
  assert.ok(root.classList.contains("is-idle"));
  assert.equal(!!root.querySelector(".m-booth-badge"), false);
  assert.equal(reset, 1);
  m.dispose();
});

test("PhotoBooth: parts off, texts replaced, the api starts it", async () => {
  let api = null, done = false;
  const m = mount(() => h(PhotoBooth, { source: feed(), shots: 1, countdown: 0, motion: false, filterChooser: false, strip: false, captureButton: false,
    counter: false, retakeButton: false, downloadButton: false, shareButton: false, title: false, date: false, class: "mine",
    labels: { region: "Kabin", done: "Hazır!" }, api: (a) => { api = a; }, onDone: () => { done = true; } }));
  const root = m.el.querySelector(".m-booth");
  assert.ok(root.classList.contains("mine"));
  assert.equal(root.getAttribute("aria-label"), "Kabin");
  assert.equal(!!root.querySelector(".m-booth-filters"), false);
  assert.equal(!!root.querySelector(".m-booth-side"), false);
  assert.equal(!!root.querySelector(".m-capture-btn"), false);
  await api.start();
  await until(() => done);
  assert.match(liveOf(root).textContent, /Hazır!/);
  assert.equal(!!root.querySelector(".m-booth-retake"), false);
  assert.equal(!!root.querySelector(".m-booth-download"), false);
  assert.equal(!!root.querySelector(".m-booth-share"), false);
  m.dispose();
});

test("PhotoBooth: no camera in this browser → the status message and Use demo", async () => {
  const m = mount(() => h(PhotoBooth, { source: "camera" }));
  try {
    const root = m.el.querySelector(".m-booth");
    assert.match(root.querySelector(".m-booth-hint").textContent, /Press the button/);
    root.querySelector(".m-capture-btn").click();
    await until(() => root.querySelector(".m-booth-off"));
    assert.match(root.querySelector(".m-booth-off-msg").textContent, /no camera support/);
    root.querySelector(".m-booth-demo").click();
    // the drawn stand-in loads lazily: the off state goes once it is there
    await until(() => !root.querySelector(".m-booth-off"), 30000);
    await until(() => !!root.querySelector(".m-booth-view canvas.m-booth-feed"), 30000);
  } finally { m.dispose(); }
});

test("PhotoBooth: kiosk resets itself after resetAfter idle seconds", async () => {
  let reset = 0, done = false;
  const m = mount(() => h(PhotoBooth, { source: feed(), shots: 1, countdown: 0, motion: false, kiosk: true, resetAfter: 0.05, onDone: () => { done = true; }, onReset: () => reset++ }));
  const root = m.el.querySelector(".m-booth");
  assert.ok(root.classList.contains("is-kiosk"));
  key(document.body, " ");
  await until(() => done);
  assert.ok(root.classList.contains("is-done"));
  await until(() => root.classList.contains("is-idle"));
  assert.equal(reset, 1);
  m.dispose();
});

test("drawStrip / stripGeometry: layouts, empty slots, frames, brand colours", () => {
  const s = stripGeometry("strip", 4);
  assert.equal(s.cells.length, 4);
  assert.ok(s.h > s.w * 2, "a tall strip");
  const g = stripGeometry("grid", 3);
  assert.equal(g.cells[2].x, (g.w - g.cells[2].w) / 2, "the odd last photo is centred");
  const p = stripGeometry("polaroid", 1);
  assert.equal(p.cells[0].w, p.cells[0].h, "square photos");
  assert.equal(stripGeometry("strip", 9).cells.length, 6, "at most 6");
  const c = document.createElement("canvas");
  draws.length = 0; draws.on = true; // count only what drawStrip draws (live previews draw every frame)
  drawStrip(c, [feed()], { count: 4, frame: "night", title: "HADİ", date: "1 Ocak" });
  assert.equal(c.width, s.w);
  assert.equal(draws.length, 1, "one photo drawn, three empty slots");
  assert.deepEqual(brandColors(document.body), ["#F2801F", "#1D9AD6", "#78BE3A", "#A3338C"]);
  assert.deepEqual(boothFrame("hadi").edges, brandColors());
});
