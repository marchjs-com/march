import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";

const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { rank } = await import("../../../ui/fold.ts");
locale.set("en");
const { EmojiPicker, parseEmoji, withTone } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const wait = async (ms = 0) => { await new Promise((r) => setTimeout(r, ms)); for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0)); };

// a small dataset in the generated format
const LINES = [
  "#smileys",
  "😀\tgrinning face\tcheerful,happy,smile\tsırıtan yüz\tgülen yüz,mutlu\t1\t",
  "❤️\tred heart\tlove\tkırmızı kalp\tsevgi,aşk\t0.6\t",
  "#people",
  "👍\tthumbs up\tlike,yes\tbaşparmak yukarı\tbeğen,evet\t0.6\t0",
  "👋\twaving hand\thello,wave\tel sallama\tmerhaba\t0.6\t0",
  "🫨\tshaking face\tshock\tsarsılan yüz\tşok\t15.1\t",
  "#flags",
  "🏁\tchequered flag\trace\tdama bayrak\tyarış\t0.6\t",
].join("\n");
const load = async () => ({ EMOJI_LINES: LINES });
const cells = (el) => [...el.querySelectorAll(".m-emo-e")];
const chars = (el) => cells(el).map((b) => b.textContent);
const type = async (el, text) => { const i = el.querySelector(".m-emo-search input"); i.value = text; i.dispatchEvent(new Event("input", { bubbles: true })); await wait(90); };

test("the generated dataset: every category, en + tr names, skin tones where Unicode has them; the search hub finds both languages", async () => {
  const { EMOJI_LINES } = await import("./data.ts");
  const d = parseEmoji(EMOJI_LINES);
  assert.deepEqual(d.groups.map((g) => g.id), ["smileys", "people", "animals", "food", "travel", "activities", "objects", "symbols", "flags"]);
  assert.ok(d.byChar.size > 1800, `${d.byChar.size} emoji`);
  const thumbs = d.byChar.get("👍");
  assert.equal(thumbs.name, "thumbs up");
  assert.ok(thumbs.trName.length > 3);
  assert.equal(withTone(thumbs, 3), "👍🏽");
  assert.equal(withTone(d.byChar.get("😀"), 3), "😀", "no tones: as it is");
  assert.equal(withTone(d.byChar.get("☝️"), 1), "☝🏻", "the modifier takes the place of FE0F");
  const all = d.groups.flatMap((g) => g.emoji);
  const find = (q) => rank(q, all, (e) => ({ title: e.name, keywords: [e.trName, e.keywords, e.trKeywords] })).slice(0, 40).map((r) => r.item.char);
  assert.ok(find("kalp").includes("❤️"), "kalp");
  assert.ok(find("heart").includes("❤️"), "heart");
  assert.ok(find("KEDİ").some((c) => c === "🐈" || c === "🐱"), "Turkish İ folded");
});

test("EmojiPicker: loads its data, the version filter, a pick goes to onPick and to the recent row first", async () => {
  const picks = [], recents = signal([]);
  const { el, dispose } = mount(() => h(EmojiPicker, { load, recents, motion: false, onPick: (e, info) => picks.push([e, info.name]) }));
  assert.ok(el.querySelector(".m-emo-loading"), "a spinner while the data loads");
  await wait();
  assert.deepEqual(chars(el), ["😀", "❤️", "👍", "👋", "🫨", "🏁"]);
  cells(el)[2].click();
  await wait();
  assert.deepEqual(picks, [["👍", "thumbs up"]]);
  assert.deepEqual(recents(), ["👍"]);
  assert.equal(el.querySelector(".m-emo-sec").getAttribute("data-s"), "recent");
  assert.equal(el.querySelectorAll(".m-emo-cat").length, 4, "recent + three categories");
  dispose();
  const { el: old, dispose: d2 } = mount(() => h(EmojiPicker, { load, storageKey: false, version: 15, motion: false }));
  await wait();
  assert.ok(!chars(old).includes("🫨"), "newer than version 15: left out");
  d2();
});

test("EmojiPicker: skin tones apply to the emoji that have them; the tone is a replaceable signal", async () => {
  const tone = signal(0), picks = [];
  const { el, dispose } = mount(() => h(EmojiPicker, { load, storageKey: false, skinTone: tone, motion: false, onPick: (e) => picks.push(e) }));
  await wait();
  el.querySelector(".m-emo-tone").click();
  await wait();
  const opts = [...el.querySelectorAll(".m-emo-tone-opt")];
  assert.equal(opts.length, 6);
  assert.equal(opts[0].getAttribute("aria-checked"), "true");
  opts[3].click();
  await wait();
  assert.equal(tone(), 3);
  assert.equal(el.querySelector(".m-emo-tones"), null, "the row closes after a choice");
  assert.deepEqual(chars(el), ["😀", "❤️", "👍🏽", "👋🏽", "🫨", "🏁"]);
  cells(el)[2].click();
  assert.deepEqual(picks, ["👍🏽"]);
  dispose();
});

test("EmojiPicker: search in English and Turkish (folded), Enter picks the first hit, nothing found says so", async () => {
  const picks = [];
  const { el, dispose } = mount(() => h(EmojiPicker, { load, storageKey: false, motion: false, onPick: (e) => picks.push(e) }));
  await wait();
  await type(el, "kalp");
  assert.deepEqual(chars(el), ["❤️"]);
  await type(el, "EVET");
  assert.deepEqual(chars(el), ["👍"]);
  await type(el, "wave");
  assert.deepEqual(chars(el), ["👋"]);
  el.querySelector(".m-emo-search input").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.deepEqual(picks, ["👋"]);
  await type(el, "qqqqzz");
  assert.equal(cells(el).length, 0);
  assert.match(el.textContent, /No emoji found/);
  dispose();
});

test("EmojiPicker: one Tab stop; arrow keys move in a section and across sections", async () => {
  const { el, dispose } = mount(() => h(EmojiPicker, { load, storageKey: false, columns: 4, motion: false }));
  await wait();
  const cs = cells(el);
  const stops = () => cells(el).map((c) => c.getAttribute("tabindex"));
  assert.deepEqual(stops(), ["0", "-1", "-1", "-1", "-1", "-1"]);
  const key = (k) => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
  cs[0].focus();
  key("ArrowRight");
  assert.equal(document.activeElement.textContent, "❤️");
  key("ArrowRight");
  assert.equal(document.activeElement.textContent, "👍", "the end of a section goes on to the next");
  key("ArrowUp");
  assert.equal(document.activeElement.textContent, "😀", "up from the first row: the section above, same column");
  key("ArrowDown");
  key("End");
  assert.equal(document.activeElement.textContent, "🫨");
  key("ArrowDown");
  assert.equal(document.activeElement.textContent, "🏁");
  assert.deepEqual(stops(), ["-1", "-1", "-1", "-1", "-1", "0"], "the Tab stop follows the focus");
  dispose();
});
