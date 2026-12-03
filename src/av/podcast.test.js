// march/av/podcast: the tolerant XML reader, RSS + iTunes + Podcasting 2.0, Atom, broken feeds, chapters, transcripts,
// OPML both ways, episodes as MediaItems, loadFeed through march/net. Fixtures are our own shows (test/fixtures/podcast).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom } from "../testing/dom.ts";

installDom({ url: "http://localhost/" });
const P = await import("./podcast.ts");
const fx = (f) => readFileSync(new URL(`../../test/fixtures/podcast/${f}`, import.meta.url), "utf8");
const BASE = "https://shore.example.test/feed.xml";

test("readXml: namespaces by URI, CDATA, entities, self-closing, comments", () => {
  const doc = P.readXml(`<?xml version="1.0"?><!-- c --><a xmlns:x="https://podcastindex.org/namespace/1.0"><x:b k='1 &amp; 2'/><c><![CDATA[<i>raw</i>]]> &#x131;&nbsp;&bogus;</c></a>`);
  const a = P.xmlChild(doc, "a");
  assert.equal(P.xmlChild(a, "podcast:b").attrs.k, "1 & 2");
  assert.equal(P.xmlText(P.xmlChild(a, "c")), "<i>raw</i> ı &bogus;");
});

test("parseFeed: RSS channel with iTunes and Podcasting 2.0", () => {
  const f = P.parseFeed(fx("show.xml"), BASE);
  assert.equal(f.format, "rss");
  assert.equal(f.title, "Kıyıdaki Sesler");
  assert.equal(f.description, "Şehrin kıyısında duyduğumuz sesler & hikâyeleri.");
  assert.equal(f.author, "Deniz & Ece");
  assert.equal(f.image, "https://shore.example.test/cover.jpg");
  assert.deepEqual(f.categories, ["Society & Culture", "Places & Travel"]);
  assert.equal(f.explicit, false);
  assert.equal(f.language, "tr");
  assert.equal(f.guid, "8f0c2b1e-0000-4c00-9000-000000000001");
  assert.equal(f.medium, "podcast");
  assert.deepEqual(f.owner, { name: "Deniz Kaya", email: "deniz@shore.example.test" });
  assert.deepEqual(f.funding, [{ url: "https://shore.example.test/support", text: "Bizi destekleyin" }]);
  assert.deepEqual(f.persons.map((p) => [p.name, p.role]), [["Deniz Kaya", "host"], ["Ece Arı", "host"]]);
  assert.equal(f.episodes.length, 2);
});

test("parseFeed: episode fields (duration, season, chapters, transcripts, persons, soundbites, alternates)", () => {
  const [e2, e1] = P.parseFeed(fx("show.xml"), BASE).episodes;
  assert.equal(e2.id, "shore-2");
  assert.equal(e2.title, "Vapur Düdükleri");
  assert.equal(e2.duration, 3723);
  assert.equal(e2.published, Date.UTC(2026, 10, 24, 5));
  assert.deepEqual(e2.enclosure, { url: "https://shore.example.test/media/ep2.mp3", type: "audio/mpeg", length: 4123456 });
  assert.equal(e2.season, 1); assert.equal(e2.seasonName, "İlk Kıyı"); assert.equal(e2.episode, 2); assert.equal(e2.episodeType, "full");
  assert.match(e2.notes, /^<p>İskeleye yürüyoruz/);
  assert.equal(e2.summary, undefined);
  assert.deepEqual(e2.chaptersUrl, { url: "https://shore.example.test/ep2.chapters.json", type: "application/json+chapters" });
  assert.equal(e2.transcripts.length, 3);
  assert.deepEqual(e2.transcripts[0], { url: "https://shore.example.test/ep2.vtt", type: "text/vtt", lang: "tr", rel: undefined });
  assert.deepEqual(e2.persons.map((p) => [p.name, p.role, p.group, p.href]), [["Selin Yıldız", "guest", "cast", "https://example.test/selin"]]);
  assert.deepEqual(e2.soundbites, [{ start: 754, duration: 30.5, title: "Düdük" }]);
  assert.equal(e2.alternates[0].type, "audio/opus");
  assert.deepEqual(e2.alternates[0].sources, ["https://cdn.shore.example.test/ep2.opus"]);
  assert.equal(e2.alternates[0].bitrate, 64000);
  // episode 1: seconds, own image, Podlove chapters, show persons inherited, entity-escaped HTML notes
  assert.equal(e1.duration, 1503);
  assert.equal(e1.image, "https://shore.example.test/ep1.jpg");
  assert.deepEqual(e1.chapters, [{ start: 0, title: "Giriş", url: undefined, image: undefined }, { start: 330, title: "Liman", url: "https://example.test/port", image: "https://shore.example.test/port.jpg" }]);
  assert.equal(e1.persons.length, 2);
  assert.equal(e1.notes, "Martıların <i>sabah</i> korosu");
  assert.equal(e1.published, Date.UTC(2026, 10, 15, 8));
});

test("parseFeed: Atom", () => {
  const f = P.parseFeed(fx("atom.xml"), "https://night.example.test/atom.xml");
  assert.equal(f.format, "atom");
  assert.equal(f.title, "Night Shift Notes");
  assert.equal(f.description, "Short notes recorded after midnight.");
  assert.equal(f.image, "https://night.example.test/logo.png");
  assert.equal(f.author, "Ada Night");
  assert.equal(f.language, "en");
  const [e] = f.episodes;
  assert.equal(e.id, "urn:night:1");
  assert.equal(e.notes, "<p>At 0:45 the fridge hums.</p>");
  assert.equal(e.enclosure.url, "https://night.example.test/night/1.m4a");
  assert.equal(e.link, "https://night.example.test/night/1");
  assert.equal(e.published, Date.UTC(2026, 10, 20, 23));
});

test("parseFeed: broken feeds and non-feeds never throw", () => {
  const f = P.parseFeed(fx("broken.xml"));
  assert.equal(f.title, "Yarım Kalan © &bogus; Show");
  assert.deepEqual(f.episodes.map((e) => [e.title, e.enclosure?.url, e.duration]), [["Bir & iki", "a.mp3", 725], ["Üç", "b.mp3", undefined]]);
  for (const junk of ["", "not xml at all", "<html><body>hi</body></html>", "<<<>>>", null]) {
    const g = P.parseFeed(junk);
    assert.equal(g.episodes.length, 0);
  }
});

test("parseDuration / parseDate", () => {
  assert.equal(P.parseDuration("1:02:03"), 3723);
  assert.equal(P.parseDuration("62:03"), 3723);
  assert.equal(P.parseDuration("3723.5"), 3723.5);
  assert.equal(P.parseDuration(" 45 "), 45);
  assert.equal(P.parseDuration("soon"), undefined);
  assert.equal(P.parseDate("Wed, 24 Nov 2026 08:00:00 +0300"), Date.UTC(2026, 10, 24, 5));
  assert.equal(P.parseDate("2026-11-24T05:00:00Z"), Date.UTC(2026, 10, 24, 5));
  assert.equal(P.parseDate("someday"), undefined);
});

test("parseChapters: JSON chapters, toc:false dropped, URLs resolved", () => {
  const c = P.parseChapters(JSON.parse(fx("ep2.chapters.json")), "https://shore.example.test/ep2.chapters.json");
  assert.deepEqual(c.map((x) => [x.start, x.title]), [[0, "Giriş"], [120.5, "İskele"], [754, "Düdük"]]);
  assert.equal(c[1].image, "https://shore.example.test/pier.jpg");
  assert.equal(c[1].end, 600);
  assert.equal(P.parseChapters(JSON.parse(fx("ep2.chapters.json")), undefined, true).length, 4);
  assert.deepEqual(P.parseChapters({ nope: 1 }), []);
});

test("transcripts: pick the timed one; Podcasting 2.0 JSON → CueTrack", () => {
  const [e2] = P.parseFeed(fx("show.xml"), BASE).episodes;
  assert.equal(P.pickTranscript(e2).type, "text/vtt");
  assert.equal(P.pickTranscript({ ...e2, transcripts: e2.transcripts.slice(1) }).type, "application/json");
  assert.equal(P.pickTranscript({ ...e2, transcripts: [e2.transcripts[1]] }), null);
  const tk = P.parseTranscriptJson(JSON.parse(fx("ep2.transcript.json")), "tr");
  assert.deepEqual(tk.cues, [{ start: 0.5, end: 2.25, text: "Hoş geldiniz.", speaker: "Deniz" }, { start: 2.5, end: 4, text: "İskeleye gidiyoruz.", speaker: "Ece" }]);
  assert.equal(tk.lang, "tr");
  assert.equal(P.parseTranscriptJson({ segments: [{ start: 0, text: "whisper" }] }), null);
});

test("episodeItem: a MediaItem for the players", () => {
  const f = P.parseFeed(fx("show.xml"), BASE);
  const it = P.episodeItem(f.episodes[0], f);
  assert.deepEqual(it, {
    id: "shore-2", src: "https://shore.example.test/media/ep2.mp3", title: "Vapur Düdükleri", artist: "Deniz & Ece", album: "Kıyıdaki Sesler",
    cover: "https://shore.example.test/cover.jpg", duration: 3723, tracks: [{ src: "https://shore.example.test/ep2.vtt", lang: "tr", kind: "captions" }],
  });
  assert.equal(P.episodeItem(f.episodes[1], f).chapters.length, 2);
});

test("OPML: read nested categories, write and read back", () => {
  const subs = P.parseOpml(fx("subs.opml"));
  assert.deepEqual(subs, [
    { url: "https://shore.example.test/feed.xml", title: "Kıyıdaki Sesler", htmlUrl: "https://shore.example.test/", category: "Şehir" },
    { url: "https://night.example.test/atom.xml", title: "Night Shift Notes" },
  ]);
  const out = P.writeOpml([...subs, { url: "https://x.test/a?b=1&c=2", title: 'Say "hi" <now>' }], { title: "Benim" });
  assert.match(out, /<title>Benim<\/title>/);
  assert.match(out, /xmlUrl="https:\/\/x.test\/a\?b=1&amp;c=2"/);
  assert.deepEqual(P.parseOpml(out), [subs[0], subs[1], { url: "https://x.test/a?b=1&c=2", title: 'Say "hi" <now>' }]);
  // a parsed feed can be written too
  const f = P.parseFeed(fx("show.xml"), BASE);
  assert.match(P.writeOpml([f]), /text="Kıyıdaki Sesler".*xmlUrl="https:\/\/shore.example.test\/feed.xml".*htmlUrl="https:\/\/shore.example.test\/"/);
});

test("loadFeed / loadChapters / loadTranscript through march/net", async () => {
  const files = { "/feed.xml": ["show.xml", "application/rss+xml"], "/ep2.chapters.json": ["ep2.chapters.json", "application/json"], "/ep2.json": ["ep2.transcript.json", "application/json"] };
  const seen = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = new URL(typeof input === "string" ? input : input.url ?? String(input), "http://localhost/");
    seen.push(url.pathname + url.search);
    const f = files[url.pathname];
    return f ? new Response(fx(f[0]), { status: 200, headers: { "content-type": f[1] } }) : new Response("no", { status: 404 });
  };
  try {
    const f = await P.loadFeed("/feed.xml");
    assert.equal(f.url, "http://localhost/feed.xml");
    assert.equal(f.episodes[0].enclosure.url, "http://localhost/media/ep2.mp3");
    const viaProxy = await P.loadFeed("https://far.example.test/feed.xml", { proxy: (u) => `/feed.xml?u=${encodeURIComponent(u)}` });
    assert.equal(viaProxy.url, "https://far.example.test/feed.xml");
    assert.equal(viaProxy.image, "https://far.example.test/cover.jpg");
    const ch = await P.loadChapters(f.episodes[0]);
    assert.deepEqual(ch.map((c) => c.title), ["Giriş", "İskele", "Düdük"]);
    assert.equal((await P.loadChapters(f.episodes[1])).length, 2);
    const tk = await P.loadTranscript({ url: "http://localhost/ep2.json", type: "application/json" });
    assert.equal(tk.cues[1].speaker, "Ece");
    assert.equal(await P.loadTranscript({ ...f.episodes[0], transcripts: [] }), null);
    assert.deepEqual(await P.loadChapters({ url: "http://localhost/missing.json", type: "application/json" }), []);
  } finally { globalThis.fetch = real; }
});
