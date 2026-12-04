import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { PianoKeys, pianoLayout, keyAt } = await import("./index.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, init); el.dispatchEvent(e); return e; };
const ptr = (el, type, x, y, id = 1) => fire(el, type, { clientX: x, clientY: y, pointerId: id, pointerType: "touch", button: 0 });
const box = (el, w, hgt) => { el.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, right: w, bottom: hgt, width: w, height: hgt }); };
const log = () => { const seen = []; return { seen, onNoteOn: (n, v) => seen.push(["on", n, v]), onNoteOff: (n) => seen.push(["off", n]) }; };

test("pianoLayout / keyAt: real key geometry, black keys in front, velocity from the press depth", () => {
  const l = pianoLayout(48, 72);
  assert.equal(l.keys.length, 25);
  assert.equal(l.whites, 15);
  assert.equal(l.keys.filter((k) => k.black).length, 10);
  assert.deepEqual([pianoLayout(49, 70).from, pianoLayout(49, 70).to], [48, 71], "black ends widen to white keys");
  assert.equal(keyAt(l.keys, 0.01, 0.9).note, 48);
  assert.equal(keyAt(l.keys, 0.01, 0.9).velocity, 0.93);
  assert.equal(keyAt(l.keys, 1 / 15, 0.3).note, 49, "upper part: the black key");
  assert.equal(keyAt(l.keys, 1 / 15, 0.8).note, 50, "below the black keys: the white one");
  assert.ok(keyAt(l.keys, 0.5, 0.1).velocity < keyAt(l.keys, 0.5, 0.95).velocity);
});

test("PianoKeys: a group of key buttons with note names, C labels, one tab stop; never mirrored", () => {
  const { el } = mount(() => h(PianoKeys, { color: "brand-blue" }));
  const root = el.querySelector(".m-piano-keys");
  assert.equal(root.getAttribute("role"), "group");
  assert.equal(root.getAttribute("aria-label"), "Piano keyboard");
  assert.equal(root.getAttribute("dir"), "ltr");
  assert.equal(root.getAttribute("data-m-color"), "brand-blue");
  const keys = [...el.querySelectorAll(".m-piano-key")];
  assert.equal(keys.length, 25);
  assert.equal(keys[1].getAttribute("aria-label"), "C#3");
  assert.equal(keys[1].getAttribute("aria-pressed"), "false");
  assert.deepEqual(keys.map((k) => k.querySelector(".m-piano-key-name").textContent).filter(Boolean), ["C3", "C4", "C5"]);
  assert.equal(keys.filter((k) => k.getAttribute("tabindex") === "0").length, 1);
  assert.ok(keys[0].style.getPropertyValue("--m-pk-w").startsWith("6.66"));
});

test("PianoKeys: press, glissando and a second finger; release; velocity from the position", () => {
  const l = log();
  const { el } = mount(() => h(PianoKeys, l));
  const bed = el.querySelector(".m-piano-keys-bed");
  box(bed, 150, 100);
  ptr(bed, "pointerdown", 5, 90);
  assert.deepEqual(l.seen, [["on", 48, 0.93]]);
  assert.equal(el.querySelector('[data-note="48"]').getAttribute("aria-pressed"), "true");
  ptr(document, "pointermove", 15, 90);
  assert.deepEqual(l.seen.slice(1), [["off", 48], ["on", 50, 0.93]], "glissando: C3 → D3");
  ptr(bed, "pointerdown", 145, 50, 2);
  assert.deepEqual(l.seen.at(-1), ["on", 72, 0.63], "a second finger at the same time");
  ptr(document, "pointerup", 15, 90);
  assert.deepEqual(l.seen.at(-1), ["off", 50]);
  ptr(document, "pointerup", 145, 50, 2);
  assert.deepEqual(l.seen.at(-1), ["off", 72]);
  assert.equal(el.querySelectorAll('[aria-pressed="true"]').length, 0);
});

test("PianoKeys: arrows move the focus, Enter / Space play the focused key while held", () => {
  const l = log();
  const { el } = mount(() => h(PianoKeys, { from: "C4", to: "C5", ...l }));
  const first = el.querySelector('[data-note="60"]');
  first.focus();
  fire(first, "keydown", { key: "ArrowRight" });
  const next = el.querySelector('[data-note="61"]');
  assert.equal(document.activeElement, next);
  assert.equal(next.getAttribute("tabindex"), "0");
  fire(next, "keydown", { key: "Enter" });
  fire(next, "keydown", { key: "Enter", repeat: true });
  assert.deepEqual(l.seen, [["on", 61, 0.8]]);
  fire(next, "keyup", { key: "Enter" });
  fire(next, "keydown", { key: " " });
  fire(next, "keyup", { key: " " });
  assert.deepEqual(l.seen.slice(1), [["off", 61], ["on", 61, 0.8], ["off", 61]]);
  fire(next, "keydown", { key: "End" });
  assert.equal(document.activeElement, el.querySelector('[data-note="72"]'));
});

test("PianoKeys: computer keys with hints, Z / X octave (announced), Space sustain", () => {
  const l = log();
  const { el } = mount(() => h(PianoKeys, { computerKeys: true, ...l }));
  const k = el.querySelector('[data-note="48"]');
  assert.equal(k.querySelector(".m-piano-key-hint").textContent, "A");
  assert.equal(el.querySelector('[data-note="49"] .m-piano-key-hint').textContent, "W");
  fire(k, "keydown", { code: "KeyA", key: "a" });
  fire(k, "keyup", { code: "KeyA", key: "a" });
  assert.deepEqual(l.seen, [["on", 48, 0.8], ["off", 48]]);
  fire(k, "keydown", { code: "KeyX", key: "x" });
  assert.equal(el.querySelector(".m-sr-only").textContent, "Computer keys from C4");
  assert.equal(el.querySelector('[data-note="60"] .m-piano-key-hint').textContent, "A");
  fire(k, "keydown", { code: "Space", key: " " });
  fire(k, "keydown", { code: "KeyS", key: "s" });
  fire(k, "keyup", { code: "KeyS", key: "s" });
  assert.deepEqual(l.seen.slice(2), [["on", 62, 0.8]], "held by the sustain");
  assert.ok(el.querySelector('[data-note="62"]').classList.contains("is-held"));
  fire(k, "keyup", { code: "Space", key: " " });
  assert.deepEqual(l.seen.at(-1), ["off", 62]);
});

test("PianoKeys: highlight, active notes, rainbow, own labels, parts off; readonly plays nothing", () => {
  const active = signal([64]), l = log();
  const { el } = mount(() => [
    h(PianoKeys, { class: "a", from: 60, to: 72, highlight: { C4: "brand-green", 67: true }, active, colors: "rainbow", noteLabels: true, nameStyle: "solfege", labels: { keyboard: "Klavye", key: (n, name) => `Nota ${name}` } }),
    h(PianoKeys, { class: "b", from: 60, to: 64, noteLabels: false, readonly: true, ...l }),
  ]);
  const a = el.querySelector(".a");
  assert.equal(a.getAttribute("aria-label"), "Klavye");
  const c4 = a.querySelector('[data-note="60"]');
  assert.ok(c4.classList.contains("is-marked"));
  assert.equal(c4.getAttribute("data-m-color"), "brand-green");
  assert.equal(a.querySelector('[data-note="67"]').getAttribute("data-m-color"), "brand-blue", "marked without a colour: rainbow colour");
  assert.equal(c4.getAttribute("aria-label"), "Nota Do4");
  assert.equal(a.querySelector('[data-note="62"] .m-piano-key-name').textContent, "Re");
  assert.equal(a.querySelector('[data-note="64"]').getAttribute("aria-pressed"), "true");
  active.set([]);
  assert.equal(a.querySelector('[data-note="64"]').getAttribute("aria-pressed"), "false");
  const b = el.querySelector(".b");
  assert.equal([...b.querySelectorAll(".m-piano-key-name")].map((x) => x.textContent).join(""), "");
  const bed = b.querySelector(".m-piano-keys-bed");
  box(bed, 30, 100);
  ptr(bed, "pointerdown", 5, 90);
  ptr(document, "pointerup", 5, 90);
  fire(b.querySelector('[data-note="60"]'), "keydown", { key: "Enter" });
  assert.deepEqual(l.seen, []);
});

test("PianoKeys: motion off is still; own press motion replaces the ripple", () => {
  const pressedFx = [];
  const { el } = mount(() => [
    h(PianoKeys, { class: "a", motion: false }),
    h(PianoKeys, { class: "b", pressMotion: (key, n, v) => pressedFx.push([key.getAttribute("data-note"), n, v]), velocity: 0.5 }),
  ]);
  assert.ok(el.querySelector(".a").classList.contains("is-still"));
  const bed = el.querySelector(".b .m-piano-keys-bed");
  box(bed, 150, 100);
  ptr(bed, "pointerdown", 5, 90);
  ptr(document, "pointerup", 5, 90);
  assert.deepEqual(pressedFx, [["48", 48, 0.5]]);
});
