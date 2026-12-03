import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const M = await import("./index.ts");
const { CaptionEditor } = M;
// the test DOM speaks Turkish (installDom), so the texts below are the Turkish ones

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, init); el.dispatchEvent(e); return e; };
const key = (el, k, more = {}) => fire(el, "keydown", { key: k, ...more });
const ptr = (el, type, x, more = {}) => fire(el, type, { clientX: x, clientY: 5, pointerId: 1, pointerType: "mouse", button: 0, ...more });
const tick = () => new Promise((r) => setTimeout(r, 0));

const TRACK = { lang: "tr", format: "srt", cues: [
  { start: 1, end: 3, text: "Sabah ışığı pencerede" },
  { start: 4, end: 6, text: "kahvem soğudu, sen yoksun" },
  { start: 7, end: 9, text: "rüzgâr getirdi adımı" },
] };
const stand = (t0 = 0) => {
  const time = signal(t0), playing = signal(false);
  return { time, playing, waiting: () => false, ended: () => false, duration: () => 12, live: () => false, buffered: () => [], volume: () => 1, muted: () => false, rate: () => 1, preservePitch: () => true,
    loop: () => null, error: () => null, item: () => null, chapters: () => [], element: () => null,
    play: async () => playing.set(true), pause: () => playing.set(false), toggle: async () => playing.set(!playing.peek()), seek: (s) => time.set(s), skip: () => {},
    setVolume() {}, setMuted() {}, setRate() {}, setPreservePitch() {}, setLoop() {}, load() {}, attach() {}, on: () => () => {}, dispose() {} };
};

test("model: split (time, caret, words), merge, insert, delete, retime, replace", () => {
  let r = M.splitCue(TRACK, 0, 2);
  assert.equal(r.index, 1);
  assert.deepEqual(r.track.cues.slice(0, 2).map((c) => [c.start, c.end, c.text]), [[1, 2, "Sabah ışığı"], [2, 3, "pencerede"]]);
  r = M.splitCue(TRACK, 1, null, 7); // caret after "kahvem "
  assert.deepEqual(r.track.cues.slice(1, 3).map((c) => c.text), ["kahvem", "soğudu, sen yoksun"]);
  const w = { ...TRACK, cues: [{ start: 0, end: 2, text: "a b c", words: [{ start: 0, end: 0.5, text: "a " }, { start: 0.5, end: 1.2, text: "b " }, { start: 1.2, end: 2, text: "c" }] }] };
  r = M.splitCue(w, 0, 1.1);
  assert.deepEqual(r.track.cues.map((c) => [c.text, c.words.length, c.end]), [["a b", 2, 1.2], ["c", 1, 2]]);
  const m = M.mergeCues(r.track, 0);
  assert.equal(m.cues.length, 1);
  assert.equal(m.cues[0].text, "a b c");
  assert.equal(m.cues[0].words.length, 3);
  const ins = M.insertCue(TRACK, 3.2);
  assert.equal(ins.index, 1);
  assert.equal(ins.track.cues[1].end, 4); // stops where the next starts
  assert.equal(M.deleteCues(TRACK, [0, 2]).cues.length, 1);
  assert.deepEqual(M.retimeCues(TRACK, [1], (x) => x + 0.5).cues.map((c) => c.start), [1, 4.5, 7]);
  const fps = M.retimeCues(TRACK, null, (x) => (x * 25) / (24000 / 1001));
  assert.ok(Math.abs(fps.cues[2].start - 7.3) < 0.01);
  const rep = M.replaceText(TRACK, "SEN", "o");
  assert.equal(rep.count, 1);
  assert.equal(rep.track.cues[1].text, "kahvem soğudu, o yoksun");
  assert.equal(M.fieldTime(83.4), "1:23.40");
  assert.equal(M.snapTo(4.03, [4, 6], 0.08), 4);
  assert.equal(M.snapTo(4.3, [4, 6], 0.08), null);
});

test("model: tap-to-sync stamps lines (the rest slides along) and words", () => {
  let st = { cue: 0, word: 0 };
  let tk = TRACK;
  let r = M.tapStamp(tk, st, 4.5, "line");
  assert.equal(r.track.cues[0].start, 4.5);
  assert.equal(r.track.cues[0].end, 6.5);
  assert.equal(r.track.cues[1].start, 6.5); // pushed after the stamped one
  assert.deepEqual(r.next, { cue: 1, word: 0 });
  r = M.tapStamp(r.track, r.next, 6, "line");
  assert.equal(r.track.cues[0].end, 6); // the previous line ends at the tap
  assert.equal(r.track.cues[1].start, 6);
  // words: the cue gets syllable times first; each tap starts a word and ends the one before
  r = M.tapStamp(tk, st, 1.2, "word");
  const ws = r.track.cues[0].words;
  assert.ok(ws.length > 3);
  assert.equal(ws[0].start, 1.2);
  assert.deepEqual(r.next, { cue: 0, word: 1 });
  r = M.tapStamp(r.track, r.next, 1.9, "word");
  assert.equal(r.track.cues[0].words[0].end, 1.9);
  assert.equal(r.track.cues[0].words[1].start, 1.9);
});

test("CaptionEditor: rows, blocks, roles; inline issues with a one-click fix; CPS meter", () => {
  const fast = { cues: [...TRACK.cues, { start: 9.5, end: 9.7, text: "çok hızlı okunacak kadar uzun bir satır" }] };
  const m = mount(() => h(CaptionEditor, { track: fast, player: stand(), motion: false }));
  const root = m.el.querySelector(".m-ce");
  assert.equal(root.getAttribute("role"), "region");
  assert.equal(root.getAttribute("aria-label"), "Altyazı düzenleyici");
  const grid = m.el.querySelector(".m-ce-list");
  assert.equal(grid.getAttribute("role"), "grid");
  assert.equal(m.el.querySelectorAll(".m-ce-list [role=row]").length, 5);
  const blocks = m.el.querySelectorAll(".m-ce-cue");
  assert.equal(blocks.length, 4);
  assert.equal(blocks[0].getAttribute("aria-label"), "İpucu 1: Sabah ışığı pencerede");
  const grip = blocks[0].querySelector(".m-ce-grip-start");
  assert.equal(grip.getAttribute("role"), "slider");
  assert.equal(grip.getAttribute("aria-valuetext"), "0:01.00");
  const rows = m.el.querySelectorAll(".m-ce-row[aria-selected]");
  assert.ok(rows[3].classList.contains("is-issue"));
  assert.ok(rows[3].querySelector(".m-ce-issue-text").textContent.length > 5);
  const meter = rows[3].querySelector("[role=meter]");
  assert.ok(meter.classList.contains("is-over"));
  rows[3].querySelector(".m-ce-fix").click();
  assert.ok(!m.el.querySelectorAll(".m-ce-row[aria-selected]")[3].classList.contains("is-issue"));
  m.dispose();
});

test("CaptionEditor: dragging a block moves the cue (snaps to a neighbour, Alt frees it); an edge retimes; undo", async () => {
  const track = signal(TRACK);
  const m = mount(() => h(CaptionEditor, { track, setTrack: (v) => track.set(v), player: stand(0), zoom: 100, motion: false }));
  const b = m.el.querySelectorAll(".m-ce-cue")[1];
  // 4.0 → +50 px = +0.5 s: nothing within 8 px, rounded to 0.01
  ptr(b, "pointerdown", 400);
  ptr(document, "pointermove", 420);
  ptr(document, "pointermove", 450);
  ptr(document, "pointerup", 450);
  assert.deepEqual([track().cues[1].start, track().cues[1].end], [4.5, 6.5]);
  // +48 px: the end lands 2 px before the next cue's start and snaps to it (7)
  ptr(b, "pointerdown", 500);
  ptr(document, "pointermove", 520);
  ptr(document, "pointermove", 548);
  ptr(document, "pointerup", 548);
  assert.deepEqual([track().cues[1].start, track().cues[1].end], [5, 7]);
  // Alt: no snapping
  ptr(b, "pointerdown", 500);
  ptr(document, "pointermove", 510, { altKey: true });
  ptr(document, "pointermove", 501, { altKey: true });
  ptr(document, "pointerup", 501, { altKey: true });
  assert.ok(Math.abs(track().cues[1].end - 7.01) < 1e-6);
  // the end edge: drag by -50 px → half a second shorter
  const end = b.querySelector(".m-ce-grip-end");
  ptr(end, "pointerdown", 700);
  ptr(document, "pointermove", 680);
  ptr(document, "pointermove", 650, { altKey: true });
  ptr(document, "pointerup", 650, { altKey: true });
  assert.ok(Math.abs(track().cues[1].end - 6.51) < 1e-6);
  // Ctrl+Z undoes the edge drag in one step
  key(b, "z", { ctrlKey: true });
  assert.ok(Math.abs(track().cues[1].end - 7.01) < 1e-6);
  key(b, "z", { ctrlKey: true, shiftKey: true });
  assert.ok(Math.abs(track().cues[1].end - 6.51) < 1e-6);
  m.dispose();
});

test("CaptionEditor: tap-to-sync with Space while playing; Ctrl+Z takes the stamp back", async () => {
  const track = signal(TRACK);
  const p = stand(0);
  const m = mount(() => h(CaptionEditor, { track, setTrack: (v) => track.set(v), player: p, tap: "line", motion: false }));
  const root = m.el.querySelector(".m-ce");
  assert.ok(m.el.querySelector(".m-ce-tapbar"));
  key(root, " "); // paused: the first Space plays
  assert.equal(p.playing(), true);
  p.time.set(2.5);
  key(root, " ");
  assert.equal(track().cues[0].start, 2.5);
  p.time.set(5);
  m.el.querySelector(".m-ce-tap").click();
  assert.equal(track().cues[0].end, 5);
  assert.equal(track().cues[1].start, 5);
  assert.match(m.el.querySelector(".m-ce-tapnext").textContent, /rüzgâr/);
  key(root, "z", { ctrlKey: true });
  assert.equal(track().cues[1].start, 4.5); // where the first stamp slid it
  assert.match(m.el.querySelector(".m-ce-tapnext").textContent, /kahvem/);
  m.dispose();
});

test("CaptionEditor: S splits at the playhead, M merges, Delete removes, Alt+→ nudges the selection", () => {
  const track = signal(TRACK);
  const p = stand(2);
  const m = mount(() => h(CaptionEditor, { track, setTrack: (v) => track.set(v), player: p, motion: false }));
  const blocks = () => m.el.querySelectorAll(".m-ce-cue");
  fire(blocks()[0], "focus");
  key(blocks()[0], "s");
  assert.equal(track().cues.length, 4);
  assert.deepEqual([track().cues[0].end, track().cues[1].start], [2, 2]);
  fire(blocks()[0], "focus");
  key(blocks()[0], "m");
  assert.equal(track().cues.length, 3);
  assert.equal(track().cues[0].text, "Sabah ışığı pencerede");
  fire(blocks()[1], "focus");
  key(blocks()[1], "ArrowRight", { altKey: true });
  assert.equal(track().cues[1].start, 4.05);
  key(blocks()[1], "Delete");
  assert.equal(track().cues.length, 2);
  m.dispose();
});

test("CaptionEditor: list edits (time field accepts 1:23.4, text), batch shift and fps, find/replace", async () => {
  const track = signal(TRACK);
  const m = mount(() => h(CaptionEditor, { track, setTrack: (v) => track.set(v), player: stand(), motion: false }));
  const start = m.el.querySelectorAll(".m-ce-start input, input.m-ce-start")[2];
  start.value = "0:07.5";
  fire(start, "input");
  fire(start, "keydown", { key: "Enter" });
  assert.equal(track().cues[2].start, 7.5);
  const text = m.el.querySelectorAll("textarea.m-ce-text")[0];
  text.value = "Sabah ışığı odada";
  fire(text, "input");
  assert.equal(track().cues[0].text, "Sabah ışığı odada");
  m.el.querySelector(".m-ce-retime").click();
  m.el.querySelector(".m-ce-shift").click(); // default +100 ms, all cues
  assert.deepEqual(track().cues.map((c) => c.start), [1.1, 4.1, 7.6]);
  m.el.querySelector(".m-ce-fps-a").click();
  assert.ok(Math.abs(track().cues[0].start - 1.1 * 25 / (24000 / 1001)) < 0.002);
  m.el.querySelector(".m-ce-findbtn").click();
  const [find, repl] = [m.el.querySelector("input.m-ce-find"), m.el.querySelector("input.m-ce-repl")];
  find.value = "rüzgâr"; fire(find, "input");
  repl.value = "deniz"; fire(repl, "input");
  m.el.querySelector(".m-ce-replace").click();
  assert.equal(track().cues[2].text, "deniz getirdi adımı");
  assert.match(m.el.querySelector(".m-ce-count").textContent, /1/);
  m.dispose();
});

test("CaptionEditor: export writes any format through march/captions (onExport), copy text is SRT; transcribe only with the hook", async () => {
  const got = [];
  const m = mount(() => h(CaptionEditor, { track: TRACK, player: stand(), formats: ["srt", "vtt", "lrc"], onExport: (f, s) => got.push([f, s]), motion: false }));
  assert.equal(m.el.querySelector(".m-ce-transcribe"), null);
  m.el.querySelector(".m-ce-export").click();
  await tick();
  const items = [...document.querySelectorAll("[role=menuitem]")];
  assert.deepEqual(items.map((x) => x.textContent.trim()), ["SRT", "VTT", "LRC"]);
  items[1].click();
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(got[0][0], "vtt");
  assert.match(got[0][1], /^WEBVTT/);
  assert.match(got[0][1], /00:00:01\.000 --> 00:00:03\.000/);
  m.dispose();
  const asked = [];
  const n = mount(() => h(CaptionEditor, { player: stand(), media: null, transcribe: async (a, o) => { asked.push(o.lang); return { cues: [{ start: 0, end: 1, text: "merhaba" }] }; } }));
  n.el.querySelector(".m-ce-transcribe").click();
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(asked, ["tr"]);
  assert.equal(n.el.querySelectorAll(".m-ce-row[aria-selected]").length, 1);
  n.dispose();
});

test("CaptionEditor: pasted plain lines become cues ready to tap; parts turn off; labels replace texts", async () => {
  const m = mount(() => h(CaptionEditor, { player: stand(), parts: { overview: false, waveform: false, status: false }, labels: { editor: "Şiir", split: "Kes" } }));
  const root = m.el.querySelector(".m-ce");
  assert.equal(root.getAttribute("aria-label"), "Şiir");
  assert.equal(m.el.querySelector(".m-ce-split").textContent.trim(), "Kes");
  assert.equal(m.el.querySelector(".m-ce-overview"), null);
  assert.equal(m.el.querySelector(".m-ce-status"), null);
  assert.ok(m.el.querySelector(".m-ce-empty"));
  fire(root, "paste", { clipboardData: { files: [], getData: () => "Bir kuş kondu\ndalıma\n\nsabah oldu" } });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(m.el.querySelectorAll(".m-ce-cue").length, 3);
  assert.equal(m.el.querySelector(".m-ce-empty"), null);
  m.dispose();
});

test("CaptionEditor: peaks draw bars under the cues; a waveform node replaces them", () => {
  const m = mount(() => [h(CaptionEditor, { class: "a", track: TRACK, player: stand(), peaks: [0.2, 0.8, 0.5] }), h(CaptionEditor, { class: "b", track: TRACK, player: stand(), waveform: h("i", { class: "mine" }) })]);
  assert.equal(m.el.querySelectorAll(".a .m-ce-peaks rect").length, 3);
  assert.ok(m.el.querySelector(".b .m-ce-wave .mine"));
  m.dispose();
});

test("CaptionEditor: a dropped file is decoded (charset found) and its format shown; one undo step", async () => {
  const m = mount(() => h(CaptionEditor, { player: stand(), motion: false }));
  const root = m.el.querySelector(".m-ce");
  // "İşık güneş" in windows-1254 (not UTF-8)
  const bytes = new Uint8Array([...new TextEncoder().encode("1\n00:00:01,000 --> 00:00:02,500\n"), 0xdd, 0xfe, 0xfd, 0x6b, 0x20, 0x67, 0xfc, 0x6e, 0x65, 0xfe, 0x0a]);
  const file = new File([bytes], "film.srt");
  const dt = { types: ["Files"], files: [file] };
  fire(root, "dragenter", { dataTransfer: dt });
  assert.ok(root.classList.contains("is-over"));
  fire(root, "drop", { dataTransfer: dt });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(m.el.querySelector(".m-ce-format").textContent, "SRT");
  assert.equal(m.el.querySelector(".m-ce-charset").textContent, "WINDOWS-1254");
  assert.equal(m.el.querySelector("textarea.m-ce-text").value, "İşık güneş");
  key(root, "z", { ctrlKey: true });
  assert.equal(m.el.querySelectorAll(".m-ce-cue").length, 0);
  m.dispose();
});

test("CaptionEditor: word grips of the selected cue are sliders; dragging one retimes the word boundary", () => {
  const track = signal({ cues: [{ start: 0, end: 2, text: "bir iki üç", words: [{ start: 0, end: 0.6, text: "bir " }, { start: 0.6, end: 1.3, text: "iki " }, { start: 1.3, end: 2, text: "üç" }] }] });
  const m = mount(() => h(CaptionEditor, { track, setTrack: (v) => track.set(v), player: stand(5), zoom: 100, motion: false }));
  const b = m.el.querySelector(".m-ce-cue");
  fire(b, "focus");
  const grips = b.querySelectorAll(".m-ce-word-grip");
  assert.equal(grips.length, 3);
  assert.equal(grips[1].getAttribute("role"), "slider");
  assert.equal(grips[1].getAttribute("aria-valuetext"), "iki 0:00.60");
  ptr(grips[1], "pointerdown", 60);
  ptr(document, "pointermove", 70);
  ptr(document, "pointermove", 80);
  ptr(document, "pointerup", 80);
  assert.deepEqual([track().cues[0].words[0].end, track().cues[0].words[1].start], [0.8, 0.8]);
  key(grips[1], "ArrowRight");
  assert.equal(track().cues[0].words[1].start, 0.82);
  m.dispose();
});
