// PodcastApp: library → show → episode, sort / filter / search, safe show notes with seek links, chapters, played marks,
// speed per show, up next, the mini player, feeds loaded from URLs. Our own sample show (test/fixtures/podcast).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render } = await import("../../../index.ts");
const { mediaPlayer } = await import("../../../av/index.ts");
const { manualClock, step } = await import("../../../motion/engine/clock.ts");
manualClock(true);
const { parseFeed } = await import("../../../av/podcast.ts");
const { PodcastApp, notesNodes } = await import("./index.ts");
// the test DOM speaks Turkish (installDom)
const FEED = parseFeed(readFileSync(new URL("../../../../test/fixtures/podcast/show.xml", import.meta.url), "utf8"), "https://shore.example.test/feed.xml");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (props) => {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const player = mediaPlayer(null, { manager: false });
  const dispose = render(() => h(PodcastApp, { player, motion: false, resume: false, storageKey: `pod.test.${Math.random()}`, ...props }), el);
  return { el, player, done() { player.pause(); dispose(); player.dispose(); el.remove(); } };
};
const click = (el) => el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
const btn = (root, prefix) => [...root.querySelectorAll(".m-pod-ep-tools button")].find((b) => (b.getAttribute("aria-label") ?? "").startsWith(prefix));
const text = (el) => el.textContent.replace(/\s+/g, " ").trim();

test("notesNodes: sanitized HTML, timestamps become seek buttons, links open safely", () => {
  const seen = [];
  const nodes = notesNodes(FEED.episodes[0].notes, { onSeek: (s) => seen.push(s), label: (c) => `go ${c}` });
  const box = document.createElement("div");
  box.append(...nodes);
  assert.equal(box.querySelector("script"), null);
  assert.ok(![...box.querySelectorAll("a")].some((x) => /javascript/i.test(x.getAttribute("href") ?? "")));
  const a = box.querySelector('a[href^="https"]');
  assert.equal(a.getAttribute("target"), "_blank");
  assert.match(a.getAttribute("rel"), /noopener/);
  const stamps = [...box.querySelectorAll(".m-pod-stamp")];
  assert.deepEqual(stamps.map((b) => b.textContent), ["12:34", "1:02:00"]);
  assert.equal(stamps[0].getAttribute("aria-label"), "go 12:34");
  click(stamps[1]);
  assert.deepEqual(seen, [3720]);
  // plain text / Markdown, no seek without onSeek
  const md = notesNodes("**Bold** at 3:05");
  assert.equal(md[0].querySelector("strong").textContent, "Bold");
  assert.equal(md[0].querySelector(".m-pod-stamp"), null);
});

test("PodcastApp: library, show page with sort / filter / search, episode page, play and the mini player", async () => {
  const views = [];
  const m = mount({ feeds: [FEED], onNavigate: (v) => views.push(v.page), newDays: 0 });
  const root = m.el.querySelector(".m-pod");
  assert.equal(root.getAttribute("role"), "region");
  assert.equal(root.getAttribute("aria-label"), "Podcast'ler");
  const tile = m.el.querySelector(".m-pod-show-tile");
  assert.match(text(tile), /Kıyıdaki Sesler/);
  assert.ok(m.el.querySelector(".m-pod-mini").hidden);
  click(tile);
  await tick();
  assert.deepEqual(views, ["show"]);
  assert.equal(text(m.el.querySelector(".m-pod-heading")), "Kıyıdaki Sesler");
  assert.ok(m.el.querySelector(".m-pod-back"));
  const titles = () => [...m.el.querySelectorAll(".m-pod-ep h3")].map(text);
  assert.deepEqual(titles(), ["Vapur Düdükleri", "Martılar"]);
  assert.equal(text(m.el.querySelector(".m-pod-count-text")), "2 bölüm");
  // the description is sanitized text, the funding link a button
  assert.match(text(m.el.querySelector(".m-pod-desc")), /sesler & hikâyeleri/);
  assert.ok([...m.el.querySelectorAll("a")].some((a) => a.getAttribute("href") === "https://shore.example.test/support"));
  // sort oldest first
  const oldest = [...m.el.querySelectorAll(".m-seg button, [role=radio]")].find((b) => text(b) === "En eski");
  click(oldest);
  assert.deepEqual(titles(), ["Martılar", "Vapur Düdükleri"]);
  // search (Turkish-aware folding)
  const input = m.el.querySelector(".m-pod-search input");
  input.value = "MARTI"; input.dispatchEvent(new Event("input", { bubbles: true }));
  await tick();
  assert.deepEqual(titles(), ["Martılar"]);
  input.value = "zzz"; input.dispatchEvent(new Event("input", { bubbles: true }));
  await tick();
  assert.match(text(m.el.querySelector(".m-pod-page")), /Eşleşen bölüm yok/);
  input.value = ""; input.dispatchEvent(new Event("input", { bubbles: true }));
  await tick();
  // play an episode from its row: the mini player shows, the row is current
  const row = [...m.el.querySelectorAll(".m-pod-ep")].find((li) => /Martılar/.test(text(li)));
  click(row.querySelector('.m-pod-ep-tools button[aria-label^="Çal"]'));
  await tick();
  assert.equal(m.player.item().id, "shore-1");
  assert.equal(m.player.item().album, "Kıyıdaki Sesler");
  assert.ok(m.player.playing());
  assert.ok(!m.el.querySelector(".m-pod-mini").hidden);
  assert.ok(m.el.querySelector(".m-pod-mini .m-ap"));
  assert.ok(row.classList.contains("is-current"));
  // open the episode page
  click(row.querySelector(".m-pod-ep-row"));
  await tick();
  assert.deepEqual(views, ["show", "episode"]);
  assert.equal(text(m.el.querySelector(".m-pod-heading")), "Martılar");
  const tabs = [...m.el.querySelectorAll(".m-pod-tabs [role=tab]")].map(text);
  assert.ok(tabs.some((x) => x.startsWith("Bölüm başlıkları")));
  assert.ok(!tabs.includes("Döküm"));
  // back twice → library
  click(m.el.querySelector(".m-pod-back"));
  await tick();
  assert.equal(text(m.el.querySelector(".m-pod-heading")), "Kıyıdaki Sesler");
  m.done();
});

test("PodcastApp: notes seek into the episode, played on end, speed remembered per show, up next", async () => {
  const played = [];
  const m = mount({ feeds: [FEED], view: { page: "episode", feed: FEED.url, episode: "shore-2" }, setPlayed: (ids) => played.push(ids), played: [] });
  const stamp = [...m.el.querySelectorAll(".m-pod-stamp")].find((b) => b.textContent === "12:34");
  assert.equal(stamp.getAttribute("aria-label"), "12:34 anına git");
  click(stamp);
  await tick();
  assert.equal(m.player.item().id, "shore-2");
  assert.equal(Math.round(m.player.time()), 754);
  // people and highlights
  assert.match(text(m.el.querySelector(".m-pod-people")), /Selin Yıldız/);
  assert.match(text(m.el.querySelector(".m-pod-notes")), /12:34 · Düdük/);
  // the transcript tab is offered (WebVTT in the feed)
  assert.ok([...m.el.querySelectorAll(".m-pod-tabs [role=tab]")].some((t) => text(t) === "Döküm"));
  // speed for this show
  m.player.setRate(1.5);
  // up next: queue the other episode from the show page, then end this one
  m.player.pause();
  const ep1 = FEED.episodes[1];
  click(m.el.querySelector(".m-pod-show-link"));
  await tick();
  const row = [...m.el.querySelectorAll(".m-pod-ep")].find((li) => /Martılar/.test(text(li)));
  click(btn(row, "Sıradaki yap"));
  const nav = [...m.el.querySelectorAll(".m-pod-nav [role=tab]")].find((t) => /Sıradakiler/.test(text(t)));
  assert.match(text(nav), /1/);
  // another show's item keeps the speed; back to this show restores 1.5×
  m.player.load({ src: "x", id: "other" });
  m.player.setRate(1);
  assert.equal(m.player.rate(), 1);
  m.player.load(m.player.item()); // nothing changes
  const vap = [...m.el.querySelectorAll(".m-pod-ep")].find((li) => /Vapur/.test(text(li)));
  click(btn(vap, "Devam") ?? btn(vap, "Çal"));
  await tick();
  assert.equal(m.player.item().id, "shore-2");
  assert.equal(m.player.rate(), 1.5);
  // the end marks it played and the queue moves on to Martılar
  m.player.seek(3722.9);
  void m.player.play();
  for (let i = 0; i < 20 && m.player.item().id === "shore-2"; i++) step(100);
  assert.deepEqual(played.at(-1), ["shore-2"]);
  assert.equal(m.player.item().id, ep1.id);
  m.done();
});

test("PodcastApp: feeds by URL through loadFeed, error and retry, add a feed", async () => {
  let fail = true;
  const loads = [];
  const subs = [];
  const loadFeed = (u) => { loads.push(u); return fail ? Promise.reject(new Error("CORS")) : Promise.resolve({ ...FEED, url: u }); };
  const m = mount({ feeds: ["https://shore.example.test/feed.xml"], loadFeed, onSubscribe: (f) => subs.push(f.title) });
  assert.ok(m.el.querySelector(".m-pod-loading"));
  await tick(); await tick();
  assert.match(text(m.el.querySelector(".m-pod-grid")), /Besleme yüklenemedi/);
  fail = false;
  click([...m.el.querySelectorAll(".m-pod-grid button")].find((b) => text(b) === "Yeniden dene"));
  await tick(); await tick();
  assert.match(text(m.el.querySelector(".m-pod-show-tile")), /Kıyıdaki Sesler/);
  const input = m.el.querySelector(".m-pod-add input");
  input.value = "https://night.example.test/atom.xml"; input.dispatchEvent(new Event("input", { bubbles: true }));
  m.el.querySelector(".m-pod-add").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await tick(); await tick();
  assert.deepEqual(subs, ["Kıyıdaki Sesler"]);
  assert.deepEqual(loads, ["https://shore.example.test/feed.xml", "https://shore.example.test/feed.xml", "https://night.example.test/atom.xml"]);
  m.done();
});
