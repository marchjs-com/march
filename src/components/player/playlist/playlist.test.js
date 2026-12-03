import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { Playlist } = await import("./index.ts");
const { mediaPlayer, queue } = await import("../../../av/index.ts");
const { announcer } = await import("../../../managers/announcer/index.ts");
const { toast } = await import("../../overlays/toast/index.ts");
// the test DOM speaks Turkish (installDom): "Sıra" = Queue, "öğe" = items, "Karıştır" = Shuffle …
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tracks = () => [
  { src: "/media/track-a.wav", title: "Sabah", artist: "Deniz", duration: 120 },
  { src: "/media/track-b.wav", title: "Öğle", artist: "Kaya", duration: 90 },
  { src: "/media/track-c.wav", title: "Akşam", artist: "Ada", duration: 150 },
];
const rows = (el) => [...el.querySelectorAll("[data-m-row]")];
const titles = (el) => rows(el).map((r) => r.querySelector(".m-listrow-title, .m-pl-item")?.textContent?.trim() ?? "");
const key = (el, k, o = {}) => { const e = new Event("keydown", { bubbles: true, cancelable: true }); Object.assign(e, { key: k, altKey: false, ...o }); el.dispatchEvent(e); return e; };
const tick = () => new Promise((r) => setTimeout(r, 0));

test("Playlist: rows over a queue; count and total time; the current row is aria-current", () => {
  const q = queue(tracks());
  const m = mount(() => h(Playlist, { queue: q, motion: false }));
  assert.equal(rows(m.el).length, 3);
  assert.match(m.el.querySelector(".m-pl-summary").textContent, /3 öğe · 6:00/);
  assert.equal(m.el.querySelector(".m-pl-title").textContent, "Sıra");
  const cur = m.el.querySelector("[aria-current=true]");
  assert.ok(cur.classList.contains("is-current"));
  assert.match(cur.textContent, /Sabah/);
  assert.match(cur.textContent, /2:00/);
  assert.equal(cur.getAttribute("tabindex"), "0");
  assert.equal(rows(m.el)[1].getAttribute("tabindex"), "-1");
  assert.equal(m.el.querySelector(".m-pl-rows").getAttribute("role"), "list");
  assert.equal(cur.getAttribute("role"), "listitem");
  m.dispose();
});

test("Playlist: Enter / click plays a row through the player; Enter on the current row toggles", async () => {
  const q = queue(tracks());
  const player = mediaPlayer(null, { manager: false });
  const played = [];
  const m = mount(() => h(Playlist, { queue: q, player, motion: false, onPlay: (it, i) => played.push(i) }));
  await tick();
  key(rows(m.el)[2], "Enter");
  assert.equal(q.index(), 2);
  assert.equal(player.item()?.title, "Akşam");
  assert.equal(player.playing(), true);
  assert.ok(m.el.querySelector(".is-playing .m-pl-eq"), "equalizer on the playing row");
  assert.ok(m.el.querySelector(".is-current .m-pl-progress-fill"), "progress line on the playing row");
  key(m.el.querySelector("[aria-current=true]"), "Enter");
  assert.equal(player.playing(), false);
  m.el.querySelectorAll("[data-m-row]")[0].querySelector(".m-pl-row-in").click();
  assert.equal(q.index(), 0);
  assert.deepEqual(played, [2, 2, 0]);
  m.dispose();
  player.dispose();
});

test("Playlist: Alt+ArrowDown moves a row and announces it; arrows rove the focus", async () => {
  const q = queue(tracks());
  const seen = [];
  const m = mount(() => h(Playlist, { queue: q, motion: false, sections: false, onReorder: (a, b) => seen.push([a, b]) }));
  const first = rows(m.el)[0];
  first.focus();
  key(first, "ArrowDown", { altKey: true });
  assert.deepEqual(q.items().map((x) => x.title), ["Öğle", "Sabah", "Akşam"]);
  assert.deepEqual(seen, [[0, 1]]);
  await tick();
  assert.match(announcer.history()[0]?.text ?? "", /Sabah, 3 öğe içinde 2\. sıraya/);
  // the moved row keeps the focus; plain arrows rove (compare booleans: a failing DOM-node diff is huge)
  assert.equal(document.activeElement === rows(m.el)[1], true);
  key(document.activeElement, "ArrowDown");
  assert.equal(document.activeElement === rows(m.el)[2], true);
  key(document.activeElement, "Home");
  assert.equal(document.activeElement === rows(m.el)[0], true);
  assert.equal(rows(m.el)[0].getAttribute("tabindex"), "0");
  m.dispose();
});

test("Playlist: Delete removes the row; the Undo toast puts it back", async () => {
  const q = queue(tracks());
  const removed = [];
  const m = mount(() => h(Playlist, { queue: q, motion: false, sections: false, onRemove: (it) => removed.push(it.title) }));
  key(rows(m.el)[1], "Delete");
  assert.deepEqual(q.items().map((x) => x.title), ["Sabah", "Akşam"]);
  assert.deepEqual(removed, ["Öğle"]);
  const tt = toast.list().at(-1);
  assert.match(String(typeof tt.message === "function" ? tt.message() : tt.message), /Öğle kaldırıldı/);
  await tt.action.run();
  assert.deepEqual(q.items().map((x) => x.title), ["Sabah", "Öğle", "Akşam"]);
  toast.clear();
  m.dispose();
});

test("Playlist: shuffle toggles the queue; repeat cycles off → all → one (badge 1)", () => {
  const q = queue(tracks(), { random: () => 0.1 });
  const m = mount(() => h(Playlist, { queue: q, motion: false }));
  const sh = m.el.querySelector(".m-pl-shuffle");
  assert.equal(sh.getAttribute("aria-label"), "Karıştır");
  sh.click();
  assert.equal(q.shuffle(), true);
  assert.equal(sh.getAttribute("aria-pressed"), "true");
  const rp = m.el.querySelector(".m-pl-repeat");
  assert.equal(rp.getAttribute("aria-label"), "Tekrar kapalı");
  rp.click();
  assert.equal(q.repeat(), "all");
  rp.click();
  assert.equal(q.repeat(), "one");
  assert.equal(m.el.querySelector(".m-pl-one").textContent, "1");
  assert.equal(rp.getAttribute("aria-label"), "Bunu tekrarla");
  rp.click();
  assert.equal(q.repeat(), "off");
  assert.equal(m.el.querySelector(".m-pl-one"), null);
  // shuffled: no drag grip (the play order is random)
  assert.equal(m.el.querySelector(".m-row-grip"), null);
  m.dispose();
});

test("Playlist: A-B sets the player's loop; the markers sit on the progress line", async () => {
  const q = queue(tracks());
  const player = mediaPlayer(null, { manager: false });
  const m = mount(() => h(Playlist, { queue: q, player, motion: false }));
  await tick();
  const ab = m.el.querySelector(".m-pl-ab");
  assert.equal(ab.getAttribute("aria-label"), "A-B döngüsü: A'yı belirle");
  player.seek(30);
  ab.click();
  player.seek(60);
  ab.click();
  assert.deepEqual(player.loop(), { a: 30, b: 60 });
  assert.equal(ab.getAttribute("aria-pressed"), "true");
  const a = m.el.querySelector(".m-pl-mark-a");
  assert.ok(a && m.el.querySelector(".m-pl-mark-b"));
  assert.equal(a.style.getPropertyValue("inset-inline-start"), "25.00%");
  ab.click();
  assert.equal(player.loop(), null);
  m.dispose();
  player.dispose();
});

test("Playlist: spaced repeat plays an item n× (back to the start near the end), badge 2/3", async () => {
  const q = queue(tracks());
  const player = mediaPlayer(null, { manager: false });
  const m = mount(() => h(Playlist, { queue: q, player, repeatEach: 3, motion: false }));
  await tick();
  player.seek(119.9);
  assert.equal(player.time(), 0);
  assert.match(m.el.querySelector(".is-current .m-badge").textContent, /2\/3/);
  player.seek(119.9);
  player.seek(119.9);
  assert.equal(player.time(), 119.9, "after three plays it runs on");
  m.dispose();
  player.dispose();
});

test("Playlist: a plain list with bind:items / bind:index; removal writes back, the index follows", () => {
  const list = signal(tracks()), i = signal(2);
  const m = mount(() => h(Playlist, { get items() { return list(); }, setItems: (v) => list.set(v), get index() { return i(); }, setIndex: (v) => i.set(v), undo: false, motion: false, sections: false }));
  key(rows(m.el)[0], "Delete");
  assert.deepEqual(list().map((x) => x.title), ["Öğle", "Akşam"]);
  assert.equal(i(), 1);
  key(rows(m.el)[0], "Enter");
  assert.equal(i(), 0);
  m.dispose();
});

test("Playlist: sections — Up next label and a collapsed Played disclosure", () => {
  const q = queue(tracks(), { start: 1 });
  const m = mount(() => h(Playlist, { queue: q, motion: false }));
  const played = m.el.querySelector("details.m-pl-played");
  assert.ok(played && !played.open);
  assert.match(played.querySelector("summary").textContent, /Çalınanlar/);
  assert.equal(played.querySelectorAll("[data-m-row]").length, 1);
  assert.match(m.el.querySelector(".m-pl-upnext").textContent, /Sıradakiler/);
  m.dispose();
});

test("Playlist: empty state; every part replaceable (header, row, cover, equalizer, labels, controls)", () => {
  const m = mount(() => h(Playlist, { items: [], empty: h("p", { class: "mine" }, "Boş") }));
  assert.ok(m.el.querySelector(".mine"));
  m.dispose();
  const m2 = mount(() => h(Playlist, { items: [] }));
  assert.match(m2.el.querySelector(".m-empty").textContent, /Sırada bir şey yok/);
  m2.dispose();
  const q = queue(tracks());
  const m3 = mount(() => h(Playlist, {
    queue: q, cover: false, equalizer: false, controls: ["repeat"], title: "Ders listesi", labels: { repeatOff: "Tekrar yok", count: (n) => `${n} ders` },
    row: (it, ctx) => h("span", { class: "own-row" }, it.title, ctx.current() ? " ←" : ""),
  }));
  assert.equal(m3.el.querySelector(".m-pl-title").textContent, "Ders listesi");
  assert.match(m3.el.querySelector(".m-pl-summary").textContent, /3 ders/);
  assert.equal(m3.el.querySelector(".m-pl-shuffle"), null);
  assert.equal(m3.el.querySelector(".m-pl-repeat").getAttribute("aria-label"), "Tekrar yok");
  assert.equal(m3.el.querySelectorAll(".own-row").length, 3);
  assert.equal(m3.el.querySelector(".m-pl-thumb"), null);
  m3.dispose();
  const m4 = mount(() => h(Playlist, { queue: queue(tracks()), header: false, tools: false }));
  assert.equal(m4.el.querySelector(".m-pl-head"), null);
  assert.equal(m4.el.querySelector(".m-pl-tools"), null);
  m4.dispose();
});

test("Playlist: long lists are virtualized (VirtualList: aria-setsize / posinset on the row wrappers)", async () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ src: `/media/t${i}.wav`, title: `Parça ${i + 1}`, duration: 60 }));
  const m = mount(() => h(Playlist, { queue: queue(many), virtualize: 10, sections: false, motion: false }));
  await tick();
  await new Promise((r) => setTimeout(r, 40));
  const list = m.el.querySelector(".m-vlist");
  assert.ok(list);
  const wrap = m.el.querySelector(".m-vlist-row");
  assert.ok(wrap);
  assert.equal(wrap.getAttribute("aria-setsize"), "30");
  assert.equal(wrap.querySelector("[data-m-row]").getAttribute("role"), null);
  m.dispose();
});

test("Playlist: controls that need a player / a handle stay out without one", () => {
  const m = mount(() => h(Playlist, { queue: queue(tracks()) }));
  for (const c of [".m-pl-ab", ".m-pl-sleep", ".m-pl-crossfade", ".m-pl-gapless", ".m-pl-spaced"]) assert.equal(m.el.querySelector(c), null, c);
  m.dispose();
  const player = mediaPlayer(null, { manager: false });
  const m2 = mount(() => h(Playlist, { queue: queue(tracks()), player }));
  for (const c of [".m-pl-ab", ".m-pl-sleep", ".m-pl-crossfade", ".m-pl-gapless", ".m-pl-spaced"]) assert.ok(m2.el.querySelector(c), c);
  m2.dispose();
  // crossfade set: the trigger shows the length, gapless is off while it runs (crossfade wins)
  const fade = signal(6);
  const m3 = mount(() => h(Playlist, { queue: queue(tracks()), player, get crossfade() { return fade(); }, setCrossfade: (v) => fade.set(v), gapless: true }));
  assert.match(m3.el.querySelector(".m-pl-crossfade").textContent, /6 sn/);
  assert.equal(m3.el.querySelector(".m-pl-gapless").disabled, true);
  fade.set(0);
  assert.equal(m3.el.querySelector(".m-pl-gapless").disabled, false);
  assert.equal(m3.el.querySelector(".m-pl-gapless").getAttribute("aria-pressed"), "true");
  m3.dispose();
  player.dispose();
});
