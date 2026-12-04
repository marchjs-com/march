import { test } from "node:test";
import assert from "node:assert/strict";
const { detectPitch, hzToMidi, midiToHz, midiToName, nameToMidi, isBlackKey, centsOff, parseNoteTrack, scorer, demoSinger } = await import("./pitch.ts");

const SR = 48000;
const sine = (hz, n = 2048, sr = SR, amp = 0.5) => { const b = new Float32Array(n); for (let i = 0; i < n; i++) b[i] = amp * Math.sin((2 * Math.PI * hz * i) / sr); return b; };
// a voice-like tone: harmonics on top of the fundamental
const voice = (hz, n = 2048, sr = SR) => { const b = new Float32Array(n); for (let i = 0; i < n; i++) { const w = (2 * Math.PI * hz * i) / sr; b[i] = 0.4 * Math.sin(w) + 0.25 * Math.sin(2 * w + 0.3) + 0.12 * Math.sin(3 * w + 1); } return b; };
const cents = (a, b) => 1200 * Math.log2(a / b);

test("detectPitch: exact sines from 82 Hz to 1 kHz within 3 cents, clear", () => {
  for (const hz of [82.41, 110, 196, 261.63, 440, 659.25, 987.77]) {
    const r = detectPitch(sine(hz), SR);
    assert.ok(r, `${hz} found`);
    assert.ok(Math.abs(cents(r.hz, hz)) < 3, `${hz} → ${r.hz}`);
    assert.ok(r.clarity > 0.9, `clarity ${r.clarity}`);
  }
});

test("detectPitch: harmonics do not fool it into an octave; 22050 Hz and short buffers work; `out` is reused", () => {
  for (const hz of [130.81, 220, 523.25]) {
    const r = detectPitch(voice(hz), SR);
    assert.ok(Math.abs(cents(r.hz, hz)) < 5, `${hz} → ${r.hz}`);
  }
  const low = detectPitch(sine(440, 1024, 22050), 22050);
  assert.ok(Math.abs(cents(low.hz, 440)) < 5);
  const out = { hz: 0, clarity: 0 };
  assert.equal(detectPitch(sine(330), SR, {}, out), out);
  assert.ok(Math.abs(cents(out.hz, 330)) < 3);
});

test("detectPitch: silence and quiet input are null; white noise is unclear", () => {
  assert.equal(detectPitch(new Float32Array(2048), SR), null);
  assert.equal(detectPitch(sine(440, 2048, SR, 0.005), SR), null);
  let seed = 3; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const noise = new Float32Array(2048).map(() => rnd() * 2 - 1);
  const r = detectPitch(noise, SR);
  assert.ok(!r || r.clarity < 0.5, `noise clarity ${r?.clarity}`);
});

test("notes: hz ↔ midi, names (sharps, flats), cents with and without octaves", () => {
  assert.equal(hzToMidi(440), 69);
  assert.ok(Math.abs(midiToHz(60) - 261.6256) < 1e-3);
  assert.equal(midiToName(69), "A4");
  assert.equal(midiToName(61), "C#4");
  assert.equal(midiToName(70, true), "Bb4");
  assert.equal(midiToName(59.6), "C4");
  assert.equal(nameToMidi("A4"), 69);
  assert.equal(nameToMidi("C#5"), 73);
  assert.equal(nameToMidi("Db5"), 73);
  assert.equal(nameToMidi("c-1"), 0);
  assert.equal(nameToMidi("64"), 64);
  assert.ok(Number.isNaN(nameToMidi("H2")));
  assert.ok(Math.abs(centsOff(220, 69)) < 1e-9, "an octave down is on pitch");
  assert.ok(Math.abs(centsOff(220, 69, false) + 1200) < 1e-9);
  assert.ok(Math.abs(centsOff(midiToHz(69.3), 69) - 30) < 1e-6);
});

test("parseNoteTrack: JSON objects / tuples / names, text lines, runs with rests, bpm", () => {
  assert.deepEqual(parseNoteTrack([{ start: 1, end: 1.5, midi: 69 }, [0, 0.5, "C4"]]), [{ start: 0, end: 0.5, midi: 60 }, { start: 1, end: 1.5, midi: 69 }]);
  assert.deepEqual(parseNoteTrack('{"bpm":120,"notes":[{"time":2,"dur":1,"note":"E4","text":"la"}]}'), [{ start: 1, end: 1.5, midi: 64, text: "la" }]);
  const t = parseNoteTrack("# a tune\n0 0.5 A4\n0.5 +0.5 C5 la la\nbpm 120\n@4 E5:.5 r:.5 D5:1\n");
  assert.deepEqual(t.map((n) => [n.start, n.end, n.midi]), [[0, 0.5, 69], [0.5, 1, 72], [2, 2.25, 76], [2.5, 3, 74]]);
  assert.equal(t[1].text, "la la");
  assert.deepEqual(parseNoteTrack("nonsense\n1 0 A4"), []);
});

// a fake melody: four notes, a rest, two more
const MELODY = parseNoteTrack("0 1 A4\n1 2 C5\n2 3 E5\n3 4 D5\n5 6 C5\n6 7 A4");
const sing = (s, from, to, hzOf, step = 1 / 60) => { let st; for (let t = from; t < to + 1e-9; t += step) st = s.feed(t, hzOf(t), 0.95); return st; };

test("scorer: perfect singing scores 100 with a growing streak; judged when each note ends", () => {
  const judged = [];
  const s = scorer({ notes: MELODY, onJudge: (i, r) => judged.push([i, r.state]) });
  let st = sing(s, 0, 0.99, () => 440);
  assert.equal(st.judged, 0, "the first note is still open");
  assert.equal(st.current, 0);
  assert.ok(st.onPitch);
  st = sing(s, 1, 7.05, (t) => { const i = s.noteAt(t); return i < 0 ? null : midiToHz(MELODY[i].midi); });
  assert.equal(st.hits, 6);
  assert.equal(st.misses, 0);
  assert.equal(st.streak, 6);
  assert.equal(st.bestStreak, 6);
  assert.ok(st.score > 99, `score ${st.score}`);
  assert.equal(st.accuracy, 1);
  assert.ok(st.done);
  assert.deepEqual(judged.map((j) => j[0]), [0, 1, 2, 3, 4, 5]);
});

test("scorer: tolerance in cents, octave-free by default, silence is a miss, the streak breaks", () => {
  const on = (cents) => (t) => { const i = MELODY.findIndex((n) => n.start <= t && t < n.end); return i < 0 ? null : midiToHz(MELODY[i].midi + cents / 100); };
  const s = scorer({ notes: MELODY, tolerance: 50 });
  sing(s, 0, 0.99, on(-1200)); // an octave down: on pitch
  sing(s, 1, 1.99, on(30)); // 30 cents sharp: inside 50
  sing(s, 2, 2.99, () => null); // silent
  sing(s, 3, 4.5, on(200)); // a whole tone off
  const r = s.state.perNote;
  assert.deepEqual(r.slice(0, 4).map((x) => x.state), ["hit", "hit", "miss", "miss"]);
  assert.ok(Math.abs(r[1].cents - 30) < 1);
  assert.equal(r[2].voiced, 0);
  assert.equal(r[3].accuracy, 0);
  assert.equal(s.state.streak, 0);
  assert.equal(s.state.bestStreak, 2);
  assert.equal(s.state.hits, 2);
  assert.ok(Math.abs(s.state.score - 50) < 3, `two of four equal notes: ${s.state.score}`);

  const hard = scorer({ notes: MELODY, tolerance: 20, octaveFree: false });
  sing(hard, 0, 1.05, on(-1200));
  assert.equal(hard.state.perNote[0].state, "miss", "not octave-free: an octave down is wrong");
  sing(hard, 1.06, 2.05, on(30));
  assert.equal(hard.state.perNote[1].state, "hit", "30 cents: partial credit still passes half");
  assert.ok(hard.state.perNote[1].accuracy < 1 && hard.state.perNote[1].accuracy > 0.5);
});

test("scorer: low clarity is silence; a seek over notes skips them; a seek back reopens; rangeScore; finish; reset", () => {
  const s = scorer({ notes: MELODY });
  for (let t = 0; t < 1.05; t += 1 / 60) s.feed(t, 440, 0.2);
  assert.equal(s.state.perNote[0].state, "miss");
  s.feed(4.6, null); // jumped over notes 1–3
  s.feed(5.2, 523.25);
  assert.deepEqual(s.state.perNote.slice(1, 4).map((r) => r.state), ["skip", "skip", "skip"]);
  assert.equal(s.state.judged, 1, "skipped notes are not counted");
  s.feed(0.5, 440); // back to the start
  assert.equal(s.state.perNote[0].state, "pending");
  assert.equal(s.state.judged, 0);
  sing(s, 0.5, 2.05, (t) => (t < 1 ? 440 : 523.25));
  assert.equal(s.rangeScore(0, 2) > 99, true);
  assert.equal(s.rangeScore(5, 7), null);
  s.finish();
  assert.ok(s.state.done);
  assert.equal(s.state.perNote[5].state, "skip");
  s.reset();
  assert.equal(s.state.judged, 0);
  assert.equal(s.state.perNote[0].state, "pending");
});

test("demoSinger: sings the melody with small repeatable errors; the detector hears it; the scorer likes it", () => {
  let t = 0;
  const singer = demoSinger({ notes: MELODY, time: () => t, miss: 0, cents: 15, seed: 7 });
  const buf = new Float32Array(2048);
  singer.waveform(buf);
  assert.ok(buf.every((x) => x === 0), "silent before start");
  singer.start();
  assert.ok(singer.active());
  const s = scorer({ notes: MELODY });
  for (t = 0; t < 7.05; t += 1 / 30) {
    const p = detectPitch(singer.waveform(buf), singer.sampleRate());
    s.feed(t, p?.hz, p?.clarity);
  }
  assert.equal(s.state.hits, 6);
  assert.ok(s.state.score > 85, `score ${s.state.score}`);
  t = 5.5;
  const p = detectPitch(singer.waveform(buf), 48000);
  assert.ok(Math.abs(centsOff(p.hz, 72)) < 40, "close to C5");
  const missing = demoSinger({ notes: MELODY, time: () => t, miss: 1 });
  missing.start();
  const q = detectPitch(missing.waveform(buf), 48000);
  assert.ok(Math.abs(centsOff(q.hz, 72)) > 250, "a missed note is a third off");
});

test("note names: solfège, no octave, own reference A4, black keys", () => {
  assert.equal(midiToName(61, { names: "solfege" }), "Do#4");
  assert.equal(midiToName(71, { names: "solfege", octave: false }), "Si");
  assert.equal(midiToName(21), "A0");
  assert.equal(nameToMidi("do4"), 60);
  assert.equal(nameToMidi("Sol3"), 55);
  assert.equal(nameToMidi("C-1"), 0);
  assert.ok(Number.isNaN(nameToMidi("A")), "no octave: NaN");
  assert.equal(nameToMidi("A", 4), 69, "default octave");
  assert.ok(Number.isNaN(nameToMidi("H2")));
  assert.equal(midiToHz(69, 432), 432);
  assert.equal(hzToMidi(432, 432), 69);
  assert.ok(isBlackKey(61) && !isBlackKey(60) && isBlackKey(70) && !isBlackKey(71));
});
