import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { StoryViewer } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const groups = [
  { id: "a", name: "HADİ", items: [{ id: "a1", src: "1.svg" }, { id: "a2", src: "2.svg" }] },
  { id: "b", name: "Beta", items: [{ id: "b1", src: "3.svg" }] },
];
const key = (el, k) => el.dispatchEvent(Object.assign(new globalThis.Event("keydown", { bubbles: true, cancelable: true }), { key: k }));

test("StoryViewer: opens at the start person, arrows move through stories and people, seen callbacks, close", async () => {
  const open = signal(true), seen = [];
  let closed = 0;
  const m = mount(() => h(StoryViewer, { open, onClose: () => { closed++; open.set(false); }, groups, start: "a", onSeen: (g, s) => seen.push(s.id), onReply: () => {} }));
  const dlg = document.querySelector(".m-story-dlg");
  assert.ok(dlg);
  assert.equal(dlg.getAttribute("aria-label"), "Stories");
  const story = document.querySelector(".m-story");
  assert.match(story.querySelector("[aria-live]").textContent, /HADİ: story 1 of 2/);
  key(story, "ArrowRight");
  assert.match(story.querySelector("[aria-live]").textContent, /HADİ: story 2 of 2/);
  key(story, "ArrowRight");
  assert.match(story.querySelector("[aria-live]").textContent, /Beta: story 1 of 1/);
  key(story, "ArrowLeft");
  assert.match(story.querySelector("[aria-live]").textContent, /HADİ/);
  assert.deepEqual(seen.slice(0, 3), ["a1", "a2", "b1"]);
  const pause = [...story.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Pause");
  pause.click();
  assert.equal(pause.getAttribute("aria-pressed"), "true");
  assert.ok(story.classList.contains("is-paused"));
  assert.ok(story.querySelector(".m-story-input"), "reply field shown with onReply");
  [...story.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Close").click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(closed, 1);
  m.dispose();
});

test("StoryViewer: parts can be turned off, texts replaced, class on the dialog", () => {
  const open = signal(true);
  const m = mount(() => h(StoryViewer, { open, onClose: () => open.set(false), groups, onReply: () => {}, onLike: () => {}, class: "mine",
    progress: false, avatar: false, time: false, pauseButton: false, arrows: false,
    labels: { dialog: "Moments", close: "Leave", send: "Post", like: "Heart", reply: (g) => `Answer ${g.name}`, replyPlaceholder: (g) => `Write to ${g.name}`, status: (g, i, n) => `${g.name} ${i + 1}/${n}` } }));
  const dlg = [...document.querySelectorAll(".m-story-dlg")].at(-1);
  assert.ok(dlg.classList.contains("mine"));
  assert.equal(dlg.getAttribute("aria-label"), "Moments");
  assert.equal(dlg.querySelector("[role=progressbar]"), null, "progress={false}");
  assert.equal(dlg.querySelector(".m-avatar"), null);
  assert.equal(dlg.querySelector(".m-story-time"), null);
  assert.equal(dlg.querySelector(".m-story-pause"), null);
  assert.equal(dlg.querySelector(".m-story-nav"), null);
  assert.equal(dlg.querySelector(".m-story-close").getAttribute("aria-label"), "Leave");
  assert.equal(dlg.querySelector(".m-story-send").getAttribute("aria-label"), "Post");
  assert.equal(dlg.querySelector(".m-story-input").getAttribute("aria-label"), "Answer HADİ");
  assert.equal(dlg.querySelector(".m-story-input").getAttribute("placeholder"), "Write to HADİ");
  assert.equal(dlg.querySelector("[aria-live=polite].m-sr-only").textContent, "HADİ 1/2");
  m.dispose();
});

// the test DOM has no media elements: play / pause stubs that record what the viewer asked for
const calls = [];
globalThis.HTMLElement.prototype.play = function () { calls.push(["play", this.getAttribute("src")]); return Promise.resolve(); };
globalThis.HTMLElement.prototype.pause = function () { calls.push(["pause", this.getAttribute("src")]); };
const vgroups = [
  { id: "v", name: "Clip", items: [{ id: "v1", src: "still.jpg", video: "one.mp4" }, { id: "v2", src: "two.mp4", kind: "video", poster: "two.jpg" }, { id: "p", src: "3.svg" }] },
];

test("StoryViewer: video stories play, pause with the viewer, move on when they end", () => {
  calls.length = 0;
  const open = signal(true);
  const m = mount(() => h(StoryViewer, { open, onClose: () => open.set(false), groups: vgroups }));
  const story = [...document.querySelectorAll(".m-story")].at(-1);
  let v = story.querySelector("video.m-story-video");
  assert.ok(v, "a video story draws a video");
  assert.equal(v.getAttribute("src"), "one.mp4");
  assert.equal(v.getAttribute("poster"), "still.jpg", "src is the poster when `video` is given");
  assert.equal(v.muted, true, "muted by default");
  assert.deepEqual(calls.at(-1), ["play", "one.mp4"]);
  // the pause button pauses the video, play again resumes it
  const pause = story.querySelector(".m-story-pause");
  pause.click();
  assert.deepEqual(calls.at(-1), ["pause", "one.mp4"]);
  pause.click();
  assert.deepEqual(calls.at(-1), ["play", "one.mp4"]);
  // its metadata gives the length, its end moves on (once)
  v.duration = 4.2;
  v.dispatchEvent(new globalThis.Event("loadedmetadata"));
  v.dispatchEvent(new globalThis.Event("ended"));
  assert.match(story.querySelector("[aria-live]").textContent, /Clip: story 2 of 3/);
  v = story.querySelector("video.m-story-video");
  assert.equal(v.getAttribute("src"), "two.mp4", "kind video: src is the video");
  assert.equal(v.getAttribute("poster"), "two.jpg");
  v.dispatchEvent(new globalThis.Event("ended"));
  assert.match(story.querySelector("[aria-live]").textContent, /Clip: story 3 of 3/);
  assert.equal(story.querySelector("video"), null, "a picture story has no video");
  m.dispose();
});

test("StoryViewer: the mute button shows with video stories, own labels, can be turned off", () => {
  const open = signal(true), changes = [];
  const m = mount(() => h(StoryViewer, { open, onClose: () => open.set(false), groups: vgroups, onMuteChange: (x) => changes.push(x), labels: { mute: "Quiet", unmute: "Sound on" } }));
  const story = [...document.querySelectorAll(".m-story")].at(-1);
  const b = story.querySelector(".m-story-mute");
  assert.ok(b);
  assert.equal(b.getAttribute("aria-label"), "Sound on");
  assert.equal(b.getAttribute("aria-pressed"), "true");
  b.click();
  assert.equal(b.getAttribute("aria-label"), "Quiet");
  assert.equal(story.querySelector("video").muted, false);
  assert.deepEqual(changes, [false]);
  m.dispose();
  const m2 = mount(() => h(StoryViewer, { open: signal(true), onClose: () => {}, groups, muted: false }));
  assert.equal([...document.querySelectorAll(".m-story")].at(-1).querySelector(".m-story-mute"), null, "no video stories: no mute button");
  m2.dispose();
  const m3 = mount(() => h(StoryViewer, { open: signal(true), onClose: () => {}, groups: vgroups, muteButton: false, muted: false }));
  const s3 = [...document.querySelectorAll(".m-story")].at(-1);
  assert.equal(s3.querySelector(".m-story-mute"), null, "muteButton={false}");
  assert.equal(s3.querySelector("video").muted, false, "muted={false} starts with sound");
  m3.dispose();
});
