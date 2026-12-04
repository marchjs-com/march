import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
// video elements of this DOM have no media API: the Overlay's video gets a stand-in play / pause
{ const make = document.createElement.bind(document); document.createElement = (n) => { const el = make(n); if (String(n).toLowerCase() === "video") { el.play = () => Promise.resolve(); el.pause = () => {}; el.load = () => {}; } return el; }; }
const { h, render, signal } = await import("../../../index.ts");
const { TitleRow } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const key = (el, k) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
const titles = Array.from({ length: 7 }, (_, i) => ({ id: `t${i}`, title: `Title ${i}`, image: `/c${i}.jpg`, rating: "7+" }));

test("TitleRow: heading, one card per title, one tab stop, arrows rove (Home / End)", async () => {
  const m = mount(() => h(TitleRow, { heading: "Trending now", titles, perView: 3, motion: false }));
  await tick();
  const row = m.el.querySelector(".m-trow");
  assert.equal(row.getAttribute("aria-label"), "Trending now");
  assert.equal(m.el.querySelector("h2.m-trow-heading").textContent, "Trending now");
  assert.equal(row.style.getPropertyValue("--m-trow-per"), "3");
  const cards = [...m.el.querySelectorAll(".m-tcard")];
  assert.equal(cards.length, 7);
  assert.equal(m.el.querySelectorAll('[role="listitem"]').length, 7);
  assert.deepEqual(cards.map((c) => c.getAttribute("tabindex")), ["0", "-1", "-1", "-1", "-1", "-1", "-1"]);
  cards[0].focus();
  key(cards[0], "ArrowRight");
  assert.equal(document.activeElement, cards[1]);
  assert.equal(cards[1].getAttribute("tabindex"), "0");
  assert.equal(cards[0].getAttribute("tabindex"), "-1");
  key(cards[1], "End");
  assert.equal(document.activeElement, cards[6]);
  key(cards[6], "Home");
  assert.equal(document.activeElement, cards[0]);
  assert.ok(m.el.querySelector(".m-trow-prev") && m.el.querySelector(".m-trow-next"));
  m.dispose();
});

test("TitleRow: card passthrough (inList / liked by id, events), top 10 ranks, explore all", async () => {
  const got = [], list = signal(new Set(["t1"]));
  const m = mount(() => h(TitleRow, { heading: "Top 10", titles: titles.slice(0, 3), variant: "top10", motion: false, card: { motion: false },
    inList: (id) => list().has(id), onInfo: (x) => got.push(`info:${x.id}`), onSeeAll: () => got.push("all"), labels: { seeAll: "Hepsi" } }));
  await tick();
  assert.deepEqual([...m.el.querySelectorAll(".m-tcard-rank")].map((r) => r.textContent), ["1", "2", "3"]);
  const cards = m.el.querySelectorAll(".m-tcard");
  cards[1].focus();
  assert.equal(cards[1].querySelector(".m-tcard-add").getAttribute("aria-pressed"), "true");
  key(cards[1], "Enter");
  const all = m.el.querySelector(".m-trow-all");
  assert.equal(all.textContent.trim(), "Hepsi");
  all.click();
  assert.deepEqual(got, ["info:t1", "all"]);
  m.dispose();
});

test("TitleRow: loading shows skeletons; parts off; own labels", async () => {
  const loading = signal(true);
  const m = mount(() => h(TitleRow, { heading: "Soon", titles, loading, perView: 4, arrows: false, pager: false, motion: false, labels: { loading: "Yükleniyor" } }));
  await tick();
  assert.equal(m.el.querySelectorAll(".m-trow-skel").length, 5, "a view of skeletons and the peek");
  assert.equal(m.el.querySelector(".m-trow").getAttribute("aria-busy"), "true");
  assert.equal(m.el.querySelector(".m-trow-track").getAttribute("aria-label"), "Yükleniyor");
  assert.equal(m.el.querySelector(".m-trow-arrow"), null);
  assert.equal(m.el.querySelector(".m-trow-all"), null, "no explore all without onSeeAll");
  loading.set(false);
  await tick();
  assert.equal(m.el.querySelectorAll(".m-trow-skel").length, 0);
  assert.equal(m.el.querySelectorAll(".m-tcard").length, 7);
  assert.equal(m.el.querySelector(".m-trow-pager"), null);
  m.dispose();
});
