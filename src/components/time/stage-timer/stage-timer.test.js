import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { StageTimer, stageTime } = await import("./index.ts");
locale.set("en");
const mountD = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const M = 6e4, S = 1e3;
const digits = (el) => el.querySelector(".m-stage-digits").textContent;
const key = (el, k) => el.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true }));
const clock = () => { const c = { t: 1e12 }; c.now = () => c.t; c.go = (ms) => { c.t += ms; mock.timers.tick(ms + 20); }; return c; };

test("StageTimer: stageTime writes m:ss and h:mm:ss", () => {
  assert.equal(stageTime(83e3), "1:23");
  assert.equal(stageTime(3723e3), "1:02:03");
});

test("StageTimer: counts down, phases at warning / danger, overtime counts up with a +; onPhase and the live region", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const c = clock(), phases = [];
    const m = mountD(() => h(StageTimer, { duration: 6 * M, running: true, now: c.now, onPhase: (p) => phases.push(p), motion: false }));
    const root = m.el.querySelector(".m-stage");
    assert.equal(digits(root), "6:00");
    assert.equal(root.querySelector(".m-stage-display").getAttribute("role"), "timer");
    assert.equal(root.querySelector(".m-stage-display").getAttribute("aria-label"), "Stage timer: 6:00");
    assert.ok(root.classList.contains("m-stage-normal") && root.classList.contains("is-running"));
    c.go(S);
    assert.equal(digits(root), "5:59");
    c.go(59 * S);
    assert.ok(root.classList.contains("m-stage-warning"));
    assert.equal(root.querySelector("[aria-live]").textContent, "5 minutes left");
    c.go(4 * M);
    assert.ok(root.classList.contains("m-stage-danger"));
    c.go(M + 5 * S);
    assert.ok(root.classList.contains("m-stage-overtime"));
    assert.equal(digits(root), "+0:05");
    assert.equal(root.querySelector("[aria-live]").textContent, "Overtime");
    assert.deepEqual(phases, ["warning", "danger", "overtime"]);
    m.dispose();
  } finally { mock.timers.reset(); }
});

test("StageTimer: buttons start / pause / resume, +1 min, reset; bind:running both ways", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const c = clock(), run = signal(false), resets = [];
    const m = mountD(() => h(StageTimer, { duration: 2 * M, running: run, setRunning: (v) => run.set(v), now: c.now, onReset: () => resets.push(1), motion: false }));
    const root = m.el.querySelector(".m-stage");
    const toggle = root.querySelector(".m-stage-toggle");
    assert.equal(toggle.textContent, "Start");
    assert.equal(toggle.getAttribute("aria-keyshortcuts"), "Space");
    assert.ok(root.querySelector(".m-stage-reset").disabled);
    toggle.click();
    assert.equal(run(), true);
    assert.equal(toggle.textContent, "Pause");
    c.go(10 * S);
    assert.equal(digits(root), "1:50");
    run.set(false);
    assert.equal(toggle.textContent, "Resume");
    c.go(30 * S);
    assert.equal(digits(root), "1:50");
    root.querySelector(".m-stage-add").click();
    assert.equal(digits(root), "2:50");
    root.querySelector(".m-stage-reset").click();
    assert.equal(digits(root), "2:00");
    assert.equal(resets.length, 1);
    assert.equal(toggle.textContent, "Start");
    m.dispose();
  } finally { mock.timers.reset(); }
});

test("StageTimer: stopwatch with laps; keys Space / L / R on the focused timer, not inside a field", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const c = clock(), laps = [];
    const m = mountD(() => [h(StageTimer, { mode: "up", now: c.now, onLap: (l) => laps.push(l), motion: false }), h("input", { class: "field" })]);
    const root = m.el.querySelector(".m-stage");
    assert.equal(root.getAttribute("tabindex"), "0");
    assert.equal(digits(root), "0:00");
    assert.equal(root.querySelector(".m-stage-add"), null); // no limit, nothing to add to
    key(root, " ");
    c.go(12 * S);
    assert.equal(digits(root), "0:12");
    key(root, "l");
    c.go(8 * S);
    key(root, "L");
    assert.deepEqual(laps.map((l) => [l.n, l.at, l.split]), [[1, 12e3, 12e3], [2, 20e3, 8e3]]);
    const rows = root.querySelectorAll(".m-stage-lap-row");
    assert.equal(rows.length, 2);
    assert.equal(rows[0].querySelector(".m-stage-lap-split").textContent, "0:08");
    assert.equal(root.querySelector(".m-stage-laps").getAttribute("aria-label"), "Laps");
    key(m.el.querySelector(".field"), "r");
    assert.equal(digits(root), "0:20");
    key(root, "r");
    assert.equal(digits(root), "0:00");
    assert.equal(root.querySelector(".m-stage-laps"), null);
    m.dispose();
  } finally { mock.timers.reset(); }
});

test("StageTimer: texts replaced, Turkish defaults, full layout, title, no controls, own format, keys off", () => {
  locale.set("tr");
  try {
    const m = mountD(() => [
      h(StageTimer, { duration: 90 * M, title: "Açılış", layout: "full", class: "a" }),
      h(StageTimer, { duration: 5 * M, controls: false, keys: false, format: (ms, p) => `${p}:${ms}`, class: "b" }),
      h(StageTimer, { duration: 5 * M, step: false, laps: false, labels: { start: "Hadi!", name: "Sahne" }, class: "c" }),
    ]);
    const a = m.el.querySelector(".a");
    assert.ok(a.classList.contains("m-stage-full"));
    assert.equal(a.querySelector(".m-stage-title").textContent, "Açılış");
    assert.equal(digits(a), "1:30:00");
    assert.equal(a.querySelector(".m-stage-toggle").textContent, "Başlat");
    assert.equal(a.querySelector(".m-stage-add").textContent, "+1 dk");
    assert.equal(a.getAttribute("aria-label"), "Sahne zamanlayıcısı");
    const b = m.el.querySelector(".b");
    assert.equal(b.querySelector(".m-stage-controls"), null);
    assert.equal(b.getAttribute("tabindex"), null);
    assert.equal(digits(b), "warning:300000");
    const c = m.el.querySelector(".c");
    assert.equal(c.querySelector(".m-stage-toggle").textContent, "Hadi!");
    assert.equal(c.querySelector(".m-stage-add"), null);
    assert.equal(c.querySelector(".m-stage-lap"), null);
    assert.equal(c.getAttribute("aria-label"), "Sahne");
    m.dispose();
  } finally { locale.set("en"); }
});
