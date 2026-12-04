import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { TitleDetail } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const item = {
  id: "t1", title: "Northern Lights", image: "cover.jpg", year: 2025, rating: "13+", seasons: 2, match: 97, quality: "4K",
  synopsis: "Two sisters chase the aurora.", tags: ["Drama", "Adventure"], moods: ["Heartfelt", "Scenic"], creators: ["Ece Kaya"],
  cast: [{ name: "Ada", role: "Mira" }, { name: "Bo" }, { name: "Cem" }, { name: "Dila" }],
};
const seasons = [{ id: "s1", title: "Season 1", items: [{ id: "e1", title: "Pilot", number: 1, duration: 3000 }, { id: "e2", title: "Two", number: 2 }] }];
const similar = [{ id: "x1", title: "Polar Night", image: "p.jpg" }, { id: "x2", title: "Ice Road", image: "i.jpg" }];
const panel = () => document.querySelector(".m-tdetail");

test("TitleDetail: a Dialog with the header, facts, synopsis, side column and every section", async () => {
  const open = signal(true);
  const m = mount(() => h(TitleDetail, { open, title: item, seasons, similar, motion: false, onClose: () => open.set(false) }));
  await tick();
  const p = panel();
  assert.ok(p);
  assert.equal(p.getAttribute("role"), "dialog");
  assert.equal(p.getAttribute("aria-label"), "Northern Lights");
  assert.equal(p.querySelector(".m-tdetail-name").textContent, "Northern Lights");
  assert.equal(p.querySelector(".m-tdetail-match").textContent, "97% match");
  assert.equal(p.querySelector(".m-tdetail-year").textContent, "2025");
  assert.equal(p.querySelector(".m-tdetail-len").textContent, "2 seasons");
  assert.ok(p.querySelector(".m-tdetail-age"));
  assert.equal(p.querySelector(".m-tdetail-synopsis").textContent, "Two sisters chase the aurora.");
  assert.equal(p.querySelector(".m-tdetail-side-cast").textContent, "Starring: Ada, Bo, Cem, more");
  assert.equal(p.querySelector(".m-tdetail-side-moods").textContent, "This title is: Heartfelt, Scenic");
  assert.ok(p.querySelector(".m-tdetail-episodes"));
  assert.equal(p.querySelectorAll(".m-tdetail-similar .m-tcard").length, 2);
  assert.equal(p.querySelectorAll(".m-tdetail-person").length, 4);
  assert.equal(p.querySelector(".m-tdetail-about .m-tdetail-h").textContent, "About Northern Lights");
  // Escape asks to close; × too
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(open(), false);
  assert.equal(panel(), null, "closed (no morph without `from`)");
  m.dispose();
});

test("TitleDetail: Play, My List, Like, an episode and a similar title call back", async () => {
  const got = [];
  const m = mount(() => h(TitleDetail, { open: true, title: item, seasons, similar, motion: false, inList: false,
    onPlay: (x, ep) => got.push(["play", x.id, ep?.id]), onAdd: (on, x) => got.push(["add", on, x.id]),
    onLike: (on) => got.push(["like", on]), onPickSimilar: (x, el) => got.push(["similar", x.id, !!el]) }));
  await tick();
  const p = panel();
  p.querySelector(".m-tdetail-play").click();
  p.querySelector(".m-tdetail-add").click();
  p.querySelector(".m-tdetail-like").click();
  p.querySelectorAll(".m-tdetail-episodes .m-epl-row")[1].click();
  p.querySelector(".m-tdetail-similar .m-tcard").click();
  assert.deepEqual(got[0], ["play", "t1", undefined]);
  assert.deepEqual(got[1], ["add", true, "t1"]);
  assert.deepEqual(got[2], ["like", true]);
  assert.ok(got.some((g) => g[0] === "play" && g[2] === "e2"), "an episode plays");
  assert.deepEqual(got.at(-1), ["similar", "x1", true]);
  m.dispose();
});

test("TitleDetail: sections and parts off, own labels, class", async () => {
  const m = mount(() => h(TitleDetail, { open: true, title: { ...item, logo: "logo.png" }, seasons, similar, motion: false,
    sections: ["about"], actions: ["play"], side: false, class: "mine",
    labels: { play: "Oynat", about: (n) => `${n} hakkında`, close: "Kapat", match: (n) => `%${n} eşleşme` } }));
  await tick();
  const p = panel();
  assert.ok(p.classList.contains("mine"));
  assert.equal(p.querySelector(".m-tdetail-episodes"), null);
  assert.equal(p.querySelector(".m-tdetail-similar"), null);
  assert.equal(p.querySelector(".m-tdetail-cast"), null);
  assert.equal(p.querySelector(".m-tdetail-side"), null);
  assert.equal(p.querySelector(".m-tdetail-add"), null);
  assert.equal(p.querySelector(".m-tdetail-like"), null);
  assert.equal(p.querySelector(".m-tdetail-name"), null, "the logo replaces the name");
  assert.ok(p.querySelector(".m-tdetail-logo"));
  assert.equal(p.querySelector(".m-tdetail-play").textContent.trim(), "Oynat");
  assert.equal(p.querySelector(".m-tdetail-close").getAttribute("aria-label"), "Kapat");
  assert.equal(p.querySelector(".m-tdetail-match").textContent, "%97 eşleşme");
  assert.equal(p.querySelector(".m-tdetail-about .m-tdetail-h").textContent, "Northern Lights hakkında");
  m.dispose();
});

test("TitleDetail: with `from` it stays until it has shrunk back into the card", async () => {
  const card = document.createElement("div");
  document.body.appendChild(card);
  const open = signal(true);
  const m = mount(() => h(TitleDetail, { open, from: card, title: item, onClose: () => open.set(false) }));
  await tick(); await tick();
  assert.ok(panel());
  panel().querySelector(".m-tdetail-close").click();
  assert.equal(open(), false);
  for (let i = 0; i < 20 && panel(); i++) await new Promise((r) => setTimeout(r, 50));
  assert.equal(panel(), null, "closed after the morph back");
  m.dispose();
});
