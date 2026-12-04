import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { FlashReport } = await import("./index.ts");

const W = 32, H = 24;
const solid = (v) => { const data = new Uint8ClampedArray(W * H * 4).fill(v); for (let i = 3; i < data.length; i += 4) data[i] = 255; return { data, width: W, height: H }; };
const BLACK = solid(0), WHITE = solid(255), GREY = solid(90);
// 3 s at 30 fps: calm, a 1-second strobe at 7.5 Hz, calm
const strobe = Array.from({ length: 90 }, (_, i) => (i >= 30 && i < 60 ? (Math.floor(i / 2) % 2 ? WHITE : BLACK) : GREY));
const calm = Array.from({ length: 60 }, () => GREY);

const mount = (props) => new Promise((resolve) => {
  const el = document.createElement("div");
  document.body.appendChild(el);
  let dispose;
  const done = (r) => { props.onReport?.(r); queueMicrotask(() => resolve({ el, dispose, report: r })); };
  dispose = render(() => h(FlashReport, { ...props, onReport: done }), el);
  if (props.auto === false) resolve({ el, dispose, report: null });
});

test("FlashReport: a strobe fills the strip with red, says the peak, and the warning card offers two choices", async () => {
  const choices = [];
  const { el, dispose, report } = await mount({ frames: strobe, onChoice: (c) => choices.push(c) });
  assert.equal(report.safe, false);
  assert.equal(el.querySelector(".m-fr").getAttribute("role"), "group");
  assert.match(el.querySelector(".m-fr-status").textContent, /^Flash risk: up to 7\.5 flashes per second$/);
  assert.match(el.querySelector(".m-fr-peak").textContent, /Peak: 7\.5 per second · 0:0\d\.\d/);
  const cells = el.querySelectorAll(".m-fr-cell");
  assert.equal(cells.length, 120);
  assert.ok(cells.some((c) => c.getAttribute("class").includes("m-fr-danger")));
  assert.ok(cells[0].getAttribute("class").includes("m-fr-safe"), "the calm start is green");
  assert.match(el.querySelector(".m-fr-strip svg").getAttribute("aria-label"), /^Flash risk over time: Flash risk/);
  const card = el.querySelector(".m-fr-card");
  assert.ok(card, "the warning card");
  assert.match(card.textContent, /This video flashes/);
  assert.match(card.textContent, /WCAG 2\.3\.1/);
  assert.ok(card.querySelectorAll("li").length >= 2, "hints");
  const btn = (name) => card.querySelectorAll("button").find((b) => b.textContent === name);
  btn("Play anyway").click();
  assert.deepEqual(choices, ["play"]);
  assert.equal(el.querySelector(".m-fr-card"), null);
  dispose();
});

test("FlashReport: a calm clip has no card and says so; own labels", async () => {
  const { el, dispose } = await mount({ frames: calm, labels: { safe: "All clear" } });
  assert.equal(el.querySelector(".m-fr-status").textContent, "All clear");
  assert.equal(el.querySelector(".m-fr-card"), null);
  assert.equal(el.querySelector(".m-fr-peak"), null);
  dispose();
});

test("FlashReport: auto={false} waits for the button; timeline={false} and card={false} drop those parts", async () => {
  const { el, dispose } = await mount({ frames: strobe, auto: false, timeline: false, card: false });
  assert.equal(el.querySelector(".m-fr-strip"), null);
  const start = el.querySelectorAll("button").find((b) => b.textContent === "Check for flashes");
  assert.ok(start);
  start.click();
  await new Promise((r) => setTimeout(r, 300));
  for (let i = 0; i < 50 && el.querySelector(".m-fr-progress"); i++) await new Promise((r) => setTimeout(r, 50));
  assert.match(el.querySelector(".m-fr-status").textContent, /Flash risk/);
  assert.equal(el.querySelector(".m-fr-card"), null);
  dispose();
});

test("FlashReport media gate: the element is shown inside; a play while risky is stopped and the card asks; safe version slows it", async () => {
  const video = document.createElement("video");
  let paused = 0, played = 0;
  video.pause = () => { paused++; };
  video.play = () => { played++; return Promise.resolve(); };
  const { el, dispose } = await mount({ media: video, frames: strobe });
  assert.ok(el.querySelector(".m-fr-frame video"), "placed in the player");
  assert.ok(el.querySelector(".m-fr-player").classList.contains("is-gated"));
  video.dispatchEvent(new globalThis.Event("play"));
  assert.equal(paused, 1);
  const safe = el.querySelectorAll(".m-fr-card button").find((b) => b.textContent === "Show safe version");
  safe.click();
  assert.equal(played, 1);
  assert.ok(video.playbackRate < 1 && video.playbackRate * 7.5 <= 3, `rate ${video.playbackRate}`);
  assert.match(video.style.filter ?? video.style.getPropertyValue("filter"), /contrast/);
  assert.ok(el.querySelector(".m-fr-player").classList.contains("is-safe"));
  dispose();
});
