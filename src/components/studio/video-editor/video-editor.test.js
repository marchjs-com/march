import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { studio, transport, emptyProject, addTrack, addClip } = await import("../../../studio/index.ts");
const { VideoEditor, aspectSize, aspectOf } = await import("./index.ts");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const key = (el, k, more = {}) => el.dispatchEvent(Object.assign(new Event("keydown", { bubbles: true, cancelable: true }), { key: k, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...more }));
const make = () => {
  let p = emptyProject({ name: "Trip", fps: 30 });
  p = addTrack(p, { id: "tx", kind: "text" });
  p = addTrack(p, { id: "v", kind: "video" });
  p = addTrack(p, { id: "a", kind: "audio" });
  p = addClip(p, { id: "c1", track: "v", start: 0, in: 0, out: 6, src: "a.mp4", name: "Beach" });
  return studio(p);
};
const tab = (root, name) => [...root.querySelectorAll("[role=tab]")].find((b) => b.textContent.trim() === name);
const radio = (scope, name) => [...scope.querySelectorAll("[role=radio]")].find((b) => b.textContent.trim() === name);

test("VideoEditor: renders a labelled region with the top bar, monitor, timeline and side panels; starts an empty 1080p project", async () => {
  let api = null;
  const [el, dispose] = mount(() => h(VideoEditor, { onReady: (a) => { api = a; } }));
  await tick();
  const root = el.querySelector(".m-ve");
  assert.equal(root.getAttribute("role"), "region");
  assert.equal(root.getAttribute("aria-label"), "Video editor");
  assert.ok(root.querySelector(".m-ve-top[role=toolbar]"));
  assert.ok(root.querySelector(".m-ve-monitor .m-vv"), "VideoViewer");
  assert.ok(root.querySelector(".m-ve-timeline .m-mtl"), "MediaTimeline");
  assert.ok(root.querySelector(".m-ve-split .m-split-handle"), "resizable split");
  assert.deepEqual([...root.querySelectorAll(".m-ve-side [role=tab]")].map((b) => b.textContent.trim()), ["Media", "Text", "Inspector"], "no Effects tab without a provider");
  assert.ok(api && api.studio && api.transport && api.timeline && api.viewer);
  const p = api.studio.project();
  assert.deepEqual([p.width, p.height, p.tracks.map((t) => t.kind)], [1920, 1080, ["text", "video", "audio"]]);
  assert.equal(root.querySelector(".m-ve-undo").disabled, true, "nothing to undo yet");
  assert.equal(root.querySelector(".m-sr-only").getAttribute("aria-live"), "polite");
  dispose();
});

test("VideoEditor: a text preset adds a text clip at the playhead, selects it and opens its editor; undo takes it back", async () => {
  const s = make(), ops = [];
  s.setPlayhead(2);
  const [el, dispose] = mount(() => h(VideoEditor, { studio: s, onChange: (op) => ops.push(op.op) }));
  const root = el.querySelector(".m-ve");
  tab(root, "Text").click();
  await tick();
  root.querySelector(".m-ve-preset.is-lowerThird").click();
  const clip = s.project().clips.find((c) => c.track === "tx");
  assert.ok(clip, "added on the text track");
  assert.deepEqual([clip.start, clip.out, clip.text, clip.style.anchor, s.selection()[0]], [2, 4, "Name Surname", "bottom", clip.id]);
  assert.equal(clip.style.size, Math.round(1080 * 0.045));
  assert.ok(ops.includes("addClip"));
  await tick();
  assert.ok(root.querySelector(".m-ve-text-edit"), "the text editor shows for the selected text clip");
  assert.equal(root.querySelector(".m-ve-undo").disabled, false);
  root.querySelector(".m-ve-undo").click();
  await tick();
  assert.equal(s.project().clips.some((c) => c.track === "tx"), false, "undone");
  dispose();
});

test("VideoEditor: inspector edits go through studio.do (one op each), speed ripples, delete removes", async () => {
  const s = make(), ops = [];
  s.onOp((op) => ops.push(op));
  const [el, dispose] = mount(() => h(VideoEditor, { studio: s, panel: "inspector" }));
  const root = el.querySelector(".m-ve");
  assert.ok(root.querySelector(".m-ve-inspector") == null && root.querySelector(".m-empty, .m-ve-panel, [role=tabpanel]"), "an empty state without a selection");
  s.select("c1");
  await tick();
  const range = (cls) => root.querySelector(`.${cls} input[type=range]`);
  const commit = (cls, v) => { const r = range(cls); r.value = String(v); r.dispatchEvent(new Event("input", { bubbles: true })); r.dispatchEvent(new Event("change", { bubbles: true })); };
  commit("m-ve-f-opacity", 0.5);
  assert.equal(s.project().clips[0].style.opacity, 0.5);
  commit("m-ve-f-gain", 1.5);
  assert.equal(s.project().clips[0].gain, 1.5);
  commit("m-ve-f-fadein", 1);
  assert.deepEqual(s.project().clips[0].fadeIn, { length: 1, curve: undefined });
  commit("m-ve-f-speed", 2);
  assert.equal(s.project().clips[0].speed, 2);
  assert.deepEqual(ops.map((o) => o.op), ["updateClip", "updateClip", "updateClip", "setSpeed"]);
  assert.deepEqual(ops[3].args[2], { ripple: true });
  root.querySelector(".m-ve-remove").click();
  assert.equal(s.project().clips.length, 0);
  assert.equal(ops.at(-1).op, "remove");
  await s.undo();
  assert.equal(s.project().clips.length, 1);
  dispose();
});

test("VideoEditor: the aspect switch patches the canvas size (or reframes through the hook); Space plays", async () => {
  assert.deepEqual(aspectSize({ width: 1920, height: 1080 }, "9:16"), { width: 1080, height: 1920 });
  assert.deepEqual(aspectSize({ width: 1080, height: 1920 }, "1:1"), { width: 1080, height: 1080 });
  assert.equal(aspectOf({ width: 1080, height: 1920 }), "9:16");
  const s = make(), seen = [], tp = transport({ duration: () => s.duration() });
  const [el, dispose] = mount(() => [
    h(VideoEditor, { class: "one", studio: s, transport: tp, onAspectChange: (a) => seen.push(a) }),
    h(VideoEditor, { class: "two", project: emptyProject({ name: "R" }), reframe: (p, a) => ({ ...p, name: `reframed ${a}` }) }),
  ]);
  const one = el.querySelector(".one");
  radio(one.querySelector(".m-ve-aspect"), "9:16").click();
  assert.deepEqual([s.project().width, s.project().height, seen], [1080, 1920, ["9:16"]]);
  assert.equal(radio(one.querySelector(".m-ve-aspect"), "9:16").getAttribute("aria-checked"), "true");
  await s.undo();
  assert.deepEqual([s.project().width, s.project().height], [1920, 1080]);
  const two = el.querySelector(".two");
  radio(two.querySelector(".m-ve-aspect"), "1:1").click();
  assert.match(two.querySelector(".m-ve-name").value, /reframed 1:1/);
  key(one.querySelector(".m-ve-body"), " ");
  assert.equal(tp.playing(), true, "Space anywhere in the editor plays");
  key(one.querySelector(".m-ve-body"), " ");
  assert.equal(tp.playing(), false);
  dispose();
});

test("VideoEditor: parts off, own labels, effects tab from a provider, export dialog without an encoder", async () => {
  const s = make();
  const fx = { list: () => [{ id: "blur", label: "Blur" }, { id: "glow", label: "Glow" }] };
  const [el, dispose] = mount(() => [
    h(VideoEditor, { class: "bare", studio: s, topBar: false, media: false, text: false, inspector: false }),
    h(VideoEditor, { class: "own", studio: make(), aspect: false, versions: false, file: false, effects: fx, labels: { editor: "Studio", export: "Share", effects: "FX" } }),
  ]);
  const bare = el.querySelector(".bare");
  assert.equal(bare.querySelector(".m-ve-top"), null);
  assert.equal(bare.querySelector(".m-ve-side"), null);
  assert.ok(bare.classList.contains("is-bare"));
  const own = el.querySelector(".own");
  assert.equal(own.getAttribute("aria-label"), "Studio");
  for (const c of ["m-ve-aspect", "m-ve-versions", "m-ve-file-menu"]) assert.equal(own.querySelector(`.${c}`), null, c);
  assert.ok(tab(own, "FX"), "the effects tab shows with a provider");
  const btn = own.querySelector(".m-ve-export-btn");
  assert.equal(btn.textContent.trim(), "Share");
  btn.click();
  await tick();
  const dlg = document.querySelector(".m-ve-dialog");
  assert.ok(dlg, "the export dialog opens");
  assert.ok(document.querySelector(".m-ve-x-note[role=note]"), "no encoder or recorder: a note");
  assert.equal(document.querySelector(".m-ve-x-start").disabled, true);
  assert.match(document.querySelector(".m-ve-x-summary").textContent, /1920 × 1080 · 30 fps · WebM/);
  radio(document.querySelector(".m-ve-x-res"), "720p").click();
  assert.match(document.querySelector(".m-ve-x-summary").textContent, /1280 × 720/);
  document.querySelector(".m-ve-x-close").click();
  dispose();
});

test("VideoEditor: effects are added and removed on the selected clip; motion off marks the root still", async () => {
  const s = make();
  const fx = { list: () => [{ id: "blur", label: "Blur" }] };
  const [el, dispose] = mount(() => [h(VideoEditor, { class: "e", studio: s, effects: fx, panel: "effects", motion: false }), h(VideoEditor, { class: "m", studio: make() })]);
  const root = el.querySelector(".e");
  assert.ok(root.classList.contains("is-still"));
  assert.ok(!el.querySelector(".m").classList.contains("is-still"));
  s.select("c1");
  await tick();
  s.do("updateClip", "c1", { effects: [{ id: "blur" }] });
  await tick();
  assert.equal(root.querySelector(".m-ve-fx-name").textContent, "Blur");
  root.querySelector(".m-ve-fx [role=switch]").click();
  assert.equal(s.project().clips[0].effects[0].bypass, true);
  const rm = root.querySelector(".m-ve-fx-remove"); assert.equal(rm.getAttribute("aria-label"), "Remove: Blur"); rm.click();
  assert.deepEqual(s.project().clips[0].effects, []);
  dispose();
});

test("VideoEditor: a bin tile dropped on the timeline lands at the time and track under the pointer (timeline api)", async () => {
  const s = make();
  s.do("addMedia", { id: "m1", src: "b.mp4", kind: "video", duration: 3, name: "Waves" });
  let api = null;
  const [el, dispose] = mount(() => h(VideoEditor, { studio: s, onReady: (a) => { api = a; } }));
  await tick();
  const tl = api.timeline;
  tl.root.getBoundingClientRect = () => ({ left: 0, right: 2000, top: 0, bottom: 400, width: 2000, height: 400 });
  tl.root.querySelector(".m-mtl-grid").getBoundingClientRect = () => ({ left: 200, right: 2200, top: 40, bottom: 196, width: 2000, height: 156 });
  const z = tl.zoom();
  const tile = el.querySelector(".m-ve-tile");
  assert.ok(tile, "the media bin shows the item");
  const x = 200 + 2 * z, y = 40 + 52 + 10; // 2 s, second row (video)
  const ev = (target, type, cx, cy) => target.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { clientX: cx, clientY: cy, pointerId: 1, pointerType: "mouse", button: 0 }));
  ev(tile, "pointerdown", 5, 5); ev(document, "pointermove", 40, 40); ev(document, "pointermove", x, y); ev(document, "pointerup", x, y);
  await tick();
  const added = s.project().clips.find((c) => c.source?.media === "m1");
  assert.ok(added, "placed on the timeline");
  assert.equal(added.track, "v");
  assert.equal(added.start, 2);
  // outside the rows: nothing lands
  const n = s.project().clips.length;
  ev(tile, "pointerdown", 5, 5); ev(document, "pointermove", 40, 40); ev(document, "pointermove", x, 390); ev(document, "pointerup", x, 390);
  await tick();
  assert.equal(s.project().clips.length, n);
  dispose();
});

test("VideoEditor: below compactWidth the same timeline drops its headers and shrinks its rows (no rebuild)", async () => {
  const seen = [];
  const RO = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class { constructor(fn) { this.fn = fn; } observe(el) { seen.push([el, this.fn]); } disconnect() {} };
  try {
    const [el, dispose] = mount(() => h(VideoEditor, { studio: make() }));
    await tick();
    const root = el.querySelector(".m-ve"), mtl = root.querySelector(".m-mtl");
    assert.equal(mtl.querySelectorAll(".m-mtl-head").length, 3);
    const resize = (w) => { for (const [e, fn] of seen) if (e === root) fn([{ contentRect: { width: w, height: 600 } }]); };
    resize(500);
    await tick();
    assert.ok(root.classList.contains("is-narrow"));
    assert.equal(root.querySelector(".m-mtl"), mtl, "the same timeline");
    assert.equal(mtl.querySelector(".m-mtl-head"), null);
    assert.equal(mtl.querySelector(".m-mtl-lane").style.getPropertyValue("--m-mtl-h"), "44px");
    resize(1200);
    await tick();
    assert.equal(root.querySelector(".m-mtl"), mtl);
    assert.equal(mtl.querySelectorAll(".m-mtl-head").length, 3);
    dispose();
  } finally {
    if (RO) globalThis.ResizeObserver = RO; else delete globalThis.ResizeObserver;
  }
});
