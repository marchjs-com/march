import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom } from "../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const C = await import("./index.ts");
const fx = (f) => new URL(`../../test/fixtures/captions/${f}`, import.meta.url);
const read = (f) => readFileSync(fx(f), "utf8");

test("parseTime: every common form; formatTime: each style", () => {
  const { parseTime: p, formatTime: f } = C;
  assert.equal(p("01:02:03,456"), 3723.456);
  assert.equal(p("01:02:03.456"), 3723.456);
  assert.equal(p("02:03.45"), 123.45);
  assert.equal(p("0:01:02.50"), 62.5);
  assert.equal(p("83.5"), 83.5);
  assert.equal(p("250ms"), 0.25);
  assert.equal(p("1h2m3.5s"), 3723.5);
  assert.equal(p("00:00:01:15", 30), 1.5);
  assert.equal(p("12f", 24), 0.5);
  assert.ok(Number.isNaN(p("soon")));
  assert.equal(f(3723.4567, "srt"), "01:02:03,457");
  assert.equal(f(3723.4567, "vtt"), "01:02:03.457");
  assert.equal(f(3723.456, "lrc"), "62:03.46");
  assert.equal(f(62.5, "ass"), "0:01:02.50");
  assert.equal(f(62.5, "sbv"), "0:01:02.500");
  assert.equal(f(62.4, "clock"), "1:02");
  assert.equal(f(3725, "clock"), "1:02:05");
  assert.equal(f(59.9996, "srt"), "00:01:00,000");
  assert.equal(f(-3, "vtt"), "00:00:00.000");
});

test("decodeText: BOMs, UTF-8, UTF-16 without BOM, Turkish windows-1254, Western windows-1252", () => {
  const enc = new TextEncoder();
  assert.deepEqual(C.decodeText(new Uint8Array([0xef, 0xbb, 0xbf, ...enc.encode("ğü")])), { text: "ğü", charset: "utf-8" });
  const le = new Uint8Array([0xff, 0xfe, 0x1f, 0x01, 0x41, 0x00]);
  assert.deepEqual(C.decodeText(le), { text: "ğA", charset: "utf-16le" });
  assert.equal(C.decodeText(new Uint8Array([0xfe, 0xff, 0x01, 0x1f])).text, "ğ");
  const noBom = new Uint8Array([..."Merhaba dünya ve herkes"].flatMap((c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8]));
  assert.equal(C.decodeText(noBom).charset, "utf-16le");
  const tr = C.decodeText(readFileSync(fx("turkish-1254.srt")));
  assert.equal(tr.charset, "windows-1254");
  assert.match(tr.text, /Çiğdem ışığı söndürdü\./);
  assert.match(tr.text, /İyi geceler, Şükrü Ağabey\./);
  const fr = new Uint8Array([..."Le café est très bon, merci à vous"].map((c) => c.charCodeAt(0)));
  assert.equal(C.decodeText(fr).charset, "windows-1252");
  assert.equal(C.decodeText(fr).text, "Le café est très bon, merci à vous");
  assert.equal(C.decodeString(new Uint8Array([0xfd]), "windows-1254"), "ı");
  assert.equal(C.decodeText("﻿hi").text, "hi");
});

test("detectFormat: every format by its first lines, extension as the fallback, registered sniffers first", () => {
  const d = C.detectFormat;
  assert.equal(d("WEBVTT\n\n00:01.000 --> 00:02.000\nhi"), "vtt");
  assert.equal(d("1\n00:00:01,000 --> 00:00:02,000\nhi"), "srt");
  assert.equal(d("1\n00:00:01.000 --> 00:00:02.000\nhi"), "srt");
  assert.equal(d("[ti:x]\n[00:01.00]la"), "lrc");
  assert.equal(d("[00:01.00]la"), "lrc");
  assert.equal(d("[Script Info]\nScriptType: v4.00+\n[V4+ Styles]"), "ass");
  assert.equal(d("[Script Info]\nScriptType: v4.00\n[V4 Styles]"), "ssa");
  assert.equal(d('<?xml version="1.0"?>\n<tt xmlns="http://www.w3.org/ns/ttml">'), "ttml");
  assert.equal(d('<tt xmlns="http://www.w3.org/ns/ttml">', "a.dfxp"), "dfxp");
  assert.equal(d("<SAMI><BODY>"), "sami");
  assert.equal(d("{10}{50}Merhaba"), "microdvd");
  assert.equal(d("Scenarist_SCC V1.0\n\n00:00:00:00\t9420"), "scc");
  assert.equal(d("0:00:01.000,0:00:02.000\nMerhaba"), "sbv");
  assert.equal(d('{"text":"x","segments":[]}'), "whisper");
  assert.equal(d('{"syncType":"LINE_SYNCED","lines":[]}'), "lyrics-json");
  assert.equal(d("nothing here", "film.srt"), "srt");
  assert.equal(d("nothing here"), null);
  C.registerCaptionFormat("shout", async () => ({ parse: (s) => ({ cues: [{ start: 0, end: 1, text: s.slice(6) }] }), write: (tr) => `SHOUT ${tr.cues[0].text}` }), (s) => s.startsWith("SHOUT "));
  assert.equal(d("SHOUT hey"), "shout");
  assert.ok(C.captionFormats().includes("shout") && C.captionFormats().includes("lyrics-json"));
});

test("parseCaptions / writeCaptions / convertCaptions: lazy codecs, bytes in, registered formats", async () => {
  const tr = await C.parseCaptions(readFileSync(fx("turkish-1254.srt")));
  assert.equal(tr.format, "srt");
  assert.equal(tr.cues[0].text, "Çiğdem ışığı söndürdü.");
  const vtt = await C.convertCaptions(read("sample.srt"), "vtt");
  assert.match(vtt, /^WEBVTT\n/);
  assert.match(vtt, /00:00:01\.000 --> 00:00:03\.500\nGünaydın, İstanbul!\n<i>Şehir yeni uyanıyor\.<\/i>/);
  const shout = await C.parseCaptions("SHOUT hey");
  assert.equal(shout.cues[0].text, "hey");
  assert.equal(await C.writeCaptions(shout, "shout"), "SHOUT hey");
  const json = await C.writeCaptions(shout, "json");
  assert.equal((await C.parseCaptions(json)).cues[0].text, "hey");
  await assert.rejects(C.parseCaptions("plain words"), /Unknown caption format/);
  await assert.rejects(C.writeCaptions(shout, "nope"), /Unknown caption format: nope/);
  const lrc = await C.parseCaptions(read("sample.lrc"), { filename: "song.lrc" });
  assert.equal(lrc.meta.title, "Sabah Yolu");
});

const track = () => ({ cues: [
  { start: 1, end: 2, text: "bir", words: [{ start: 1, end: 1.5, text: "b" }, { start: 1.5, end: 2, text: "ir" }] },
  { start: 3, end: 5, text: "iki" },
], chapters: [{ start: 0, title: "A" }], thumbnails: [{ start: 0, end: 5, url: "a.jpg" }] });

test("shiftCues / scaleCues / convertFps: new tracks, words, chapters and thumbnails too", () => {
  const t0 = track(), s = C.shiftCues(t0, 1.5);
  assert.equal(t0.cues[0].start, 1);
  assert.deepEqual([s.cues[0].start, s.cues[0].end, s.cues[0].words[1].start, s.chapters[0].start, s.thumbnails[0].end], [2.5, 3.5, 3, 1.5, 6.5]);
  const k = C.scaleCues(t0, 2);
  assert.deepEqual([k.cues[1].start, k.cues[1].end, k.cues[0].words[0].end], [6, 10, 3]);
  const f = C.convertFps(t0, 25, 23.976);
  assert.equal(f.fps, 23.976);
  assert.ok(Math.abs(f.cues[1].start - 3 * 25 / 23.976) < 1e-9);
});

test("cueAt / cueIndexAt: binary search, every overlapping cue active; activeWord; fillEnds", () => {
  const cues = [{ start: 0, end: 10, text: "long" }, { start: 2, end: 3, text: "a" }, { start: 4, end: 5, text: "b" }, { start: 12, end: 13, text: "c" }];
  assert.deepEqual(C.cueAt(cues, 4.5).map((c) => c.text), ["long", "b"]);
  assert.equal(C.cueIndexAt(cues, 4.5), 2);
  assert.equal(C.cueIndexAt(cues, 11), -1);
  assert.equal(C.cueIndexAt(cues, 12), 3);
  assert.deepEqual(C.cueAt(cues, 13), []);
  const cue = track().cues[0];
  assert.equal(C.activeWord(cue, 0.5), -1);
  assert.equal(C.activeWord(cue, 1.6), 1);
  const filled = C.fillEnds([{ start: 1, end: NaN, text: "a" }, { start: 4, end: 0, text: "b" }, { start: 6, end: 7, text: "c" }, { start: 9, end: NaN, text: "d" }], 20);
  assert.deepEqual(filled.map((c) => c.end), [4, 6, 7, 20]);
});

test("validateCues finds every kind; fix() and fixCues apply the safe fixes", () => {
  const tr = { cues: [
    { start: -1, end: 2, text: "Negatif" },
    { start: 1.5, end: 3, text: "Üst üste" },
    { start: 3.1, end: 3.3, text: "Kısa" },
    { start: 4, end: 4.5, text: "Bu satır çok çok çok hızlı okunacak kadar uzun bir metin" },
    { start: 6, end: 8, text: "   " },
    { start: 5, end: 7, text: "sıra" },
    { start: 9, end: 12, text: "Bir\nİki\nÜç" },
  ] };
  const issues = C.validateCues(tr, { minDuration: 0.7, maxCps: 20, maxLineLength: 40 });
  const kinds = issues.map((i) => `${i.index}:${i.kind}`);
  for (const k of ["0:negative", "1:overlap", "2:too-short", "3:too-fast", "3:long-line", "4:empty", "5:order", "6:too-many-lines"]) assert.ok(kinds.includes(k), k);
  assert.ok(issues.every((i) => typeof i.message === "string" && i.message.length > 5));
  assert.equal(issues.find((i) => i.kind === "too-many-lines").fix, undefined);
  const one = issues.find((i) => i.kind === "empty").fix();
  assert.equal(one.cues.length, 6);
  assert.equal(tr.cues.length, 7);
  const fixed = C.fixCues(tr, issues);
  assert.deepEqual(fixed.cues.map((c) => c.text.split("\n")[0]), ["Negatif", "Üst üste", "Kısa", "Bu satır çok çok çok hızlı", "sıra", "Bir"]);
  assert.ok(fixed.cues[3].text.split("\n").every((l) => l.length <= 40));
  assert.equal(fixed.cues[0].start, 0);
  assert.equal(fixed.cues[0].end, 1.5);
  assert.ok(Math.abs(fixed.cues[2].end - 3.8) < 1e-9);
  assert.equal(fixed.cues[3].end, 5);
  const again = C.validateCues(fixed, { minDuration: 0.7, maxCps: 20, maxLineLength: 40 }).map((i) => i.kind);
  assert.deepEqual(again.filter((k) => k !== "too-fast" && k !== "too-many-lines"), []);
  assert.deepEqual(C.validateCues({ cues: [{ start: 0, end: 3, text: "", kind: "instrumental" }] }), []);
});

test("cueNodes: safe DOM with classes, voices, ruby, checked colors; plain text with <br>; words mode", () => {
  const box = document.createElement("div");
  box.append(...C.cueNodes({ start: 0, end: 1, text: "a\nb" }));
  assert.deepEqual([...box.childNodes].map((n) => n.nodeType === 1 ? n.tagName.toLowerCase() : n.textContent), ["a", "br", "b"]);
  assert.equal(box.textContent, "ab");
  box.replaceChildren(...C.cueNodes({ start: 0, end: 1, text: "x", spans: [
    { text: "Kalın", style: { bold: true, italic: true, color: "#ff0" } },
    { text: " kötü", style: { color: "red;background:url(x)" } },
    { text: "漢", ruby: "kan" },
    { text: "Ayşe", voice: "Ayşe", className: "sari" },
    { text: "bad", className: "x\"><script" },
  ] }));
  const [b, bad, ruby, v, last] = [...box.childNodes];
  assert.equal(b.className, "m-cue-b m-cue-i");
  assert.equal(b.style.getPropertyValue("color"), "#ff0");
  assert.equal(bad.nodeType, 3);
  assert.equal(ruby.querySelector("rt").textContent, "kan");
  assert.equal(v.className, "m-cue-v m-cue-c-sari");
  assert.equal(v.getAttribute("data-voice"), "Ayşe");
  assert.equal(last.nodeType, 3);
  assert.equal(box.querySelector("script"), null);
  assert.equal(C.safeColor("rgb(1, 2, 3)"), "rgb(1, 2, 3)");
  assert.equal(C.safeColor("url(x)"), undefined);
  const w = C.cueNodes(track().cues[0], { words: true });
  assert.deepEqual(w.map((n) => [n.className, n.getAttribute("data-i"), n.textContent]), [["m-cue-w", "0", "b"], ["m-cue-w", "1", "ir"]]);
});
