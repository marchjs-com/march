import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { LyricsView, syllables, spreadWords } = await import("./index.ts");
// the test DOM speaks Turkish (installDom), so the texts below are the Turkish ones
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));
// a stand-in for march/av's MediaPlayer: only what LyricsView reads and drives
const fakePlayer = (t0 = 0) => { const time = signal(t0); const seeks = []; return { time, seeks, item: signal(null), seek: (s) => { seeks.push(s); time.set(s); } }; };

const TRACK = {
  lang: "tr",
  cues: [
    { start: 1, end: 3, text: "Gece mavi bir şarkı", speaker: "A", translation: "Night, a blue song", romanized: "ge-ce ma-vi",
      words: [{ start: 1, end: 1.5, text: "Gece " }, { start: 1.5, end: 2, text: "mavi " }, { start: 2, end: 2.5, text: "bir " }, { start: 2.5, end: 3, text: "şarkı" }] },
    { start: 3, end: 5, text: "Sen söyle ben dinleyeyim", speaker: "B" },
    { start: 3.2, end: 4.5, text: "(dinleyeyim)", kind: "background" },
    { start: 5, end: 13, text: "", kind: "instrumental" },
    { start: 13, end: 16, text: "Yıldızlar yine bizimle", speaker: "A" },
  ],
};
const rows = (el) => [...el.querySelectorAll(".m-lyrics-row")];

test("syllables: Turkish vowel rules; the parts give the text back; other languages by word", () => {
  assert.deepEqual(syllables("Üsküdar'a gider iken"), ["Üs", "kü", "da", "r'a ", "gi", "der ", "i", "ken"]);
  assert.deepEqual(syllables("Türkçe saat araba kardeş"), ["Türk", "çe ", "sa", "at ", "a", "ra", "ba ", "kar", "deş"]);
  assert.equal(syllables("  İstanbul, gece!").join(""), "  İstanbul, gece!");
  assert.deepEqual(syllables("İstanbul"), ["İs", "tan", "bul"]);
  assert.deepEqual(syllables("hello there", "en"), ["hello ", "there"]);
  const w = spreadWords({ start: 10, end: 20, text: "araba" });
  assert.deepEqual(w.map((x) => x.text), ["a", "ra", "ba"]);
  assert.equal(w[0].start, 10);
  assert.ok(w[2].end <= 10 + 3 * 0.45 + 1e-9, "held line: singing pace, not the whole gap");
});

test("LyricsView: lines are buttons in a list; the active one follows the player's time; past / next; aria-current", () => {
  const p = fakePlayer(0);
  const lines = [];
  const m = mount(() => h(LyricsView, { track: TRACK, player: p, motion: false, onLine: (c, i) => lines.push(i) }));
  const list = m.el.querySelector("ul.m-lyrics-list");
  assert.equal(list.getAttribute("aria-label"), "Şarkı sözleri");
  const rs = rows(m.el);
  assert.equal(rs.length, 5, "4 lines + 1 break");
  assert.equal(m.el.querySelectorAll("button.m-lyrics-line").length, 5);
  p.time.set(1.2);
  assert.ok(rs[0].classList.contains("is-active"));
  assert.equal(rs[0].querySelector("button").getAttribute("aria-current"), "true");
  assert.ok(rs[1].classList.contains("is-next"));
  p.time.set(3.5);
  assert.ok(rs[0].classList.contains("is-past"));
  assert.ok(rs[1].classList.contains("is-active"), "a background line never takes the main line's place");
  assert.ok(rs[2].classList.contains("is-bg") && rs[2].classList.contains("is-active"), "but sings along with it");
  assert.equal(rs[0].querySelector("button").getAttribute("aria-current"), null);
  p.time.set(6);
  assert.ok(rs[3].classList.contains("is-break") && rs[3].classList.contains("is-active"));
  assert.equal(rs[3].querySelector("button").getAttribute("aria-label"), "Enstrümantal");
  assert.deepEqual(lines.slice(-3), [0, 1, 3]);
  m.dispose();
});

test("LyricsView: click seeks the player (and onSeek); a time accessor works without a player", () => {
  const p = fakePlayer(0);
  const sought = [];
  const m = mount(() => h(LyricsView, { track: TRACK, player: p, motion: false, onSeek: (s) => sought.push(s) }));
  rows(m.el)[4].querySelector("button").click();
  assert.deepEqual(p.seeks, [13]);
  assert.deepEqual(sought, [13]);
  assert.ok(rows(m.el)[4].classList.contains("is-active"));
  m.dispose();
  const t = signal(0);
  const m2 = mount(() => h(LyricsView, { track: TRACK, time: t, onSeek: (s) => t.set(s), motion: false }));
  rows(m2.el)[1].querySelector("button").click();
  assert.equal(t(), 3);
  assert.ok(rows(m2.el)[1].classList.contains("is-active"));
  m2.dispose();
});

test("LyricsView: karaoke fill writes each word's progress; syllables stand in when a line has no word times", () => {
  const t = signal(1.75);
  const m = mount(() => h(LyricsView, { track: TRACK, time: t }));
  const root = m.el.querySelector(".m-lyrics");
  assert.ok(root.classList.contains("m-lyrics-k") && root.classList.contains("m-lyrics-a-fill"));
  const ws = rows(m.el)[0].querySelectorAll(".m-cue-w");
  assert.equal(ws.length, 4);
  assert.equal(ws[0].style.getPropertyValue("--m-lv-p"), "1");
  assert.equal(ws[1].style.getPropertyValue("--m-lv-p"), "0.5");
  assert.equal(ws[2].style.getPropertyValue("--m-lv-p"), "0");
  assert.ok(ws[0].classList.contains("is-sung") && ws[1].classList.contains("is-on"));
  // line 2 has no words: its syllables (Sen söy-le ben din-le-ye-yim) carry the fill
  const syl = [...rows(m.el)[1].querySelectorAll(".m-cue-w")].map((w) => w.textContent);
  assert.deepEqual(syl, ["Sen ", "söy", "le ", "ben ", "din", "le", "ye", "yim"]);
  t.set(3.01);
  assert.equal(ws[1].style.getPropertyValue("--m-lv-p"), "", "a left line drops its inline progress (CSS fills past lines)");
  m.dispose();
});

test("LyricsView: speakers take sides and colors; translation and romanization toggle", () => {
  const tr = signal(true), rom = signal(false);
  const m = mount(() => h(LyricsView, { track: TRACK, time: 0, motion: false, translation: tr, romanization: rom, speakers: { B: { color: "brand-pink", side: "end" } } }));
  const rs = rows(m.el);
  assert.ok(rs[0].classList.contains("m-lyrics-side-start"));
  assert.ok(rs[1].classList.contains("m-lyrics-side-end"));
  assert.equal(rs[1].getAttribute("data-m-color"), "brand-pink");
  const trEl = rs[0].querySelector(".m-lyrics-tr"), romEl = rs[0].querySelector(".m-lyrics-rom");
  assert.equal(trEl.textContent, "Night, a blue song");
  assert.equal(trEl.hidden, false);
  assert.equal(romEl.hidden, true);
  tr.set(false); rom.set(true);
  assert.equal(trEl.hidden, true);
  assert.equal(romEl.hidden, false);
  m.dispose();
});

test("LyricsView: breaks: countdown ring fills; a long silence becomes a break; breaks={false} drops them", () => {
  const t = signal(9);
  const m = mount(() => h(LyricsView, { track: TRACK, time: t, breaks: "countdown", motion: false }));
  const brk = rows(m.el)[3];
  assert.ok(brk.querySelector(".m-lyrics-ring"));
  assert.equal(brk.querySelector(".m-lyrics-ring-fill").getAttribute("stroke-dasharray"), "0.5000 1");
  m.dispose();
  const gap = { cues: [{ start: 8, end: 10, text: "Bir" }, { start: 20, end: 22, text: "İki" }] };
  const m2 = mount(() => h(LyricsView, { track: gap, time: 0, motion: false }));
  assert.equal(rows(m2.el).filter((r) => r.classList.contains("is-break")).length, 2, "an intro break and the silence");
  assert.ok(m2.el.querySelector(".m-lyrics-notes"));
  m2.dispose();
  const m3 = mount(() => h(LyricsView, { track: TRACK, time: 0, breaks: false, motion: false }));
  assert.equal(rows(m3.el).length, 4);
  m3.dispose();
});

test("LyricsView: raw LRC text is parsed; plain lines are a static list", async () => {
  const lrc = "[ti:Deneme]\n[00:01.00]Birinci satır\n[00:03.00]İkinci satır\n";
  let loaded = null;
  const t = signal(3.5);
  const m = mount(() => h(LyricsView, { text: lrc, time: t, motion: false, onLoad: (tk) => (loaded = tk) }));
  for (let i = 0; i < 20 && !loaded; i++) await tick();
  assert.equal(loaded.format, "lrc");
  assert.equal(rows(m.el).length, 2);
  assert.ok(rows(m.el)[1].classList.contains("is-active"));
  m.dispose();
  const m2 = mount(() => h(LyricsView, { text: "Bir satır\nİki satır\n\nÜç", motion: false }));
  assert.equal(rows(m2.el).length, 3);
  assert.ok(m2.el.querySelector(".m-lyrics").classList.contains("is-static"));
  assert.equal(m2.el.querySelectorAll("button").length, 0, "nothing to seek: plain text, no buttons");
  m2.dispose();
});

test("LyricsView: empty / own labels; the polite live region is off by default and throttled when on", async () => {
  const m = mount(() => h(LyricsView, { track: { cues: [] }, labels: { empty: "Bu şarkının sözü yok" } }));
  assert.equal(m.el.querySelector(".m-lyrics-status").textContent, "Bu şarkının sözü yok");
  assert.equal(m.el.querySelector("[aria-live]"), null);
  m.dispose();
  const t = signal(1.1);
  const m2 = mount(() => h(LyricsView, { track: TRACK, time: t, motion: false, announce: 30 }));
  const region = m2.el.querySelector("[aria-live=polite]");
  assert.equal(region.textContent, "Gece mavi bir şarkı");
  t.set(3.1);
  assert.equal(region.textContent, "Gece mavi bir şarkı", "too soon: waits");
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(region.textContent, "Sen söyle ben dinleyeyim");
  m2.dispose();
});

test("LyricsView: the reader's scroll pauses following; the chip brings it back", () => {
  const t = signal(1.2);
  const m = mount(() => h(LyricsView, { track: TRACK, time: t, motion: false }));
  const vp = m.el.querySelector(".m-lyrics-viewport");
  assert.equal(m.el.querySelector(".m-lyrics-back button"), null);
  vp.dispatchEvent(new Event("wheel"));
  const root = m.el.querySelector(".m-lyrics");
  assert.ok(root.classList.contains("is-away"));
  const chip = m.el.querySelector(".m-lyrics-back button");
  assert.equal(chip.textContent, "Şimdiye dön");
  chip.click();
  assert.ok(!root.classList.contains("is-away"));
  assert.equal(m.el.querySelector(".m-lyrics-back button"), null);
  m.dispose();
});

test("LyricsView: roving focus over the lines (one tab stop, arrows move)", () => {
  const t = signal(1.2);
  const m = mount(() => h(LyricsView, { track: TRACK, time: t, onSeek: (s) => t.set(s), motion: false }));
  const btns = [...m.el.querySelectorAll("button.m-lyrics-line")];
  assert.deepEqual(btns.map((b) => b.getAttribute("tabindex")), ["0", "-1", "-1", "-1", "-1"]);
  btns[0].focus();
  btns[0].dispatchEvent(Object.assign(new Event("keydown", { bubbles: true }), { key: "ArrowDown" }));
  assert.equal(document.activeElement, btns[1]);
  assert.equal(btns[1].getAttribute("tabindex"), "0");
  m.dispose();
});

test("LyricsView: own animation function gets the line and its words, stops on leave; motion={false} skips it", () => {
  const calls = [];
  const fn = (el, ctx) => { calls.push(["in", ctx.index, ctx.words.length, el.className]); return { stop: () => calls.push(["out", ctx.index]) }; };
  const t = signal(1.2);
  const m = mount(() => h(LyricsView, { track: TRACK, time: t, animation: fn, lineIn: false }));
  assert.deepEqual(calls, [["in", 0, 4, "m-lyrics-text"]]);
  t.set(3.1);
  assert.deepEqual(calls.slice(1), [["out", 0], ["in", 1, 8, "m-lyrics-text"]]);
  m.dispose();
  calls.length = 0;
  const m2 = mount(() => h(LyricsView, { track: TRACK, time: 1.2, animation: fn, motion: false }));
  assert.equal(calls.length, 0);
  assert.ok(m2.el.querySelector(".m-lyrics").classList.contains("m-lyrics-still"));
  m2.dispose();
});

test("LyricsView: looks, size, contrast, plain mode and the beat accessor reach the root", () => {
  const level = signal(0);
  const m = mount(() => h(LyricsView, { track: TRACK, time: 1.2, look: "scroll", size: "lg", contrast: true, animation: "ball", beat: () => level(), class: "mine" }));
  const root = m.el.querySelector(".m-lyrics");
  for (const c of ["m-lyrics-scroll", "m-lyrics-contrast", "m-lyrics-a-ball", "mine"]) assert.ok(root.classList.contains(c), c);
  assert.equal(root.style.getPropertyValue("--m-lv-scale"), "1.25");
  assert.ok(rows(m.el)[0].querySelector(".m-lyrics-ball"), "the ball rides on the active line");
  m.dispose();
  const m2 = mount(() => h(LyricsView, { track: TRACK, time: 1.2, plain: true }));
  const r2 = m2.el.querySelector(".m-lyrics");
  assert.ok(r2.classList.contains("m-lyrics-plain") && r2.classList.contains("m-lyrics-a-none"));
  assert.equal(rows(m2.el)[0].querySelectorAll(".m-cue-w").length, 0, "plain mode: whole lines, no word spans");
  assert.ok(rows(m2.el)[0].classList.contains("is-active"));
  m2.dispose();
});
