import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { TranscriptView, buildParagraphs, transcriptText } = await import("./index.ts");
// the test DOM speaks Turkish (installDom), so the texts below are the Turkish ones
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));

const w = (text, start, end) => ({ text, start, end });
const TRACK = { lang: "tr", format: "whisper", cues: [
  { start: 0, end: 2, text: "Merhaba ve hoş geldiniz.", speaker: "SPEAKER_00", words: [w("Merhaba ", 0, 0.6), w("ve ", 0.6, 0.8), w("hoş ", 0.8, 1.2), w("geldiniz.", 1.2, 2)] },
  { start: 2.2, end: 4, text: "Bugün İstanbul'u konuşuyoruz.", speaker: "SPEAKER_00", words: [w("Bugün ", 2.2, 2.6), w("İstanbul'u ", 2.6, 3.3), w("konuşuyoruz.", 3.3, 4)] },
  { start: 4.5, end: 6, text: "Ben de istanbul'u çok severim.", speaker: "SPEAKER_01" },
  { start: 10, end: 11, text: "Peki.", speaker: "SPEAKER_01" },
] };
const SPEAKERS = { SPEAKER_00: { name: "Mert" }, SPEAKER_01: { name: "Ece", avatar: "/ece.png" } };

test("buildParagraphs: by speaker and pauses; words timed or spread; text offsets", () => {
  const { paras, words } = buildParagraphs(TRACK.cues);
  assert.deepEqual(paras.map((p) => [p.speaker, p.start, p.end, p.text]), [
    ["SPEAKER_00", 0, 4, "Merhaba ve hoş geldiniz. Bugün İstanbul'u konuşuyoruz."],
    ["SPEAKER_01", 4.5, 6, "Ben de istanbul'u çok severim."],
    ["SPEAKER_01", 10, 11, "Peki."],
  ]);
  assert.equal(words.length, 13);
  assert.equal(words[4].text, "Bugün");
  assert.equal(words[4].at, 25);
  // spread words cover the cue
  const ben = words[7];
  assert.equal(ben.start, 4.5);
  assert.ok(Math.abs(words[11].end - 6) < 1e-9);
  assert.equal(transcriptText(paras, (id) => SPEAKERS[id].name).split("\n\n")[1], "[0:04] Ece: Ben de istanbul'u çok severim.");
});

test("TranscriptView: paragraphs with avatar, colored name, timestamps; the spoken paragraph and word", () => {
  const time = signal(2.7);
  const m = mount(() => h(TranscriptView, { track: TRACK, time, speakers: SPEAKERS, motion: false }));
  const root = m.el.querySelector(".m-tr");
  assert.equal(root.getAttribute("role"), "region");
  assert.equal(root.getAttribute("aria-label"), "Döküm");
  const paras = [...m.el.querySelectorAll(".m-tr-para")];
  assert.equal(paras.length, 3);
  assert.equal(paras[0].getAttribute("role"), "listitem");
  assert.equal(paras[0].querySelector(".m-tr-name").textContent, "Mert");
  assert.ok(paras[0].querySelector(".m-avatar"));
  assert.ok(paras[2].classList.contains("is-cont"));
  assert.equal(paras[2].querySelector(".m-tr-name"), null);
  assert.equal(paras[1].querySelector(".m-tr-time").textContent.trim(), "0:04");
  assert.equal(paras[1].querySelector(".m-tr-time").getAttribute("aria-label"), "0:04 anına git");
  assert.ok(paras[0].classList.contains("is-now"));
  assert.equal(paras[0].getAttribute("aria-current"), "time");
  assert.equal(paras[0].querySelector(".m-tr-text").getAttribute("lang"), "tr");
  // the highlight sits in the spoken paragraph
  assert.ok(paras[0].querySelector(".m-tr-hl"));
  time.set(5);
  assert.ok(paras[1].classList.contains("is-now"));
  assert.ok(!paras[0].classList.contains("is-now"));
  assert.ok(paras[1].querySelector(".m-tr-hl"));
  m.dispose();
});

test("TranscriptView: a word or a timestamp seeks the player; Enter on a paragraph seeks its start", () => {
  const seeks = [], words = [];
  const p = { time: signal(0), seek: (s) => seeks.push(s), item: signal(null) };
  const m = mount(() => h(TranscriptView, { track: TRACK, player: p, speakers: SPEAKERS, motion: false, onWord: (x, s) => words.push([x, s]) }));
  const word = [...m.el.querySelectorAll(".m-tr-w")].find((s) => s.textContent === "İstanbul'u");
  word.click();
  assert.deepEqual(seeks, [2.6]);
  assert.deepEqual(words, [["İstanbul'u", 2.6]]);
  m.el.querySelectorAll(".m-tr-time")[1].click();
  assert.deepEqual(seeks, [2.6, 4.5]);
  const para = m.el.querySelectorAll(".m-tr-para")[2];
  para.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.deepEqual(seeks, [2.6, 4.5, 10]);
  m.dispose();
});

test("TranscriptView: search folds Turkish letters, counts, marks and walks the matches", () => {
  const query = signal("");
  const m = mount(() => h(TranscriptView, { track: TRACK, time: 0, query, motion: false }));
  query.set("istanbul");
  const count = m.el.querySelector(".m-tr-count");
  assert.equal(count.getAttribute("aria-live"), "polite");
  assert.equal(count.textContent, "1 / 2");
  const hits = [...m.el.querySelectorAll(".m-tr-w.is-hit")].map((s) => s.textContent);
  assert.deepEqual(hits, ["İstanbul'u", "istanbul'u"]);
  assert.equal(m.el.querySelector(".m-tr-w.is-cur").textContent, "İstanbul'u");
  const btn = (label) => [...m.el.querySelectorAll(".m-tr-bar button")].find((b) => b.getAttribute("aria-label") === label);
  const prev = btn("Önceki eşleşme"), next = btn("Sonraki eşleşme");
  next.click();
  assert.equal(count.textContent, "2 / 2");
  assert.equal(m.el.querySelector(".m-tr-w.is-cur").textContent, "istanbul'u");
  prev.click();
  assert.equal(count.textContent, "1 / 2");
  query.set("yokyok");
  assert.equal(count.textContent, "Eşleşme yok");
  assert.equal(m.el.querySelector(".m-tr-w.is-hit"), null);
  m.dispose();
});

test("TranscriptView: export through march/captions (onExport), text export, tools and search off", async () => {
  const got = [];
  const m = mount(() => h(TranscriptView, { track: TRACK, time: 0, speakers: SPEAKERS, onExport: (f, text) => got.push([f, text]), motion: false, class: "a" }));
  assert.ok(m.el.querySelector(".m-tr-search"));
  assert.ok(m.el.querySelector(".m-tr-copy"));
  const trigger = [...m.el.querySelectorAll(".m-tr-bar button")].find((b) => b.getAttribute("aria-label") === "İndir");
  trigger.click();
  await tick();
  const item = (name) => [...document.querySelectorAll("[role=menuitem]")].find((x) => x.textContent.trim() === name);
  assert.ok(item("SRT") && item("WebVTT") && item("Metin") && item("JSON"));
  item("SRT").click();
  for (let i = 0; i < 100 && !got.length; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(got[0][0], "srt");
  assert.match(got[0][1], /^1\r?\n00:00:00,000 --> 00:00:02,000\r?\nMerhaba/);
  trigger.click();
  await tick();
  item("Metin").click();
  for (let i = 0; i < 100 && got.length < 2; i++) await new Promise((r) => setTimeout(r, 10));
  assert.ok(got[1][1].startsWith("[0:00] Mert: Merhaba ve hoş geldiniz."));
  m.dispose();
  const m2 = mount(() => h(TranscriptView, { track: TRACK, time: 0, search: false, tools: false, timestamps: false, avatars: false, speakers: false, follow: false }));
  assert.equal(m2.el.querySelector(".m-tr-bar"), null);
  assert.equal(m2.el.querySelector(".m-tr-time"), null);
  assert.equal(m2.el.querySelector(".m-tr-name"), null);
  assert.equal(m2.el.querySelector(".m-follow-chip"), null);
  m2.dispose();
});

test("TranscriptView: highlight off or by paragraph; empty and long (virtual) transcripts", () => {
  const m = mount(() => h(TranscriptView, { track: TRACK, time: 1, highlight: "paragraph", motion: false }));
  assert.equal(m.el.querySelector(".m-tr-hl"), null);
  assert.ok(m.el.querySelector(".m-tr-para.is-now"));
  m.dispose();
  const e = mount(() => h(TranscriptView, { track: { cues: [] }, time: 0 }));
  assert.equal(e.el.querySelector(".m-tr-empty").textContent, "Döküm yok");
  e.dispose();
  const cues = Array.from({ length: 40 }, (_, i) => ({ start: i * 5, end: i * 5 + 2, text: `Satır ${i}`, speaker: i % 2 ? "A" : "B" }));
  const v = mount(() => h(TranscriptView, { track: { cues }, time: 0, virtualize: 10, motion: false }));
  assert.ok(v.el.querySelector(".m-vlist.m-tr-viewport"));
  v.dispose();
});

test("TranscriptView: keyboard moves between paragraphs (one tab stop)", () => {
  const m = mount(() => h(TranscriptView, { track: TRACK, time: 0, motion: false }));
  const paras = [...m.el.querySelectorAll(".m-tr-para")];
  assert.deepEqual(paras.map((p) => p.getAttribute("tabindex")), ["0", "-1", "-1"]);
  paras[0].focus();
  paras[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
  assert.equal(document.activeElement, paras[1]);
  m.dispose();
});

test("TranscriptView: a dictionary puts a small gloss over each word; read aloud marks the word being said", async () => {
  const said = [];
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  globalThis.speechSynthesis = { cancel() {}, speak(u) { said.push(u); } };
  try {
    const dict = (w) => (w === "Merhaba" ? { gloss: "hello" } : w === "geldiniz" ? Promise.resolve({ gloss: "you came" }) : null);
    const m = mount(() => h(TranscriptView, { track: TRACK, time: 0, speakers: SPEAKERS, dictionary: dict, targetLang: "en", motion: false }));
    await tick(); await tick();
    const first = m.el.querySelector(".m-tr-para");
    const rts = [...first.querySelectorAll(".m-tr-w rt")].map((r) => r.textContent);
    assert.equal(rts[0], "hello");
    assert.equal(rts[3], "you came");
    assert.equal(first.querySelector(".m-tr-w").getAttribute("title"), "hello");
    // search still finds words with a gloss over them
    const btn = first.querySelector(".m-tr-say");
    assert.equal(btn.getAttribute("aria-label"), "Sesli oku");
    btn.click();
    assert.equal(said[0].text, "Merhaba ve hoş geldiniz. Bugün İstanbul'u konuşuyoruz.");
    said[0].onboundary({ name: "word", charIndex: 11 });
    assert.ok(first.querySelectorAll(".m-tr-w")[2].classList.contains("is-said"));
    said[0].onend();
    await tick();
    assert.equal(first.querySelector(".m-tr-w.is-said"), null);
    m.dispose();
    const off = mount(() => h(TranscriptView, { track: TRACK, time: 0, dictionary: dict, hints: false, speak: false }));
    assert.equal(off.el.querySelector("rt"), null);
    assert.equal(off.el.querySelector(".m-tr-say"), null);
    off.dispose();
  } finally { delete globalThis.SpeechSynthesisUtterance; delete globalThis.speechSynthesis; }
});
