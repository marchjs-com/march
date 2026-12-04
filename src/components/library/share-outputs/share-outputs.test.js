import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });

// a canvas stand-in (the test DOM has none): records draws; toBlob sizes the file by pixels × quality
const draws = [];
class FakeCanvas {
  constructor() { this.width = 300; this.height = 150; }
  getContext() { const c = this; return { drawImage: (...a) => draws.push({ canvas: c, args: a }), fillRect() {}, set fillStyle(v) {}, set imageSmoothingEnabled(v) {}, set imageSmoothingQuality(v) {} }; }
  toBlob(cb, type = "image/png", q = 0.92) { const bytes = Math.round(this.width * this.height * (type === "image/png" ? 1 : q) / 4); cb(new Blob([new Uint8Array(bytes)], { type })); }
}
globalThis.HTMLCanvasElement ??= FakeCanvas;
const make = document.createElement.bind(document);
document.createElement = (tag, o) => (tag === "canvas" ? new FakeCanvas() : make(tag, o));
const source = (w, h) => { const c = new FakeCanvas(); c.width = w; c.height = h; return c; };

const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const S = await import("../../../media-lib/share.ts");
const { ShareOutputs, cropTransform } = await import("./index.ts");
const tick = () => new Promise((r) => setTimeout(r, 0));
const until = async (fn, n = 50) => { for (let i = 0; i < n && !fn(); i++) await tick(); return fn(); };

test("fitCrop: cover keeps the focus inside the edges; contain reaches past the source; placeRect maps it back", () => {
  const src = { w: 4000, h: 3000 };
  assert.deepEqual(S.fitCrop(src, { w: 1080, h: 1080 }), { x: 500, y: 0, w: 3000, h: 3000 }, "centered square");
  assert.equal(S.fitCrop(src, { w: 1080, h: 1920 }, { focus: { x: 0, y: 0.5 } }).x, 0, "pinned at the left edge");
  const r = S.fitCrop(src, { w: 1080, h: 1920 }, { focus: { x: 0.9, y: 0.5 } });
  assert.ok(Math.abs(r.x + r.w - 4000) < 1e-9, "pinned at the right edge");
  assert.ok(Math.abs(r.w / r.h - 1080 / 1920) < 1e-9, "the destination's aspect");
  const c = S.fitCrop(src, { w: 1080, h: 1920 }, { mode: "contain" });
  assert.ok(Math.abs(c.w - 4000) < 1e-6);
  assert.ok(c.y < 0 && Math.abs(c.y * 2 + c.h - 3000) < 1e-6, "bars above and below, centered");
  const [dx, dy, dw, dh] = S.placeRect(c, src, { w: 1080, h: 1920 });
  assert.ok(Math.abs(dx) < 1e-6 && Math.abs(dw - 1080) < 1e-6);
  assert.ok(Math.abs(dy - (1920 - dh) / 2) < 1e-6);
  assert.equal(cropTransform({ x: 0, y: 0, w: 100, h: 100 }, { w: 200, h: 100 }), "scale(2, 1) translate(0%, 0%)");
});

test("templates: generic, unique ids, sizes, keepAspect, parts and trims, defineShareTemplate", () => {
  const ids = S.SHARE_TEMPLATES.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const t of S.SHARE_TEMPLATES) assert.ok(t.width > 0 && t.height > 0 && t.label && t.format, t.id);
  assert.deepEqual([S.SHARE_TEMPLATES.find((t) => t.id === "story").width, S.SHARE_TEMPLATES.find((t) => t.id === "pin").height], [1080, 1500]);
  const mail = S.SHARE_TEMPLATES.find((t) => t.id === "email");
  assert.deepEqual(S.outputSize(mail, { w: 4096, h: 1024 }), { w: 2048, h: 512 }, "fits inside, keeps the aspect");
  assert.deepEqual(S.outputSize(mail, { w: 800, h: 600 }), { w: 800, h: 600 }, "never enlarges");
  const story = S.SHARE_TEMPLATES.find((t) => t.id === "story"), short = S.SHARE_TEMPLATES.find((t) => t.id === "short-video");
  assert.deepEqual(S.segmentsOf(story, 0, 40), [[0, 15], [15, 30], [30, 40]]);
  assert.deepEqual(S.segmentsOf(short, 5, 100), [[5, 65]]);
  assert.deepEqual(S.resolveTemplates(["pin", "nope", "story"]).map((t) => t.id), ["pin", "story"]);
  const own = S.defineShareTemplate({ id: "poster", width: 2480, height: 3508 });
  assert.deepEqual([own.group, own.format, own.label], ["custom", "image/jpeg", "poster"]);
  assert.throws(() => S.defineShareTemplate({ id: "x", width: 0, height: 10 }), RangeError);
});

test("renderOutputs: one file per image template, blur-fill draws a background, quality drops to fit maxBytes", async () => {
  draws.length = 0;
  const seen = [];
  const small = S.defineShareTemplate({ id: "tiny", width: 400, height: 400, maxBytes: 20000 });
  const outs = await S.renderOutputs(source(1600, 900), ["post-square", small], { mode: "blur-fill", focus: { x: 0.2, y: 0.5 }, onProgress: (p) => seen.push([p.index, p.progress]) });
  assert.deepEqual(outs.map((o) => [o.template.id, o.width, o.height]), [["post-square", 1080, 1080], ["tiny", 400, 400]]);
  assert.ok(outs[1].blob.size <= 20000, `fits: ${outs[1].blob.size}`);
  assert.ok(draws.length >= 4, "blur-fill: the tiny cover, its stretch and the picture for each output");
  assert.deepEqual(seen.filter(([, p]) => p === 1).map(([i]) => i), [0, 1]);
  const aborter = new AbortController();
  aborter.abort();
  await assert.rejects(S.renderOutputs(source(10, 10), ["pin"], { signal: aborter.signal }), { name: "AbortError" });
});

test("shareFiles: the share sheet when it takes files, else a download each", async () => {
  const outs = await S.renderOutputs(source(800, 800), ["pin", "post-square"]);
  assert.equal(S.outputName(outs[0], "trip"), "trip-pin-1000x1500.jpg");
  const nav = globalThis.navigator;
  let shared = null;
  Object.defineProperty(nav, "canShare", { value: (d) => d.files.length > 0, configurable: true });
  Object.defineProperty(nav, "share", { value: async (d) => { shared = d; }, configurable: true });
  assert.equal(await S.shareFiles(outs, { title: "Trip" }), "shared");
  assert.deepEqual([shared.files.length, shared.title], [2, "Trip"]);
  Object.defineProperty(nav, "canShare", { value: () => false, configurable: true });
  const A = globalThis.HTMLAnchorElement?.prototype ?? Object.getPrototypeOf(make("a"));
  const old = A.click;
  let clicks = 0;
  A.click = function () { clicks++; };
  try { assert.equal(await S.shareFiles(outs), "downloaded"); } finally { A.click = old; }
  assert.equal(clicks, 2);
});

test("ShareOutputs: grouped tiles, selection, focal point keys, labels, safe areas, Create all → results", async () => {
  const sel = signal(["story", "post-square"]);
  const focus = signal({ x: 0.5, y: 0.5 });
  let done = null;
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => h(ShareOutputs, { source: source(1600, 1000), "bind:selected": sel, "bind:focus": focus, motion: false, onDone: (o) => (done = o), labels: { create: "Make {0}" } }), el);
  assert.deepEqual(el.querySelectorAll(".m-share-gname").map((x) => x.textContent), ["Stories", "Posts", "Covers", "Video", "Sending"]);
  const tile = (id) => el.querySelector(`.m-share-tile[data-id="${id}"]`);
  assert.equal(tile("story").getAttribute("aria-pressed"), "true");
  assert.equal(tile("pin").getAttribute("aria-pressed"), "false");
  tile("pin").click();
  assert.deepEqual(sel(), ["story", "post-square", "pin"], "in template order");
  const create = () => el.querySelectorAll("button").find((b) => b.textContent.includes("Make"));
  assert.equal(create().textContent.trim(), "Make 3");
  // the source still arrives, then the stage takes the keys
  await until(() => el.querySelector(".m-share-src"));
  const stage = el.querySelector(".m-share-stage");
  stage.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "ArrowRight", shiftKey: true, bubbles: true }));
  assert.deepEqual(focus(), { x: 0.6, y: 0.5 });
  assert.equal(stage.getAttribute("aria-label"), "Source: 60% · 50%");
  // safe areas: bands on the story tile only
  assert.equal(el.querySelector(".m-share-safe"), null);
  el.querySelectorAll("button").find((b) => b.getAttribute("aria-label") === "Show safe areas").click();
  assert.ok(tile("story").querySelector(".m-share-safe"));
  assert.equal(tile("pin").querySelector(".m-share-safe"), null);
  assert.match(tile("story").querySelector(".m-share-img").style.getPropertyValue("transform"), /^scale\(/);
  create().click();
  await until(() => done);
  assert.deepEqual(done.map((o) => o.template.id), ["story", "post-square", "pin"]);
  assert.equal(el.querySelectorAll(".m-share-out").length, 3);
  assert.match(el.querySelector(".m-share-out .m-badge").textContent, /kB|MB/);
  assert.ok(el.querySelectorAll("button").some((b) => b.getAttribute("aria-label") === "Download"));
  dispose();
});

test("ShareOutputs: choose from library and save back with attribution", async () => {
  const added = [];
  const asset = { id: "a1", kind: "image", name: "sun.png", type: "image/png", size: 10, folder: "/", tags: [], created: 0, updated: 0, width: 640, height: 480 };
  const lib = {
    pick: async () => [asset], blob: async () => source(640, 480), url: async () => "blob:x",
    add: async (blob, meta) => { added.push(meta); return { ...asset, id: "a2" }; },
  };
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => h(ShareOutputs, { library: lib, selected: ["pin"], motion: false }), el);
  el.querySelectorAll("button").find((b) => b.textContent.includes("Choose from library")).click();
  await until(() => el.querySelector(".m-share-src"));
  el.querySelectorAll("button").find((b) => b.textContent.includes("Create all (1)")).click();
  await until(() => el.querySelector(".m-share-out"));
  el.querySelectorAll("button").find((b) => b.getAttribute("aria-label") === "Save to library").click();
  await until(() => added.length);
  assert.deepEqual(added[0].source, { from: "share-outputs", id: "a1" });
  assert.ok(added[0].name.startsWith("pin-1000x1500"));
  dispose();
});
