import { test } from "node:test";
import assert from "node:assert/strict";
const { vfxEffects, toVideoFilters, vfxEffectList } = await import("./vfx.ts");
await import("../vfx/filters/vhs.ts");

// a 2D target that records what is drawn on it
const target = () => {
  const calls = [];
  return { calls, canvas: {}, width: 64, height: 36, ctx: { clearRect: (...a) => calls.push(["clear", ...a]), drawImage: (...a) => calls.push(["draw", ...a]) } };
};

test("toVideoFilters: refs become a march/vfx chain; bypass is off, params copied", () => {
  const params = { tracking: 0.4 };
  const list = toVideoFilters([{ id: "vhs", params }, { id: "blur", bypass: true }]);
  assert.deepEqual(list, [{ type: "vhs", params: { tracking: 0.4 }, on: true }, { type: "blur", params: {}, on: false }]);
  assert.notEqual(list[0].params, params);
});

test("vfxEffects: nothing on, or no WebGL2: the frame is drawn as it is, replacing the target", () => {
  const run = vfxEffects();
  const frame = { width: 64, height: 36 };
  const a = target();
  run(frame, [{ id: "vhs", bypass: true }], a, 0);
  assert.deepEqual(a.calls, [["clear", 0, 0, 64, 36], ["draw", frame, 0, 0, 64, 36]]);
  // the test DOM has no WebGL2: the chain cannot run, the picture still shows
  const b = target();
  run(frame, [{ id: "vhs" }], b, 1.5);
  assert.deepEqual(b.calls.at(-1), ["draw", frame, 0, 0, 64, 36]);
  run.dispose();
});

test("vfxEffectList: the imported filters with their labels", () => {
  const vhs = vfxEffectList().find((e) => e.id === "vhs");
  assert.ok(vhs && vhs.label && vhs.kind);
});
