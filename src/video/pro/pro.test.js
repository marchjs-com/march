import { test } from "node:test";
import assert from "node:assert/strict";
const E = await import("./edit.ts");
const T = await import("./trim.ts");
const R = await import("./remap.ts");
const TC = await import("./timecode.ts");
const B = await import("./bins.ts");
const N = await import("./nest.ts");
const S = await import("./sync.ts");
const { endOf } = R;

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);
// one march/studio project: V1 and A1, two linked pairs
const seq = () => ({
  version: 1, id: "s", name: "Main", fps: 25, width: 1920, height: 1080, markers: [], buses: [], master: {},
  tracks: [{ id: "v1", kind: "video" }, { id: "a1", kind: "audio" }],
  clips: [
    { id: "a", track: "v1", source: { media: "m1" }, start: 0, in: 0, out: 4, link: "L1" },
    { id: "b", track: "v1", source: { media: "m2" }, start: 4, in: 10, out: 16, link: "L2" },
    { id: "aa", track: "a1", source: { media: "m1" }, start: 0, in: 0, out: 4, link: "L1" },
    { id: "ba", track: "a1", source: { media: "m2" }, start: 4, in: 10, out: 16, link: "L2" },
  ],
});
const clips = (s, t) => s.clips.filter((c) => c.track === t).sort((a, b) => a.start - b.start);
const src = { source: { media: "m3" }, in: 0, out: 20, audio: 1 };

test("three points: the fourth from three, fit to fill, backtiming", () => {
  assert.deepEqual(E.resolveMarks({ sourceIn: 2, sourceOut: 5, programIn: 10 }), { sourceIn: 2, sourceOut: 5, programIn: 10, programOut: 13, speed: 1 });
  assert.deepEqual(E.resolveMarks({ sourceIn: 2, sourceOut: 5, programOut: 10 }), { sourceIn: 2, sourceOut: 5, programIn: 7, programOut: 10, speed: 1 });
  assert.deepEqual(E.resolveMarks({ sourceIn: 2, programIn: 1, programOut: 4 }), { sourceIn: 2, sourceOut: 5, programIn: 1, programOut: 4, speed: 1 });
  assert.equal(E.resolveMarks({ sourceIn: 0, sourceOut: 6, programIn: 0, programOut: 3 }, true).speed, 2);
  assert.equal(E.resolveMarks({ sourceIn: 3, playhead: 7, sourceDuration: 10 }).programIn, 7);
});

test("insert ripples every sync-locked track; overwrite replaces; lift leaves a gap; extract closes it", () => {
  const ins = E.insertEdit(seq(), src, { sourceIn: 0, sourceOut: 2, programIn: 2 });
  const v = clips(ins.project, "v1");
  assert.deepEqual(v.map((c) => [c.start, c.in, c.out]), [[0, 0, 2], [2, 0, 2], [4, 2, 4], [6, 10, 16]]);
  const a = clips(ins.project, "a1");
  assert.equal(a.length, 4, "audio split and placed too");
  assert.equal(v[2].link, a[2].link, "right halves of a linked pair stay linked");
  assert.notEqual(v[2].link, "L1");
  assert.equal(ins.added.length, 2);

  const ow = E.overwriteEdit(seq(), src, { sourceIn: 0, sourceOut: 2, programIn: 3 });
  assert.deepEqual(clips(ow.project, "v1").map((c) => [c.start, c.in, c.out]), [[0, 0, 3], [3, 0, 2], [5, 11, 16]]);

  const ftf = E.fitToFill(seq(), src, { sourceIn: 0, sourceOut: 4, programIn: 0, programOut: 2 });
  assert.equal(clips(ftf.project, "v1")[0].speed, 2);
  near(endOf(clips(ftf.project, "v1")[0]), 2);

  const lifted = E.lift(seq(), 1, 5);
  assert.deepEqual(clips(lifted, "v1").map((c) => [c.start, endOf(c)]), [[0, 1], [5, 10]]);
  const ex = E.extract(seq(), 1, 5);
  assert.deepEqual(clips(ex, "v1").map((c) => [c.start, endOf(c)]), [[0, 1], [1, 6]]);
  assert.deepEqual(clips(ex, "a1").map((c) => [c.start, endOf(c)]), [[0, 1], [1, 6]]);

  const rep = E.replaceEdit(seq(), src, 5, 8);
  const b = clips(rep.project, "v1")[1];
  assert.deepEqual([b.start, b.in, b.out], [4, 7, 13], "source playhead 8 lands on program 5; length kept");
});

test("trims: ripple with links, roll, slip, slide, asymmetric, J and L cuts", () => {
  const len = () => 100;
  const r = T.rippleTrim(seq(), { track: "v1", clip: "a", side: "out" }, -1, { sourceLength: len });
  assert.deepEqual(clips(r, "v1").map((c) => [c.start, endOf(c)]), [[0, 3], [3, 9]]);
  assert.deepEqual(clips(r, "a1").map((c) => [c.start, endOf(c)]), [[0, 3], [3, 9]], "linked audio and sync lock");
  const rin = T.rippleTrim(seq(), { track: "v1", clip: "b", side: "in" }, 2, { sourceLength: len });
  assert.deepEqual(clips(rin, "v1").map((c) => [c.start, c.in, endOf(c)]), [[0, 0, 4], [4, 12, 8]]);
  const ro = T.rollEdit(seq(), "v1", "a", "b", 1, { sourceLength: len });
  assert.deepEqual(clips(ro, "v1").map((c) => [c.start, c.in, c.out]), [[0, 0, 5], [5, 11, 16]]);
  const clamped = T.rollEdit(seq(), "v1", "a", "b", -10, { sourceLength: len });
  near(clips(clamped, "v1")[0].out, 0.04, 1e-9);
  const sl = T.slipClip(seq(), "v1", "b", -3, { sourceLength: len });
  assert.deepEqual(clips(sl, "v1")[1].in, 7);
  assert.deepEqual(clips(sl, "a1")[1].in, 7, "linked audio slips too");
  const sd = T.slideClip(seq(), "v1", "b", -1, { sourceLength: len });
  assert.deepEqual(clips(sd, "v1").map((c) => [c.start, endOf(c)]), [[0, 3], [3, 9]]);
  const asym = T.trimMany(seq(), [{ track: "v1", clip: "a", side: "out" }, { track: "a1", clip: "ba", side: "in" }], 1, { sourceLength: len });
  assert.deepEqual(clips(asym, "v1").map((c) => c.start), [0, 5]);
  assert.deepEqual(clips(asym, "a1").map((c) => [c.start, endOf(c)]), [[0, 4], [4, 9]]);
  const jcut = T.splitEdit(seq(), 4, "a1", -1, { sourceLength: len });
  assert.deepEqual(clips(jcut, "a1").map((c) => [c.start, endOf(c)]), [[0, 3], [3, 10]]);
  assert.deepEqual(clips(jcut, "v1").map((c) => c.start), [0, 4], "picture stays");
  assert.deepEqual(T.nearestEditPoints(seq(), 4.1, ["v1"], 0.2), [{ track: "v1", clip: "b", side: "in" }]);
});

test("time remap: speed, reverse, freeze, ramps, split, frame blend", () => {
  const c = { id: "c", track: "v1", source: { media: "m" }, start: 10, in: 0, out: 4 };
  near(R.clipSourceAt(R.setSpeed(c, 0.5), 12), 1);
  near(R.clipSourceAt(R.reverse(c), 10), 4);
  near(R.clipSourceAt(R.reverse(c), 13), 1);
  const rev = R.reverse(c);
  assert.equal(rev.timeMap, "remap", "reverse is a falling curve the core maps through registerTimeMap");
  assert.ok(rev.speed > 0, "the core's speed stays positive");
  near(R.lengthOf(rev), 4);
  const back = R.setSpeed(rev, 1);
  assert.equal(back.timeMap, undefined);
  assert.equal(R.remapOf(back), undefined);
  const f = R.freezeFrame(c, 11, 2);
  near(R.lengthOf(f), 6);
  near(R.clipSourceAt(f, 12.5), 1);
  near(R.clipSourceAt(f, 14), 2);
  near(endOf(f), 16, 1e-4);
  const ramp = R.speedRamp(c, 11, 12, 0.25, "linear");
  near(R.lengthOf(ramp), 7);
  near(R.speedAt(R.remapOf(ramp), 2), 0.25, 1e-3);
  const smooth = R.speedRamp(c, 11, 12, 0.25);
  let last = -1;
  for (let t = 0; t <= 7; t += 0.05) { const s = R.sourceAt(R.remapOf(smooth), t); assert.ok(s >= last - 1e-9, "monotone"); last = s; }
  const [l, r] = R.splitRemap(ramp, 13);
  near(R.lengthOf(l) + R.lengthOf(r), 7);
  near(R.clipSourceAt(r, 13), R.clipSourceAt(ramp, 13));
  assert.deepEqual(R.framesFor(1.5 / 25, 25, "blend"), [{ frame: 1, weight: 0.5 }, { frame: 2, weight: 0.5 }]);
  assert.deepEqual(R.framesFor(1.4 / 25, 25, "nearest"), [{ frame: 1, weight: 1 }]);
  assert.equal(R.conformFrames(R.setSpeed(c, 0.5), 25, 25).length, 200);
});

test("timecode: drop frame, go to, J-K-L, shuttle", () => {
  assert.equal(TC.framesToTimecode(1800, 29.97), "00:01:00;02");
  assert.equal(TC.timecodeToFrames("00:01:00;02", 29.97), 1800);
  for (const f of [0, 1799, 1800, 17982, 107892, 123456]) assert.equal(TC.timecodeToFrames(TC.framesToTimecode(f, 29.97), 29.97), f);
  assert.equal(TC.framesToTimecode(90061, 25), "01:00:02:11");
  assert.equal(TC.parseGoTo("1234", 25), 12 * 25 + 34);
  assert.equal(TC.parseGoTo("+10", 25, 100), 110);
  assert.equal(TC.parseGoTo("-1:00", 25, 100), 75);
  assert.equal(TC.parseGoTo("2s", 25), 50);
  assert.equal(TC.parseGoTo("abc", 25), undefined);
  let s = { rate: 0, k: false };
  s = TC.jkl(s, "l", true); assert.equal(s.rate, 1);
  s = TC.jkl(s, "l", true); assert.equal(s.rate, 2);
  s = TC.jkl(s, "j", true); assert.equal(s.rate, -1);
  s = TC.jkl(s, "k", true); assert.equal(s.rate, 0);
  s = TC.jkl(s, "l", true); assert.equal(s.rate, 0.25, "K held + L: slow");
  s = TC.jkl(s, "l", false); assert.equal(s.rate, 0);
  assert.equal(TC.shuttleRate(0.02), 0);
  assert.equal(TC.shuttleRate(1), 16);
  assert.ok(TC.shuttleRate(-0.5) < 0);
  assert.equal(TC.jogFrames(180, 30), 15);
});

test("bins: folders, labels, subclips, search with a typo, smart collections", () => {
  const p = { ...seq(), media: [{ id: "m1", src: "a.mp4", kind: "video", duration: 30, name: "Interview Ayşe" }, { id: "m2", src: "b.mp4", kind: "video", duration: 5, name: "Drone sunset" }] };
  let s = B.binsOf(p);
  const { state, id } = B.addBin(s, "B-roll");
  s = B.moveItems(state, ["m2"], id);
  assert.deepEqual(B.childBins(s, "root").map((b) => b.name), ["B-roll"]);
  assert.deepEqual(s.bins.find((b) => b.id === "root").items, ["m1"]);
  s = B.updateItems(s, ["m1"], { label: "cat-2", tags: ["interview"], meta: { camera: "A" } });
  const sub = B.addSubclip(s, "m1", 3, 8, "Best answer");
  s = sub.state;
  assert.deepEqual(B.search(s, "intervew", p.media).map((i) => i.id), ["m1"], "one typo");
  assert.deepEqual(B.search(s, "best", p.media).map((i) => i.id), [sub.id]);
  const smart = { id: "x", name: "Long A-cam", match: "all", rules: [{ field: "meta.camera", op: "is", value: "a" }, { field: "duration", op: ">", value: 10 }] };
  assert.deepEqual(B.collect(s, smart, p.media).map((i) => i.id), ["m1"]);
  assert.equal(B.binPath(s, id).map((b) => b.name).join("/"), "Project/B-roll");
  s = B.removeBin(s, id);
  assert.ok(s.bins.find((b) => b.id === "root").items.includes("m2"), "items go back to the parent");
});

test("nest and expand round-trip; compound clips go away on expand; loops refused", () => {
  const p = seq();
  const n = N.nest(p, ["b", "ba"], { compound: true, name: "Scene 2" });
  const parent = n.project;
  assert.deepEqual(clips(parent, "v1").map((c) => [c.start, endOf(c), "sequence" in c.source]), [[0, 4, false], [4, 10, true]]);
  assert.equal(clips(parent, "a1").length, 1);
  assert.equal(N.nestedLength(n.project, n.sequence), 6);
  assert.ok(N.wouldLoop(n.project, n.sequence, "s"));
  const back = N.expand(n.project, n.clip);
  const s2 = back;
  assert.deepEqual(clips(s2, "v1").map((c) => [c.start, c.in, c.out]), [[0, 0, 4], [4, 10, 16]]);
  assert.deepEqual(clips(s2, "a1").map((c) => [c.start, c.in, c.out]), [[0, 0, 4], [4, 10, 16]]);
  assert.equal(back.sequences.length, 0, "compound child removed");
});

test("sync by sound and auto ducking", () => {
  const rate = 100, a = new Float32Array(1000), b = new Float32Array(800);
  for (let i = 0; i < 1000; i++) a[i] = Math.abs(Math.sin(i * 0.37) * Math.sin(i * 0.011)) + (i % 97 === 0 ? 1 : 0);
  for (let i = 0; i < 800; i++) b[i] = a[i + 150];
  const r = S.syncOffset(a, b, rate, 5);
  near(r.offset, 1.5, 1e-9);
  assert.ok(r.confidence > 0.9);
  const env = new Float32Array(500);
  for (let i = 100; i < 200; i++) env[i] = 0.2;
  for (let i = 220; i < 300; i++) env[i] = 0.2;
  const regions = S.speechRegions(env, rate);
  assert.deepEqual(regions, [{ start: 1, end: 3 }]);
  const keys = S.duckKeys(regions, { depth: -20, attack: 0.5, release: 0.5 });
  assert.deepEqual(keys.map((k) => [k.at, k.db]), [[0.5, 0], [1, -20], [3, -20], [3.5, 0]]);
  near(S.gainAt(keys, 2), 0.1);
  assert.equal(S.gainAt(keys, 4), 1);
});

test("keymap: no default conflicts, rebinding takes a key away, scoped match, key events", async () => {
  const K = await import("./keymap.ts");
  const map = K.effective();
  assert.deepEqual(K.conflicts(map), []);
  const ids = new Set(map.map((c) => c.id));
  assert.equal(ids.size, map.length, "unique ids");
  let o = K.rebind({}, "edit.insert", "Shift+I");
  assert.deepEqual(K.effective(o).find((c) => c.id === "edit.insert").keys, ["shift+i"]);
  assert.deepEqual(K.effective(o).find((c) => c.id === "go.in").keys, [], "taken from go.in");
  assert.deepEqual(K.conflicts(K.effective(o)), []);
  o = K.resetKeys(o, "go.in");
  assert.equal(K.conflicts(K.effective(o)).length, 1);
  assert.equal(K.match(map, "[", "trim").id, "trim.sideA");
  assert.equal(K.match(map, "[", "audio").id, "audio.gainDown");
  assert.equal(K.match(map, "[", "global"), undefined);
  assert.equal(K.match(map, "space", "timeline").id, "play.toggle");
  assert.equal(K.comboOf({ key: "K", ctrlKey: true, shiftKey: true }), "mod+shift+k");
  assert.equal(K.comboOf({ key: "k", metaKey: true }, true), "mod+k");
  assert.equal(K.comboOf({ key: "+", shiftKey: true }), "+");
  assert.equal(K.comboOf({ key: " " }), "space");
  assert.ok(K.sheet(map).some((g) => g.group === "Trim"));
});

test("edits run as studio operations: undo and redo go through the core's history", async () => {
  const { studio } = await import("../../studio/core.ts");
  const st = studio(seq(), { ops: { ...E.EDIT_OPS, ...T.TRIM_OPS } });
  st.do("insertEdit", src, { sourceIn: 0, sourceOut: 2, programIn: 2 });
  assert.equal(st.project().clips.length, 8);
  st.do("rippleTrim", { track: "v1", clip: "a", side: "out" }, -1, { sourceLength: () => 100 });
  assert.equal(clips(st.project(), "v1")[0].out, 1);
  await st.undo();
  await st.undo();
  assert.deepEqual(st.project().clips.map((c) => c.id).sort(), ["a", "aa", "b", "ba"]);
});

test("remapped clips split, trim and slip along their curve", () => {
  const c = R.speedRamp({ id: "c", track: "v1", source: { media: "m" }, start: 0, in: 0, out: 4 }, 1, 2, 0.5, "linear");
  const p = { ...seq(), clips: [c] };
  const cut = E.splitAt(p, 1.5);
  assert.equal(cut.clips.length, 2);
  near(cut.clips.reduce((n, x) => n + R.lengthOf(x), 0), R.lengthOf(c));
  const tr = T.rippleTrim(p, { track: "v1", clip: "c", side: "out" }, -1);
  near(R.lengthOf(tr.clips[0]), R.lengthOf(c) - 1);
  near(R.clipSourceAt(tr.clips[0], 0.5), R.clipSourceAt(c, 0.5));
  const sl = T.slipClip(p, "v1", "c", 1);
  near(R.clipSourceAt(sl.clips[0], 0.5), R.clipSourceAt(c, 0.5) + c.speed, 1e-9);
});
