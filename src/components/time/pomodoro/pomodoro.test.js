import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal, setLocale } = await import("../../../index.ts");
const { Pomodoro } = await import("./index.ts");

setLocale("en");
const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const key = (el, k) => el.dispatchEvent(new Event("keydown", { bubbles: true, cancelable: true, key: k }));
const text = (el) => el.querySelector(".m-pomodoro-digits").textContent;
const toggle = (el) => el.querySelector(".m-pomodoro-toggle");

test("Pomodoro: group, timer, phase chips, session dots and the task field", () => {
  const [el, dispose] = mount(() => h(Pomodoro, { motion: false }));
  const root = el.querySelector(".m-pomodoro");
  assert.equal(root.getAttribute("role"), "group");
  assert.equal(root.getAttribute("aria-label"), "Pomodoro timer");
  assert.equal(root.getAttribute("data-m-color"), "brand-orange");
  const timer = el.querySelector("[role=timer]");
  assert.equal(timer.getAttribute("aria-label"), "Focus: 25:00");
  assert.equal(text(el), "25:00");
  const radios = el.querySelectorAll(".m-pomodoro-phases [role=radio]");
  assert.equal(radios.length, 3);
  assert.equal(radios[0].getAttribute("aria-checked"), "true");
  assert.equal(el.querySelectorAll(".m-pomodoro-dot").length, 4);
  assert.equal(el.querySelector(".m-pomodoro-dots").getAttribute("aria-label"), "0 of 4 sessions done");
  assert.equal(el.querySelector(".m-pomodoro-task input").getAttribute("placeholder"), "What are you focusing on?");
  assert.equal(toggle(el).textContent, "Start");
  dispose();
});

test("Pomodoro: runs down each second, counts focus time, Space pauses, S skips and announces", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 });
  try {
    const today = signal(0), phases = [];
    const [el, dispose] = mount(() => h(Pomodoro, { motion: false, focusToday: today, setFocusToday: (v) => today.set(v), onPhase: (p, i) => phases.push([p, i.skipped]) }));
    toggle(el).click();
    assert.equal(toggle(el).textContent, "Pause");
    mock.timers.tick(2000);
    assert.equal(text(el), "24:58");
    assert.equal(today(), 2000);
    const root = el.querySelector(".m-pomodoro");
    key(root, " ");
    assert.equal(toggle(el).textContent, "Resume");
    mock.timers.tick(5000);
    assert.equal(text(el), "24:58");
    key(root, "s");
    assert.deepEqual(phases, [["shortBreak", true]]);
    assert.equal(text(el), "05:00");
    assert.equal(root.getAttribute("data-m-color"), "brand-green");
    assert.equal(el.querySelector(".m-live-status").textContent, "Short break started");
    assert.equal(el.querySelector(".m-pomodoro-dots").getAttribute("aria-label"), "1 of 4 sessions done");
    dispose();
  } finally { mock.timers.reset(); }
});

test("Pomodoro: a phase that runs out completes, alerts, auto starts the break; a long break after N", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 5_000_000 });
  try {
    const done = [], alerts = [];
    const [el, dispose] = mount(() => h(Pomodoro, { motion: false, focus: 0.05, shortBreak: 0.05, longBreak: 0.1, longEvery: 2, autoStartBreaks: true, autoStartFocus: true,
      onComplete: (p, i) => done.push([p, i.round]), onAlert: (p, n) => alerts.push(`${p}>${n}`) }));
    toggle(el).click();
    mock.timers.tick(3000);
    assert.deepEqual(done, [["focus", 1]]);
    assert.deepEqual(alerts, ["focus>shortBreak"]);
    assert.equal(toggle(el).textContent, "Pause"); // auto start
    mock.timers.tick(3000); // short break ends, focus starts by itself
    mock.timers.tick(3000); // focus 2 ends → long break
    assert.deepEqual(alerts, ["focus>shortBreak", "shortBreak>focus", "focus>longBreak"]);
    assert.equal(el.querySelector(".m-pomodoro").getAttribute("data-m-color"), "brand-blue");
    assert.equal(el.querySelector(".m-pomodoro-dots").getAttribute("aria-label"), "2 of 2 sessions done");
    dispose();
  } finally { mock.timers.reset(); }
});

test("Pomodoro: own texts and colours, chips switch the phase, reset, no task field, motion off", () => {
  const phase = signal("focus");
  const [el, dispose] = mount(() => h(Pomodoro, { motion: false, taskField: false, showToday: false, phase, setPhase: (p) => phase.set(p), colors: { longBreak: "brand-purple" },
    labels: { focus: "Odak", shortBreak: "Kısa", longBreak: "Uzun", start: "Başla", sessions: (d, n) => `${d}/${n}` } }));
  assert.equal(el.querySelector(".m-pomodoro-task"), null);
  assert.equal(el.querySelector(".m-pomodoro-today"), null);
  assert.equal(toggle(el).textContent, "Başla");
  assert.equal(el.querySelector(".m-pomodoro-dots").getAttribute("aria-label"), "0/4");
  el.querySelectorAll(".m-pomodoro-phases [role=radio]")[2].click();
  assert.equal(phase(), "longBreak");
  assert.equal(text(el), "15:00");
  assert.equal(el.querySelector(".m-pomodoro-phase").textContent, "Uzun");
  assert.equal(el.querySelector(".m-pomodoro").getAttribute("data-m-color"), "brand-purple");
  phase.set("focus"); // from outside
  assert.equal(text(el), "25:00");
  el.querySelector(".m-pomodoro-reset").click();
  assert.equal(text(el), "25:00");
  dispose();
});
