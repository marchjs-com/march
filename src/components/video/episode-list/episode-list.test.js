import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { EpisodeList } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k) => el.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true }));
const seasons = [
  { id: "s1", title: "Season 1", items: [
    { id: "e1", title: "Pilot", duration: 2700, description: "It begins.", image: "/e1.jpg" },
    { id: "e2", title: "The Road", duration: 2520, description: "On the move." },
    { id: "e3", title: "Locked", duration: 2400, locked: true },
  ] },
  { id: "s2", title: "Season 2", items: [{ id: "f1", title: "Return", number: 1, duration: 2880 }] },
];

test("EpisodeList: rows with number, title, run time, synopsis; now playing, watched line and tick", () => {
  const m = mount(() => h(EpisodeList, { seasons, current: "e2", progress: (e) => (e.id === "e1" ? 0.4 : 0), completed: (e) => e.id === "e2" && false, motion: false }));
  const list = m.el.querySelector('[role="listbox"]');
  assert.match(list.getAttribute("aria-label"), /Episodes, Season 1/);
  const rows = m.el.querySelectorAll('[role="option"]');
  assert.equal(rows.length, 3);
  assert.match(rows[0].textContent, /1\. .*Pilot/);
  assert.match(rows[0].textContent, /45 min/);
  assert.match(rows[0].textContent, /It begins\./);
  assert.ok(rows[0].querySelector(".m-epl-thumb img, .m-epl-thumb picture"), "a thumbnail");
  assert.ok(rows[0].querySelector(".m-epl-watched"), "a watched line");
  assert.equal(rows[1].getAttribute("aria-selected"), "true");
  assert.match(rows[1].textContent, /Now playing/);
  assert.ok(rows[1].querySelector(".m-epl-eq"), "the equalizer");
  assert.equal(rows[2].getAttribute("aria-disabled"), "true");
  assert.equal(rows[1].getAttribute("tabindex"), "0", "the playing row is the tab stop");
  m.dispose();
});

test("EpisodeList: keys move among rows, Enter picks, a locked row is not picked; seasons switch", () => {
  const picked = [], changed = [], season = signal("s1");
  const m = mount(() => h(EpisodeList, { seasons, season, onSeasonChange: (id) => changed.push(id), onPick: (e) => picked.push(e.id) }));
  const rows = () => [...m.el.querySelectorAll('[role="option"]')];
  rows()[0].focus();
  key(rows()[0], "ArrowDown");
  assert.equal(document.activeElement, rows()[1]);
  key(rows()[1], "Enter");
  key(rows()[1], "End");
  key(rows()[2], " ");
  rows()[0].click();
  assert.deepEqual(picked, ["e2", "e1"]);
  // the picker: two seasons → a segmented row
  const s2 = [...m.el.querySelectorAll('.m-epl-seasons [role="radio"]')].find((b) => b.textContent === "Season 2");
  s2.click();
  assert.equal(season(), "s2");
  assert.deepEqual(changed, ["s2"]);
  assert.equal(rows().length, 1);
  assert.match(rows()[0].textContent, /Return/);
  m.dispose();
});

test("EpisodeList: lessons mode, compact layout, parts off and own labels", () => {
  const items = seasons[0].items;
  const m = mount(() => h(EpisodeList, { items, mode: "lessons", current: "e1", completed: (e) => e.id === "e2", class: "mine", motion: false,
    labels: { list: "Course", nowPlaying: "Watching", completed: "Done", episode: (n) => `Lesson ${n}` } }));
  const root = m.el.querySelector(".m-epl");
  assert.ok(root.classList.contains("mine") && root.classList.contains("m-epl-lessons"));
  assert.equal(m.el.querySelector(".m-epl-seasons"), null, "no picker for a flat list");
  assert.equal(m.el.querySelector('[role="listbox"]').getAttribute("aria-label"), "Course");
  const rows = m.el.querySelectorAll('[role="option"]');
  assert.match(rows[0].textContent, /Lesson 1: Pilot/);
  assert.match(rows[0].textContent, /Watching/);
  assert.match(rows[0].textContent, /45:00/, "lessons show m:ss");
  assert.ok(rows[1].querySelector(".m-epl-circle .m-epl-done"), "a done lesson's circle is a tick");
  assert.match(rows[1].textContent, /Done/);
  assert.equal(m.el.querySelector(".m-epl-thumb"), null);
  m.dispose();
  const m2 = mount(() => h(EpisodeList, { seasons, current: "e1", thumbnails: false, synopsis: false, duration: false, picker: false, nowPlaying: false, motion: false }));
  assert.equal(m2.el.querySelector(".m-epl-thumb"), null);
  assert.equal(m2.el.querySelector(".m-epl-synopsis"), null);
  assert.equal(m2.el.querySelector(".m-epl-time"), null);
  assert.equal(m2.el.querySelector(".m-epl-seasons"), null);
  assert.equal(m2.el.querySelector(".m-epl-now"), null);
  m2.dispose();
});

test("EpisodeList: many seasons get a combobox", () => {
  const many = Array.from({ length: 8 }, (_, i) => ({ id: i, title: `Season ${i + 1}`, items: [{ id: `x${i}`, title: `Ep ${i}` }] }));
  const m = mount(() => h(EpisodeList, { seasons: many, motion: false }));
  assert.ok(m.el.querySelector('.m-epl-seasons [role="combobox"]'));
  m.dispose();
});
