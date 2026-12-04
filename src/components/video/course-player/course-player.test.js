import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render } = await import("../../../index.ts");
const { mediaPlayer } = await import("../../../av/index.ts");
const { manualClock, step } = await import("../../../motion/engine/clock.ts");
const { CoursePlayer } = await import("./index.ts");
manualClock(true);
const run = (ms) => { for (let i = 0; i < ms / 100; i++) step(100); };
const mounted = [], players = [];
afterEach(() => { for (const d of mounted.splice(0)) try { d(); } catch {} for (const p of players.splice(0)) try { p.dispose(); } catch {} document.body.textContent = ""; });
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); mounted.push(dispose); return { el, dispose }; };
// the test DOM has no media element API: a virtual player (march/av without an element) whose attach is a no-op
const virtual = () => { const p = mediaPlayer(null, { manager: false }); p.attach = () => {}; const load = p.load; p.load = (it) => load({ ...it, duration: 200 }); players.push(p); return p; };
const sections = [
  { id: "basics", title: "Basics", items: [
    { id: "l1", title: "Signals", src: "demo:l1", duration: 200 },
    { id: "l2", title: "Effects", src: "demo:l2", duration: 200 },
  ] },
  { id: "more", title: "More", items: [{ id: "l3", title: "Components", src: "demo:l3", duration: 200, transcript: "/l3.vtt" }] },
];

test("CoursePlayer: lessons in sections, the first open one plays; 90 % completes it and fills the course bar", () => {
  const p = virtual(), done = [];
  const m = mount(() => h(CoursePlayer, { sections, completed: ["l1"], player: { player: p }, notesKey: false, onComplete: (l) => done.push(l.id) }));
  const root = m.el.querySelector(".m-cp");
  assert.ok(root.querySelector(".m-vp video"));
  assert.equal(root.querySelectorAll(".m-cp-lessons .m-epl-row").length, 2, "the season of the lesson playing (a picker for the others)");
  assert.equal(root.querySelector(".m-cp-course-label").textContent, "1 of 3 lessons complete");
  assert.equal(p.item().src, "demo:l2", "the first lesson not completed");
  p.seek(185);
  assert.deepEqual(done, ["l2"]);
  assert.equal(root.querySelector(".m-cp-course-label").textContent, "2 of 3 lessons complete");
  assert.deepEqual([...root.querySelectorAll(".m-cp-views [role=radio]")].map((b) => b.textContent), ["Lessons", "Notes", "Transcript"]);
});

test("CoursePlayer: a note keeps the moment typing started, seeks, is removed; notes are stored", () => {
  const p = virtual(), changes = [];
  const m = mount(() => h(CoursePlayer, { sections, player: { player: p }, view: "notes", notesKey: "test-cp-notes", onNotesChange: (n) => changes.push(n.length) }));
  const root = m.el.querySelector(".m-cp");
  assert.match(root.querySelector(".m-cp-empty").textContent, /No notes yet/);
  p.seek(42);
  const field = root.querySelector("input.m-cp-note-field, .m-cp-note-field input");
  field.value = "Signals are getters";
  field.dispatchEvent(new Event("input", { bubbles: true }));
  p.seek(60);
  field.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  const note = root.querySelector(".m-cp-note");
  assert.match(note.textContent, /0:42.*Signals are getters/);
  note.querySelector(".m-cp-note-time").click();
  assert.equal(Math.round(p.time()), 42);
  m.dispose();
  const m2 = mount(() => h(CoursePlayer, { sections, player: { player: virtual() }, view: "notes", notesKey: "test-cp-notes" }));
  const again = m2.el.querySelector(".m-cp-note");
  assert.ok(again, "stored");
  again.querySelector(".m-cp-note-remove").click();
  assert.equal(m2.el.querySelector(".m-cp-note"), null);
  assert.deepEqual(changes, [1]);
});

test("CoursePlayer: a lesson pick, the end starts the next; parts off and own labels", () => {
  const p = virtual(), changed = [];
  const m = mount(() => h(CoursePlayer, { sections, player: { player: p }, notesKey: false, onLessonChange: (l) => changed.push(l.id),
    parts: { notes: false, transcript: false, progress: false }, labels: { lessons: "Course" }, class: "mine" }));
  const root = m.el.querySelector(".m-cp");
  assert.ok(root.classList.contains("mine"));
  assert.equal(root.querySelector(".m-cp-views"), null, "one view: no switch");
  assert.equal(root.querySelector(".m-cp-course"), null);
  root.querySelectorAll(".m-cp-lessons .m-epl-row")[1].click();
  assert.deepEqual(changed, ["l1", "l2"]);
  p.seek(199); p.play(); run(1500);
  assert.equal(changed.at(-1), "l3", "the end starts the next lesson");
});
