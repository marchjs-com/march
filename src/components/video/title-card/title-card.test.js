import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
// video elements of this DOM have no media API: the Overlay's video gets a stand-in play / pause
{ const make = document.createElement.bind(document); document.createElement = (n) => { const el = make(n); if (String(n).toLowerCase() === "video") { el.play = () => Promise.resolve(); el.pause = () => {}; el.load = () => {}; } return el; }; }
const { h, render, signal } = await import("../../../index.ts");
const { TitleCard, runTime } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const key = (el, k) => { const e = new KeyboardEvent("keydown", { key: k, bubbles: true }); el.dispatchEvent(e); return e; };
const item = { id: "t1", title: "Night Harbour", image: "/c.jpg", poster: "/p.jpg", preview: "/p.mp4", rating: "13+", duration: 6720,
  quality: "4K", tags: ["Thriller", "Slow burn"], match: 97, progress: 0.4 };

test("TitleCard: cover, name with tags, hover intent opens the panel and grows; leaving closes", async () => {
  const opened = [];
  const m = mount(() => h(TitleCard, { title: item, delay: 5, motion: false, onOpenChange: (v) => opened.push(v) }));
  const card = m.el.querySelector(".m-tcard");
  assert.equal(card.getAttribute("role"), "group");
  assert.equal(card.getAttribute("tabindex"), "0");
  assert.equal(card.getAttribute("aria-label"), "Night Harbour, 13+, 1 h 52 min, 4K, Thriller, Slow burn");
  assert.equal(m.el.querySelector("img.m-tcard-cover").getAttribute("src"), "/c.jpg");
  assert.ok(m.el.querySelector(".m-tcard-progress"), "a title with progress shows its watched bar");
  card.dispatchEvent(new Event("pointerenter"));
  assert.ok(!card.classList.contains("is-open"), "waits for the intent delay");
  await wait(20);
  assert.ok(card.classList.contains("is-open"));
  assert.equal(m.el.querySelector(".m-tcard-box").style.getPropertyValue("transform"), "scale(1.35)");
  assert.equal(m.el.querySelector(".m-tcard-panel").hasAttribute("inert"), false);
  assert.ok(m.el.querySelector(".m-tcard-preview"), "the silent preview is mounted while open");
  assert.equal(m.el.querySelector(".m-tcard-match").textContent, "97% match");
  assert.equal(m.el.querySelector(".m-tcard-genres").textContent, "Thriller•Slow burn");
  card.dispatchEvent(new Event("pointerleave"));
  assert.ok(!card.classList.contains("is-open"));
  assert.equal(m.el.querySelector(".m-tcard-box").style.getPropertyValue("transform"), "none");
  assert.equal(m.el.querySelector(".m-tcard-preview"), null);
  assert.deepEqual(opened, [true, false]);
  assert.equal(runTime(2880), "48 min");
  m.dispose();
});

test("TitleCard: keyboard focus opens at once; Enter = info with the card, P = play, Escape closes", () => {
  const got = [];
  const m = mount(() => h(TitleCard, { title: item, motion: false, onInfo: (x, el) => got.push(["info", x.id, el.classList.contains("m-tcard")]), onPlay: (x) => got.push(["play", x.id]) }));
  const card = m.el.querySelector(".m-tcard");
  card.focus();
  assert.ok(card.classList.contains("is-open"), "keyboard focus opens");
  key(card, "Enter");
  key(card, "p");
  assert.deepEqual(got, [["info", "t1", true], ["play", "t1"]]);
  key(card, "Escape");
  assert.ok(!card.classList.contains("is-open"));
  m.dispose();
});

test("TitleCard: buttons emit; add toggles with inList; like; own labels", async () => {
  const inList = signal(false), got = [];
  const m = mount(() => h(TitleCard, { title: { ...item, seasons: 3 }, inList, delay: 0, motion: false,
    labels: { play: "Oynat", add: "Listeme ekle", remove: "Listemden çıkar", info: "Ayrıntılar", seasons: (n) => `${n} sezon` },
    onPlay: () => got.push("play"), onAdd: (on) => { got.push(`add:${on}`); inList.set(on); }, onLike: (on) => got.push(`like:${on}`), onInfo: () => got.push("info") }));
  const card = m.el.querySelector(".m-tcard");
  assert.match(card.getAttribute("aria-label"), /3 sezon/);
  card.focus();
  m.el.querySelector('[aria-label="Oynat"]').click();
  const add = m.el.querySelector(".m-tcard-add");
  assert.equal(add.getAttribute("aria-label"), "Listeme ekle");
  assert.equal(add.getAttribute("aria-pressed"), "false");
  add.click();
  assert.equal(add.getAttribute("aria-label"), "Listemden çıkar");
  assert.equal(add.getAttribute("aria-pressed"), "true");
  m.el.querySelector(".m-tcard-like").click();
  m.el.querySelector('[aria-label="Ayrıntılar"]').click();
  assert.deepEqual(got, ["play", "add:true", "like:true", "info"]);
  m.dispose();
});

test("TitleCard: parts off, continue bar, top 10 numeral, locked, expand off", () => {
  const m = mount(() => [
    h(TitleCard, { title: item, variant: "continue", actions: false, tags: false, caption: false, class: "a", motion: false }),
    h(TitleCard, { title: item, variant: "top10", rank: 3, class: "b", motion: false }),
    h(TitleCard, { title: item, locked: true, class: "c", motion: false }),
    h(TitleCard, { title: item, expand: false, class: "d" }),
  ]);
  const a = m.el.querySelector(".a"), b = m.el.querySelector(".b"), c = m.el.querySelector(".c"), d = m.el.querySelector(".d");
  assert.ok(a.querySelector(".m-tcard-progress"), "continue shows the watched bar");
  assert.equal(a.querySelector(".m-tcard-caption"), null);
  a.focus();
  assert.equal(a.querySelector(".m-tcard-actions"), null);
  assert.equal(a.querySelector(".m-tcard-tags"), null);
  assert.equal(b.querySelector(".m-tcard-rank").textContent, "3");
  assert.ok(b.classList.contains("is-tall"), "top 10 uses the 2:3 poster");
  assert.equal(b.querySelector("img.m-tcard-cover").getAttribute("src"), "/p.jpg");
  assert.match(b.getAttribute("aria-label"), /^Number 3, Night Harbour/);
  c.focus();
  assert.ok(c.classList.contains("is-locked") && c.querySelector(".m-tcard-lock"));
  assert.equal(c.querySelector(".m-tcard-actions"), null, "locked: no buttons");
  assert.equal(c.querySelector(".m-tcard-preview"), null, "locked: no preview");
  assert.match(c.getAttribute("aria-label"), /Locked/);
  d.focus();
  assert.ok(!d.classList.contains("is-open"));
  assert.equal(d.querySelector(".m-tcard-panel"), null);
  m.dispose();
});
