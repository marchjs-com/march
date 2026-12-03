import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { KaraokeScore } = await import("./index.ts");
const { midiToHz, parseNoteTrack } = await import("../../../av/pitch.ts");
// the test DOM speaks Turkish (installDom), so the texts below are the Turkish ones
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose: () => { dispose(); el.remove(); } }; };
const tick = () => new Promise((r) => setTimeout(r, 0));

// a fake microphone: an AudioSource-like PitchSource whose voice is a sine at `hz` (0 = silence); readings are pushed
// by the test through onUpdate, like march/audio does on the engine's clock
function fakeSource({ active = false } = {}) {
  const hz = signal(0), subs = new Set();
  let on = active, uses = 0, stops = 0;
  return {
    hz, get uses() { return uses; }, get stops() { return stops; },
    sampleRate: () => 48000,
    active: () => on,
    error: () => null,
    start: async () => { on = true; },
    stop: () => { on = false; stops++; },
    use: () => { uses++; return () => { uses--; }; },
    onUpdate: (fn) => { subs.add(fn); return () => subs.delete(fn); },
    waveform(out) { const f = hz.peek(); for (let i = 0; i < out.length; i++) out[i] = f ? 0.5 * Math.sin((2 * Math.PI * f * i) / 48000) : 0; return out; },
    emit() { for (const fn of subs) fn(this); },
  };
}
// a fake player: only what KaraokeScore reads and drives
const fakePlayer = () => { const time = signal(0), ended = signal(false), seeks = []; let plays = 0; return { time, ended, seeks, get plays() { return plays; }, seek: (s) => { seeks.push(s); time.set(s); }, play: async () => { plays++; } }; };

const NOTES = parseNoteTrack("0 1 A4\n1 2 C5\n2 3 E5\n3.5 4.5 D5\n4.5 5.5 C5");
// sing from `a` to `b` in 1/50 s steps: `cents(t)` off the note sounding (null = silent)
const sing = (p, src, a, b, cents = () => 0) => {
  for (let t = a; t <= b + 1e-9; t += 0.02) {
    p.time.set(t);
    const n = NOTES.find((x) => x.start <= t && t < x.end), c = cents(t);
    src.hz.set(n && c != null ? midiToHz(n.midi + c / 100) : 0);
    src.emit();
  }
};

test("KaraokeScore: a group with a lane, the score at 0, a start button; the button starts the source and listens", async () => {
  const src = fakeSource();
  const listen = [];
  const m = mount(() => h(KaraokeScore, { notes: NOTES, time: 0, source: src, motion: false, onListen: (on) => listen.push(on) }));
  const root = m.el.querySelector(".m-ks");
  assert.equal(root.getAttribute("role"), "group");
  assert.equal(root.getAttribute("aria-label"), "Karaoke puanı");
  assert.equal(m.el.querySelector(".m-ks-lane").getAttribute("role"), "img");
  assert.equal(m.el.querySelector(".m-ks-lane canvas").getAttribute("aria-hidden"), "true");
  assert.ok(m.el.querySelector(".m-ks-score .m-roll"), "the score is a CountRoll");
  const btn = m.el.querySelector(".m-ks-start");
  assert.equal(btn.textContent.trim(), "Mikrofonu aç");
  btn.click();
  await tick(); await tick();
  assert.ok(src.active());
  assert.equal(src.uses, 1, "keeps the source's readings fresh while shown");
  assert.deepEqual(listen, [true]);
  assert.ok(root.classList.contains("is-listening"));
  assert.equal(m.el.querySelector(".m-ks-start").textContent.trim(), "Mikrofonu kapat");
  m.el.querySelector(".m-ks-start").click();
  assert.deepEqual(listen, [true, false]);
  assert.equal(src.stops, 1, "a source it started is stopped");
  assert.equal(src.uses, 0);
  m.dispose();
});

test("KaraokeScore: scoring through a fake source — hits, streak, per-note callbacks, a rated line, polite announcement", async () => {
  const p = fakePlayer(), src = fakeSource({ active: true });
  const judged = [], rated = [], scores = [];
  const m = mount(() => h(KaraokeScore, {
    notes: NOTES, player: p, source: src, motion: false,
    onNote: (i, r) => judged.push([i, r.state]), onLine: (r) => rated.push(r), onScore: (st) => scores.push(Math.round(st.score)),
  }));
  await tick();
  assert.ok(m.el.querySelector(".m-ks").classList.contains("is-listening"), "an active source is scored at once");
  sing(p, src, 0, 3.2); // three notes on pitch
  assert.deepEqual(judged, [[0, "hit"], [1, "hit"], [2, "hit"]]);
  assert.deepEqual(scores, [100, 100, 100], "onScore per judged note, not per frame");
  const streak = m.el.querySelector(".m-ks-streak");
  assert.ok(streak.classList.contains("is-on"));
  assert.equal(streak.querySelector(".m-ks-streak-n").textContent, "×3");
  assert.equal(streak.getAttribute("data-level"), "1");
  assert.equal(rated.length, 1, "the first phrase (0–3 s) is rated: " + JSON.stringify(rated));
  assert.equal(rated[0].tone, "perfect");
  assert.equal(rated[0].label, "Mükemmel!");
  assert.equal(m.el.querySelector(".m-ks-rating").getAttribute("data-tone"), "perfect");
  assert.equal(m.el.querySelector("[role=status][aria-live=polite]").textContent, "Mükemmel!: 100 puan");
  sing(p, src, 3.22, 5.7, () => 250); // the last phrase a whole tone and a quarter off
  assert.deepEqual(judged.slice(3), [[3, "miss"], [4, "miss"]]);
  assert.equal(m.el.querySelector(".m-ks-streak").classList.contains("is-on"), false, "a miss breaks the streak");
  assert.equal(rated[1].tone, "miss");
  assert.equal(rated[1].label, "Kaçtı");
  m.dispose();
  assert.equal(src.stops, 0, "a source it did not start keeps running");
});

test("KaraokeScore: the end shows the summary; Sing again resets, seeks to 0 and plays", async () => {
  const p = fakePlayer(), src = fakeSource({ active: true });
  let finished = null, restarts = 0;
  const m = mount(() => h(KaraokeScore, { notes: NOTES, player: p, source: src, motion: false, onFinish: (st) => { finished = st.score; }, onRestart: () => restarts++ }));
  await tick();
  sing(p, src, 0, 5.6, (t) => (t < 3 ? 0 : 30));
  assert.ok(m.el.querySelector(".m-ks").classList.contains("is-done"));
  const card = m.el.querySelector(".m-ks-summary");
  assert.ok(card, "a summary card");
  assert.equal(card.querySelector(".m-ks-final-n").textContent, String(Math.round(finished)));
  assert.equal(card.querySelectorAll(".m-ks-stat").length, 3);
  assert.equal(card.querySelector(".m-ks-stat-value").textContent, "5/5");
  assert.equal(m.el.querySelector("[role=status]").textContent, `Son puan: ${Math.round(finished)}`);
  card.querySelector(".m-ks-again").click();
  assert.deepEqual(p.seeks, [0]);
  assert.equal(p.plays, 1);
  assert.equal(restarts, 1);
  assert.equal(m.el.querySelector(".m-ks-summary"), null);
  assert.equal(m.el.querySelector(".m-ks-score-value .m-sr-only").textContent, "0");
  m.dispose();
});

test("KaraokeScore: difficulty sets the tolerance; octaves count unless octaveFree={false}; ratings and labels replaceable", async () => {
  const run = async (props, cents) => {
    const p = fakePlayer(), src = fakeSource({ active: true }), judged = [];
    const m = mount(() => h(KaraokeScore, { notes: NOTES, player: p, source: src, motion: false, onNote: (i, r) => judged.push(r.state), ...props }));
    await tick();
    sing(p, src, 0, 1.1, () => cents);
    const html = m.el;
    return { judged, html, dispose: m.dispose };
  };
  let r = await run({ difficulty: "easy" }, 70); assert.deepEqual(r.judged, ["hit"]); r.dispose();
  r = await run({ difficulty: "hard" }, 70); assert.deepEqual(r.judged, ["miss"]); r.dispose();
  r = await run({ difficulty: 100 }, 90); assert.deepEqual(r.judged, ["hit"]); r.dispose();
  r = await run({}, -1200); assert.deepEqual(r.judged, ["hit"], "an octave down is on pitch"); r.dispose();
  r = await run({ octaveFree: false }, -1200); assert.deepEqual(r.judged, ["miss"]); r.dispose();

  const p = fakePlayer(), src = fakeSource({ active: true }), seen = [];
  const m = mount(() => h(KaraokeScore, {
    notes: NOTES, player: p, source: src, motion: false, ratings: [{ min: 50, label: "Süper", tone: "a" }, { min: 0, label: "Tekrar", tone: "b" }],
    labels: { score: "Skor", line: (x) => `${x.label}!`, group: "Şarkı oyunu" }, rating: (x) => { seen.push(x.label); return h("b", { class: "own-rating" }, x.label); },
  }));
  await tick();
  assert.equal(m.el.querySelector(".m-ks-score-label").textContent, "Skor");
  assert.equal(m.el.querySelector(".m-ks").getAttribute("aria-label"), "Şarkı oyunu");
  sing(p, src, 0, 3.2);
  assert.deepEqual(seen, ["Süper"]);
  assert.equal(m.el.querySelector(".own-rating").textContent, "Süper");
  assert.equal(m.el.querySelector("[role=status]").textContent, "Süper!");
  m.dispose();
});

test("KaraokeScore: parts can be turned off or replaced; requestSource; text notes; lyrics compose LyricsView", async () => {
  const src = fakeSource();
  let asked = 0;
  const m = mount(() => h(KaraokeScore, {
    notes: "bpm 60\n@0 A4:1 C5:1", time: 0, counter: false, streak: (s) => h("i", { class: "own-streak" }, () => String(s())), summary: false,
    startButton: (toggle, on) => h("span", { class: "own-start", onClick: toggle }, () => (on() ? "on" : "off")),
    requestSource: async () => { asked++; return src; }, lyrics: "[00:00.00]La la\n[00:02.00]", lyricsLook: "single",
  }));
  assert.equal(m.el.querySelector(".m-ks-score"), null);
  assert.equal(m.el.querySelector(".own-streak").textContent, "0");
  assert.ok(m.el.querySelector(".m-ks-lyrics.m-lyrics.m-lyrics-single"), "LyricsView in the single look");
  m.el.querySelector(".own-start").click();
  await tick(); await tick();
  assert.equal(asked, 1);
  assert.equal(m.el.querySelector(".own-start").textContent, "on");
  m.dispose();
  assert.equal(src.stops, 1, "a requested source is stopped on unmount");
});

test("KaraokeScore: without a source and requestSource the button says there is no microphone", async () => {
  const m = mount(() => h(KaraokeScore, { notes: NOTES, time: 0 }));
  m.el.querySelector(".m-ks-start").click();
  await tick(); await tick();
  assert.equal(m.el.querySelector(".m-ks-error").getAttribute("role"), "alert");
  assert.equal(m.el.querySelector(".m-ks-error").textContent, "Mikrofon bulunamadı");
  m.dispose();
});
