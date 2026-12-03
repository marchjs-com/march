import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { CaptionOverlay, placeStyle, cueSpeaker, isSoundCue, bareWord, captionPrefs, cleanPrefs, captionVars, rollLines, avoidShift, CAPTION_DEFAULTS } = await import("./index.ts");
const { CaptionSettings } = await import("../caption-settings/index.ts");
const { speakerSlot } = await import("../speaker-label/index.ts");
// the test DOM speaks Turkish (installDom), so the texts below are the Turkish ones
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));

const TR = { lang: "tr", cues: [
  { start: 0, end: 2, text: "Merhaba dünya," },
  { start: 2, end: 4, text: "MERT: Kapıyı kapat." },
  { start: 4, end: 6, text: "[kapı çarpar]" },
  { start: 6, end: 8, text: "[güler] Tamam.", speaker: "Ece" },
  { start: 8, end: 10, text: "Üstte", position: { anchor: 8 } },
] };
const EN = { lang: "en", cues: [{ start: 0, end: 2, text: "Hello world," }, { start: 2, end: 4, text: "Close the door." }] };
const tracks = [{ lang: "tr", label: "Türkçe", track: TR, default: true }, { lang: "en", label: "English", track: EN }];
const texts = (el, sel = ".m-cap-flow .m-cap-cue") => [...el.querySelectorAll(sel)].map((c) => c.textContent);

test("CaptionOverlay: the cue at the time, language switch, dual captions, off", () => {
  const time = signal(1), lang = signal("tr"), second = signal(null);
  const m = mount(() => h(CaptionOverlay, { tracks, time, lang, secondLang: second, motion: false, storageKey: false }));
  const root = m.el.querySelector(".m-cap");
  assert.equal(root.getAttribute("role"), "region");
  assert.equal(root.getAttribute("aria-label"), "Altyazılar");
  assert.equal(root.getAttribute("aria-live"), null);
  assert.deepEqual(texts(m.el), ["Merhaba dünya,"]);
  assert.equal(m.el.querySelector(".m-cap-cue").getAttribute("lang"), "tr");
  lang.set("en");
  assert.deepEqual(texts(m.el), ["Hello world,"]);
  second.set("tr");
  assert.deepEqual(texts(m.el), ["Hello world,", "Merhaba dünya,"]);
  assert.ok(m.el.querySelectorAll(".m-cap-cue")[1].classList.contains("is-second"));
  time.set(2.5);
  assert.deepEqual(texts(m.el), ["Close the door.", "MERTKapıyı kapat."]);
  lang.set("off"); second.set(null);
  assert.deepEqual(texts(m.el), []);
  m.dispose();
});

test("CaptionOverlay: a player drives the time; the default track; onCue", () => {
  const p = { time: signal(3), item: signal(null) };
  const seen = [];
  const m = mount(() => h(CaptionOverlay, { player: p, tracks, motion: false, storageKey: false, onCue: (c) => seen.push(c.map((x) => x.text)) }));
  const chip = m.el.querySelector(".m-spk-chip");
  assert.equal(chip.textContent, "MERT");
  assert.equal(chip.style.getPropertyValue("--m-spk"), `var(--m-cat-${speakerSlot("MERT")})`);
  p.time.set(9);
  assert.equal(m.el.querySelector(".m-cap-placed .m-cap-cue").textContent, "Üstte");
  assert.deepEqual(seen, [["MERT: Kapıyı kapat."], ["Üstte"]]);
  m.dispose();
});

test("CaptionOverlay: SDH speakers as chip, label or hidden; sound cues with a glyph; sdh={false}", () => {
  const time = signal(2.5), speakers = signal("label"), sdh = signal(true);
  const m = mount(() => h(CaptionOverlay, { tracks, time, speakers, sdh, motion: false, storageKey: false }));
  assert.equal(texts(m.el)[0], "[MERT] Kapıyı kapat.");
  speakers.set(false);
  assert.equal(texts(m.el)[0], "Kapıyı kapat.");
  speakers.set("chip");
  time.set(5);
  const sound = m.el.querySelector(".m-cap-cue");
  assert.ok(sound.classList.contains("is-sound"));
  assert.equal(sound.querySelector(".m-cap-glyph").textContent, "🔊");
  assert.equal(sound.querySelector(".m-cap-glyph").getAttribute("aria-hidden"), "true");
  sdh.set(false);
  assert.deepEqual(texts(m.el), []);
  time.set(7);
  assert.deepEqual(texts(m.el), ["Tamam."]);
  sdh.set({ sounds: false, speakers: true });
  assert.deepEqual(texts(m.el), ["EceTamam."]);
  m.dispose();
});

test("CaptionOverlay: onWord makes each word a button with the bare word, the cue and the language", () => {
  const got = [];
  const m = mount(() => h(CaptionOverlay, { tracks, time: 1, motion: false, storageKey: false, onWord: (w, c, l) => got.push([w, c.start, l]) }));
  const words = [...m.el.querySelectorAll("button.m-cap-word")];
  assert.deepEqual(words.map((b) => b.textContent), ["Merhaba", "dünya,"]);
  assert.ok(m.el.querySelector(".m-cap").classList.contains("is-interactive"));
  words[1].click();
  assert.deepEqual(got, [["dünya", 0, "tr"]]);
  m.dispose();
});

test("placeStyle: WebVTT line / position / align / size and ASS anchors; plain cues stay in the flow", () => {
  assert.equal(placeStyle(undefined), null);
  assert.equal(placeStyle({ align: "start" }), null);
  assert.deepEqual(placeStyle({ anchor: 8 }), { top: "6%", left: "50%", transform: "translate(-50%, 0)" });
  assert.deepEqual(placeStyle({ anchor: 1 }), { bottom: "6%", left: "5%", textAlign: "left", transform: "translate(0, 0)" });
  assert.deepEqual(placeStyle({ line: "10%", position: 20, align: "start", size: 40 }), { top: "10%", left: "20%", width: "40%", textAlign: "start", transform: "translate(0, 0)" });
  assert.equal(placeStyle({ line: 0 })["top"], "calc(0 * 1.45em)");
  assert.equal(placeStyle({ line: -1, position: 80, align: "end" })["right"], "20%");
});

test("cue helpers: speaker from prefix / voice, sound cues, slots, bare words", () => {
  assert.deepEqual(cueSpeaker({ start: 0, end: 1, text: "AYŞE: Geldim." }), { name: "AYŞE", text: "Geldim." });
  assert.deepEqual(cueSpeaker({ start: 0, end: 1, text: "Saat 10:30" }), { name: null, text: "Saat 10:30" });
  assert.equal(cueSpeaker({ start: 0, end: 1, text: "Hi", spans: [{ text: "Hi", voice: "Mert" }] }).name, "Mert");
  assert.ok(isSoundCue({ start: 0, end: 1, text: "(müzik)" }));
  assert.ok(isSoundCue({ start: 0, end: 1, text: "x", kind: "sound" }));
  assert.ok(!isSoundCue({ start: 0, end: 1, text: "[a] b" }));
  assert.equal(speakerSlot("Mert"), speakerSlot("Mert"));
  assert.ok(speakerSlot("Ece") >= 1 && speakerSlot("Ece") <= 8);
  assert.equal(bareWord("«dünya!»"), "dünya");
});

test("look settings: saved per key, shared by overlay and settings panel, written as --m-cap-* vars", () => {
  const key = "test-cap-" + Math.random();
  const m = mount(() => [h(CaptionOverlay, { tracks, time: 1, storageKey: key, motion: false }), h(CaptionSettings, { storageKey: key, preview: "Örnek" })]);
  const root = m.el.querySelector(".m-cap");
  assert.equal(root.style.getPropertyValue("--m-cap-color"), "#ffffff");
  assert.equal(root.style.getPropertyValue("--m-cap-size"), "calc(var(--m-cap-base) * 1)");
  const panel = m.el.querySelector(".m-capset");
  assert.equal(panel.querySelector(".m-capset-preview .m-cap-text").textContent, "Örnek");
  // a text color swatch
  const yellow = [...panel.querySelectorAll(".m-capset-swatches")][0].querySelectorAll("button")[1];
  yellow.click();
  assert.equal(root.style.getPropertyValue("--m-cap-color"), "#fff35c");
  assert.equal(captionPrefs(key)().color, "#fff35c");
  assert.equal(yellow.getAttribute("aria-pressed"), "true");
  // position
  captionPrefs(key).set({ ...captionPrefs(key)(), position: "top", edge: "outline", opacity: 0 });
  assert.ok(root.classList.contains("is-top"));
  assert.equal(root.style.getPropertyValue("--m-cap-bg"), "transparent");
  assert.ok(root.style.getPropertyValue("--m-cap-edge").includes(".06em"));
  // reset
  panel.querySelector(".m-capset-reset").click();
  assert.deepEqual(captionPrefs(key)(), { ...CAPTION_DEFAULTS });
  m.dispose();
});

test("look settings: the app's settings win; storage values are checked", () => {
  const m = mount(() => h(CaptionOverlay, { tracks, time: 1, storageKey: false, settings: { size: 2, font: "serif" }, motion: false }));
  const root = m.el.querySelector(".m-cap");
  assert.equal(root.style.getPropertyValue("--m-cap-size"), "calc(var(--m-cap-base) * 2)");
  assert.ok(root.style.getPropertyValue("--m-cap-font").includes("Georgia"));
  m.dispose();
  assert.deepEqual(cleanPrefs({ size: 9, color: "url(x)", edge: "bad", opacity: -1, font: "x;}" }), { ...CAPTION_DEFAULTS, size: 2.5, opacity: 0 });
  assert.equal(captionVars({ ...CAPTION_DEFAULTS, opacity: 0.5 })["--m-cap-bg"], "color-mix(in srgb, #000000 50%, transparent)");
});

test("live captions: a callback feed of partial and final cues, rolling lines", async () => {
  let push;
  const m = mount(() => h(CaptionOverlay, { live: (p) => { push = p; return () => { push = null; }; }, liveLines: 2, motion: false, storageKey: false, announce: true }));
  assert.equal(m.el.querySelector(".m-cap").getAttribute("aria-live"), "polite");
  push({ text: "Merha", final: false });
  const live = () => [...m.el.querySelectorAll(".m-cap-line")].map((l) => [l.textContent, l.classList.contains("is-partial")]);
  assert.deepEqual(live(), [["Merha", true]]);
  push({ text: "Merhaba herkese", final: true });
  push("İkinci satır");
  push({ text: "Üçüncü", final: false });
  assert.deepEqual(live(), [["İkinci satır", false], ["Üçüncü", true]]);
  m.dispose();
  assert.equal(push, null);
});

test("live captions: an async iterable feed", async () => {
  async function* feed() { yield { text: "Bir", final: false }; yield { text: "Bir iki", final: true }; }
  const m = mount(() => h(CaptionOverlay, { live: feed(), motion: false, storageKey: false }));
  await tick(); await tick();
  assert.deepEqual([...m.el.querySelectorAll(".m-cap-line")].map((l) => l.textContent), ["Bir iki"]);
  m.dispose();
});

test("rollLines and avoidShift", () => {
  let ls = rollLines([], { text: "a", id: 1, final: false });
  ls = rollLines(ls, { text: "b", id: 2, final: false });
  ls = rollLines(ls, { text: "a!", id: 1, final: true });
  assert.deepEqual(ls.map((l) => [l.text, l.final]), [["a!", true], ["b", false]]);
  assert.equal(rollLines(ls, { nothing: 1 }), ls);
  const box = { top: 0.8, bottom: 0.9, left: 0.3, right: 0.7 };
  assert.equal(avoidShift(box, []), 0);
  assert.equal(avoidShift(box, [{ x: 0, y: 0, w: 0.2, h: 1 }]), 0); // beside it
  const up = avoidShift(box, [{ x: 0.2, y: 0.82, w: 0.6, h: 0.1 }]);
  assert.ok(up < 0 && Math.abs(0.9 + up - (0.82 - 0.015)) < 1e-9);
  const down = avoidShift({ top: 0.05, bottom: 0.15, left: 0.3, right: 0.7 }, [{ x: 0, y: 0, w: 1, h: 0.12 }]);
  assert.ok(down > 0);
});

test("CaptionOverlay: a cue track loads from src through march/net", async () => {
  const { net } = await import("../../../net/index.ts");
  await import("../../../net/mock.ts");
  net.mock({ "GET /cap/a.vtt": () => "WEBVTT\n\n00:00.000 --> 00:05.000\nYüklendi\n" });
  const errors = [];
  const m = mount(() => h(CaptionOverlay, { tracks: [{ lang: "tr", src: "/cap/a.vtt" }], time: 1, motion: false, storageKey: false, onError: (e) => errors.push(e) }));
  for (let i = 0; i < 300 && !m.el.querySelector(".m-cap-cue") && !errors.length; i++) await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(errors, []);
  assert.equal(m.el.querySelector(".m-cap-cue")?.textContent, "Yüklendi");
  net.mock(false);
  m.dispose();
});

// a dictionary of our own: two words, one async
const DICT = (word, ctx) => {
  const w = word.toLocaleLowerCase("tr");
  if (w === "merhaba") return { gloss: "hello", pos: "ünlem", ipa: "/merhaba/", examples: ["Merhaba, nasılsın?"] };
  if (w === "dünya") return Promise.resolve({ gloss: ctx.target === "en" ? "world" : "?" });
  return null;
};

test("dictionary: a word opens a gloss popover under it (pos, IPA, examples, a pronounce button); unknown words say so", async () => {
  const spoken = [], seen = [];
  const m = mount(() => h(CaptionOverlay, { tracks, time: 1, motion: false, storageKey: false, dictionary: DICT, targetLang: "en", onWord: (w) => seen.push(w), speak: (text, lang) => { spoken.push([text, lang]); } }));
  const words = [...m.el.querySelectorAll("button.m-cap-word")];
  assert.equal(words[0].getAttribute("aria-haspopup"), "dialog");
  assert.equal(words[0].getAttribute("aria-expanded"), "false");
  words[0].click();
  await tick(); await tick();
  assert.deepEqual(seen, ["Merhaba"]);
  assert.equal(words[0].getAttribute("aria-expanded"), "true");
  const panel = () => document.querySelector(".m-gloss");
  assert.equal(panel().querySelector(".m-gloss-text").textContent, "hello");
  assert.equal(panel().querySelector(".m-gloss-ipa").textContent, "/merhaba/");
  assert.equal(panel().querySelector(".m-gloss-pos").textContent, "ünlem");
  assert.equal(panel().querySelector(".m-gloss-ex li").textContent, "Merhaba, nasılsın?");
  const say = panel().querySelector(".m-gloss-say");
  assert.equal(say.getAttribute("aria-label"), "Merhaba kelimesini seslendir");
  say.click();
  assert.deepEqual(spoken, [["Merhaba", "tr"]]);
  words[1].click();
  await tick(); await tick();
  assert.equal(words[0].getAttribute("aria-expanded"), "false");
  assert.equal(panel().querySelector(".m-gloss-text").textContent, "world");
  m.dispose();
  const u = mount(() => h(CaptionOverlay, { track: { lang: "tr", cues: [{ start: 0, end: 2, text: "Bilinmeyen" }] }, time: 1, motion: false, storageKey: false, dictionary: DICT, speak: false }));
  u.el.querySelector("button.m-cap-word").click();
  await tick(); await tick();
  assert.equal(document.querySelector(".m-gloss .m-gloss-none").textContent, "Çeviri bulunamadı");
  assert.equal(document.querySelector(".m-gloss .m-gloss-say"), null);
  u.dispose();
});

test("hints inline: a small gloss over each word (cached lookups), in the button's name", async () => {
  let calls = 0;
  const dict = (w) => { calls++; return w === "Merhaba" ? { gloss: "hello" } : null; };
  const m = mount(() => h(CaptionOverlay, { tracks, time: 1, motion: false, storageKey: false, dictionary: dict, hints: "inline", speak: false }));
  await tick(); await tick();
  const rubies = [...m.el.querySelectorAll(".m-cap-word ruby.m-hint")];
  assert.equal(rubies.length, 2);
  assert.equal(rubies[0].querySelector("rt").textContent, "hello");
  assert.equal(rubies[0].querySelector("rt").getAttribute("aria-hidden"), "true");
  assert.equal(m.el.querySelector(".m-cap-word").getAttribute("aria-label"), "Merhaba (hello)");
  assert.ok(rubies[1].classList.contains("is-empty"));
  m.dispose();
  const again = mount(() => h(CaptionOverlay, { tracks, time: 1, motion: false, storageKey: false, dictionary: dict, hints: "inline", speak: false }));
  await tick();
  assert.equal(calls, 2);
  again.dispose();
});

test("speak: a say-the-line button per cue; the system voice highlights the spoken word on boundaries", async () => {
  const said = [];
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  globalThis.speechSynthesis = { cancel() {}, speak(u) { said.push(u); } };
  try {
    const m = mount(() => h(CaptionOverlay, { tracks, time: 1, motion: false, storageKey: false, onWord: () => {} }));
    const btn = m.el.querySelector(".m-cap-say");
    assert.equal(btn.getAttribute("aria-label"), "Satırı seslendir");
    btn.click();
    assert.equal(said[0].text, "Merhaba dünya,");
    assert.equal(said[0].lang, "tr");
    said[0].onboundary({ name: "word", charIndex: 8 });
    const words = [...m.el.querySelectorAll(".m-cap-word")];
    assert.ok(words[1].classList.contains("is-said"));
    assert.ok(!words[0].classList.contains("is-said"));
    said[0].onend();
    await tick();
    assert.ok(!words[1].classList.contains("is-said"));
    m.dispose();
    const off = mount(() => h(CaptionOverlay, { tracks, time: 1, motion: false, storageKey: false, onWord: () => {}, sayButton: false }));
    assert.equal(off.el.querySelector(".m-cap-say"), null);
    off.dispose();
    const plain = mount(() => h(CaptionOverlay, { tracks, time: 1, motion: false, storageKey: false }));
    assert.equal(plain.el.querySelector(".m-cap-say"), null);
    plain.dispose();
  } finally { delete globalThis.SpeechSynthesisUtterance; delete globalThis.speechSynthesis; }
  // no voice: no button
  const none = mount(() => h(CaptionOverlay, { tracks, time: 1, motion: false, storageKey: false, onWord: () => {} }));
  assert.equal(none.el.querySelector(".m-cap-say"), null);
  none.dispose();
});
