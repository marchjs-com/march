import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testing/dom.ts";
installDom({ url: "http://localhost/" });
const R = await import("./render.ts");
const { emptyProject, addTrack, addClip } = await import("./model.ts");
const { studio } = await import("./index.ts");

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

// a project: tracks[0] (top row) "top", then "mid" (hidden), "fx" (adjustment), "base"; an audio track
function project() {
  let p = emptyProject({ id: "p", width: 1920, height: 1080, fps: 30 });
  p = addTrack(p, { id: "top", kind: "text" });
  p = addTrack(p, { id: "mid", kind: "video", hidden: true });
  p = addTrack(p, { id: "fx", kind: "adjustment" });
  p = addTrack(p, { id: "base", kind: "video", effects: [{ id: "grade" }, { id: "off", bypass: true }] });
  p = addTrack(p, { id: "snd", kind: "audio" });
  p = addClip(p, { id: "a", track: "base", start: 0, in: 2, out: 12, src: "a.mp4", speed: 2 }, "free");
  p = addClip(p, { id: "b", track: "base", start: 3, in: 0, out: 4, src: "b.mp4", effects: [{ id: "blur" }] }, "free");
  p = addClip(p, { id: "h", track: "mid", start: 0, in: 0, out: 10, src: "h.mp4" });
  p = addClip(p, { id: "g", track: "fx", start: 1, in: 0, out: 4, effects: [{ id: "lut" }] });
  p = addClip(p, { id: "g0", track: "fx", start: 5, in: 0, out: 2 });
  p = addClip(p, { id: "t", track: "top", start: 2, in: 0, out: 4, text: "Hello", fadeIn: { length: 1 } });
  p = addClip(p, { id: "s", track: "snd", start: 0, in: 0, out: 10, src: "s.wav" });
  return p;
}

test("layersAt: bottom row first, top row in front; hidden / audio skipped; later clips over earlier; kinds and chains", () => {
  const ls = R.layersAt(project(), 3.5);
  assert.deepEqual(ls.map((l) => l.clip.id), ["a", "b", "g", "t"]);
  assert.deepEqual(ls.map((l) => l.kind), ["picture", "picture", "adjust", "text"]);
  close(ls[0].time, 2 + 3.5 * 2, 1e-9); // sourceTime: in + (t - start) × speed
  assert.deepEqual(ls[0].effects.map((e) => e.id), ["grade"], "bypassed effects drop out");
  assert.deepEqual(ls[1].effects.map((e) => e.id), ["blur", "grade"], "clip chain, then the track's");
  assert.deepEqual(R.layersAt(project(), 5.5).map((l) => l.clip.id), ["b", "t"], "an adjustment clip without effects draws nothing");
});

test("clipOpacity / fadeValue: style opacity times fade ramps along the curves", () => {
  const c = { id: "c", track: "x", start: 10, in: 0, out: 4, style: { opacity: 0.5 }, fadeIn: { length: 1 }, fadeOut: { length: 2, curve: "equal-power" } };
  close(R.clipOpacity(c, 10), 0);
  close(R.clipOpacity(c, 10.5), 0.25);
  close(R.clipOpacity(c, 11.5), 0.5);
  close(R.clipOpacity(c, 13), 0.5 * Math.sin(Math.PI / 4));
  close(R.fadeValue(0.5, "s-curve"), 0.5);
  close(R.fadeValue(2), 1);
  const ls = R.layersAt(project(), 2.5);
  close(ls.find((l) => l.clip.id === "t").opacity, 0.5);
  assert.equal(R.layersAt(project(), 2).find((l) => l.clip.id === "t"), undefined, "opacity 0 at the fade's start: no layer");
});

test("placement / letterbox / parseAspect: fit, cover, crop, scale, rotate, offsets", () => {
  const W = 1920, H = 1080;
  const contain = R.placement(undefined, 1080, 1920, W, H);
  close(contain.h, 1080); close(contain.w, 607.5); close(contain.cx, 960); close(contain.cy, 540);
  const cover = R.placement({ fit: "cover" }, 1080, 1920, W, H);
  close(cover.w, 1920); close(cover.h, 3413.333333, 1e-5);
  const crop = R.placement({ crop: { left: 0.25, right: 0.25 }, scale: 0.5, rotate: 90, x: 100, y: -50 }, 1920, 1080, W, H);
  assert.deepEqual([crop.sx, crop.sw, crop.sy, crop.sh], [480, 960, 0, 1080]);
  close(crop.h, 540); close(crop.w, 480); close(crop.rotate, Math.PI / 2); close(crop.cx, 1060); close(crop.cy, 490);
  const fill = R.placement({ fit: "fill" }, 10, 10, W, H);
  assert.deepEqual([fill.w, fill.h], [W, H]);
  assert.deepEqual(R.letterbox(1000, 1000, 16 / 9), { x: 0, y: 218.75, width: 1000, height: 562.5 });
  assert.deepEqual(R.letterbox(1000, 500, 1), { x: 250, y: 0, width: 500, height: 500 });
  close(R.parseAspect("9:16"), 0.5625); close(R.parseAspect("4/5"), 0.8); close(R.parseAspect(2), 2);
  assert.equal(R.parseAspect("wide"), undefined);
});

test("wrapText / layoutText: words, hard breaks, long words cut; align, anchor, box", () => {
  const m = (s) => s.length * 10;
  assert.deepEqual(R.wrapText("one two three four", 90, m), ["one two", "three", "four"]);
  assert.deepEqual(R.wrapText("a\n\nb", 90, m), ["a", "", "b"]);
  assert.deepEqual(R.wrapText("abcdefghijkl", 50, m), ["abcde", "fghij", "kl"]);
  const lay = R.layoutText("one two three", { size: 40, maxWidth: 0.05, align: "start", anchor: "bottom", background: "#000", padding: 10, x: 20 }, 1920, 1080, (s) => s.length * 10);
  assert.deepEqual(lay.lines.map((l) => l.text), ["one two", "three"]);
  close(lay.lineHeight, 50);
  assert.equal(lay.lines[0].x, lay.lines[1].x, "start-aligned lines share their left edge");
  close(lay.lines[0].x, 960 + 20 - 35);
  close(lay.lines[1].y, 1080 * 0.92 - 100 + 75);
  assert.deepEqual(lay.box, { x: 960 + 20 - 35 - 10, y: 1080 * 0.92 - 100 - 10, w: 90, h: 120, color: "#000", radius: 8 });
  assert.match(lay.font, /^700 40px /);
  const centred = R.layoutText("hi", { size: 20, shadow: true }, 200, 100, (s) => s.length * 10);
  close(centred.lines[0].x, 90); close(centred.lines[0].y, 50);
  assert.ok(centred.shadow && centred.box === null);
});

test("sources: sourceOf picks the kind; registerSource adds and removes; durations", () => {
  assert.equal(R.sourceOf({ source: { media: "m1" } }).kind, "media");
  assert.equal(R.sourceOf({ source: { sequence: "s1" } }).kind, "sequence");
  assert.equal(R.sourceOf({ source: { kind: "color", color: "red" } }).kind, "color");
  assert.equal(R.sourceOf({ src: "a.mp4" }).kind, "src");
  assert.equal(R.sourceOf({ text: "x" }), null);
  const off = R.registerSource("noise", { duration: (s) => s.len, frameAt: () => null });
  const p = { ...emptyProject(), media: [{ id: "m1", src: "x.mp4", kind: "video", duration: 7 }], sequences: [addClip(addTrack(emptyProject({ id: "n" }), { id: "v", kind: "video" }), { track: "v", start: 0, in: 0, out: 3, src: "q.mp4" })] };
  assert.equal(R.sourceDuration({ source: { kind: "noise", len: 4 } }, p), 4);
  assert.equal(R.sourceDuration({ source: { media: "m1" } }, p), 7);
  assert.equal(R.sourceDuration({ source: { sequence: "n" } }, p), 3);
  off();
  assert.equal(R.sourceKind("noise"), undefined);
  assert.ok(R.sourceKind("gradient") && R.sourceKind("color"));
});

test("renderer / export without a 2D canvas (jsdom): nothing throws, nothing is drawn; export needs an encoder or a recorder", async () => {
  const s = studio(project());
  const canvas = { width: 16, height: 9, getContext: () => null };
  const r = R.renderer(() => s.project(), { canvas });
  await r.drawAt(3);
  r.dispose();
  assert.equal(R.exportPath({}), null);
  await assert.rejects(() => R.exportVideo(project(), {}), /encoder/);
  const actx = new AbortController(); actx.abort();
  globalThis.VideoFrame = class {};
  try {
    assert.equal(R.exportPath({ encoder: () => ({}) }), "encoder");
    await assert.rejects(() => R.exportVideo(project(), { encoder: () => ({}), signal: actx.signal }), (e) => e.name === "AbortError");
  } finally { delete globalThis.VideoFrame; }
});

test("openInEditor: media in the bin, a clip at the playhead on the first track of its kind (made when missing), one undo step", async () => {
  if (typeof URL.createObjectURL !== "function") URL.createObjectURL = () => "blob:test";
  const s = studio(emptyProject());
  s.setPlayhead(2);
  await R.openInEditor(new Blob(["x"], { type: "video/mp4" }), { studio: s, duration: 6, name: "clip.mp4" });
  let p = s.project();
  assert.equal(p.media.length, 1);
  assert.equal(p.media[0].kind, "video");
  assert.equal(p.tracks.length, 1);
  assert.equal(p.tracks[0].kind, "video");
  assert.deepEqual([p.clips[0].start, p.clips[0].out, p.clips[0].source.media], [2, 6, p.media[0].id]);
  await R.openInEditor(new Blob(["y"], { type: "image/png" }), { studio: s, at: "end", meta: { kind: "photo", facing: "user" } });
  p = s.project();
  assert.equal(p.tracks.length, 1, "an image lands on the video track");
  assert.deepEqual(p.media[1].meta, { kind: "photo", facing: "user" });
  assert.equal(p.media[1].kind, "image");
  const photo = p.clips.find((c) => c.source.media === p.media[1].id);
  assert.deepEqual([photo.start, photo.out], [8, 3], "after the last clip, a 3 s still");
  await R.openInEditor(new Blob(["z"], { type: "audio/wav" }), { studio: s, duration: 1, meta: { duration: 9 } });
  assert.equal(s.project().tracks.filter((t) => t.kind === "audio").length, 1);
  await s.undo();
  assert.equal(s.project().tracks.length, 1, "the whole open is one undo step");
  assert.equal(R.mediaKindOf("", "a.mp3"), "audio");
  assert.equal(R.mediaKindOf("image/webp"), "image");
});
