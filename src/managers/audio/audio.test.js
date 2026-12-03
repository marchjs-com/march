// AudioManager: one sound at a time, mix, ducking, hidden-tab behaviour, remembered preferences, events.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../testing/dom.ts";

installDom({ url: "http://localhost/" });
const { signal } = await import("../../core/reactive.ts");
const { manualClock, step } = await import("../../motion/engine/clock.ts");
const { audio, configureAudio, disposeAudio } = await import("./index.ts");
const { onManager } = await import("../manager.ts");
const { mediaPlayer } = await import("../../av/index.ts");
manualClock(true);
const visible = signal(true);
const fresh = (cfg = {}) => { disposeAudio(); configureAudio({ visible, key: "test.audio", ...cfg }); };

test("exclusive: starting one pauses the other; a mix player plays along", async () => {
  fresh();
  const a = mediaPlayer(null, { duration: 60 }), b = mediaPlayer(null, { duration: 60 }), c = mediaPlayer(null, { duration: 60, manager: { mix: true } });
  assert.equal(audio().players().length, 3);
  await a.play();
  await c.play();
  assert.equal(a.playing(), true, "mix does not pause");
  await b.play();
  assert.equal(a.playing(), false);
  assert.equal(c.playing(), true);
  assert.deepEqual(audio().playing(), [c, b]);
  assert.equal(audio().current(), b);
  audio().pauseAll();
  assert.equal(audio().playing().length, 0);
  for (const p of [a, b, c]) p.dispose();
  assert.equal(audio().players().length, 0);
});

test("exclusive off: both play", async () => {
  fresh({ exclusive: false });
  const a = mediaPlayer(null, { duration: 60 }), b = mediaPlayer(null, { duration: 60 });
  await a.play(); await b.play();
  assert.equal(a.playing() && b.playing(), true);
  a.dispose(); b.dispose();
});

test("duck: a voice message lowers the music while it plays and restores it after", async () => {
  fresh();
  const music = mediaPlayer(null, { duration: 60 });
  const voice = mediaPlayer(null, { duration: 5, manager: { duck: { level: 0.25, fade: 200 } } });
  await music.play();
  await voice.play();
  assert.equal(music.playing(), true, "ducking does not pause");
  step(100);
  assert.ok(music.level() < 1 && music.level() > 0.25, `ramping down: ${music.level()}`);
  step(150);
  assert.equal(music.level(), 0.25);
  assert.equal(voice.level(), 1);
  voice.pause();
  step(300);
  assert.equal(music.level(), 1);
  // duck() on an already registered player
  // duck() on an already registered player: music now lowers a third one
  const other = mediaPlayer(null, { duration: 60 });
  const off = audio().duck(music, { level: 0.5, fade: 0 });
  await other.play();
  assert.equal(music.playing(), true, "a ducking player is not paused");
  assert.equal(other.level(), 0.5);
  off();
  for (const p of [voice, music, other]) p.dispose();
});

test("background: pause (resumed on return) and mute", async () => {
  fresh({ background: "pause" });
  const p = mediaPlayer(null, { duration: 60 });
  const m = mediaPlayer(null, { duration: 60, manager: { background: "mute", mix: true } });
  await p.play(); await m.play();
  visible.set(false);
  assert.equal(p.playing(), false);
  step(250);
  assert.equal(m.playing(), true);
  assert.equal(m.level(), 0);
  visible.set(true);
  assert.equal(p.playing(), true, "resumed");
  step(250);
  assert.equal(m.level(), 1);
  p.dispose(); m.dispose();
});

test("preferences: remembered volume / rate, adopted by new players unless given; events on the channel", async () => {
  fresh();
  const seen = [];
  const off = onManager("audio:*", (e) => seen.push(e.type));
  const a = mediaPlayer(null, { duration: 60 });
  audio().setVolume(0.4);
  assert.equal(a.volume(), 0.4);
  assert.equal(audio().volume(), 0.4);
  a.setRate(1.5);
  assert.equal(audio().rate(), 1.5, "a user change is remembered");
  assert.match(globalThis.localStorage.getItem("m.test.audio"), /"volume":0.4/);
  const b = mediaPlayer(null, { duration: 60 });
  assert.equal(b.volume(), 0.4);
  assert.equal(b.rate(), 1.5);
  const c = mediaPlayer(null, { duration: 60, volume: 1 });
  assert.equal(c.volume(), 1, "own option wins");
  await b.play();
  b.pause();
  assert.ok(seen.includes("register") && seen.includes("play") && seen.includes("pause"), seen.join());
  off();
  for (const p of [a, b, c]) p.dispose();
  disposeAudio();
});
