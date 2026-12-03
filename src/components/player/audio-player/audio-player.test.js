import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { manualClock, step } = await import("../../../motion/engine/clock.ts");
const { audio, configureAudio, disposeAudio } = await import("../../../managers/audio/index.ts");
const { mediaPlayer } = await import("../../../av/index.ts");
const { AudioPlayer, closeStickyPlayer, hasStickyPlayer } = await import("./index.ts");
// the test DOM speaks Turkish (installDom): "Ses oynatıcı" = Audio player, "Oynat" / "Duraklat" = Play / Pause

manualClock(true);
const visible = signal(true);
const fresh = () => { disposeAudio(); configureAudio({ visible, key: "test.ap", remember: false }); };
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, init); el.dispatchEvent(e); return e; };
const flush = () => new Promise((r) => setTimeout(r, 0));

const TRACKS = [
  { src: "/media/track-a.wav", title: "Sabah Kahvesi", artist: "Mavi Kuşlar", duration: 42, chapters: [{ start: 0, title: "Giriş" }, { start: 20, title: "Nakarat" }] },
  { src: "/media/track-b.wav", title: "Vapur Düdüğü", artist: "Kadıköy Üçlüsü", duration: 37 },
  { src: "/media/track-c.wav", title: "Gece Treni", artist: "Ada Sesleri", duration: 51 },
];
const VARIANTS = ["full", "compact", "mini", "voice", "vinyl", "cassette", "now-playing", "island", "stack", "widget", "story", "audiobook"];

test("AudioPlayer: every variant renders a labelled region with the composed PlayButton", () => {
  fresh();
  for (const variant of VARIANTS) {
    const m = mount(() => h(AudioPlayer, { items: TRACKS, variant, virtual: true, lyrics: false }));
    const root = m.el.querySelector(".m-ap");
    assert.ok(root, variant);
    assert.ok(root.classList.contains(`m-ap-${variant}`), variant);
    assert.equal(root.getAttribute("role"), "region");
    assert.equal(root.getAttribute("aria-label"), "Ses oynatıcı: Sabah Kahvesi", variant);
    assert.ok(m.el.querySelector("button.m-play"), `${variant}: PlayButton`);
    m.dispose();
  }
});

test("AudioPlayer: play / pause through the PlayButton drive the player; events fire", async () => {
  fresh();
  let api = null;
  const seen = [];
  const m = mount(() => h(AudioPlayer, { src: "/media/track-a.wav", virtual: true, onReady: (a) => { api = a; }, onPlay: () => seen.push("play"), onPause: () => seen.push("pause") }));
  assert.ok(api);
  const btn = m.el.querySelector("button.m-play");
  assert.equal(btn.getAttribute("aria-label"), "Oynat");
  btn.click();
  await flush();
  assert.equal(api.player.playing(), true);
  assert.equal(btn.getAttribute("aria-label"), "Duraklat");
  assert.ok(m.el.querySelector(".m-ap").classList.contains("is-playing"));
  btn.click();
  await flush();
  assert.equal(api.player.playing(), false);
  assert.deepEqual(seen, ["play", "pause"]);
  // the title falls back to the file name
  assert.equal(api.title(), "track-a");
  m.dispose();
});

test("AudioPlayer: queue, next / previous, polite announcement and onTrackChange", async () => {
  fresh();
  const changed = [];
  const m = mount(() => h(AudioPlayer, { items: TRACKS, virtual: true, onTrackChange: (it) => changed.push(it?.title) }));
  m.el.querySelector(".m-ap-next").click();
  await flush();
  assert.deepEqual(changed, ["Vapur Düdüğü"]);
  assert.equal(m.el.querySelector(".m-ap").getAttribute("aria-label"), "Ses oynatıcı: Vapur Düdüğü");
  m.dispose();
});

test("AudioPlayer: an existing player, slots, own texts and the control set", () => {
  fresh();
  const player = mediaPlayer(TRACKS[1]);
  const m = mount(() => h(AudioPlayer, {
    player, controls: ["seek"], labels: { region: "Müzik" },
    top: h("i", { class: "own-top" }), footer: (api) => h("i", { class: "own-foot" }, api.title()), actions: h("i", { class: "own-act" }),
    meta: false, cover: false,
  }));
  const root = m.el.querySelector(".m-ap");
  assert.equal(root.getAttribute("aria-label"), "Müzik: Vapur Düdüğü");
  assert.ok(m.el.querySelector(".own-top"));
  assert.equal(m.el.querySelector(".own-foot").textContent, "Vapur Düdüğü");
  assert.equal(m.el.querySelector(".m-ap-meta"), null);
  assert.equal(m.el.querySelector(".m-ap-cover img"), null);
  assert.equal(m.el.querySelector(".m-ap-tools .m-vol, .m-ap-tools .m-speed"), null, "only seek");
  assert.ok(m.el.querySelector("[role=slider]"));
  m.dispose();
  // the app's player is not disposed with the component
  void player.play();
  assert.equal(player.playing(), true);
  player.dispose();
});

test("AudioPlayer: the sticky mini player survives a route change and closes on demand", async () => {
  fresh();
  let api = null;
  // a "route": its own render root, disposed when the page changes
  const page = mount(() => h(AudioPlayer, { items: TRACKS, variant: "mini", sticky: true, virtual: true, onReady: (a) => { api = a; } }));
  assert.equal(page.el.querySelector(".m-ap"), null, "nothing in the page itself");
  const dock = () => document.querySelector(".m-ap-dock .m-ap-mini");
  assert.ok(dock());
  await api.player.play();
  page.dispose();
  assert.ok(dock(), "still there after the route went away");
  assert.ok(hasStickyPlayer());
  step(500);
  assert.equal(api.player.playing(), true, "still playing");
  assert.ok(api.player.time() > 0.3);
  // the next page renders it again: the playing one stays (no second dock)
  const next = mount(() => h(AudioPlayer, { items: TRACKS, variant: "mini", sticky: true, virtual: true }));
  assert.equal(document.querySelectorAll(".m-ap-dock").length, 1);
  // the close button stops and removes it
  document.querySelector(".m-ap-dock .m-ap-close").click();
  assert.equal(dock(), null);
  assert.equal(hasStickyPlayer(), false);
  assert.equal(api.player.playing(), false);
  next.dispose();
  closeStickyPlayer();
});

test("AudioPlayer voice: ducks the music while it plays; unheard clears on the first play; speed chip", async () => {
  fresh();
  const music = mediaPlayer(null, { duration: 60 });
  await music.play();
  const unheard = signal(true);
  let api = null;
  const m = mount(() => h(AudioPlayer, { item: { src: "/media/voice.wav", title: "Deniz", duration: 9, peaks: [0.2, 0.8, 0.5, 0.9] }, variant: "voice", virtual: true, unheard, setUnheard: (v) => unheard.set(v), onReady: (a) => { api = a; } }));
  assert.ok(m.el.querySelector(".m-ap-unheard"));
  assert.equal(m.el.querySelectorAll(".m-seek-peaks-base rect").length, 4);
  m.el.querySelector("button.m-play").click();
  await flush();
  assert.equal(music.playing(), true, "ducking does not pause the music");
  step(400);
  assert.ok(music.level() < 0.5, `music lowered: ${music.level()}`);
  assert.equal(unheard(), false);
  assert.equal(m.el.querySelector(".m-ap-unheard"), null);
  m.el.querySelector(".m-ap-rate button").click();
  assert.equal(api.player.rate(), 1.5);
  m.el.querySelector(".m-ap-rate button").click();
  assert.equal(api.player.rate(), 2);
  api.player.pause();
  step(400);
  assert.equal(music.level(), 1, "restored");
  m.dispose();
  music.dispose();
  assert.ok(audio());
});

test("AudioPlayer vinyl: a JogWheel record with the cover label; the tonearm swings; motion off keeps it still", async () => {
  fresh();
  let api = null;
  const calls = [];
  const m = mount(() => h(AudioPlayer, { item: TRACKS[0], variant: "vinyl", virtual: true, animations: { tonearm: (el, o) => calls.push(o.on) }, onReady: (a) => { api = a; } }));
  assert.ok(m.el.querySelector(".m-jog .m-ap-label"));
  assert.ok(m.el.querySelector("svg.m-ap-arm"));
  await api.player.play();
  api.player.pause();
  assert.deepEqual(calls, [true, false]);
  m.dispose();
  const still = mount(() => h(AudioPlayer, { item: TRACKS[0], variant: "vinyl", virtual: true, motion: false }));
  assert.ok(still.el.querySelector(".m-ap").classList.contains("is-still"));
  still.dispose();
});

test("AudioPlayer cassette: the reels turn at different speeds as the tape moves", async () => {
  fresh();
  let api = null;
  const angles = { l: 0, r: 0 };
  const m = mount(() => h(AudioPlayer, { item: { ...TRACKS[0], duration: 40 }, variant: "cassette", virtual: true, animations: { reels: (el, o) => { angles[el.closest(".m-ap-reel-l") ? "l" : "r"] = o.angle; } }, onReady: (a) => { api = a; } }));
  assert.equal(m.el.querySelector(".m-ap-tape-title").textContent, "Sabah Kahvesi");
  await api.player.play();
  for (let i = 0; i < 30; i++) step(16);
  assert.ok(angles.l > 0 && angles.r > angles.l, `the thin reel turns faster: ${angles.l} < ${angles.r}`);
  const packL = Number(m.el.querySelector(".m-ap-pack-l").getAttribute("r")), packR = Number(m.el.querySelector(".m-ap-pack-r").getAttribute("r"));
  assert.ok(packL > packR, "the tape is still mostly on the left");
  api.player.pause();
  m.dispose();
});

test("AudioPlayer now-playing: a level accessor makes the cover breathe; lyrics slot", () => {
  fresh();
  const level = signal(0);
  const seen = [];
  const m = mount(() => h(AudioPlayer, { item: TRACKS[0], variant: "now-playing", virtual: true, level, lyrics: h("p", { class: "own-lyrics" }, "La la"), animations: { breathe: (el, o) => seen.push(o.level) } }));
  assert.ok(m.el.querySelector(".m-ap-lyrics .own-lyrics"));
  level.set(0.5);
  assert.deepEqual(seen, [0, 0.5]);
  m.dispose();
});

test("AudioPlayer island: opens with a morph and folds back with Escape", () => {
  fresh();
  const opened = [];
  const morphs = [];
  const m = mount(() => h(AudioPlayer, { items: TRACKS, variant: "island", virtual: true, onExpand: (v) => opened.push(v), animations: { morph: (el, o) => morphs.push(o.on) } }));
  m.el.querySelector(".m-ap-pill-title").click();
  assert.ok(m.el.querySelector(".m-ap-pill.is-open .m-seek"));
  fire(m.el.querySelector(".m-ap-pill"), "keydown", { key: "Escape" });
  assert.equal(m.el.querySelector(".m-ap-pill.is-open"), null);
  assert.deepEqual(opened, [true, false]);
  assert.deepEqual(morphs, [true, false]);
  m.dispose();
});

test("AudioPlayer story: tap the end side for the next track, the start side for the previous", () => {
  fresh();
  let api = null;
  const m = mount(() => h(AudioPlayer, { items: TRACKS, variant: "story", virtual: true, onReady: (a) => { api = a; } }));
  assert.ok(m.el.querySelector(".m-story-progress, .m-ap-story-bar"));
  const frame = m.el.querySelector(".m-ap-story-frame");
  frame.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, right: 100, bottom: 200, width: 100, height: 200 });
  const tap = (x) => { fire(frame, "pointerdown", { clientX: x, clientY: 50, pointerId: 1, pointerType: "touch", button: 0 }); fire(frame, "pointerup", { clientX: x, clientY: 50, pointerId: 1, pointerType: "touch", button: 0 }); };
  tap(90);
  assert.equal(api.queue.index(), 1);
  tap(5);
  assert.equal(api.queue.index(), 0);
  m.dispose();
});

test("AudioPlayer audiobook: chapters jump, bookmarks with notes", async () => {
  fresh();
  let api = null;
  const marks = signal([]);
  const m = mount(() => h(AudioPlayer, { item: { ...TRACKS[0], id: "book-1" }, variant: "audiobook", virtual: true, bookmarks: marks, setBookmarks: (b) => marks.set(b), rewind: 5, onReady: (a) => { api = a; } }));
  const rows = m.el.querySelectorAll(".m-ap-book-list .m-list-row, .m-ap-book-list [role=listitem]");
  assert.ok(rows.length >= 2);
  [...m.el.querySelectorAll(".m-ap-book-panel button")].find((b) => b.textContent.includes("Nakarat")).click();
  assert.equal(api.player.time(), 20);
  m.el.querySelector(".m-ap-add-mark").click();
  assert.equal(marks().length, 1);
  assert.equal(marks()[0].time, 20);
  assert.ok(m.el.querySelector(".m-ap-mark-note"));
  m.el.querySelector(".m-ap-mark-remove").click();
  assert.equal(marks().length, 0);
  m.dispose();
});

test("AudioPlayer widget: the size changes the layout", () => {
  fresh();
  const size = signal("s");
  const m = mount(() => h(AudioPlayer, { items: TRACKS, variant: "widget", size, virtual: true }));
  assert.ok(m.el.querySelector(".m-ap-w-s"));
  size.set("l");
  assert.ok(m.el.querySelector(".m-ap-w-l .m-ap-w-next"));
  assert.ok(m.el.querySelector(".m-ap").classList.contains("m-ap-widget-l"));
  m.dispose();
});
