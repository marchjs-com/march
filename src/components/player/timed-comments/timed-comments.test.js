import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { TimedComments, clusterComments } = await import("./index.ts");
// the test DOM speaks Turkish (installDom)
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const LIST = [
  { id: "c1", time: 10, text: "Great intro", name: "Ada" },
  { id: "c2", time: 60, text: "The drop!", name: "Bora", color: "brand-blue" },
  { id: "c3", time: 61, text: "Yes", name: "Cem" },
];

test("clusterComments: sorted; pins closer than the gap gather; gap 0 never", () => {
  const c = clusterComments([LIST[2], LIST[0], LIST[1]], 100, 400, 28);
  assert.deepEqual(c.map((x) => x.items.map((i) => i.id)), [["c1"], ["c2", "c3"]]);
  assert.equal(clusterComments(LIST, 100, 400, 0).length, 3);
  assert.equal(clusterComments(LIST, 100, 4000, 28).length, 3, "a wide track has room");
});

test("pins: names, a group with a count, hover / focus bubble, click seeks, roving keys", async () => {
  const sought = [];
  const m = mount(() => h(TimedComments, { comments: LIST, time: 0, duration: 100, onSeek: (s) => sought.push(s), motion: false, cluster: 0 }));
  const bar = m.el.querySelector(".m-tc-pins");
  assert.equal(bar.getAttribute("role"), "toolbar");
  assert.equal(bar.getAttribute("aria-label"), "Yorumlar");
  const pins = [...bar.querySelectorAll(".m-tc-pin")];
  assert.equal(pins.length, 3);
  assert.equal(pins[0].getAttribute("aria-label"), "Ada, 0:10: Great intro");
  assert.deepEqual(pins.map((p) => p.getAttribute("tabindex")), ["0", "-1", "-1"]);
  assert.equal(pins[1].closest(".m-tc-spot").style.getPropertyValue("inset-inline-start"), "60%");
  pins[1].dispatchEvent(new globalThis.Event("pointerenter"));
  const bubble = bar.querySelector(".m-tc-spot.is-open .m-tc-bubble");
  assert.ok(bubble, "bubble on hover");
  assert.equal(bubble.getAttribute("role"), "tooltip");
  assert.equal(pins[1].getAttribute("aria-describedby"), bubble.id);
  assert.match(bubble.textContent, /Bora1:00The drop!/);
  pins[1].dispatchEvent(new globalThis.Event("pointerleave"));
  assert.equal(bar.querySelector(".m-tc-bubble"), null);
  pins[2].click();
  assert.deepEqual(sought, [61]);
  pins[0].focus();
  pins[0].dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "End", bubbles: true }));
  assert.equal(document.activeElement, pins[2]);
  assert.ok(bar.querySelector(".m-tc-spot.is-open"), "focus opens the bubble");
  bar.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(bar.querySelector(".m-tc-spot.is-open"), null);
  m.dispose();
});

test("a group pin: count badge, the comments listed in its bubble, own render", () => {
  const RO = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class { constructor(fn) { this.fn = fn; } observe() { this.fn([{ contentRect: { width: 400, height: 32 } }]); } disconnect() {} };
  const m = mount(() => h(TimedComments, { comments: LIST, time: 0, duration: 100, cluster: 1000, motion: false, renderComment: (c) => h("i", { class: "own" }, c.name) }));
  const pins = m.el.querySelectorAll(".m-tc-pin");
  assert.equal(pins.length, 1);
  assert.equal(pins[0].getAttribute("aria-label"), "0:10 anında 3 yorum");
  assert.equal(pins[0].querySelector(".m-badge").textContent.trim(), "3");
  pins[0].dispatchEvent(new globalThis.Event("pointerenter"));
  assert.deepEqual([...m.el.querySelectorAll(".own")].map((e) => e.textContent), ["Ada", "Bora", "Cem"]);
  m.dispose();
  globalThis.ResizeObserver = RO;
});

test("while playing, the comment at the current time pops up (not after a seek), then hides; announce speaks it", async () => {
  const t = signal(55), on = signal(true);
  const m = mount(() => h(TimedComments, { comments: LIST, time: t, duration: 100, playing: on, motion: false, cluster: 0, announce: true, popupMs: 20 }));
  t.set(59.5);
  assert.equal(m.el.querySelector(".m-tc-spot.is-popped"), null);
  t.set(60.2);
  const spot = m.el.querySelector(".m-tc-spot.is-popped");
  assert.ok(spot, "popped");
  assert.match(spot.textContent, /The drop!/);
  assert.equal(m.el.querySelector(".m-tc-live").textContent, "Bora, 1:00: The drop!");
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(m.el.querySelector(".m-tc-spot.is-popped"), null, "hidden after popupMs");
  t.set(5); t.set(10.5); // a jump back then forward over 10 s: 10.5 - 5 > 1.5 is a seek
  assert.equal(m.el.querySelector(".m-tc-spot.is-popped"), null);
  on.set(false);
  t.set(60.5); t.set(61.2);
  assert.equal(m.el.querySelector(".m-tc-spot.is-popped"), null, "paused: no popup");
  m.dispose();
});

test("adding: the time is taken when typing starts; Enter or Post sends; empty is ignored; no field without onAdd", () => {
  const t = signal(83);
  const added = [];
  const m = mount(() => h(TimedComments, { comments: [], time: t, duration: 200, me: { name: "Siz" }, onAdd: (text, at) => added.push([text, at]) }));
  const field = m.el.querySelector("input.m-tc-field");
  assert.equal(field.getAttribute("placeholder"), "1:23 anına yorum yaz…");
  field.value = "nice"; field.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  t.set(90);
  assert.equal(field.getAttribute("placeholder"), "1:23 anına yorum yaz…");
  field.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.deepEqual(added, [["nice", 83]]);
  assert.equal(field.value, "");
  const post = m.el.querySelector(".m-tc-post");
  assert.equal(post.disabled, true);
  post.click();
  assert.equal(added.length, 1);
  m.dispose();
  const m2 = mount(() => h(TimedComments, { comments: LIST, time: 0, duration: 100 }));
  assert.equal(m2.el.querySelector(".m-tc-add"), null);
  assert.ok(m2.el.querySelector(".m-seek"), "Seekbar track");
  m2.dispose();
});

test("with a player: pins seek it; the Seekbar reads it; peaks go to the waveform slot", () => {
  const fns = {};
  const p = { time: signal(0), duration: signal(100), playing: signal(false), buffered: signal([]), chapters: signal([]), loop: signal(null), live: signal(false), item: signal(null),
    seek(s) { this.time.set(s); }, on(type, fn) { (fns[type] ??= new Set()).add(fn); return () => fns[type].delete(fn); } };
  const m = mount(() => h(TimedComments, { comments: LIST, player: p, peaks: [0.2, 0.8, 0.5], cluster: 0, size: "lg" }));
  m.el.querySelectorAll(".m-tc-pin")[1].click();
  assert.equal(p.time(), 60);
  assert.ok(m.el.querySelector(".m-seek-peaks"), "peaks bars");
  assert.ok(m.el.querySelector(".m-tc").classList.contains("m-tc-lg"));
  m.dispose();
});
