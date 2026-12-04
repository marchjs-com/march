import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
// the test DOM has no media elements and no IntersectionObserver: stubs that record play / pause and let a test say
// which reel is in view
const calls = [];
globalThis.HTMLElement.prototype.play = function () { calls.push(["play", this.getAttribute("src")]); return Promise.resolve(); };
globalThis.HTMLElement.prototype.pause = function () { calls.push(["pause", this.getAttribute("src")]); };
const watched = new Map();
globalThis.IntersectionObserver = class { constructor(fn) { this.fn = fn; } observe(el) { watched.set(el, this.fn); } disconnect() {} };
const show = (el) => watched.get(el)?.([{ isIntersecting: true, target: el }]);
const { h, render, signal } = await import("../../../index.ts");
const { ReelsFeed } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k) => el.dispatchEvent(Object.assign(new globalThis.Event("keydown", { bubbles: true, cancelable: true }), { key: k }));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const items = [
  { id: "a", src: "a.mp4", poster: "a.jpg", author: { name: "Deniz", verified: true }, caption: "Sunset run", music: "Waves · HADİ", likes: 1200, comments: 34 },
  { id: "b", src: "b.mp4", author: { name: "Ece" }, likes: 5, liked: true },
  { id: "c", src: "c.mp4", author: { name: "Can" } },
];

test("ReelsFeed: a feed of reels, only the first plays, the next preloads, author row, caption, music, progress", () => {
  calls.length = 0; localStorage.clear();
  const m = mount(() => h(ReelsFeed, { items, onFollow: () => {} }));
  const feed = m.el.querySelector("[role=feed]");
  assert.ok(feed);
  const reels = [...m.el.querySelectorAll("article.m-reel")];
  assert.equal(reels.length, 3);
  assert.equal(reels[0].getAttribute("aria-posinset"), "1");
  assert.equal(reels[0].getAttribute("aria-setsize"), "3");
  assert.equal(reels[0].getAttribute("aria-label"), "Video 1 of 3, by Deniz");
  assert.ok(reels[0].classList.contains("is-active"));
  const vids = reels.map((r) => r.querySelector("video"));
  assert.deepEqual(vids.map((v) => v.getAttribute("preload")), ["auto", "metadata", "none"]);
  assert.equal(vids[0].muted, true, "muted by default");
  assert.equal(vids[0].getAttribute("poster"), "a.jpg");
  assert.ok(calls.some((c) => c[0] === "play" && c[1] === "a.mp4"));
  assert.ok(!calls.some((c) => c[0] === "play" && c[1] !== "a.mp4"), "the others do not play");
  assert.equal(reels[0].querySelector(".m-reel-name").textContent, "Deniz");
  assert.ok(reels[0].querySelector(".m-reel-verified"));
  assert.equal(reels[1].querySelector(".m-reel-verified"), null);
  assert.ok(reels[0].querySelector(".m-reel-follow"), "onFollow shows a FollowButton");
  assert.match(reels[0].querySelector(".m-reel-caption").textContent, /Sunset run/);
  assert.match(reels[0].querySelector(".m-reel-music").textContent, /Waves · HADİ/);
  assert.match(reels[0].querySelector(".m-reel-comment").textContent, /34/);
  assert.ok(reels[0].querySelector(".m-reel-progress"));
  m.dispose();
});

test("ReelsFeed: keys and scrolling into view change the reel; the old one pauses and goes back to the start", () => {
  calls.length = 0; localStorage.clear();
  const seen = [], index = signal(0);
  const m = mount(() => h(ReelsFeed, { items, index, onIndexChange: (i, r) => seen.push([i, r.id]) }));
  const reels = [...m.el.querySelectorAll("article.m-reel")];
  const v0 = reels[0].querySelector("video");
  v0.currentTime = 7;
  key(m.el.querySelector("[role=feed]"), "ArrowDown");
  assert.equal(index(), 1);
  assert.ok(reels[1].classList.contains("is-active"));
  assert.equal(v0.currentTime, 0, "back to the start off screen");
  assert.deepEqual(calls.filter((c) => c[1] === "a.mp4").at(-1), ["pause", "a.mp4"]);
  assert.deepEqual(calls.filter((c) => c[1] === "b.mp4").at(-1), ["play", "b.mp4"]);
  assert.equal(reels[2].querySelector("video").getAttribute("preload"), "metadata");
  key(m.el.querySelector("[role=feed]"), "k");
  assert.equal(index(), 0);
  show(reels[2]);
  assert.equal(index(), 2, "the reel in view becomes the current one");
  key(m.el.querySelector("[role=feed]"), "J");
  assert.equal(index(), 2, "no reel after the last");
  assert.deepEqual(seen, [[1, "b"], [0, "a"], [2, "c"]]);
  index.set(1);
  assert.ok(reels[1].classList.contains("is-active"), "an index from outside");
  m.dispose();
});

test("ReelsFeed: a tap pauses (play button), a double tap likes once and counts it", async () => {
  calls.length = 0; localStorage.clear();
  const likes = [];
  const m = mount(() => h(ReelsFeed, { items, onLike: (r, on) => likes.push([r.id, on]), motion: false }));
  const reel = m.el.querySelector("article.m-reel");
  const stage = reel.querySelector(".m-reel-stage");
  stage.click();
  // a single tap acts after the double-tap window (260 ms); the later taps must also come after it (300 ms) or they pair
  // with this one: wait past it, then for the pause itself (a busy runner fires the timer later)
  await wait(300);
  for (let k = 0; k < 100 && !reel.classList.contains("is-paused"); k++) await wait(20);
  assert.ok(reel.classList.contains("is-paused"));
  const playBtn = reel.querySelector(".m-reel-play");
  assert.equal(playBtn.getAttribute("aria-label"), "Play");
  assert.deepEqual(calls.at(-1), ["pause", "a.mp4"]);
  playBtn.click();
  assert.ok(!reel.classList.contains("is-paused"));
  assert.deepEqual(calls.at(-1), ["play", "a.mp4"]);
  stage.click(); stage.click();
  await wait(300);
  assert.ok(!reel.classList.contains("is-paused"), "a double tap does not pause");
  assert.deepEqual(likes, [["a", true]]);
  assert.equal(reel.querySelector(".m-reel-like").getAttribute("aria-pressed"), "true");
  stage.click(); stage.click();
  assert.deepEqual(likes, [["a", true]], "a second double tap keeps the like");
  m.dispose();
});

test("ReelsFeed: one unmute for the whole feed (remembered), parts off, own labels, class and height", () => {
  localStorage.clear();
  const m = mount(() => h(ReelsFeed, { items, class: "mine", height: "640px", labels: { tapForSound: "Sound please", mute: "Hush", unmute: "Loud", feed: "Clips", reel: (r, i, n) => `${r.author.name} ${i + 1}/${n}` } }));
  const root = m.el.querySelector(".m-reels");
  assert.ok(root.classList.contains("mine"));
  assert.equal(root.style.getPropertyValue("height"), "640px");
  assert.equal(m.el.querySelector("[role=feed]").getAttribute("aria-label"), "Clips");
  assert.equal(m.el.querySelector("article").getAttribute("aria-label"), "Deniz 1/3");
  const hint = m.el.querySelector(".m-reel-hint");
  assert.match(hint.textContent, /Sound please/);
  assert.equal(m.el.querySelector(".m-reel-mute button").getAttribute("aria-label"), "Loud");
  hint.click();
  assert.equal(m.el.querySelector(".m-reel-hint"), null);
  assert.ok([...m.el.querySelectorAll("video")].every((v) => v.muted === false), "every reel has sound");
  assert.equal(m.el.querySelector(".m-reel-mute button").getAttribute("aria-label"), "Hush");
  m.dispose();
  // remembered: the next feed starts with sound
  const m2 = mount(() => h(ReelsFeed, { items, actions: false, author: false, caption: false, music: false, progress: false, unmuteHint: false }));
  assert.equal(m2.el.querySelector("video").muted, false, "remembered sound on");
  for (const part of [".m-reel-side", ".m-reel-author", ".m-reel-caption", ".m-reel-music", ".m-reel-progress", ".m-reel-hint"]) assert.equal(m2.el.querySelector(part), null, part);
  m2.dispose();
  const m3 = mount(() => h(ReelsFeed, { items, remember: false, like: false, comment: false, share: false, more: false, muteButton: false }));
  assert.equal(m3.el.querySelector("video").muted, true, "remember={false}: starts muted");
  for (const part of [".m-reel-like", ".m-reel-comment", ".m-reel-share", ".m-reel-more", ".m-reel-mute"]) assert.equal(m3.el.querySelector(part), null, part);
  m3.dispose();
});

test("ReelsFeed: buttons call their events with the reel; loop={false} moves on at the end", () => {
  localStorage.clear();
  const got = [], index = signal(0);
  const m = mount(() => h(ReelsFeed, { items, index, loop: false, onComment: (r) => got.push(["comment", r.id]), onShare: (r) => got.push(["share", r.id]), onMore: (r) => got.push(["more", r.id]) }));
  const reel = m.el.querySelector("article");
  reel.querySelector(".m-reel-comment button").click();
  reel.querySelector(".m-reel-share button").click();
  reel.querySelector(".m-reel-more button").click();
  assert.deepEqual(got, [["comment", "a"], ["share", "a"], ["more", "a"]]);
  const v = reel.querySelector("video");
  assert.equal(v.hasAttribute("loop"), false);
  v.dispatchEvent(new globalThis.Event("ended"));
  assert.equal(index(), 1);
  m.dispose();
});
