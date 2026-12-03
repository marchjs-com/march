import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { mediaPlayer, usePlayer } = await import("../../../av/index.ts");
const { VideoPlayer } = await import("./index.ts");
// the test DOM speaks Turkish (installDom); it has no media element API, so the tests drive a virtual player
// (march/av without an element: time runs by itself) whose attach is a no-op
// everything a test renders or plays is stopped after it, even when an assertion failed
const mounted = [], players = [];
afterEach(() => { for (const d of mounted.splice(0)) try { d(); } catch {} for (const p of players.splice(0)) try { p.dispose(); } catch {} document.body.textContent = ""; });
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); mounted.push(dispose); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, init); el.dispatchEvent(e); return e; };
// never compare players or nodes with assert.equal: a failure would format (inspect) the whole object graph
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const virtual = (o = {}) => { const p = mediaPlayer({ src: "demo:clip", title: "Klip", duration: o.duration ?? 120, ...(o.item ?? {}) }, { manager: false }); p.attach = () => {}; players.push(p); return p; };
const box = (el, width = 300, height = 170) => { el.getBoundingClientRect = () => ({ left: 0, top: 0, right: width, bottom: height, width, height, x: 0, y: 0 }); };
const ptr = (el, type, x, o = {}) => fire(el, type, { clientX: x, clientY: 80, pointerId: 1, pointerType: "touch", button: 0, ...o });
const tapAt = (el, x, o) => { ptr(el, "pointerdown", x, o); ptr(el, "pointerup", x, o); };
const TRACKS = [{ lang: "tr", label: "Türkçe", track: { lang: "tr", cues: [{ start: 0, end: 50, text: "Merhaba" }] }, default: true }, { lang: "en", label: "English", track: { lang: "en", cues: [{ start: 0, end: 50, text: "Hello" }] } }];

test("VideoPlayer: a region with the video, the captions and a bar composed of the media controls", () => {
  const p = virtual();
  const m = mount(() => h(VideoPlayer, { player: p, title: "Gün doğumu", tracks: TRACKS }));
  const root = m.el.querySelector(".m-vp");
  assert.equal(root.getAttribute("role"), "region");
  assert.equal(root.getAttribute("aria-label"), "Gün doğumu");
  assert.ok(root.querySelector("video.m-vp-video"));
  assert.equal(root.querySelector(".m-vp-title").textContent, "Gün doğumu");
  const bar = root.querySelector(".m-vp-bar");
  assert.equal(bar.getAttribute("aria-label"), "Oynatıcı denetimleri");
  assert.ok(bar.querySelector(".m-seek[role=slider]"), "Seekbar");
  assert.ok(bar.querySelector(".m-vp-play.m-play"), "PlayButton");
  assert.equal(bar.querySelector(".m-vp-back").getAttribute("aria-label"), "10 sn geri");
  assert.equal(bar.querySelector(".m-vp-forward").getAttribute("aria-label"), "10 sn ileri");
  assert.ok(bar.querySelector(".m-vp-volume"), "VolumeControl");
  assert.ok(bar.querySelector(".m-vp-time"), "TimeDisplay");
  assert.ok(bar.querySelector(".m-vp-cc"), "captions menu (there are tracks)");
  assert.ok(bar.querySelector(".m-vp-settings"), "settings menu");
  // picture-in-picture and full screen are hidden where the browser has neither
  assert.equal(bar.querySelector(".m-vp-pip"), null);
  assert.equal(bar.querySelector(".m-vp-fs"), null);
  // the default caption track shows through CaptionOverlay; the big play sits in the middle
  assert.match(root.querySelector(".m-vp-captions").textContent, /Merhaba/);
  assert.ok(root.querySelector(".m-vp-center .m-vp-bigplay"));
  m.dispose();
});

test("VideoPlayer: controls list and chrome={false}; no captions menu without tracks", () => {
  const m = mount(() => [
    h(VideoPlayer, { player: virtual(), class: "a", controls: ["play", "seek"] }),
    h(VideoPlayer, { player: virtual(), class: "b", chrome: false }),
  ]);
  const a = m.el.querySelector(".a");
  assert.ok(a.querySelector(".m-vp-play") && a.querySelector(".m-seek"));
  assert.equal(a.querySelector(".m-vp-volume"), null);
  assert.equal(a.querySelector(".m-vp-settings"), null);
  assert.equal(m.el.querySelector(".b .m-vp-bar"), null);
  assert.ok(m.el.querySelector(".b .m-vp-surface"), "gestures stay");
  m.dispose();
});

test("VideoPlayer: slots take a node or (handle) => node, and parts inside find the handle with usePlayer()", async () => {
  const seen = [];
  function Part() { const p = usePlayer(); seen.push(p); return h("span", { class: "part" }, "p"); }
  let ready = null;
  const m = mount(() => h(VideoPlayer, {
    player: virtual(),
    top: (hd) => h("span", { class: "s-top" }, typeof hd.toggleFullscreen),
    overlay: () => h(Part, {}), center: h("span", { class: "s-center" }, "c"),
    controlsStart: h("span", { class: "s-start" }), controlsEnd: h("span", { class: "s-end" }),
    download: (hd) => h("span", { class: "s-dl" }, hd.video.tagName.toLowerCase()), panel: h("div", { class: "s-panel" }, "Bölümler"),
    onReady: (hd) => { ready = hd; },
  }));
  const root = m.el.querySelector(".m-vp");
  assert.equal(root.querySelector(".m-vp-top .s-top").textContent, "function");
  assert.ok(root.querySelector(".m-vp-overlay .part"));
  assert.ok(root.querySelector(".m-vp-center .s-center"));
  assert.equal(root.querySelector(".m-vp-bigplay"), null, "center replaces the big play");
  assert.ok(root.querySelector(".m-vp-group .s-start"));
  assert.ok(root.querySelector(".m-vp-group.is-end .s-end"));
  assert.equal(root.querySelector(".m-vp-group.is-end .s-dl").textContent, "video");
  assert.ok(root.querySelector(".m-vp-panel .s-panel"));
  await wait(0);
  assert.ok(ready, "onReady");
  assert.ok(seen[0] === ready, "usePlayer() is the handle");
  assert.ok(ready.root === root);
  m.dispose();
});

test("VideoPlayer: the handle — a MediaPlayer plus text tracks, sources, full screen and pip state", async () => {
  let hd = null;
  const langs = [];
  const m = mount(() => h(VideoPlayer, {
    sources: [{ src: "/a-720.webm", height: 720 }, { src: "/a-360.webm", height: 360, label: "Düşük" }], tracks: TRACKS,
    onReady: (x) => { hd = x; }, onLangChange: (l) => langs.push(l), mediaSession: false, keys: false,
  }));
  await wait(0);
  const root = m.el.querySelector(".m-vp");
  // a MediaPlayer: its prototype is the controller (time, play, seek…)
  assert.equal(typeof hd.play, "function");
  assert.equal(typeof hd.time(), "number");
  assert.ok(hd.video === root.querySelector("video"));
  assert.equal(hd.video.getAttribute("src") ?? hd.video.src, "/a-720.webm");
  assert.deepEqual(hd.textTracks().map((x) => x.id), ["tr", "en"]);
  assert.equal(hd.textTrack(), "tr");
  hd.setTextTrack("en");
  assert.match(root.querySelector(".m-vp-captions").textContent, /Hello/);
  hd.setTextTrack(null);
  assert.equal(root.querySelector(".m-vp-captions").textContent.includes("Hello"), false);
  assert.deepEqual(langs, ["en", null]);
  assert.deepEqual(hd.sources().map((s) => s.height), [720, 360]);
  assert.equal(hd.source(), 0);
  hd.setSource(1);
  assert.equal(hd.source(), 1);
  assert.equal(hd.item().src, "/a-360.webm");
  assert.equal(hd.item().id, "/a-720.webm", "one id across qualities (resume works)");
  assert.deepEqual(hd.audioTracks(), []);
  hd.setAudioTrack("x"); // no-op without audio tracks
  assert.equal(hd.fullscreen(), false);
  assert.equal(hd.pictureInPicture(), false);
  // native <track>s for picture-in-picture only for file tracks (these are parsed ones)
  assert.equal(hd.video.querySelectorAll("track").length, 0);
  m.dispose();
});

test("VideoPlayer: idle chrome — hides while playing after idleMs, a mouse move brings it back, pause keeps it", async () => {
  const p = virtual();
  const vis = [];
  const m = mount(() => h(VideoPlayer, { player: p, idleMs: 40, motion: false, onControlsVisibleChange: (v) => vis.push(v) }));
  const root = m.el.querySelector(".m-vp");
  assert.equal(root.classList.contains("m-vp-idle"), false);
  await p.play();
  await wait(80);
  assert.ok(root.classList.contains("m-vp-idle"));
  fire(root, "pointermove", { pointerType: "mouse", clientX: 10, clientY: 10 });
  assert.equal(root.classList.contains("m-vp-idle"), false);
  await wait(80);
  assert.ok(root.classList.contains("m-vp-idle"));
  p.pause();
  await wait(0);
  assert.equal(root.classList.contains("m-vp-idle"), false);
  assert.deepEqual(vis.slice(0, 3), [false, true, false]);
  m.dispose();
});

test("VideoPlayer: double tap a side ±10 s with a ripple and a bubble that adds up; RTL mirrors", async () => {
  const p = virtual();
  p.seek(50);
  const m = mount(() => h(VideoPlayer, { player: p, motion: false }));
  const root = m.el.querySelector(".m-vp");
  const s = root.querySelector(".m-vp-surface");
  box(s);
  tapAt(s, 280); tapAt(s, 280);
  assert.equal(p.time(), 60);
  const fwd = root.querySelector(".m-vp-ripple.is-forward");
  assert.ok(fwd.classList.contains("is-on"));
  assert.equal(fwd.querySelector(".m-vp-bubble-text").textContent, "+10 sn");
  tapAt(s, 280);
  assert.equal(p.time(), 70);
  assert.equal(fwd.querySelector(".m-vp-bubble-text").textContent, "+20 sn");
  await wait(750);
  tapAt(s, 20); tapAt(s, 20);
  assert.equal(p.time(), 60);
  assert.equal(root.querySelector(".m-vp-ripple.is-back .m-vp-bubble-text").textContent, "−10 sn");
  await wait(750);
  m.el.setAttribute("dir", "rtl");
  tapAt(s, 20); tapAt(s, 20); // the left side is "forward" in right-to-left text
  assert.equal(p.time(), 70);
  m.dispose();
});

test("VideoPlayer: a tap shows / hides the chrome (touch) or plays (mouse); a double click in the middle is full screen", async () => {
  document.fullscreenEnabled = true;
  const p = virtual();
  const m = mount(() => h(VideoPlayer, { player: p, motion: false }));
  const root = m.el.querySelector(".m-vp");
  let asked = 0;
  root.requestFullscreen = async () => { asked++; };
  const s = root.querySelector(".m-vp-surface");
  box(s);
  tapAt(s, 150, { pointerType: "mouse" });
  assert.equal(p.playing(), true);
  await wait(400);
  tapAt(s, 150, { pointerType: "touch" });
  assert.ok(root.classList.contains("m-vp-idle"), "touch tap while playing hides the chrome");
  await wait(400);
  tapAt(s, 150, { pointerType: "touch" });
  assert.equal(root.classList.contains("m-vp-idle"), false);
  await wait(400);
  tapAt(s, 150, { pointerType: "mouse" }); tapAt(s, 150, { pointerType: "mouse" });
  assert.equal(asked, 1);
  assert.equal(p.playing(), true, "the two clicks' toggles cancel out");
  delete document.fullscreenEnabled;
  m.dispose();
});

test("VideoPlayer: swipe sideways scrubs with a preview and seeks on release; hold plays 2× until released", async () => {
  const p = virtual();
  p.seek(30);
  const m = mount(() => h(VideoPlayer, { player: p, motion: false, swipeRange: 60 }));
  const root = m.el.querySelector(".m-vp");
  const s = root.querySelector(".m-vp-surface");
  box(s);
  ptr(s, "pointerdown", 100); ptr(s, "pointermove", 120); ptr(s, "pointermove", 250);
  const pill = root.querySelector(".m-vp-scrub");
  assert.ok(pill.classList.contains("is-on"));
  assert.equal(pill.querySelector("strong").textContent, "1:00");
  assert.equal(p.time(), 30, "only a preview while dragging");
  ptr(s, "pointerup", 250);
  assert.equal(p.time(), 60);
  assert.equal(pill.classList.contains("is-on"), false);
  // hold
  await p.play();
  ptr(s, "pointerdown", 150);
  await wait(500);
  assert.equal(p.rate(), 2);
  assert.ok(root.querySelector(".m-vp-fast").classList.contains("is-on"));
  assert.match(root.querySelector(".m-vp-fast").textContent, /2×/);
  ptr(s, "pointerup", 150);
  assert.equal(p.rate(), 1);
  assert.equal(p.playing(), true, "a hold is not a tap");
  m.dispose();
});

test("VideoPlayer: gestures={false} and a list turn gestures off", () => {
  const p = virtual();
  p.seek(50);
  const m = mount(() => h(VideoPlayer, { player: p, gestures: ["tap"], motion: false }));
  const s = m.el.querySelector(".m-vp-surface");
  box(s);
  tapAt(s, 280, { pointerType: "mouse" }); tapAt(s, 280, { pointerType: "mouse" });
  assert.equal(p.time() >= 50 && p.time() < 55, true, "no double-tap seek");
  m.dispose();
});

test("VideoPlayer: full screen on the root and picture-in-picture, both guarded", async () => {
  document.fullscreenEnabled = true;
  document.pictureInPictureEnabled = true;
  const proto = Object.getPrototypeOf(document.createElement("video"));
  let pipAsked = 0;
  proto.requestPictureInPicture = async () => { pipAsked++; };
  const fsSeen = [];
  let hd = null;
  const m = mount(() => h(VideoPlayer, { player: virtual(), onReady: (x) => { hd = x; }, onFullscreenChange: (v) => fsSeen.push(v), keys: false }));
  const root = m.el.querySelector(".m-vp");
  let asked = 0;
  root.requestFullscreen = async () => { asked++; };
  const fsBtn = root.querySelector(".m-vp-fs");
  assert.equal(fsBtn.getAttribute("aria-label"), "Tam ekran");
  fsBtn.click();
  assert.equal(asked, 1, "the root, not the video");
  document.fullscreenElement = root;
  fire(document, "fullscreenchange");
  assert.equal(root.classList.contains("is-fullscreen"), true);
  assert.equal(root.querySelector(".m-vp-fs").getAttribute("aria-label"), "Tam ekrandan çık");
  await wait(0);
  assert.equal(hd.fullscreen(), true);
  delete document.fullscreenElement;
  fire(document, "fullscreenchange");
  assert.deepEqual(fsSeen, [true, false]);
  root.querySelector(".m-vp-pip").click();
  assert.equal(pipAsked, 1);
  fire(hd.video, "enterpictureinpicture");
  assert.equal(hd.pictureInPicture(), true);
  assert.equal(root.querySelector(".m-vp-pip").getAttribute("aria-pressed"), "true");
  delete proto.requestPictureInPicture;
  delete document.fullscreenEnabled; delete document.pictureInPictureEnabled;
  m.dispose();
});

test("VideoPlayer: the buffering spinner waits 300 ms (spinnerDelay)", async () => {
  const base = virtual();
  const waiting = signal(false);
  const p = Object.assign(Object.create(base), { waiting });
  const m = mount(() => h(VideoPlayer, { player: p, spinnerDelay: 30 }));
  const root = m.el.querySelector(".m-vp");
  await base.play();
  waiting.set(true);
  await wait(5);
  assert.equal(root.querySelector(".m-vp-spinner"), null);
  await wait(50);
  assert.ok(root.querySelector(".m-vp-spinner .m-loading, .m-vp-spinner [role=status], .m-vp-spinner *"));
  assert.ok(root.classList.contains("is-waiting"));
  waiting.set(false);
  assert.equal(root.querySelector(".m-vp-spinner"), null);
  m.dispose();
});

test("VideoPlayer: an HLS stream without native support says so; a YouTube link falls back to a link", async () => {
  const errs = [];
  const m = mount(() => [
    h(VideoPlayer, { src: "/live/stream.m3u8", class: "hls", onError: (e) => errs.push(e), mediaSession: false, keys: false }),
    h(VideoPlayer, { src: "https://www.youtube.com/watch?v=abc", class: "yt", mediaSession: false, keys: false }),
  ]);
  const alert = m.el.querySelector(".hls .m-vp-error");
  assert.equal(alert.getAttribute("role"), "alert");
  assert.equal(alert.textContent, "Bu yayın için tarayıcının yerleşik HLS desteği gerekiyor");
  assert.equal(errs[0], alert.textContent);
  await wait(30);
  const yt = m.el.querySelector(".yt");
  assert.equal(yt.querySelector("video"), null);
  const link = yt.querySelector(".m-vp-embed a, .m-vp-embed [href]");
  assert.ok(link, "a link to the video");
  assert.equal(link.getAttribute("href"), "https://www.youtube.com/watch?v=abc");
  assert.match(link.textContent, /youtube\.com üzerinde izle/);
  m.dispose();
});

test("VideoPlayer: keys inside the player — K plays, L jumps 10 s, C toggles captions", async () => {
  const p = virtual();
  let hd = null;
  const m = mount(() => h(VideoPlayer, { player: p, tracks: TRACKS, lang: null, onReady: (x) => { hd = x; } }));
  const root = m.el.querySelector(".m-vp");
  await wait(0);
  fire(root, "keydown", { key: "l", code: "KeyL" });
  assert.equal(Math.round(p.time()), 10);
  fire(root, "keydown", { key: "c", code: "KeyC" });
  assert.equal(hd.textTrack(), "tr");
  fire(root, "keydown", { key: "c", code: "KeyC" });
  assert.equal(hd.textTrack(), null);
  fire(root, "keydown", { key: "k", code: "KeyK" });
  assert.equal(p.playing(), true);
  p.pause();
  m.dispose();
});

test("VideoPlayer: onTimeUpdate, onChapter, onEnded and the end slot", async () => {
  const p = virtual({ duration: 3, item: { chapters: [{ start: 0, title: "A" }, { start: 1, title: "B" }] } });
  const chapters = [], times = [];
  let ended = 0;
  const m = mount(() => h(VideoPlayer, { player: p, onChapter: (c) => chapters.push(c?.title ?? null), onTimeUpdate: (t) => times.push(t), onEnded: () => ended++, end: h("span", { class: "s-endscreen" }, "Sıradaki") }));
  const root = m.el.querySelector(".m-vp");
  p.seek(1.5);
  p.seek(2.99);
  await p.play();
  await wait(120);
  assert.ok(times.length >= 2);
  assert.deepEqual(chapters.slice(0, 2), ["A", "B"]);
  assert.equal(ended, 1);
  assert.ok(root.querySelector(".m-vp-end .s-endscreen"));
  assert.ok(root.classList.contains("is-end-screen"));
  m.dispose();
});
