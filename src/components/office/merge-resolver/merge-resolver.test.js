import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (CI runs in English)
const { locale } = await import("../../../core/i18n.ts");
locale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { MergeResolver } = await import("./index.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k) => el.dispatchEvent(new Event("keydown", { bubbles: true, cancelable: true, key: k }));
const base = "a\nb\nc\nd\ne\nf\ng\nh\ni\n";
const ours = "a\nB bizden\nc\nd\ne\nf\ng\nH bizden\ni\n";
const theirs = "a\nb onlardan\nc\nd\nE yalnız onlarda\nf\ng\nh onlardan\ni\n";

test("MergeResolver: conflicts as cards, clean changes merged, decisions give the text", () => {
  const out = signal("");
  let done = null;
  const m = mount(() => h(MergeResolver, { base, ours, theirs, motion: false, value: out, onResolve: (t) => { done = t; } }));
  const cards = m.el.querySelectorAll(".m-mr-card");
  assert.equal(cards.length, 2);
  assert.match(cards[0].querySelector(".m-mr-badge").textContent, /Çakışma 1/);
  assert.match(out(), /<<<<<<< /, "open conflicts keep their markers");
  assert.match(out(), /E yalnız onlarda/, "a change on one side merges by itself");
  assert.match(m.el.querySelector(".m-mr-progress-text").textContent, /0 \/ 2 çözüldü/);
  cards[0].querySelector(".m-mr-use-ours").click();
  assert.match(m.el.querySelector(".m-mr-progress-text").textContent, /1 \/ 2 çözüldü/);
  assert.ok(m.el.querySelector(".m-mr-card.is-resolved"));
  assert.equal(done, null);
  [...m.el.querySelectorAll(".m-mr-card")].find((c) => !c.classList.contains("is-resolved")).querySelector(".m-mr-use-both").click();
  assert.equal(done, "a\nB bizden\nc\nd\nE yalnız onlarda\nf\ng\nH bizden\nh onlardan\ni\n");
  assert.equal(out(), done);
  assert.match(m.el.querySelector(".m-mr-progress-text").textContent, /Tüm çakışmalar çözüldü/);
  m.dispose();
});

test("MergeResolver: keys walk and decide; change reopens; all theirs; edit", async () => {
  const picks = signal([]);
  let api;
  const m = mount(() => h(MergeResolver, { base, ours, theirs, motion: false, picks, api: (a) => { api = a; } }));
  const root = m.el.querySelector(".m-mr");
  key(root, "n");
  key(root, "t");
  assert.deepEqual(picks(), ["theirs"]);
  m.el.querySelector(".m-mr-change").click();
  assert.deepEqual(picks(), [null]);
  m.el.querySelector(".m-mr-all-theirs").click();
  assert.deepEqual(picks(), ["theirs", "theirs"]);
  assert.equal(api.open(), 0);
  api.resolve(1, { text: "elle yazıldı" });
  assert.match(api.text(), /elle yazıldı/);
  m.dispose();
});

test("MergeResolver: readonly shows no choices; no conflicts says so; labels", () => {
  const m = mount(() => h(MergeResolver, { base, ours, theirs: base, readonly: true, motion: false, labels: { clean: "Temiz" } }));
  assert.equal(m.el.querySelectorAll(".m-mr-card").length, 0);
  assert.equal(m.el.querySelector(".m-mr-progress-text").textContent, "Temiz");
  m.dispose();
  const r = mount(() => h(MergeResolver, { base, ours, theirs, readonly: true, motion: false }));
  assert.equal(r.el.querySelectorAll(".m-mr-choices").length, 0);
  r.dispose();
});

// Rule "data changes animate": a decision settles its card and unfolds the resolved lines; the hook gets each effect
test("MergeResolver: a decision plays settle and the resolved lines enter through the motion hook", () => {
  const seen = [];
  const m = mount(() => h(MergeResolver, { base, ours, theirs, motion: (_el, fx) => { seen.push(fx.kind); } }));
  m.el.querySelector(".m-mr-use-ours").click();
  assert.ok(seen.includes("settle"), seen.join(","));
  m.dispose();
});
