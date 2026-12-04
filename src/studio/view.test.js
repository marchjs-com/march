import { test } from "node:test";
import assert from "node:assert/strict";
const V = await import("./view.ts");

test("view: time and pixels, zoom around a point, zoom to fit", () => {
  assert.equal(V.timeToPx(2.5, 100), 250);
  assert.equal(V.pxToTime(250, 100), 2.5);
  assert.equal(V.pxToTime(10, 0), 0);
  assert.equal(V.clampZoom(1), 2);
  assert.equal(V.clampZoom(1e6, 2, 500), 500);
  // the time under the anchor (scroll 100 + anchor 200 = 300 px = 3 s at 100 px/s) stays under it at 200 px/s
  const s = V.zoomAround(100, 200, 100, 200);
  assert.equal(V.pxToTime(s + 200, 200), 3);
  assert.equal(V.zoomAround(100, 50, 0, 10), 0, "never scrolls before the start");
  assert.equal(V.fitZoom(10, 1024, { pad: 24 }), 100);
  assert.equal(V.fitZoom(0, 524, { pad: 24 }), 50, "an empty project shows 10 s");
});

test("view: visible range in pages, culling, rows, ruler steps, grid, follow, labels", () => {
  assert.deepEqual(V.visibleRange(0, 1000, 100), [0, 20]);
  assert.deepEqual(V.visibleRange(2500, 1000, 100), [10, 40], "page 2 with one page each side");
  assert.deepEqual(V.visibleRange(2999, 1000, 100), V.visibleRange(2000, 1000, 100), "same page: same range (no re-render)");
  const clips = [{ id: "a", start: 0, in: 0, out: 2 }, { id: "b", start: 5, in: 0, out: 2 }, { id: "c", start: 30, in: 0, out: 1 }];
  assert.deepEqual(V.clipsInRange(clips, 1, 6).map((c) => c.id), ["a", "b"]);
  assert.deepEqual(V.clipsInRange(clips, 2, 5).map((c) => c.id), [], "touching ends are outside");
  const { rows, total } = V.trackLayout([{ id: "v" }, { id: "a", height: 80 }, { id: "t" }], 50);
  assert.deepEqual(rows.map((r) => [r.top, r.height]), [[0, 50], [50, 80], [130, 50]]);
  assert.equal(total, 180);
  assert.deepEqual([V.rowAt(rows, -5), V.rowAt(rows, 60), V.rowAt(rows, 500), V.rowAt([], 0)], [0, 1, 2, -1]);
  assert.deepEqual(V.rulerSteps(100), { major: 1, minor: 0.2 });
  assert.equal(V.rulerSteps(10).major, 10);
  assert.equal(V.gridStep(1000, 25), 0.04, "one frame when frames are wide");
  assert.equal(V.gridStep(10, 30), 2);
  assert.equal(V.followScroll(500, 0, 1000), null);
  assert.equal(V.followScroll(990, 0, 1000), 942, "a page turn near the end");
  assert.equal(V.followScroll(100, 400, 1000), 52, "behind the view: jumps back");
  assert.equal(V.rulerLabel(65), "1:05");
  assert.equal(V.rulerLabel(3725), "1:02:05");
  assert.equal(V.rulerLabel(5.4, 30, true), "0:05.12");
});
