import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { Seekbar, heatPath } = await import("./index.ts");
// the test DOM speaks Turkish (installDom): "Konum" = Seek, "{0} / {1}" = "{0} of {1}"
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, init); el.dispatchEvent(e); return e; };
const key = (el, k, o = {}) => fire(el, "keydown", { key: k, ...o });
// a stand-in for march/av's MediaPlayer: only what Seekbar reads and calls
function fakePlayer(o = {}) {
  const time = signal(o.time ?? 0), duration = signal(o.duration ?? 0);
  return {
    time, duration, live: signal(!!o.live), buffered: signal(o.buffered ?? []), loop: signal(o.loop ?? null), chapters: signal(o.chapters ?? []),
    item: signal(o.item ?? null), seek: (s) => time.set(Math.max(0, Math.min(duration.peek(), s))),
  };
}
// a box for the rail (the test DOM has no layout)
function box(el, width = 200) {
  el.getBoundingClientRect = () => ({ left: 0, top: 0, right: width, bottom: 20, width, height: 20, x: 0, y: 0 });
}
const ptr = (el, type, x, o = {}) => fire(el, type, { clientX: x, clientY: 10, pointerId: 1, pointerType: "mouse", button: 0, ...o });

test("Seekbar: a slider with the time, spoken as '1:23 of 4:05' plus the chapter", () => {
  const p = fakePlayer({ time: 83, duration: 245, chapters: [{ start: 0, title: "Intro" }, { start: 60, title: "Verse" }] });
  const m = mount(() => h(Seekbar, { player: p }));
  const s = m.el.querySelector("[role=slider]");
  assert.equal(s.getAttribute("aria-label"), "Konum");
  assert.equal(s.getAttribute("aria-valuemin"), "0");
  assert.equal(s.getAttribute("aria-valuemax"), "245");
  assert.equal(s.getAttribute("aria-valuenow"), "83");
  assert.equal(s.getAttribute("aria-valuetext"), "1:23 / 4:05, Verse");
  assert.equal(s.getAttribute("tabindex"), "0");
  // the played fill follows the time; one chapter cut makes a mask
  assert.match(s.querySelector(".m-seek-played").style.getPropertyValue("transform"), /scaleX\(0\.33/);
  assert.match(s.querySelector(".m-seek-track").style.getPropertyValue("mask-image"), /linear-gradient\(to right/);
  m.dispose();
});

test("Seekbar: keyboard — arrows ±5 s, Shift ±1 s, PageUp/Down ±10%, Home/End; RTL mirrors the arrows", () => {
  const p = fakePlayer({ time: 100, duration: 200 });
  const m = mount(() => h(Seekbar, { player: p }));
  const s = m.el.querySelector("[role=slider]");
  key(s, "ArrowRight"); assert.equal(p.time(), 105);
  key(s, "ArrowLeft", { shiftKey: true }); assert.equal(p.time(), 104);
  key(s, "ArrowUp"); assert.equal(p.time(), 109);
  key(s, "PageDown"); assert.equal(p.time(), 89);
  key(s, "End"); assert.equal(p.time(), 200);
  key(s, "Home"); assert.equal(p.time(), 0);
  m.el.setAttribute("dir", "rtl");
  p.time.set(50);
  key(s, "ArrowRight"); assert.equal(p.time(), 45);
  m.dispose();
});

test("Seekbar: without a player — bind:value, onSeek, keyStep / fineStep / pageStep; disabled ignores keys", () => {
  const v = signal(10), seen = [];
  const m = mount(() => [
    h(Seekbar, { value: v, duration: 100, onSeek: (x) => seen.push(x), keyStep: 10, fineStep: 0.5, pageStep: 0.25, class: "a" }),
    h(Seekbar, { value: 5, duration: 100, disabled: true, class: "b" }),
  ]);
  const a = m.el.querySelector(".a");
  key(a, "ArrowRight"); key(a, "ArrowRight", { shiftKey: true }); key(a, "PageUp");
  assert.deepEqual(seen, [20, 20.5, 45.5]);
  assert.equal(v(), 45.5);
  const b = m.el.querySelector(".b");
  assert.equal(b.getAttribute("aria-disabled"), "true");
  assert.equal(b.getAttribute("tabindex"), "-1");
  key(b, "End");
  assert.equal(b.getAttribute("aria-valuenow"), "5");
  m.dispose();
});

test("Seekbar: a drag scrubs (thumb previews, the bubble shows), it seeks on release; `live` seeks while dragging", () => {
  const p = fakePlayer({ time: 0, duration: 100 }), scrubs = [];
  const m = mount(() => [h(Seekbar, { player: p, class: "a", onScrub: (x) => scrubs.push(x) }), h(Seekbar, { value: signal(0), duration: 100, live: true, class: "b" })]);
  const a = m.el.querySelector(".a"), rail = a.querySelector(".m-seek-rail");
  box(rail);
  ptr(rail, "pointerdown", 50);
  assert.equal(p.time(), 0, "no seek before the release");
  assert.equal(a.getAttribute("aria-valuenow"), "25");
  assert.ok(a.classList.contains("is-dragging"));
  assert.ok(a.querySelector(".m-seek-bubble").classList.contains("is-shown"));
  ptr(globalThis.window, "pointermove", 120);
  ptr(rail, "pointermove", 120);
  ptr(rail, "pointerup", 120);
  ptr(globalThis.window, "pointerup", 120);
  assert.equal(p.time(), 60);
  assert.ok(!a.classList.contains("is-dragging"));
  assert.equal(scrubs[0], 25);
  assert.equal(scrubs[scrubs.length - 1], null);
  const b = m.el.querySelector(".b"), rb = b.querySelector(".m-seek-rail");
  box(rb);
  ptr(rb, "pointerdown", 100);
  assert.equal(b.getAttribute("aria-valuenow"), "50");
  ptr(rb, "pointerup", 100);
  ptr(globalThis.window, "pointerup", 100);
  m.dispose();
});

test("Seekbar: Escape during a drag cancels it: nothing is seeked", () => {
  const v = signal(10);
  const m = mount(() => h(Seekbar, { value: v, duration: 100 }));
  const s = m.el.querySelector(".m-seek"), rail = s.querySelector(".m-seek-rail");
  box(rail);
  ptr(rail, "pointerdown", 100);
  ptr(rail, "pointermove", 150);
  key(s, "Escape");
  assert.equal(v(), 10);
  assert.equal(s.getAttribute("aria-valuenow"), "10");
  m.dispose();
});

test("Seekbar: hover bubble — time, chapter / range / mark name, a sprite thumbnail from the item", () => {
  const p = fakePlayer({ time: 0, duration: 100, chapters: [{ start: 0, title: "Opening" }, { start: 50, title: "Second" }],
    item: { src: "a.mp4", thumbnails: [{ start: 0, end: 50, url: "/s.jpg", x: 0, y: 0, w: 320, h: 180 }, { start: 50, end: 100, url: "/s.jpg", x: 320, y: 0, w: 320, h: 180 }] } });
  const m = mount(() => h(Seekbar, { player: p, ranges: [{ start: 80, end: 95, label: "Credits", kind: "credits" }] }));
  const s = m.el.querySelector(".m-seek"), rail = s.querySelector(".m-seek-rail");
  box(rail);
  ptr(s, "pointermove", 120);
  const b = s.querySelector(".m-seek-bubble");
  assert.ok(b.classList.contains("is-shown"));
  assert.equal(b.querySelector(".m-seek-name").textContent, "Second");
  assert.equal(b.querySelector(".m-seek-time").textContent, "1:00");
  const sprite = b.querySelector(".m-seek-sprite");
  assert.equal(sprite.style.getPropertyValue("background-position"), "-320px 0px");
  assert.match(sprite.style.getPropertyValue("background-image"), /s\.jpg/);
  assert.equal(sprite.style.getPropertyValue("transform"), "scale(0.5)");
  ptr(s, "pointermove", 170);
  assert.equal(b.querySelector(".m-seek-name").textContent, "Credits");
  assert.ok(s.querySelector(".m-seek-range-credits"));
  ptr(s, "pointerleave", 170);
  assert.ok(!b.classList.contains("is-shown"));
  m.dispose();
});

test("Seekbar: marks — dots and avatars, a press seeks there and calls onMark; drags snap to them", () => {
  const v = signal(0), got = [];
  const marks = [{ time: 30, label: "Best part" }, { time: 70, label: "Ada: wow", avatar: "/ada.png" }];
  const m = mount(() => h(Seekbar, { value: v, duration: 100, marks, onMark: (x) => got.push(x.label) }));
  const s = m.el.querySelector(".m-seek");
  const dots = s.querySelectorAll(".m-seek-mark");
  assert.equal(dots.length, 1);
  assert.equal(dots[0].style.getPropertyValue("inset-inline-start"), "30%");
  dots[0].click();
  assert.equal(v(), 30);
  const face = s.querySelector(".m-seek-face");
  assert.ok(face.querySelector(".m-avatar, img, [class*=avatar]"));
  face.click();
  assert.equal(v(), 70);
  assert.deepEqual(got, ["Best part", "Ada: wow"]);
  // snap: width 200 px, 7 px ≈ 3.5 s
  const rail = s.querySelector(".m-seek-rail");
  box(rail);
  fire(s, "pointerenter");
  ptr(rail, "pointerdown", 62);
  assert.equal(s.getAttribute("aria-valuenow"), "30", "31 s sticks to the mark at 30 s");
  ptr(rail, "pointerup", 62);
  assert.equal(v(), 30);
  m.dispose();
});

test("Seekbar: buffered, loop region with A / B pins, heat line, peaks placeholder, own waveform, live stream", () => {
  const p = fakePlayer({ time: 10, duration: 100, buffered: [{ start: 0, end: 40 }], loop: { a: 20, b: 30 }, item: { src: "x", heat: [0, 0.5, 1, 0.2], peaks: [0.1, 0.8, 0.4] } });
  const m = mount(() => [
    h(Seekbar, { player: p, class: "a" }),
    h(Seekbar, { value: 0, duration: 60, waveform: (w) => h("i", { class: "wave" }, String(w)), heat: false, class: "b" }),
    h(Seekbar, { player: fakePlayer({ live: true }), class: "c" }),
  ]);
  const a = m.el.querySelector(".a");
  assert.equal(a.querySelector(".m-seek-buffered").style.getPropertyValue("inline-size"), "40%");
  const loop = a.querySelector(".m-seek-loop");
  assert.equal(loop.style.getPropertyValue("inset-inline-start"), "20%");
  assert.deepEqual([...a.querySelectorAll(".m-seek-loop-pin")].map((x) => x.dataset.pin), ["A", "B"]);
  assert.match(a.querySelector(".m-seek-heat-line").getAttribute("d"), /^M0 [\d.]+ C/);
  assert.equal(a.querySelectorAll(".m-seek-peaks-base rect").length, 3);
  p.loop.set(null);
  assert.equal(a.querySelector(".m-seek-loop"), null);
  const b = m.el.querySelector(".b");
  assert.equal(b.querySelector(".m-seek-heat"), null);
  const c = m.el.querySelector(".c");
  assert.equal(c.getAttribute("aria-valuetext"), "Canlı");
  assert.equal(c.getAttribute("aria-disabled"), "true");
  m.dispose();
});

test("Seekbar: own bubble, own thumb, thumb={false}, bubble={false}, own valueText and format", () => {
  const m = mount(() => [
    h(Seekbar, { value: 30, duration: 60, bubble: (i) => h("b", { class: "mine" }, `at ${i.time}`), thumb: h("i", { class: "knob" }), valueText: (s, d) => `${s}s/${d}s`, class: "a" }),
    h(Seekbar, { value: 30, duration: 60, thumb: false, bubble: false, format: (s) => `${s}s`, class: "b" }),
  ]);
  const a = m.el.querySelector(".a");
  assert.equal(a.getAttribute("aria-valuetext"), "30s/60s");
  assert.ok(a.querySelector(".m-seek-knob .knob"));
  box(a.querySelector(".m-seek-rail"), 60);
  ptr(a, "pointermove", 15);
  assert.equal(a.querySelector(".m-seek-bubble .mine").textContent, "at 15");
  const b = m.el.querySelector(".b");
  assert.equal(b.querySelector(".m-seek-thumb"), null);
  assert.equal(b.querySelector(".m-seek-bubble"), null);
  assert.equal(b.getAttribute("aria-valuetext"), "30s / 60s");
  m.dispose();
});

test("heatPath: a smooth curve through the values; area closes to the bottom", () => {
  assert.equal(heatPath([]), "");
  const d = heatPath([0, 1], 100, 10);
  assert.match(d, /^M0 10 C/);
  assert.match(heatPath([0.5], 100, 10, true), /Z$/);
});
