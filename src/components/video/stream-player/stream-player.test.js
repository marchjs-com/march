import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render } = await import("../../../index.ts");
const { manualClock, step } = await import("../../../motion/engine/clock.ts");
const { mediaPlayer } = await import("../../../av/index.ts");
const { StreamPlayer } = await import("./index.ts");
manualClock(true);
const run = (ms) => { for (let i = 0; i < ms / 100; i++) step(100); };
const mounted = [], players = [];
afterEach(() => { for (const d of mounted.splice(0)) try { d(); } catch {} for (const p of players.splice(0)) try { p.dispose(); } catch {} document.body.textContent = ""; });
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); mounted.push(dispose); return { el, dispose }; };
// the test DOM has no media element API: a virtual player (march/av without an element) whose attach is a no-op
const virtual = () => { const p = mediaPlayer(null, { manager: false }); p.attach = () => {}; const load = p.load; p.load = (it) => load({ ...it, duration: 600 }); players.push(p); return p; };
const seasons = [
  { id: "s1", title: "Season 1", items: [
    { id: "e1", title: "The Lighthouse", subtitle: "S1 · E1", src: "demo:e1", duration: 600, skip: [{ start: 5, end: 40, kind: "intro" }], credits: 560, rating: "13+",
      tracks: [{ lang: "en", label: "English", track: { lang: "en", cues: [] } }] },
    { id: "e2", title: "The Letter", subtitle: "S1 · E2", src: "demo:e2", duration: 600, credits: 560 },
    { id: "e3", title: "The Storm", subtitle: "S1 · E3", src: "demo:e3", duration: 600, credits: 560 },
  ] },
];

test("StreamPlayer: VideoPlayer with the cinematic top bar, the rating, the panels' buttons and an announcement", () => {
  const p = virtual(), back = [];
  const m = mount(() => h(StreamPlayer, { seasons, title: "North", player: { player: p }, onBack: () => back.push(1) }));
  const root = m.el.querySelector(".m-sp");
  assert.ok(root.querySelector(".m-vp video"), "a VideoPlayer");
  assert.equal(root.querySelector(".m-sp-series").textContent, "North");
  assert.equal(root.querySelector(".m-sp-episode").textContent, "S1 · E1 The Lighthouse");
  assert.ok(root.querySelector(".m-sp-rating"), "the age rating at the start");
  assert.equal(root.querySelector(".m-vp-cc"), null, "captions live in the tracks panel");
  assert.ok(root.querySelector(".m-sp-episodes-btn") && root.querySelector(".m-sp-tracks-btn"));
  assert.ok(root.querySelector(".m-buf"), "the buffering veil");
  assert.equal(m.el.querySelector(".m-sp-status").textContent, "Now playing: The Lighthouse");
  root.querySelector(".m-sp-back").click();
  assert.deepEqual(back, [1]);
  p.seek(10);
  assert.ok(root.querySelector(".m-skip"), "Skip intro inside the range");
});

test("StreamPlayer: the episodes panel picks another item; Escape closes it; the tracks panel switches captions", () => {
  const p = virtual(), changed = [];
  const m = mount(() => h(StreamPlayer, { seasons, player: { player: p }, onItemChange: (it) => changed.push(it.id), motion: false }));
  const root = m.el.querySelector(".m-sp");
  root.querySelector(".m-sp-episodes-btn").click();
  const rows = root.querySelectorAll(".m-sp-episodes .m-epl-row");
  assert.equal(rows.length, 3);
  rows[2].click();
  assert.deepEqual(changed, ["e1", "e3"]);
  assert.equal(root.querySelector(".m-sp-panel"), null, "a pick closes the panel");
  assert.equal(root.querySelector(".m-sp-episode").textContent, "S1 · E3 The Storm");
  root.querySelector(".m-sp-tracks-btn").click();
  const panel = root.querySelector(".m-sp-panel");
  assert.ok(panel.querySelector(".m-tp"));
  panel.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(root.querySelector(".m-sp-panel"), null);
});

test("StreamPlayer: Up next in the credits shrinks the picture and plays the next item; cancel hides it", () => {
  const p = virtual(), changed = [];
  const m = mount(() => h(StreamPlayer, { seasons, player: { player: p }, upNextSeconds: 3, onItemChange: (it) => changed.push(it.id), motion: false }));
  const root = m.el.querySelector(".m-sp");
  p.seek(570);
  assert.ok(root.classList.contains("is-credits"));
  assert.equal(root.querySelector(".m-upnext-title").textContent, "The Letter");
  run(3200);
  assert.deepEqual(changed, ["e1", "e2"], "the countdown plays the next item");
  assert.equal(root.classList.contains("is-credits"), false);
  p.seek(570);
  root.querySelector(".m-upnext-cancel").click();
  assert.equal(root.querySelector(".m-upnext-card"), null);
});

test("StreamPlayer: Resume from asks first; still watching after a run of autoplayed items", () => {
  const p = virtual(), exits = [];
  const m = mount(() => h(StreamPlayer, { seasons, player: { player: p }, resume: (it) => (it.id === "e1" ? 300 : 0), upNextSeconds: 1,
    stillWatchingAfter: 1, onExit: () => exits.push(1), motion: false }));
  const root = m.el.querySelector(".m-sp");
  assert.ok(root.querySelector(".m-resume-veil"));
  root.querySelector(".m-resume-go").click();
  assert.equal(root.querySelector(".m-resume-veil"), null);
  assert.equal(Math.round(p.time()), 300);
  p.seek(570);
  run(1200);
  assert.ok(root.querySelector(".m-still-veil"), "asked after one autoplayed item");
  root.querySelector(".m-still-exit").click();
  assert.deepEqual(exits, [1]);
});

test("StreamPlayer: every part off, own labels", () => {
  const p = virtual();
  const m = mount(() => h(StreamPlayer, { seasons, player: { player: p }, class: "mine", labels: { nowPlaying: (s) => `Playing ${s}` },
    parts: { top: false, episodes: false, tracks: false, quality: false, cast: false, buffering: false, skip: false, upNext: false, resume: false, stillWatching: false, rating: false } }));
  const root = m.el.querySelector(".m-sp");
  assert.ok(root.classList.contains("mine"));
  for (const sel of [".m-sp-top", ".m-sp-episodes-btn", ".m-sp-tracks-btn", ".m-buf", ".m-cast", ".m-sp-rating"]) assert.equal(root.querySelector(sel), null, sel);
  assert.ok(root.querySelector(".m-vp-cc"), "VideoPlayer's own captions menu without the tracks panel");
  p.seek(570);
  assert.equal(root.querySelector(".m-upnext-card"), null);
  assert.equal(m.el.querySelector(".m-sp-status").textContent, "Playing The Lighthouse");
});
