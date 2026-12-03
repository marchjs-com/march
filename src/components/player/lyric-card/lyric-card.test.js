import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { LyricCard, linesFromCues, wrapText, drawLyricCard, lyricCardImage, LYRIC_CARD_SIZES } = await import("./index.ts");
const { FALLBACK_PALETTE } = await import("../../../av/palette.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));

/** A 2D context that records what is drawn; a character is half the font size wide. */
function fakeCtx() {
  const texts = [], fills = [];
  const grad = () => ({ addColorStop() {} });
  return {
    texts, fills, font: "", fillStyle: "", textAlign: "", textBaseline: "", direction: "",
    save() {}, restore() {}, beginPath() {}, clip() {}, rect() {}, roundRect() {}, drawImage(img) { fills.push(["image", img]); }, clearRect() {},
    fillRect(x, y, w, hh) { fills.push([this.fillStyle, w, hh]); }, createRadialGradient: grad, createLinearGradient: grad,
    measureText(s) { const px = Number(/(\d+(?:\.\d+)?)px/.exec(this.font)?.[1] ?? 10); return { width: s.length * px * 0.5 }; }, fillText(s) { texts.push({ s, font: this.font, align: this.textAlign }); },
  };
}

test("linesFromCues takes the cues overlapping the range; wrapText breaks by words and cuts a long word", () => {
  const cues = [{ start: 0, end: 4, text: "one" }, { start: 4, end: 8, text: "two\nthree" }, { start: 8, end: 12, text: "four" }];
  assert.deepEqual(linesFromCues(cues, 5, 9), ["two", "three", "four"]);
  assert.deepEqual(linesFromCues({ cues }, 0, 3), ["one"]);
  const m = (s) => s.length;
  assert.deepEqual(wrapText(m, "aa bb cc dd", 5), ["aa bb", "cc dd"]);
  assert.deepEqual(wrapText(m, "abcdefgh x", 3), ["abc", "def", "gh", "x"]);
});

test("drawLyricCard: background, header, quote, the lines fitted and wrapped, brand; grain and gradient can be off", () => {
  const ctx = fakeCtx();
  const p = { ...FALLBACK_PALETTE, bg: "#102030" };
  drawLyricCard(ctx, { lines: ["a short line", "and a second one that is a good deal longer than the first"], title: "Song", artist: "Band", palette: p, layout: "square", brand: "hadi", grain: false, gradient: false }, 1080, 1080);
  assert.deepEqual(ctx.fills[0], ["#102030", 1080, 1080]);
  assert.equal(ctx.fills.length, 2, "background + brand bar only");
  const s = ctx.texts.map((x) => x.s);
  assert.deepEqual(s.slice(0, 4), ["Song", "Band", "hadi", "“"]);
  const body = ctx.texts.slice(4);
  assert.ok(body.length >= 3, "the long line wraps");
  assert.equal(body.map((x) => x.s).join(" "), "a short line and a second one that is a good deal longer than the first");
  assert.ok(body.every((x) => x.font === body[0].font), "one size for every line");
  const grain = fakeCtx();
  drawLyricCard(grain, { lines: ["x"], palette: p, layout: "story", quote: "", align: "center" }, 540, 960);
  assert.ok(grain.fills.length > 1000, "grain dots");
  assert.ok(!grain.texts.some((x) => x.s === "“"));
  assert.equal(grain.texts.at(-1).align, "center");
});

test("lyricCardImage: canvas of the layout's size × scale, a Blob of the type", async () => {
  const made = [];
  const orig = document.createElement.bind(document);
  document.createElement = (tag, ...a) => {
    if (tag !== "canvas") return orig(tag, ...a);
    const ctx = fakeCtx();
    const c = { width: 0, height: 0, getContext: () => ctx, toBlob: (cb, type) => cb(new Blob(["x"], { type })) };
    made.push(c);
    return c;
  };
  try {
    const blob = await lyricCardImage({ lines: ["hi"], palette: FALLBACK_PALETTE, layout: "wide" }, { type: "image/jpeg", scale: 0.5 });
    assert.equal(blob.type, "image/jpeg");
    assert.deepEqual([made[0].width, made[0].height], [960, 540]);
    assert.deepEqual(LYRIC_CARD_SIZES.story, [1080, 1920]);
  } finally { document.createElement = orig; }
});

test("LyricCard: preview in the palette's colors, layout, lines from text or a track, accessible name, parts off", async () => {
  const layout = signal("square");
  let handle = null;
  const m = mount(() => h(LyricCard, { lines: "First line\nSecond line", title: "Song", artist: "Band", palette: { bg: "#000000", fg: "#ffffff", dark: true }, layout, brand: "hadi", motion: false, share: false, onReady: (x) => (handle = x) }));
  const card = m.el.querySelector(".m-lyric-card");
  assert.equal(card.getAttribute("role"), "img");
  assert.equal(card.getAttribute("aria-label"), "Söz kartı: First line / Second line — Song, Band");
  assert.equal(card.style.getPropertyValue("--m-cover-bg"), "#000000");
  assert.equal(card.style.getPropertyValue("--m-cover-accent"), FALLBACK_PALETTE.accent);
  assert.deepEqual([...card.querySelectorAll(".m-lyric-line")].map((e) => e.textContent), ["First line", "Second line"]);
  assert.ok(card.classList.contains("m-lyric-square") && card.classList.contains("is-dark"));
  assert.equal(card.querySelector(".m-lyric-quote").textContent, "“");
  assert.equal(card.querySelector(".m-lyric-brand").textContent, "hadi");
  assert.ok(card.querySelector(".m-lyric-grain"));
  layout.set("story");
  assert.ok(card.classList.contains("m-lyric-story"));
  assert.equal(m.el.querySelector(".m-lyric-download").textContent.trim(), "İndir");
  assert.equal(m.el.querySelector(".m-lyric-share"), null);
  await tick();
  assert.equal(typeof handle.toImage, "function");
  assert.equal(handle.palette().bg, "#000000");
  m.dispose();
  const cues = [{ start: 10, end: 14, text: "from a track" }, { start: 20, end: 24, text: "not this" }];
  const m2 = mount(() => h(LyricCard, { track: { cues }, from: 9, to: 15, quote: false, grain: false, download: false, layout: "wide", align: "center" }));
  const c2 = m2.el.querySelector(".m-lyric-card");
  assert.deepEqual([...c2.querySelectorAll(".m-lyric-line")].map((e) => e.textContent), ["from a track"]);
  assert.equal(c2.querySelector(".m-lyric-quote"), null);
  assert.equal(c2.querySelector(".m-lyric-grain"), null);
  assert.equal(c2.querySelector(".m-lyric-head"), null);
  assert.ok(c2.classList.contains("is-center"));
  assert.equal(m2.el.querySelector(".m-lyric-actions"), null);
  m2.dispose();
});

test("LyricCard: own motion function gets each line", async () => {
  const seen = [];
  const m = mount(() => h(LyricCard, { lines: ["a", "b"], motion: (el, i) => seen.push(`${i}:${el.textContent}`) }));
  await tick();
  assert.deepEqual(seen, ["0:a", "1:b"]);
  m.dispose();
});
