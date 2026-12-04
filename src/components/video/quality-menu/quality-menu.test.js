import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { QualityMenu, pickQuality } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const sources = [
  { src: "/v/480.mp4", height: 480, bitrate: 1.2e6 },
  { src: "/v/2160.mp4", height: 2160, bitrate: 16e6 },
  { src: "/v/1080.mp4", height: 1080, bitrate: 5e6 },
  { src: "/v/720.mp4", height: 720 },
];
const items = () => [...document.querySelectorAll('[role="menuitemradio"]')];

test("pickQuality: fits 80 % of the downlink, lowest on Save-Data / 2g, highest when unknown", () => {
  assert.equal(pickQuality([], {}), -1);
  assert.equal(pickQuality(sources, { downlink: 10 }), 2, "8 Mbps: 1080p");
  assert.equal(pickQuality(sources, { downlink: 25 }), 1, "20 Mbps: 4K");
  assert.equal(pickQuality(sources, { downlink: 4 }), 3, "3.2 Mbps: 720p (estimated 2.8)");
  assert.equal(pickQuality(sources, { downlink: 0.5 }), 0, "nothing fits: the lowest");
  assert.equal(pickQuality(sources, { downlink: 50, saveData: true }), 0);
  assert.equal(pickQuality(sources, { effectiveType: "slow-2g" }), 0);
  assert.equal(pickQuality(sources, { effectiveType: "2g", downlink: 50 }), 0);
  assert.equal(pickQuality(sources, null), 1);
});

test("QualityMenu: Auto names its pick, sources highest first with HD / 4K tags, a pick emits", async () => {
  const got = [];
  const m = mount(() => h(QualityMenu, { sources, network: () => ({ downlink: 4 }), onChange: (v, s) => got.push([v, s.height]) }));
  const btn = m.el.querySelector("button");
  assert.equal(btn.getAttribute("aria-label"), "Quality");
  assert.ok(btn.classList.contains("m-icon-btn-inverse"));
  assert.equal(m.el.querySelector(".m-qm-badge").textContent, "HD", "720p plays on Auto");
  btn.click();
  await tick();
  const rows = items();
  assert.equal(rows.length, 5);
  assert.match(rows[0].textContent, /Auto \(720p\)/);
  assert.equal(rows[0].getAttribute("aria-checked"), "true");
  assert.match(rows[1].textContent, /2160p.*4K/);
  assert.match(rows[2].textContent, /1080p.*HD/);
  assert.doesNotMatch(rows[4].textContent, /HD/, "480p has no tag");
  rows[2].click();
  assert.deepEqual(got, [[2, 1080]]);
  m.dispose();
});

test("QualityMenu: with a player a pick loads the same item and restores time and play state", async () => {
  const handlers = {}, loaded = [];
  const player = {
    item: signal({ id: "ep1", src: "/v/720.mp4", title: "Ep 1" }), time: signal(42), playing: signal(true),
    load(item) { loaded.push(item); this.item.set(item); this.time.set(0); this.playing.set(false); },
    seek(s) { this.time.set(s); }, play() { this.playing.set(true); return Promise.resolve(); },
    on(type, fn) { (handlers[type] ??= new Set()).add(fn); return () => handlers[type].delete(fn); },
  };
  const net = signal({ downlink: 4 });
  const m = mount(() => h(QualityMenu, { sources, player, network: () => net(), motion: false }));
  assert.equal(loaded.length, 0, "mounting never reloads");
  m.el.querySelector("button").click();
  await tick();
  items().find((r) => /1080p/.test(r.textContent)).click();
  assert.deepEqual(loaded.at(-1), { id: "ep1", src: "/v/1080.mp4", title: "Ep 1" });
  handlers.loadedmetadata.forEach((fn) => fn(player));
  assert.equal(player.time(), 42);
  assert.equal(player.playing(), true);
  // back to Auto, then a faster network moves Auto to 4K
  m.el.querySelector("button").click();
  await tick();
  items()[0].click();
  assert.equal(loaded.at(-1).src, "/v/720.mp4");
  net.set({ downlink: 30 });
  assert.equal(loaded.at(-1).src, "/v/2160.mp4");
  m.dispose();
});

test("QualityMenu: no Auto, no tags, own labels and class, a given value", async () => {
  const m = mount(() => h(QualityMenu, { sources, auto: false, tags: false, value: 0, inverse: false, class: "mine",
    labels: { quality: "Resolution" } }));
  const btn = m.el.querySelector("button");
  assert.equal(btn.getAttribute("aria-label"), "Resolution");
  assert.ok(btn.classList.contains("mine"));
  assert.ok(!btn.classList.contains("m-icon-btn-inverse"));
  assert.equal(m.el.querySelector(".m-qm-badge"), null);
  btn.click();
  await tick();
  const rows = items();
  assert.equal(rows.length, 4);
  assert.equal(document.querySelector(".m-qm-tag"), null);
  assert.equal(rows[3].getAttribute("aria-checked"), "true", "480p chosen");
  m.dispose();
  const m2 = mount(() => h(QualityMenu, { sources, network: () => ({ downlink: 10 }), labels: { auto: (l) => `Smart · ${l}` } }));
  m2.el.querySelector("button").click();
  await tick();
  assert.match(items()[0].textContent, /Smart · 1080p/);
  m2.dispose();
});
