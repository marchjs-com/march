import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { JogWheel } = await import("./index.ts");
const { manualClock, step } = await import("../../../motion/engine/clock.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, init); el.dispatchEvent(e); return e; };
const key = (el, k, more = {}) => fire(el, "keydown", { key: k, ...more });
const ptr = (el, type, x, y, ts, more = {}) => fire(el, type, { clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", button: 0, timeStamp: ts, ...more });
const box = (el) => { el.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100 }); };
const fakePlayer = (t = 10, d = 100, playing = true) => {
  const time = signal(t), duration = signal(d), play = signal(playing), calls = [];
  return { time, duration, playing: play, calls, seek: (s) => { calls.push(["seek", s]); time.set(s); }, pause: () => { calls.push(["pause"]); play.set(false); }, play: async () => { calls.push(["play"]); play.set(true); } };
};

test("JogWheel: role slider over the time with the duration and spoken text", () => {
  const { el } = mount(() => h(JogWheel, { value: 83, duration: 245, label: "Scrub" }));
  const d = el.querySelector("[role=slider]");
  assert.equal(d.getAttribute("aria-valuemin"), "0");
  assert.equal(d.getAttribute("aria-valuemax"), "245");
  assert.equal(d.getAttribute("aria-valuenow"), "83");
  assert.equal(d.getAttribute("aria-valuetext"), "1:23 of 4:05");
  assert.equal(d.getAttribute("aria-roledescription"), "jog wheel");
  assert.equal(d.getAttribute("aria-labelledby"), el.querySelector(".m-jog-label").id);
  assert.equal(el.querySelector(".m-jog-time").textContent, "1:23");
  assert.equal(el.querySelectorAll(".m-jog-tick").length, 24);
});

test("JogWheel: arrows move a detent, Page a turn, Home / End the ends; bind:value", () => {
  const v = signal(10);
  const { el } = mount(() => h(JogWheel, { "bind:value": v, duration: 60, secondsPerTurn: 12, detents: 24 }));
  const d = el.querySelector("[role=slider]");
  key(d, "ArrowRight"); assert.equal(v(), 10.5);
  key(d, "ArrowLeft", { shiftKey: true }); assert.equal(v(), 5.5);
  key(d, "PageUp"); assert.equal(v(), 17.5);
  key(d, "End"); assert.equal(v(), 60);
  key(d, "ArrowRight"); assert.equal(v(), 60, "clamped at the end");
  key(d, "Home"); assert.equal(v(), 0);
});

test("JogWheel: a drag around the centre scrubs and seeks the player; it pauses while held and plays after", () => {
  const p = fakePlayer(10, 100, true), starts = [], ends = [];
  const { el } = mount(() => h(JogWheel, { player: p, secondsPerTurn: 8, momentum: false, onScrubStart: (s) => starts.push(s), onScrubEnd: (s) => ends.push(s) }));
  const d = el.querySelector("[role=slider]");
  box(d);
  ptr(d, "pointerdown", 50, 0, 0);
  assert.deepEqual(p.calls, [["pause"]]);
  ptr(document, "pointermove", 100, 50, 300); // a quarter turn clockwise: +2 s
  assert.equal(p.time(), 12);
  ptr(document, "pointermove", 50, 0, 600);   // back: −2 s
  assert.equal(p.time(), 10);
  ptr(document, "pointerup", 50, 0, 900);
  assert.deepEqual(p.calls.at(-1), ["play"]);
  assert.deepEqual(starts, [10]);
  assert.deepEqual(ends, [10]);
});

test("JogWheel: a flick coasts on the motion clock, then ends the scrub", async () => {
  manualClock(true);
  try {
    const v = signal(0), ends = [];
    const { el } = mount(() => h(JogWheel, { "bind:value": v, duration: 100, secondsPerTurn: 10, onScrubEnd: (s) => ends.push(s) }));
    const d = el.querySelector("[role=slider]");
    box(d);
    ptr(d, "pointerdown", 50, 0, 1000);
    ptr(document, "pointermove", 100, 50, 1040); // 90° in 40 ms: a fast flick
    ptr(document, "pointerup", 100, 50, 1050);
    const after = v();
    assert.equal(after, 2.5);
    assert.deepEqual(ends, [], "still coasting");
    for (let i = 0; i < 80; i++) step(16);
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(v() > after + 1, `coasted on: ${v()}`);
    assert.equal(ends.length, 1);
  } finally { manualClock(false); }
});

test("JogWheel: spin follows the time (a record); spin off turns only with scrubs; motion off stays still", () => {
  const p = fakePlayer(2, 100, true);
  const { el } = mount(() => [h(JogWheel, { player: p, secondsPerTurn: 8 }), h(JogWheel, { player: p, secondsPerTurn: 8, spin: false }), h(JogWheel, { player: p, secondsPerTurn: 8, motion: false })]);
  const [a, b, c] = el.querySelectorAll(".m-jog-platter");
  assert.equal(a.style.getPropertyValue("rotate"), "90.00deg");
  assert.equal(b.style.getPropertyValue("rotate"), "0.00deg");
  assert.equal(c.style.getPropertyValue("rotate"), "0.00deg");
  assert.ok(el.querySelector(".m-jog").classList.contains("is-playing"));
  p.time.set(4);
  assert.equal(a.style.getPropertyValue("rotate"), "180.00deg");
  assert.equal(b.style.getPropertyValue("rotate"), "0.00deg");
  key(b.closest("[role=slider]"), "ArrowRight");
  assert.equal(b.style.getPropertyValue("rotate"), "15.00deg");
});

test("JogWheel: centre, ticks, grooves, size and texts can change; disabled does nothing", () => {
  const v = signal(5);
  const { el } = mount(() => [
    h(JogWheel, { value: 5, center: (s) => h("b", { class: "mine" }, `t=${s}`), detents: 0, grooves: false, size: 200, valueText: (s) => `${s} saniye` }),
    h(JogWheel, { value: 5, center: false, size: "sm" }),
    h(JogWheel, { "bind:value": v, disabled: true }),
  ]);
  const [a, b, c] = el.querySelectorAll(".m-jog");
  assert.equal(a.querySelector(".mine").textContent, "t=5");
  assert.equal(a.querySelector(".m-jog-tick"), null);
  assert.ok(a.querySelector(".m-jog-platter").classList.contains("is-plain"));
  assert.equal(a.style.getPropertyValue("--m-jog-size"), "200px");
  assert.equal(a.querySelector("[role=slider]").getAttribute("aria-valuetext"), "5 saniye");
  assert.equal(a.querySelector("[role=slider]").getAttribute("aria-valuemax"), null, "no end without a duration");
  assert.equal(b.querySelector(".m-jog-center").textContent, "");
  assert.ok(b.classList.contains("m-jog-sm"));
  const d = c.querySelector("[role=slider]");
  assert.equal(d.getAttribute("tabindex"), "-1");
  key(d, "ArrowRight");
  assert.equal(v(), 5);
});
