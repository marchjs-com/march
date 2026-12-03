import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { Knob } = await import("./index.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, init); el.dispatchEvent(e); return e; };
const key = (el, k, more = {}) => fire(el, "keydown", { key: k, ...more });
const ptr = (el, type, x, y, more = {}) => fire(el, type, { clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", button: 0, ...more });
const box = (el, size = 100) => { el.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, right: size, bottom: size, width: size, height: size }); };

test("Knob: role slider with the range, value and spoken text; label names it", () => {
  const { el } = mount(() => h(Knob, { value: 3, min: -12, max: 12, label: "Gain", format: (v) => `${v} dB` }));
  const d = el.querySelector("[role=slider]");
  assert.equal(d.getAttribute("aria-valuemin"), "-12");
  assert.equal(d.getAttribute("aria-valuemax"), "12");
  assert.equal(d.getAttribute("aria-valuenow"), "3");
  assert.equal(d.getAttribute("aria-valuetext"), "3 dB");
  assert.equal(d.getAttribute("aria-roledescription"), "knob");
  assert.equal(d.getAttribute("tabindex"), "0");
  const label = el.querySelector(".m-knob-label");
  assert.equal(label.textContent, "Gain");
  assert.equal(d.getAttribute("aria-labelledby"), label.id);
  assert.equal(el.querySelector(".m-knob-value").textContent, "3 dB");
});

test("Knob: keys step, Shift ×10, Page a tenth, Home / End, Delete resets; bind:value both ways", () => {
  const v = signal(50), commits = [];
  const { el } = mount(() => h(Knob, { "bind:value": v, default: 20, onCommit: (x) => commits.push(x) }));
  const d = el.querySelector("[role=slider]");
  key(d, "ArrowUp"); assert.equal(v(), 51);
  key(d, "ArrowRight", { shiftKey: true }); assert.equal(v(), 61);
  key(d, "ArrowDown"); assert.equal(v(), 60);
  key(d, "PageDown"); assert.equal(v(), 50);
  key(d, "End"); assert.equal(v(), 100);
  key(d, "ArrowUp"); assert.equal(v(), 100, "clamped");
  key(d, "Home"); assert.equal(v(), 0);
  key(d, "Delete"); assert.equal(v(), 20);
  assert.deepEqual(commits.slice(-2), [0, 20]);
  v.set(33);
  assert.equal(d.getAttribute("aria-valuenow"), "33");
});

test("Knob: double click resets to default (bipolar: the centre); step snaps; arc from the centre", () => {
  const v = signal(0.4);
  const { el } = mount(() => h(Knob, { "bind:value": v, min: -1, max: 1, step: 0.1, bipolar: true }));
  const d = el.querySelector("[role=slider]");
  key(d, "ArrowUp"); assert.equal(v(), 0.5);
  assert.ok(el.querySelector(".m-knob").classList.contains("is-bipolar"));
  fire(d, "dblclick");
  assert.equal(v(), 0);
  const arc = el.querySelector(".m-knob-arc");
  assert.equal(arc.getAttribute("pathLength"), "100");
});

test("Knob: wheel turns it (Shift one step); wheel={false} leaves it", () => {
  const v = signal(10), w = signal(10);
  const { el } = mount(() => [h(Knob, { "bind:value": v }), h(Knob, { "bind:value": w, wheel: false })]);
  const [a, b] = el.querySelectorAll("[role=slider]");
  const e = fire(a, "wheel", { deltaY: -100 });
  assert.equal(v(), 12);
  assert.ok(e.defaultPrevented);
  fire(a, "wheel", { deltaY: 100, shiftKey: true });
  assert.equal(v(), 11);
  fire(b, "wheel", { deltaY: -100 });
  assert.equal(w(), 10);
});

test("Knob: linear drag up raises, Shift is finer; circular drag follows the angle; commit on release", () => {
  const v = signal(50), c = signal(0), commits = [];
  const { el } = mount(() => [h(Knob, { "bind:value": v, sensitivity: 100, onCommit: (x) => commits.push(x) }), h(Knob, { "bind:value": c, drag: "circular", sweep: 360, max: 360 })]);
  const [a, b] = el.querySelectorAll("[role=slider]");
  box(a);
  ptr(a, "pointerdown", 50, 50);
  assert.equal(v(), 50, "a press does not jump");
  ptr(document, "pointermove", 50, 30);
  assert.equal(v(), 70);
  ptr(document, "pointermove", 50, 10, { shiftKey: true });
  assert.equal(v(), 72);
  ptr(document, "pointerup", 50, 10);
  assert.deepEqual(commits, [72]);
  box(b);
  ptr(b, "pointerdown", 50, 0);   // twelve o'clock
  ptr(document, "pointermove", 100, 50); // three o'clock: a quarter turn
  ptr(document, "pointerup", 100, 50);
  assert.equal(c(), 90);
});

test("Knob: disabled and readonly do not change; disabled leaves the tab order", () => {
  const v = signal(5), r = signal(5);
  const { el } = mount(() => [h(Knob, { "bind:value": v, disabled: true }), h(Knob, { "bind:value": r, readonly: true })]);
  const [a, b] = el.querySelectorAll("[role=slider]");
  assert.equal(a.getAttribute("tabindex"), "-1");
  assert.equal(a.getAttribute("aria-disabled"), "true");
  assert.equal(b.getAttribute("aria-readonly"), "true");
  key(a, "ArrowUp"); key(b, "ArrowUp"); fire(b, "wheel", { deltaY: -1 });
  assert.equal(v(), 5); assert.equal(r(), 5);
});

test("Knob: parts can go or be replaced: value, arc, pointer, ticks; size; name adds a hidden input", () => {
  const { el } = mount(() => [
    h(Knob, { value: 1, showValue: false, arc: false, pointer: false, size: "lg" }),
    h(Knob, { value: 50, ticks: 5, pointer: "dot", size: 90, name: "vol" }),
    h(Knob, { value: 1, pointer: h("i", { class: "mine" }), color: "brand-blue" }),
  ]);
  const [a, b, c] = el.querySelectorAll(".m-knob");
  assert.equal(a.querySelector(".m-knob-value"), null);
  assert.equal(a.querySelector(".m-knob-arc"), null);
  assert.equal(a.querySelector(".m-knob-pointer"), null);
  assert.ok(a.classList.contains("m-knob-lg"));
  assert.equal(b.querySelectorAll(".m-knob-tick").length, 5);
  assert.equal(b.querySelectorAll(".m-knob-tick.is-on").length, 3);
  assert.ok(b.querySelector(".m-knob-pointer-dot"));
  assert.equal(b.style.getPropertyValue("--m-knob-size"), "90px");
  assert.equal(b.querySelector("input[type=hidden]").getAttribute("name"), "vol");
  assert.ok(c.querySelector(".m-knob-cap .mine"));
  assert.equal(c.getAttribute("data-m-color"), "brand-blue");
});

test("Knob: motion off turns the cap at once to the value's angle", () => {
  const v = signal(0);
  const { el } = mount(() => h(Knob, { "bind:value": v, motion: false }));
  const cap = el.querySelector(".m-knob-cap");
  assert.equal(cap.style.getPropertyValue("rotate"), "-135.00deg");
  v.set(100);
  assert.equal(cap.style.getPropertyValue("rotate"), "135.00deg");
});
