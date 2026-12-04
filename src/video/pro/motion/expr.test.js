import { test } from "node:test";
import assert from "node:assert/strict";
const X = await import("./expr.ts");

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);
const ctx = (over = {}) => ({ time: 1, value: 10, index: 1, fps: 25, ...over });
const run = (src, c = ctx(), opts) => {
  const r = X.compile(src, opts);
  assert.ok(r.ok, r.ok ? "" : `${r.error.message} @${r.error.at}`);
  return r.fn(c);
};
const rejects = (src, re) => {
  const r = X.compile(src);
  assert.equal(r.ok, false, `should reject: ${src.slice(0, 60)}`);
  if (re) assert.match(r.error.message, re);
  return r.error;
};
const runtimeError = (src, c = ctx()) => {
  const errs = [];
  const out = run(src, { ...c, onError: (e) => errs.push(e) });
  assert.equal(errs.length, 1, `expected one runtime error for ${src}`);
  assert.deepEqual(out, c.value, "a runtime error returns the input value");
  return errs[0];
};

test("literals, arithmetic, precedence, strings", () => {
  assert.equal(run("1 + 2 * 3"), 7);
  assert.equal(run("(1 + 2) * 3"), 9);
  assert.equal(run("-2 * -3 + 10 % 4"), 8);
  assert.equal(run("1.5e2 + .5"), 150.5);
  assert.equal(run("'a' + 1 + \"b\""), "a1b");
  assert.equal(run("'x\\'y'"), "x'y");
  assert.equal(run("true && 3"), 3);
  assert.equal(run("0 || 'z'"), "z");
  assert.equal(run("!0"), true);
  assert.equal(run("1 < 2 && 'a' < 'b' && 2 >= 2 && 3 != 4 && 3 === 3"), true);
  assert.equal(run("// comment\n/* block */ 4"), 4);
});

test("vectors: element-wise with scalars and vectors, index, equality", () => {
  assert.deepEqual(run("[1, 2] + [10, 20, 30]"), [11, 22, 30]);
  assert.deepEqual(run("[1, 2] * 3"), [3, 6]);
  assert.deepEqual(run("10 - [1, 2]"), [9, 8]);
  assert.deepEqual(run("[4, 9] / [2, 3]"), [2, 3]);
  assert.deepEqual(run("-[1, -2]"), [-1, 2]);
  assert.equal(run("[1, 2][1]"), 2);
  assert.equal(run("[1, 2] == [1, 2]"), true);
  assert.deepEqual(run("value + [0, 10]", ctx({ value: [100, 200] })), [100, 210]);
  assert.equal(run("value[1]", ctx({ value: [5, 6] })), 6);
});

test("let, blocks, ternary, if/else expressions", () => {
  assert.equal(run("let a = 2; let b = a * 3; a + b"), 8);
  assert.equal(run("const a = 2\nvar b = 5\na * b"), 10);
  assert.equal(run("time > 0.5 ? 'late' : 'early'"), "late");
  assert.equal(run("if (time < 0.5) 1 else if (time < 2) 2 else 3"), 2);
  assert.equal(run("if (value > 5) { let d = value - 5; d * 2 } else { 0 }"), 10);
  assert.equal(run("let x = 1; let x = x + 1; x"), 2, "shadowing is allowed");
});

test("context: time, value, index, fps, frame, thisLayer, thisComp", () => {
  const c = ctx({
    time: 2, fps: 25,
    thisLayer: { name: "Me", position: [10, 20], transform: { rotation: { value: 45 } }, double: (x) => x * 2 },
    thisComp: {
      width: 1920, height: 1080, duration: 10,
      layer: (n) => (n === "Logo" || n === 1 ? { transform: { rotation: 30, position: [5, 6] } } : undefined),
    },
  });
  assert.equal(run("frame", c), 50);
  assert.equal(run("thisLayer.name", c), "Me");
  assert.deepEqual(run("thisLayer.position * 2", c), [20, 40]);
  assert.equal(run("thisLayer.transform.rotation", c), 45, "{ value } props are unwrapped");
  assert.equal(run("thisLayer.double(21)", c), 42);
  assert.equal(run('thisComp.layer("Logo").transform.rotation + thisComp.layer(1).transform.rotation', c), 60);
  assert.equal(run("thisComp.width / thisComp.height", c), 1920 / 1080);
  assert.equal(run("thisComp.frameDuration", c), 0.04);
  assert.equal(run('let L = thisComp.layer("Logo"); L.transform.position[0]', c), 5);
  runtimeError('thisComp.layer("Nope").transform', c);
  runtimeError("thisLayer.missing", c);
  runtimeError("thisLayer.toString", c);
  runtimeError("thisLayer.hasOwnProperty", c);
});

test("math builtins, Math.*, clamp, interpolation", () => {
  near(run("sin(PI / 2) + Math.cos(0) + Math.PI - PI"), 2);
  assert.equal(run("max(1, 5, 3) + min([4, 2, 8])"), 7);
  assert.deepEqual(run("floor([1.7, -1.2])"), [1, -2]);
  assert.equal(run("clamp(15, 0, 10)"), 10);
  assert.deepEqual(run("clamp([-1, 5, 20], 0, 10)"), [0, 5, 10]);
  near(run("atan2(1, 1)"), Math.PI / 4);
  assert.equal(run("pow(2, 10)"), 1024);
  assert.equal(run("linear(0.5, 0, 1, 0, 100)"), 50);
  assert.equal(run("linear(5, 0, 1, 0, 100)"), 100, "clamped");
  assert.deepEqual(run("linear(0.25, [0, 0], [100, 40])"), [25, 10]);
  assert.equal(run("ease(0.5, 0, 1, 0, 100)"), 50);
  near(run("ease(0.25, 0, 1, 0, 1)"), 0.15625);
  assert.ok(run("easeIn(0.25, 0, 1, 0, 1)") < 0.25 && run("easeOut(0.25, 0, 1, 0, 1)") > 0.25);
  near(run("degreesToRadians(180)"), Math.PI);
  near(run("radiansToDegrees(PI / 2)"), 90);
  assert.equal(run("length([3, 4])"), 5);
  assert.equal(run("length([1, 1], [4, 5])"), 5);
  assert.deepEqual(run("normalize([0, 5])"), [0, 1]);
  const la = run("lookAt([0, 0, 0], [0, 0, 10])");
  assert.deepEqual(la, [0, 0, 0]);
  assert.deepEqual(run("lookAt([0, 0, 0], [10, 0, 0])").map((x) => Math.round(x)), [0, 90, 0]);
  assert.deepEqual(run("lookAt([0, 0, 0], [0, 10, 0])").map((x) => Math.round(x)), [-90, 0, 0]);
  assert.deepEqual(run("rgb(255, 0, 51)"), [1, 0, 0.2, 1]);
  assert.deepEqual(run("hsl(120, 1, 0.5)").map((x) => Math.round(x * 1000) / 1000), [0, 1, 0, 1]);
  assert.deepEqual(run("rgbToHsl([1, 0, 0, 1])"), [0, 1, 0.5, 1]);
  assert.equal(run("fixed(3.14159, 2)"), "3.14");
});

test("range / map / filter / reduce / sum with lambdas", () => {
  assert.deepEqual(run("range(4)"), [0, 1, 2, 3]);
  assert.deepEqual(run("map(range(4), i => i * i)"), [0, 1, 4, 9]);
  assert.deepEqual(run("map([5, 6], (x, i) => x + i)"), [5, 7]);
  assert.deepEqual(run("filter(range(6), x => x % 2 == 0)"), [0, 2, 4]);
  assert.equal(run("reduce([1, 2, 3], (acc, x) => acc + x, 10)"), 16);
  assert.equal(run("sum(range(101))"), 5050);
  assert.equal(run("let k = 3; sum(map(range(3), x => { let y = x * k; y }))"), 9, "closures see outer lets");
  runtimeError("range(1001)");
  runtimeError("range(-1)");
});

test("wiggle, random, noise are deterministic and bounded", () => {
  const w = (t, index, value = [100, 100]) => run("wiggle(2, 30)", ctx({ time: t, index, value }));
  assert.deepEqual(w(1.3, 4), w(1.3, 4), "same time and layer → same value");
  assert.notDeepEqual(w(1.3, 4), w(1.3, 5), "layer index seeds the noise");
  assert.notDeepEqual(w(1.3, 4), w(1.7, 4), "it moves over time");
  const a = w(1.3, 4);
  assert.notEqual(a[0], a[1], "each dimension has its own noise");
  for (let t = 0; t < 5; t += 0.137) {
    for (const v of w(t, 2)) assert.ok(Math.abs(v - 100) <= 30 + 1e-9);
    const o = run("wiggle(3, 10, 3, 0.5)", ctx({ time: t, value: 0 }));
    assert.ok(Math.abs(o) <= 10 * 1.75 + 1e-9);
  }
  // Continuity: small time steps → small changes.
  const d = Math.abs(run("wiggle(1, 50)", ctx({ time: 1, value: 0 })) - run("wiggle(1, 50)", ctx({ time: 1.001, value: 0 })));
  assert.ok(d < 1, `continuous (${d})`);
  assert.equal(run("wiggle(2, 5, 1, 0.5, 0)", ctx({ time: 9 })), run("wiggle(2, 5, 1, 0.5, 0)", ctx({ time: 3 })), "explicit t");
  const r1 = run("random()", ctx({ time: 1 })), r2 = run("random()", ctx({ time: 1 }));
  assert.equal(r1, r2);
  assert.ok(r1 >= 0 && r1 < 1);
  assert.notEqual(run("random()", ctx({ time: 1 })), run("random()", ctx({ time: 1.04 })), "changes per frame");
  assert.equal(run("random(7)", ctx({ time: 1 })), run("random(7)", ctx({ time: 3 })), "a seed fixes it");
  const n = run("noise(time)", ctx({ time: 0.3 }));
  assert.ok(n >= -1 && n <= 1);
  assert.equal(n, run("noise(0.3)"));
});

test("hooks: valueAtTime, loopOut, loopIn", () => {
  const calls = [];
  const c = ctx({ valueAtTime: (t) => t * 100, loop: (kind, type, n) => { calls.push([kind, type, n]); return 7; } });
  assert.equal(run("valueAtTime(time - 0.5)", c), 50);
  assert.equal(run('loopOut("pingpong", 2)', c), 7);
  assert.equal(run("loopIn()", c), 7);
  assert.deepEqual(calls, [["out", "pingpong", 2], ["in", "cycle", 0]]);
  assert.equal(run("loopOut()", ctx()), 10, "no hook → value");
  runtimeError('loopOut("sideways")', c);
});

test("runtime errors return the input value and report through onError", () => {
  const e = runtimeError("value + true");
  assert.match(e.message, /boolean/);
  runtimeError("[1, 2][5]");
  runtimeError("nothing + 1");
  runtimeError("1 / 0");
  runtimeError("sin");
  runtimeError("thisComp", ctx());
  runtimeError("[1, 'a']");
  runtimeError("valueAtTime(0)", ctx({ valueAtTime: () => { throw new Error("boom"); } }));
  const errs = [];
  const r = X.compile("nope", { onError: (x) => errs.push(x) });
  assert.equal(r.fn(ctx({ value: [1, 2] })).join(), "1,2");
  assert.equal(errs[0].at, 0);
});

test("parse errors carry a position", () => {
  const e = rejects("1 +", /end/);
  assert.equal(e.at, 3);
  assert.equal(rejects("let = 3").at, 4);
  rejects("if (1) 2", /else/);
  rejects("'abc", /unterminated/);
  rejects("1 @ 2", /unexpected character/);
  rejects("let a = 1", /no result/);
  rejects("x => x", /./);
  rejects("{ a: 1 }");
  rejects("a = 1");
});

test("security: forbidden names, globals, prototypes, lambdas as values", () => {
  for (const src of [
    "constructor", "value.constructor", "this.constructor", "__proto__", "thisLayer.__proto__",
    "thisLayer.prototype", "range(1).constructor", "x.__defineGetter__", "this", "eval('1')",
    "Function('return 1')", "globalThis", "map.constructor",
  ]) rejects(src, /not allowed/);
  for (const src of ["window", "process", "require('fs')", "Object", "Array", "globalThis2", "toString()"]) {
    const r = X.compile(src);
    if (r.ok) runtimeError(src);
  }
  runtimeError('thisLayer["constructor"]', ctx({ thisLayer: {} }));
  // lambdas cannot be stored, returned or self-applied
  runtimeError("let f = sin; f(1)");
  rejects("let f = x => x; 1");
  runtimeError("map([1], f => f(f))");
  runtimeError("map([1], x => sin)");
  // host functions only get plain values
  const seen = [];
  run("thisLayer.f([1, 2], 'a', 3)", ctx({ thisLayer: { f: (...a) => { seen.push(a); return 1; } } }));
  assert.deepEqual(seen, [[[1, 2], "a", 3]]);
  // nothing leaked onto prototypes
  assert.equal({}.polluted, undefined);
});

test("security: limits on source size, nesting depth and work", () => {
  rejects("1+".repeat(2100) + "1", /longer than/);
  rejects("(".repeat(80) + "1" + ")".repeat(80), /nested too deeply/);
  rejects("[".repeat(80) + "]".repeat(80), /nested too deeply/);
  rejects("-".repeat(100) + "1", /nested too deeply/);
  rejects(Array.from({ length: 70 }, () => "1").join("+"), /nested too deeply/);
  assert.equal(run(Array.from({ length: 40 }, () => "1").join("+")), 40);
  const e = runtimeError("sum(map(range(1000), i => sum(map(range(1000), j => i * j))))");
  assert.match(e.message, /budget/);
  const e2 = runtimeError("sum(map(range(1000), i => sum(range(1000))))");
  assert.match(e2.message, /budget/);
  assert.equal(run("sum(range(1000))", ctx(), { budget: 100000 }), 499500);
  const low = X.compile("sum(range(500))", { budget: 100 });
  const errs = [];
  low.fn(ctx({ onError: (x) => errs.push(x) }));
  assert.match(errs[0].message, /budget/);
});

test("ENGINE exposes compile for setExpressionEngine", () => {
  assert.equal(X.ENGINE.compile, X.compile);
  const r = X.ENGINE.compile("value * 2");
  assert.equal(r.ok && r.fn(ctx({ value: 21 })), 42);
});
