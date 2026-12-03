import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parsePlaylist, writePlaylist } from "./playlist.ts";

const fx = (n) => readFileSync(new URL(`../../../test/fixtures/captions/${n}`, import.meta.url), "utf8");
const BASE = "https://muzik.example/liste/";

test("extended M3U: #EXTINF attrs + Artist - Title, #EXTALB/#EXTART/#EXTIMG/#EXTGRP/#PLAYLIST, relative URLs", () => {
  const p = parsePlaylist(fx("album.m3u"), BASE);
  assert.equal(p.kind, "m3u");
  assert.equal(p.meta.title, "Yaz Akşamı");
  assert.equal(p.items.length, 3);
  assert.deepEqual(p.items[0], { src: `${BASE}01%20martilar.mp3`, duration: 215, artist: "Ayşe Kara", title: "Martılar Döner", album: "Kıyı Şarkıları", cover: `${BASE}covers/martilar.jpg` });
  assert.deepEqual(p.items[1], { src: `${BASE}02%20liman.mp3`, duration: 187, title: "Liman Işıkları", artist: "Deniz Yıldızı", album: "Kıyı Şarkıları", attrs: { "tvg-id": "k2", "group-title": "Akustik, Gece", group: "Gece" } });
  assert.equal(p.items[2].src, "http://radyo.example/akis");
  assert.equal(p.items[2].duration, undefined);
});

test("plain M3U (no #EXTM3U), CRLF, BOM, comments, no base", () => {
  const p = parsePlaylist("﻿bir.mp3\r\n# yorum\r\n\r\niki.ogg\r\n");
  assert.deepEqual(p, { kind: "m3u", items: [{ src: "bir.mp3" }, { src: "iki.ogg" }] });
});

test("PLS: FileN / TitleN / LengthN in number order", () => {
  const p = parsePlaylist(fx("radio.pls"), BASE);
  assert.equal(p.kind, "pls");
  assert.deepEqual(p.items, [{ src: "http://radyo.example/bir", title: "Bir Numara FM" }, { src: `${BASE}sarkilar/r%C3%BCzgar.ogg`, title: "Rüzgar Gülü", duration: 242 }]);
});

test("HLS: master playlists give the variants, media playlists the segments", () => {
  const m = parsePlaylist(fx("master.m3u8"), "https://video.example/film/master.m3u8");
  assert.equal(m.kind, "hls");
  assert.equal(m.hls, "master");
  assert.deepEqual(m.items.map((i) => [i.src, i.title, i.attrs.BANDWIDTH]), [["https://video.example/film/360p/index.m3u8", "640x360", "800000"], ["https://video.example/film/720p/index.m3u8", "HD", "2400000"]]);
  assert.equal(m.items[0].attrs.CODECS, "avc1.4d401e,mp4a.40.2");
  const s = parsePlaylist(fx("media.m3u8"));
  assert.equal(s.hls, "media");
  assert.deepEqual(s.items, [{ src: "seg0.ts", duration: 6 }, { src: "seg1.ts", duration: 4.5 }]);
  assert.equal(s.meta["EXT-X-TARGETDURATION"], "6");
});

test("writePlaylist: M3U and PLS round-trip", () => {
  const items = [{ src: "a.mp3", title: "Sabah", artist: "Ece", album: "Gün", duration: 61.4, cover: "a.jpg", attrs: { "tvg-id": "1", group: "Pop" } }, { src: "http://x/b", title: "Akış" }];
  const m3u = writePlaylist(items, "m3u", { title: "Benim" });
  assert.equal(m3u, '#EXTM3U\n#PLAYLIST:Benim\n#EXTALB:Gün\n#EXTGRP:Pop\n#EXTIMG:a.jpg\n#EXTINF:61 tvg-id="1",Ece - Sabah\na.mp3\n#EXTINF:-1,Akış\nhttp://x/b\n');
  const back = parsePlaylist(m3u);
  assert.deepEqual(back.items[0], { src: "a.mp3", duration: 61, artist: "Ece", title: "Sabah", album: "Gün", cover: "a.jpg", attrs: { "tvg-id": "1", group: "Pop" } });
  const pls = writePlaylist(items, "pls");
  assert.match(pls, /^\[playlist\]\nFile1=a.mp3\nTitle1=Ece - Sabah\nLength1=61\n/);
  assert.deepEqual(parsePlaylist(pls).items.map((i) => i.src), ["a.mp3", "http://x/b"]);
});

test("garbage never throws", () => {
  for (const s of ["", "#EXTINF:", "#EXTINF:abc,,,", "[playlist]\nFile=x", "#EXT-X-STREAM-INF:\n", "\0\0\0"]) assert.doesNotThrow(() => parsePlaylist(s, "not a url"));
});
