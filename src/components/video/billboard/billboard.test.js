import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
// video elements of this DOM have no media API: the Overlay's video gets a stand-in play / pause
{ const make = document.createElement.bind(document); document.createElement = (n) => { const el = make(n); if (String(n).toLowerCase() === "video") { el.play = () => Promise.resolve(); el.pause = () => {}; el.load = () => {}; } return el; }; }
const { h, render } = await import("../../../index.ts");
const { Billboard } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const media = (el, type) => el.dispatchEvent(new Event(type));
const featured = { id: "f1", title: "Paper Moons", image: "/cover.jpg", logo: "/logo.png", rating: "16+", trailer: "/trailer.mp4",
  synopsis: "Two sisters run a night market on a frozen lake. One winter, the ice starts to talk back." };

test("Billboard: cover, logo, synopsis, buttons emit; height as a length or an aspect", () => {
  const got = [];
  const m = mount(() => [
    h(Billboard, { title: featured, autoplay: false, motion: false, class: "a", onPlay: (x) => got.push(`play:${x.id}`), onInfo: (x, el) => got.push(`info:${el.classList.contains("m-bb")}`) }),
    h(Billboard, { title: featured, autoplay: false, motion: false, class: "b", height: "56.25%" }),
  ]);
  const a = m.el.querySelector(".a");
  assert.equal(a.getAttribute("aria-label"), "Paper Moons");
  assert.equal(a.style.getPropertyValue("height"), "70vh");
  assert.equal(m.el.querySelector(".b").style.getPropertyValue("aspect-ratio"), "100 / 56.25");
  assert.equal(a.querySelector("img.m-bb-cover").getAttribute("src"), "/cover.jpg");
  assert.equal(a.querySelector(".m-bb-logo").getAttribute("alt"), "Paper Moons");
  assert.match(a.querySelector(".m-bb-synopsis").textContent, /night market/);
  assert.ok(a.querySelector(".m-bb-age"), "the age rating on its bar");
  a.querySelector(".m-bb-play").click();
  a.querySelector(".m-bb-info").click();
  assert.deepEqual(got, ["play:f1", "info:true"]);
  assert.equal(a.querySelector(".m-bb-trailer"), null, "no trailer without autoplay");
  m.dispose();
});

test("Billboard: the trailer starts after the delay, mute toggles, the end cross-fades back with replay", async () => {
  const events = [];
  const m = mount(() => h(Billboard, { title: featured, delay: 5, motion: false, onTrailer: (p) => events.push(p) }));
  const root = m.el.querySelector(".m-bb");
  assert.equal(root.querySelector(".m-bb-trailer"), null, "waits for the delay");
  await wait(20);
  const layer = root.querySelector(".m-bb-trailer");
  assert.ok(layer, "the trailer layer is mounted");
  assert.equal(layer.style.getPropertyValue("--m-ov-opacity"), "0", "hidden until it really plays");
  // the Overlay's own video (its chunk loads on demand; the media API is a stand-in, see the top)
  await wait(30);
  const v = layer.querySelector("video");
  assert.ok(v, "the Overlay mounted its video");
  media(v, "play");
  assert.equal(v.loop, false, "the trailer plays once");
  media(v, "playing");
  assert.ok(root.classList.contains("is-playing"));
  assert.equal(layer.style.getPropertyValue("--m-ov-opacity"), "1");
  assert.equal(v.muted, true);
  const sound = root.querySelector(".m-bb-sound");
  assert.equal(sound.getAttribute("aria-pressed"), "true");
  sound.click();
  assert.equal(sound.getAttribute("aria-pressed"), "false");
  assert.equal(v.muted, false);
  media(v, "ended");
  assert.ok(!root.classList.contains("is-playing"));
  assert.equal(layer.style.getPropertyValue("--m-ov-opacity"), "0");
  const replay = root.querySelector(".m-bb-sound");
  assert.equal(replay.getAttribute("aria-label"), "Replay");
  replay.click();
  media(v, "playing");
  assert.ok(root.classList.contains("is-playing"));
  assert.deepEqual(events, [true, false, true]);
  m.dispose();
});

test("Billboard: parts off, name in the display font, own labels, a failed trailer shows no replay", async () => {
  const m = mount(() => h(Billboard, { title: featured, logo: false, synopsis: false, rating: false, info: false, delay: 0, motion: false,
    labels: { play: "İzle" } }));
  const root = m.el.querySelector(".m-bb");
  assert.equal(root.querySelector(".m-bb-logo"), null);
  assert.equal(root.querySelector("h2.m-bb-title").textContent, "Paper Moons");
  assert.equal(root.querySelector(".m-bb-synopsis"), null);
  assert.equal(root.querySelector(".m-bb-age"), null);
  assert.equal(root.querySelector(".m-bb-info"), null);
  assert.equal(root.querySelector(".m-bb-play").textContent.trim(), "İzle");
  await wait(10);
  await wait(30);
  const v = root.querySelector(".m-bb-trailer video");
  media(v, "error");
  assert.ok(root.classList.contains("m-bb-failed"));
  assert.equal(root.querySelector(".m-bb-sound"), null);
  m.dispose();
});
