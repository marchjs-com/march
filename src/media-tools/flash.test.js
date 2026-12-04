import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testing/dom.ts";
installDom({ url: "http://localhost/" });
const { locale } = await import("../core/i18n.ts");
locale.set("en");
const F = await import("./flash.ts");

const W = 64, H = 48;
const img = (fn) => {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const [r, g, b] = fn(x, y); data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255; }
  return { data, width: W, height: H };
};
const solid = (r, g, b) => img(() => [r, g, b]);
const GREY = solid(90, 90, 90), BLACK = solid(0, 0, 0), WHITE = solid(255, 255, 255), RED = solid(255, 0, 0);
// a clip: `seconds` at 30 fps, frame(i) picks each picture
const clip = (seconds, frame) => Array.from({ length: Math.round(seconds * 30) }, (_, i) => frame(i));
const run = (frames) => { const m = F.flashMeter({ width: W, height: H }); let st; frames.forEach((f, i) => (st = m.push(f, (i * 1000) / 30))); return { m, st }; };

test("relative luminance: WCAG's black, white and pure red", () => {
  assert.equal(F.relativeLuminance(0, 0, 0), 0);
  assert.ok(Math.abs(F.relativeLuminance(255, 255, 255) - 1) < 1e-6);
  assert.ok(Math.abs(F.relativeLuminance(255, 0, 0) - 0.2126) < 1e-6);
});

test("full-screen black / white at 7.5 Hz is a danger; 1 flash per second is safe", () => {
  const fast = run(clip(2, (i) => (Math.floor(i / 2) % 2 ? WHITE : BLACK))).st;
  assert.equal(fast.level, "danger");
  assert.ok(fast.risky && fast.perSecond > 3, `perSecond ${fast.perSecond}`);
  assert.ok(fast.flashes >= 10);
  const slow = run(clip(3, (i) => (Math.floor(i / 15) % 2 ? WHITE : BLACK))).st;
  assert.equal(slow.level, "safe");
  assert.ok(slow.perSecond <= 1, `perSecond ${slow.perSecond}`);
});

test("a slow fade never flashes; a flash spread over two frames still counts", () => {
  const fade = run(clip(3, (i) => solid(i * 2.8, i * 2.8, i * 2.8))).st;
  assert.equal(fade.flashes, 0);
  assert.equal(fade.level, "safe");
  const MID = solid(140, 140, 140);
  // black → mid → white → mid → black …: 4 frames per cycle (7.5 flashes/s)
  const seq = [BLACK, MID, WHITE, MID];
  const soft = run(clip(2, (i) => seq[i % 4])).st;
  assert.equal(soft.level, "danger", `perSecond ${soft.perSecond}`);
});

test("a small flashing square is below the area threshold (no general flash) but fails 2.3.2 (caution)", () => {
  const on = img((x, y) => (x < 6 && y < 6 ? [255, 255, 255] : [0, 0, 0]));
  const st = run(clip(2, (i) => (Math.floor(i / 2) % 2 ? on : BLACK))).st;
  assert.equal(st.perSecond, 0);
  assert.ok(st.smallPerSecond > 3);
  assert.equal(st.level, "caution");
});

test("a flash in one corner field counts: the area is measured per 10° field, not per frame", () => {
  // a third of the frame across and down (one field) flashing; the rest stays black
  const on = img((x, y) => (x < W / 3 && y < H / 3 ? [255, 255, 255] : [0, 0, 0]));
  const m = F.flashMeter({ width: W, height: H });
  let area = 0, st;
  clip(2, (i) => (Math.floor(i / 2) % 2 ? on : BLACK)).forEach((f, i) => { st = m.push(f, (i * 1000) / 30); area = Math.max(area, st.area); });
  assert.equal(st.level, "danger");
  assert.ok(area > 0.9, `area ${area}`);
});

test("saturated red flashes are counted as red flashes", () => {
  const st = run(clip(2, (i) => (Math.floor(i / 3) % 2 ? RED : BLACK))).st;
  assert.ok(st.redPerSecond > 3, `red ${st.redPerSecond}`);
  assert.ok(st.redFlashes >= 5);
  assert.equal(st.level, "danger");
  const calm = run(clip(2, () => RED)).st;
  assert.equal(calm.redFlashes, 0);
});

test("high-contrast regular stripes are a pattern warning; noise is not", () => {
  const stripes = img((x) => (Math.floor(x / 3) % 2 ? [255, 255, 255] : [0, 0, 0]));
  const st = run([stripes, stripes, stripes]).st;
  assert.equal(st.pattern, true);
  assert.equal(st.level, "caution");
  let s = 5;
  const noise = img(() => { s = (s * 1103515245 + 12345) & 0x7fffffff; const v = s % 256; return [v, v, v]; });
  assert.equal(run([noise, noise]).st.pattern, false);
});

test("push checks the frame size; reset and a jump back start over", () => {
  const m = F.flashMeter({ width: W, height: H });
  assert.throws(() => m.push({ data: new Uint8ClampedArray(16), width: 2, height: 2 }, 0), RangeError);
  clip(1, (i) => (Math.floor(i / 2) % 2 ? WHITE : BLACK)).forEach((f, i) => m.push(f, (i * 1000) / 30));
  assert.ok(m.state.flashes > 0);
  m.reset();
  assert.equal(m.state.flashes, 0);
  m.push(GREY, 5000);
  m.push(GREY, 0);
  assert.equal(m.state.flashes, 0);
});

test("analyzeFlashes on frames: a 1-second strobe in a calm clip is one danger segment; safeAlternative slows it", async () => {
  const frames = clip(4, (i) => (i >= 45 && i < 75 ? (Math.floor(i / 2) % 2 ? WHITE : BLACK) : GREY));
  const seen = [];
  const rep = await F.analyzeFlashes(frames, { fps: 30, onProgress: (p) => seen.push(p) });
  assert.equal(rep.safe, false);
  assert.ok(rep.maxPerSecond > 3);
  assert.equal(seen.at(-1), 1);
  const danger = rep.segments.filter((s) => s.level === "danger");
  assert.equal(danger.length, 1);
  assert.equal(danger[0].kind, "general");
  assert.ok(danger[0].start >= 0.8 && danger[0].start < 2 && danger[0].end > 2 && danger[0].end < 3.6, JSON.stringify(danger[0]));
  assert.equal(rep.samples.length, 120);
  const alt = F.safeAlternative(rep);
  assert.ok(alt.playbackRate < 1 && alt.playbackRate * rep.maxPerSecond <= 3);
  assert.deepEqual(alt.hints.map((h) => h.id).slice(0, 2), ["slow-down", "reduce-contrast"]);
  assert.notEqual(alt.filter, "none");
  const calm = await F.analyzeFlashes(clip(2, () => GREY));
  assert.equal(calm.safe, true);
  assert.deepEqual(calm.segments, []);
  assert.deepEqual(F.safeAlternative(calm), { hints: [], playbackRate: 1, filter: "none" });
});

test("analyzeFlashes stops on abort", async () => {
  const aborter = new AbortController();
  aborter.abort();
  await assert.rejects(F.analyzeFlashes(clip(1, () => GREY), { signal: aborter.signal }));
});
