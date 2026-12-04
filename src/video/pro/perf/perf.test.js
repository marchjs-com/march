import { test } from "node:test";
import assert from "node:assert/strict";
const A = await import("./autosave.ts");
const K = await import("./cache.ts");
const S = await import("./scale.ts");

// ── Autosave ──

const memStore = () => {
  const m = new Map();
  return {
    m,
    get: async (k) => (m.has(k) ? structuredClone(m.get(k)) : undefined),
    set: async (k, v) => void m.set(k, structuredClone(v)),
    del: async (k) => void m.delete(k),
    keys: async (p) => [...m.keys()].filter((k) => k.startsWith(p)),
  };
};
const fakeClock = () => {
  let t = 0, id = 0;
  const q = new Map();
  return {
    now: () => t,
    timers: { set: (fn, ms) => (q.set(++id, { fn, at: t + ms }), id), clear: (i) => q.delete(i) },
    async advance(ms) {
      const end = t + ms;
      for (;;) {
        const due = [...q.entries()].filter(([, x]) => x.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        t = due[1].at; q.delete(due[0]); due[1].fn();
        await new Promise((r) => setImmediate(r));
      }
      t = end;
      await new Promise((r) => setImmediate(r));
    },
  };
};

test("jsonDiff / applyPatch round-trip, unsafe keys skipped", () => {
  const a = { x: 1, arr: [1, 2, 3], o: { k: "v", gone: true }, deep: { a: { b: [{ id: 1 }] } } };
  const b = { x: 2, arr: [1, 5], o: { k: "v", add: [1] }, deep: { a: { b: [{ id: 1, n: 2 }, { id: 2 }] } } };
  const p = A.jsonDiff(a, b);
  assert.deepEqual(A.applyPatch(a, p), b);
  assert.deepEqual(a.arr, [1, 2, 3]); // input untouched
  assert.deepEqual(A.jsonDiff(b, b), []);
  assert.deepEqual(A.applyPatch({}, [{ p: ["__proto__", "polluted"], v: 1 }]), {});
  assert.equal({}.polluted, undefined);
});

test("autosave: debounce on idle, max interval cap, delta snapshots, retention", async () => {
  const st = memStore(), clk = fakeClock();
  let state = { name: "p", clips: Array.from({ length: 50 }, (_, i) => ({ id: "c" + i, start: i })) };
  const saved = [];
  const as = A.createAutosave({ storage: st, state: () => state, now: clk.now, timers: clk.timers, idleMs: 1000, maxIntervalMs: 5000, keep: 3, hourly: 0, fullEvery: 3, onSaved: (v) => saved.push(v) });
  await as.start();
  as.touch(); await clk.advance(500); as.touch(); await clk.advance(500);
  assert.equal(saved.length, 0); // still typing
  await clk.advance(600);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].at, 1500);
  // continuous edits: saved no later than 5 s after the first change
  for (let i = 0; i < 12; i++) { state = { ...state, name: "p" + i }; as.touch(); await clk.advance(500); }
  assert.equal(saved.length, 2);
  assert.equal(saved[1].at, 1600 + 5000); // first change of this burst at 1600
  // the last burst is flushed after idle; unchanged state is not saved again
  await clk.advance(2000);
  assert.equal(saved.length, 3);
  assert.equal((await as.save()).error, "unchanged");
  // kinds: full, delta, delta, full…
  for (let i = 0; i < 3; i++) { state = { ...state, name: "q" + i }; await as.save(); }
  const v = await as.versions();
  assert.deepEqual(saved.map((x) => x.kind), ["full", "delta", "delta", "full", "delta", "delta"]);
  assert.ok(saved[1].bytes < saved[0].bytes / 3); // a delta is much smaller than a full
  // keep 3 + the full the oldest kept delta needs
  assert.deepEqual(v.map((x) => x.n), [4, 5, 6]);
  assert.deepEqual(await as.load(6), state);
  assert.equal(await as.load(1), undefined);
  // named versions are kept forever
  state = { ...state, name: "named" };
  await as.save("Before colour");
  for (let i = 0; i < 5; i++) { state = { ...state, name: "r" + i }; await as.save(); }
  const v2 = await as.versions();
  assert.ok(v2.some((x) => x.name === "Before colour"));
  assert.equal((await as.load(v2.find((x) => x.name).n)).name, "named");
  for (const x of v2) if (x.kind === "delta") assert.ok(v2.some((y) => y.n === x.base));
});

test("autosave: crash recovery, clean exit, explicit save, size limit", async () => {
  const st = memStore(), clk = fakeClock();
  let state = { v: 1 };
  const mk = () => A.createAutosave({ storage: st, state: () => state, now: clk.now, timers: clk.timers, idleMs: 100, maxBytes: 1000 });
  let as = mk();
  await as.start();
  state = { v: 2 }; as.touch(); await clk.advance(200);
  state = { v: 3 }; as.touch(); await clk.advance(200);
  // crash: nothing is closed; a new page opens
  as = mk();
  const rec = await as.recover();
  assert.deepEqual(rec.state, { v: 3 });
  // explicit save → nothing newer to recover
  await as.markSaved();
  assert.equal(await as.recover(), null);
  await as.start();
  state = { v: 4 }; as.touch();
  await as.close(); // flushes the pending save, clears the flag
  assert.equal(await mk().recover(), null);
  assert.equal((await mk().versions()).at(-1).n, 3);
  // too large
  state = { big: "x".repeat(2000) };
  const errs = [];
  const big = A.createAutosave({ storage: st, state: () => state, now: clk.now, timers: clk.timers, maxBytes: 1000, onError: (e) => errs.push(e) });
  assert.equal((await big.save()).error, "too-large");
  assert.deepEqual(errs, ["too-large"]);
});

// ── Cache ──

test("range sets merge, subtract, intersect", () => {
  assert.deepEqual(K.normalize([[5, 7], [0, 2], [2, 3], [6, 9], [4, 4]]), [[0, 3], [5, 9]]);
  assert.deepEqual(K.removeRange([[0, 10]], 3, 5), [[0, 3], [5, 10]]);
  assert.deepEqual(K.intersectRanges([[0, 5], [8, 12]], [[3, 9]]), [[3, 5], [8, 9]]);
  assert.equal(K.hasFrame([[0, 3], [5, 9]], 4), false);
  assert.equal(K.hasFrame([[0, 3], [5, 9]], 8), true);
  assert.equal(K.coverage([[0, 3], [5, 9]], 2, 6), 2);
});

// march/studio model: the project is the main sequence, "inner" a nested sequence at 50 fps
const proj = () => ({
  version: 1, id: "main", name: "Main", fps: 25, width: 1920, height: 1080, markers: [], buses: [], master: {},
  media: [{ id: "m", src: "a.mp4", kind: "video", duration: 100 }, { id: "m2", src: "b.mp4", kind: "video", duration: 100 }],
  tracks: [{ id: "v1", kind: "video" }],
  clips: [
    { id: "a", track: "v1", source: { media: "m" }, start: 0, in: 0, out: 4 },
    { id: "b", track: "v1", source: { media: "m2" }, start: 4, in: 0, out: 4 },
    { id: "n", track: "v1", source: { sequence: "inner" }, start: 8, in: 2, out: 6 },
  ],
  sequences: [
    { version: 1, id: "inner", name: "Inner", fps: 50, width: 1920, height: 1080, markers: [], buses: [], master: {}, tracks: [{ id: "v1", kind: "video" }], clips: [
      { id: "i1", track: "v1", source: { media: "m" }, start: 0, in: 0, out: 3 },
      { id: "i2", track: "v1", source: { media: "m" }, start: 3, in: 0, out: 5 },
    ] },
  ],
});

test("invalidation: affected ranges from clip changes, effects, media and nested sequences", () => {
  const a = proj();
  // trim clip a's out from 4 to 3 → frames of old span [0,100) and new [0,75) → [0,100)
  let b = structuredClone(a); b.clips[0].out = 3;
  assert.deepEqual(K.affectedRanges(a, b, "main"), [[0, 100]]);
  // effect on clip b (4 s..8 s) → frames 100..200
  b = structuredClone(a); b.clips[1].effects = [{ id: "glow", params: {} }];
  assert.deepEqual(K.affectedRanges(a, b, "main"), [[100, 200]]);
  // relink media m2 → clip b
  b = structuredClone(a); b.media[1].src = "c.mp4";
  assert.deepEqual(K.affectedRanges(a, b, "main"), [[100, 200]]);
  // nested: inner clip i2 (inner 3..8 s) changes; the nest shows inner 2..6 s at parent 8..12 s
  // → inner 3..6 s → parent 9..12 s → frames 225..300
  b = structuredClone(a); b.sequences[0].clips[1].effects = [{ id: "blur", params: {} }];
  assert.deepEqual(K.affectedRanges(a, b, "inner"), [[150, 400]]);
  assert.deepEqual(K.affectedRanges(a, b, "main"), [[225, 300]]);
  // markers alone do not invalidate
  b = structuredClone(a); b.markers = [{ id: "x", time: 1 }];
  assert.deepEqual(K.affectedRanges(a, b, "main"), []);
});

test("preview cache bar: cached / stale / none segments, per-pixel buckets", () => {
  const c = K.createPreviewCache();
  c.rendered("main", 0, 300);
  assert.deepEqual(c.bar("main", 0, 400), [{ start: 0, end: 300, state: "cached" }, { start: 300, end: 400, state: "none" }]);
  const a = proj(), b = structuredClone(a);
  b.clips[1].effects = [{ id: "glow", params: {} }];
  c.invalidate({ before: a, after: b });
  assert.deepEqual(c.bar("main", 0, 400), [
    { start: 0, end: 100, state: "cached" }, { start: 100, end: 200, state: "stale" },
    { start: 200, end: 300, state: "cached" }, { start: 300, end: 400, state: "none" },
  ]);
  c.rendered("main", 150);
  assert.equal(c.isCached("main", 150), true);
  // 4 px for 400 frames → 100-frame buckets; the bucket with one stale frame is stale
  c.rendered("main", 100, 150);
  c.rendered("main", 151, 199);
  assert.deepEqual(c.bar("main", 0, 400, 4).map((s) => [s.start, s.end, s.state]), [[0, 100, "cached"], [100, 200, "stale"], [200, 300, "cached"], [300, 400, "none"]]);
  c.rendered("main", 199);
  assert.deepEqual(c.bar("main", 0, 400, 4).map((s) => [s.start, s.end, s.state]), [[0, 300, "cached"], [300, 400, "none"]]);
  // partly cached bucket shows none
  c.invalidate({ sequenceId: "main", ranges: [[0, 400]] });
  assert.deepEqual(c.bar("main", 0, 400).map((s) => s.state), ["stale", "none"]);
});

test("LRU frame cache: byte budget eviction closes frames", () => {
  const closed = [];
  const bmp = (n) => ({ width: 10, height: 10, close: () => closed.push(n) });
  const fc = K.createFrameCache(1200); // 3 frames of 400 bytes
  fc.set("s", 1, bmp(1)); fc.set("s", 2, bmp(2)); fc.set("s", 3, bmp(3));
  assert.equal(fc.bytes(), 1200);
  fc.get("s", 1);                 // 1 is now most recent
  fc.set("s", 4, bmp(4));         // evicts 2
  assert.deepEqual(closed, [2]);
  assert.equal(fc.has("s", 2), false);
  fc.set("s", 5, bmp(5), 800);    // evicts 3 then 1
  assert.deepEqual(closed, [2, 3, 1]);
  assert.equal(fc.bytes(), 1200);
  fc.set("s", 6, bmp(6), 5000);   // bigger than the budget: closed, not stored
  assert.deepEqual(closed, [2, 3, 1, 6]);
  fc.set("s", 4, bmp(44));        // replacing closes the old one
  assert.deepEqual(closed.at(-1), 4);
  assert.equal(fc.dropRange("s", 0, 10), 2);
  assert.equal(fc.size(), 0);
  assert.equal(fc.bytes(), 0);
});

test("render scheduler: ahead of the playhead first, idle-time, cancellable, progress", async () => {
  const c = K.createPreviewCache();
  c.rendered("s", 12, 13);
  const order = [], idles = [], prog = [];
  const sch = K.createRenderScheduler({
    render: async (seq, f) => { order.push(f); c.rendered(seq, f); },
    idle: (fn) => { idles.push(fn); return () => { const i = idles.indexOf(fn); if (i >= 0) idles.splice(i, 1); }; },
    isCached: c.isCached,
    onProgress: (p) => prog.push(p),
  });
  sch.request("s", 0, 20, 10);
  assert.deepEqual(sch.progress(), { done: 0, total: 19, running: true });
  let left = 3;
  const deadline = () => ({ timeRemaining: () => (left-- > 0 ? 10 : 0) });
  const runIdle = async (d) => { const fn = idles.shift(); fn(d); await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r)); };
  await runIdle(deadline());
  // ahead weighted 3:1 → 10, 11, (12 cached) 13, then 9
  assert.deepEqual(order, [10, 11, 13, 9]);
  sch.seek(2);
  await runIdle();
  assert.equal(order.at(-1), 2);
  sch.cancel();
  assert.equal(idles.length, 0);
  assert.equal(sch.progress().running, false);
  // run to completion
  sch.request("s", 0, 20, 0);
  while (idles.length) await runIdle();
  assert.equal(c.bar("s", 0, 20).length, 1);
  assert.equal(c.bar("s", 0, 20)[0].state, "cached");
  const last = prog.at(-1);
  assert.equal(last.running, false);
  assert.equal(last.done, last.total);
});

// ── Scale ──

test("interval tree queries match brute force on 10 000 random clips", () => {
  let seed = 42;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const items = Array.from({ length: 10_000 }, (_, i) => { const s = rnd() * 3600; return { id: i, s, e: s + rnd() * (rnd() < 0.05 ? 600 : 10) }; });
  const tree = S.intervalTree(items, (x) => x.s, (x) => x.e);
  assert.equal(tree.size, 10_000);
  for (let q = 0; q < 300; q++) {
    const from = rnd() * 3700 - 50, to = from + rnd() * (q % 10 ? 30 : 900);
    const got = tree.query(from, to).map((x) => x.id).sort((a, b) => a - b);
    const want = items.filter((x) => x.s < to && x.e > from).map((x) => x.id).sort((a, b) => a - b);
    assert.deepEqual(got, want);
  }
  const t = 1234.5;
  assert.deepEqual(tree.at(t).map((x) => x.id).sort((a, b) => a - b), items.filter((x) => x.s <= t && x.e > t).map((x) => x.id).sort((a, b) => a - b));
  assert.deepEqual(S.intervalTree([], (x) => x, (x) => x).query(0, 10), []);
  // query results come in start order
  const r = tree.query(100, 200);
  for (let i = 1; i < r.length; i++) assert.ok(r[i - 1].s <= r[i].s);
});

test("thumbnail LOD and viewport virtualization", () => {
  // 100 px/s, 160 px thumbs → need 1.6 s → step 2 s (0.125 × 2^4)
  const p = S.thumbnails(100, 160, 3, 11);
  assert.deepEqual([p.step, p.level, p.times], [2, 4, [2, 4, 6, 8, 10]]);
  assert.equal(S.thumbnails(10_000, 100, 0, 1).step, 0.125);
  const clips = [{ s: 0, e: 10 }, { s: 10, e: 10.001 }, { s: 50, e: 60 }, { s: 200, e: 210 }];
  const tree = S.intervalTree(clips, (x) => x.s, (x) => x.e);
  const v = { scrollPx: 500, widthPx: 1000, pxPerSecond: 10, overscanPx: 0 };
  assert.deepEqual(S.visibleWindow(v), { from: 50, to: 150 });
  const vis = S.visibleItems(tree, { ...v, scrollPx: 0 }, (x) => x.s, (x) => x.e);
  assert.deepEqual(vis.draw.map((d) => [d.x, d.w]), [[0, 100], [500, 100]]);
  assert.equal(vis.hidden, 1);
});

test("waveform peak pyramid", () => {
  const n = 1000;
  const samples = new Float32Array(n);
  for (let i = 0; i < n; i++) samples[i] = Math.sin(i / 10) * (i < 500 ? 0.5 : 1);
  samples[777] = -1.5;
  const p = S.peakPyramid(samples, 16);
  assert.equal(p.levels[0].length, Math.ceil(n / 16) * 2);
  assert.equal(p.levels.at(-1).length, 2);
  const top = p.levels.at(-1);
  assert.ok(Math.abs(top[0] - -1.5) < 1e-6);
  assert.ok(top[1] <= 1 && top[1] > 0.99);
  // every level matches brute force for its bucket size
  for (let k = 0; k < p.levels.length; k++) {
    const bs = 16 * 2 ** k, lv = p.levels[k];
    for (let b = 0; b < lv.length / 2; b++) {
      const seg = samples.subarray(b * bs, Math.min(n, (b + 1) * bs));
      assert.equal(lv[b * 2], Math.min(...seg));
      assert.equal(lv[b * 2 + 1], Math.max(...seg));
    }
  }
  assert.equal(S.peakLevel(p, 10), 0);
  assert.equal(S.peakLevel(p, 70), 2);
  const out = new Float32Array(8);
  const px = S.peaksFor(p, 0, 1000, 4, out);
  assert.equal(px, out);
  assert.ok(Math.abs(px[0] + 0.5) < 0.01 && Math.abs(px[1] - 0.5) < 0.01);
  assert.ok(Math.abs(px[6] - -1.5) < 1e-6);
  assert.deepEqual([...S.peakPyramid(new Float32Array(0)).levels[0]], [0, 0]);
});
