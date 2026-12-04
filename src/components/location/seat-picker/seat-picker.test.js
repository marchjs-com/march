import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal, setLocale } = await import("../../../index.ts");
const { SeatPicker, seatRow, seatRows, seatTable, planSeats, planBounds } = await import("./index.ts");

setLocale("en");
const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true, ...init }); el.dispatchEvent(e); return e; };
const key = (el, k) => fire(el, "keydown", { key: k });
const seat = (el, id) => el.querySelector(`.m-seat[data-id="${id}"]`);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

const hall = () => ({
  categories: [{ id: "vip", name: "VIP", price: 900, color: "brand-orange" }, { id: "std", name: "Salon", price: 450, color: "brand-blue" }],
  shapes: [{ kind: "stage", x: 200, y: 20, w: 240, h: 40, label: "Sahne", shape: "arc" }],
  sections: [
    { id: "front", name: "Ön", category: "vip", rows: [seatRow({ label: "A", count: 6, x: 200, y: 90, gaps: [3] }), seatRow({ label: "B", count: 6, x: 200, y: 124, accessible: [1], companion: [2] })] },
    { id: "back", name: "Arka", category: "std", rows: seatRows({ labels: "CD", count: 8, x: 200, y: 190, curve: 400 }) },
  ],
});

test("helpers: rows with aisle gaps, arcs, missing seats, tables around a top", () => {
  const a = seatRow({ label: "A", count: 6, x: 0, y: 0, spacing: 10, gaps: [3] });
  assert.deepEqual(a.seats.map((s) => s.slot), [0, 1, 2, 4, 5, 6], "the aisle after seat 3 is one empty slot");
  assert.equal(a.seats[0].id, "A-1");
  assert.equal(a.seats[0].x, -30);
  const bent = seatRow({ label: "B", count: 5, x: 0, y: 100, curve: 200 });
  assert.equal(bent.seats[2].y, 100, "the middle of an arc is on the baseline");
  assert.ok(bent.seats[0].y < 100 && bent.seats[4].y < 100, "the ends bend toward the stage");
  const sk = seatRow({ label: "C", count: 5, x: 0, y: 0, skip: [2], status: { 3: "taken" } });
  assert.deepEqual(sk.seats.map((s) => s.label), ["1", "3", "4", "5"]);
  assert.equal(sk.seats[1].status, "taken");
  const rows = seatRows({ labels: "XYZ", count: (i) => 4 + i, x: 0, y: 0, rowGap: 30 });
  assert.deepEqual(rows.map((r) => r.seats.length), [4, 5, 6]);
  assert.equal(rows[2].seats[0].y, 60);
  const t = seatTable({ id: "t1", label: "1", x: 0, y: 0, chairs: 6 });
  assert.equal(t.seats.length, 6);
  assert.equal(t.seats[0].id, "t1-1");
  const rect = seatTable({ id: "t2", label: "2", x: 0, y: 0, chairs: 5, shape: "rect" });
  assert.equal(rect.seats.length, 5);
  const plan = { categories: [], sections: [{ id: "s", name: "S", rows: [a], tables: [t] }] };
  assert.equal(planSeats(plan).length, 12);
  assert.ok(planBounds(plan).w > 60);
});

test("SeatPicker: a listbox of seats in row groups; names, prices, kinds and states", () => {
  const [el, dispose] = mount(() => h(SeatPicker, { plan: hall(), status: { "A-2": "taken", "D-1": "held" }, motion: false, announce: false }));
  const svg = el.querySelector("svg.m-seatpicker-plan");
  assert.equal(svg.getAttribute("role"), "listbox");
  assert.equal(svg.getAttribute("aria-multiselectable"), "true");
  assert.equal(el.querySelectorAll(".m-seat[role=option]").length, 28);
  assert.equal(el.querySelectorAll("g.m-seat-row[role=group]").length, 4);
  assert.equal(el.querySelector("g.m-seat-row").getAttribute("aria-label"), "Ön, Row A");
  assert.equal(seat(el, "A-1").getAttribute("aria-label"), "Row A, seat 1, VIP, ₺900");
  assert.equal(seat(el, "A-2").getAttribute("aria-disabled"), "true");
  assert.match(seat(el, "A-2").getAttribute("aria-label"), /taken$/);
  assert.ok(seat(el, "D-1").classList.contains("is-held"));
  assert.ok(seat(el, "B-1").classList.contains("is-accessible"));
  assert.match(seat(el, "B-1").getAttribute("aria-label"), /wheelchair place/);
  assert.ok(seat(el, "B-2").classList.contains("is-companion"));
  assert.equal(el.querySelectorAll(".m-seat-shape-stage").length, 1);
  assert.equal(seat(el, "A-1").getAttribute("tabindex"), "0", "one Tab stop: the first free seat");
  // legend: the categories with prices, then the states found in the plan
  const legend = [...el.querySelectorAll(".m-seatpicker-legenditem")].map((li) => li.textContent);
  assert.deepEqual(legend.slice(0, 2), ["VIP₺900", "Salon₺450"]);
  assert.ok(legend.includes("taken") && legend.includes("on hold") && legend.includes("wheelchair place"));
  dispose();
});

test("SeatPicker: click picks (bind:value), max refuses with a note, taken seats are refused, the summary totals", () => {
  const v = signal([]);
  const said = [], rejected = [];
  const [el, dispose] = mount(() => h(SeatPicker, { plan: hall(), "bind:value": v, max: 2, status: { "A-2": "taken" }, motion: false, announce: (s) => said.push(s), onReject: (i, why) => rejected.push(`${i.seat.id}:${why}`) }));
  seat(el, "A-1").dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual(v(), ["A-1"]);
  assert.ok(seat(el, "A-1").classList.contains("is-selected"));
  assert.equal(seat(el, "A-1").getAttribute("aria-selected"), "true");
  assert.equal(said.at(-1), "Row A, seat 1, ₺900, selected");
  seat(el, "A-2").dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual(v(), ["A-1"], "a taken seat cannot be picked");
  seat(el, "C-1").dispatchEvent(new Event("click", { bubbles: true }));
  seat(el, "C-2").dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual(v(), ["A-1", "C-1"], "max 2");
  assert.deepEqual(rejected, ["A-2:unavailable", "C-2:max"]);
  assert.equal(el.querySelector(".m-seatpicker-note").textContent, "You can pick up to 2 seats");
  assert.equal(el.querySelector(".m-seatpicker-count").textContent, "2 seats");
  assert.equal(el.querySelector(".m-seatpicker-totalvalue").textContent, "₺1,350");
  assert.equal(el.querySelectorAll(".m-seatpicker-chip").length, 2);
  // a value set from outside paints the seats
  v.set(["D-3"]);
  assert.ok(seat(el, "D-3").classList.contains("is-selected"));
  assert.ok(!seat(el, "A-1").classList.contains("is-selected"));
  seat(el, "D-3").dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual(v(), [], "a second press frees the seat");
  dispose();
});

test("SeatPicker: max 1 replaces the pick; tables book single chairs or the whole table", () => {
  const v = signal([]);
  const plan = { categories: [{ id: "r", name: "Restoran", price: 300 }], sections: [{ id: "s", name: "Salon", category: "r", tables: [seatTable({ id: "t1", label: "1", x: 100, y: 100, chairs: 4 }), seatTable({ id: "t2", label: "2", x: 260, y: 100, chairs: 4, whole: true, status: { 2: "taken" } })] }] };
  const [el, dispose] = mount(() => h(SeatPicker, { plan, "bind:value": v, motion: false, announce: false }));
  seat(el, "t1-1").dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual(v(), ["t1-1"]);
  seat(el, "t2-1").dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual(v(), ["t1-1", "t2-1", "t2-3", "t2-4"], "a whole table takes every free chair");
  el.querySelectorAll(".m-seat-tabletop")[0].dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual(v().sort(), ["t2-1", "t2-3", "t2-4"], "a press on a table top with a picked chair frees the table");
  dispose();
  const one = signal([]);
  const [el2, d2] = mount(() => h(SeatPicker, { plan: hall(), "bind:value": one, max: 1, motion: false, announce: false }));
  assert.equal(el2.querySelector("svg").getAttribute("aria-multiselectable"), "false");
  seat(el2, "A-1").dispatchEvent(new Event("click", { bubbles: true }));
  seat(el2, "C-4").dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual(one(), ["C-4"]);
  d2();
});

test("SeatPicker: keyboard moves to the nearest seat, Home / End, Page Down to the next section, Enter picks", () => {
  const v = signal([]);
  const [el, dispose] = mount(() => h(SeatPicker, { plan: hall(), "bind:value": v, motion: false, announce: false, tooltip: false }));
  const svg = el.querySelector("svg");
  const focused = () => el.querySelector('.m-seat[tabindex="0"]').getAttribute("data-id");
  assert.equal(focused(), "A-1");
  key(seat(el, "A-1"), "ArrowRight"); assert.equal(focused(), "A-2");
  key(seat(el, "A-2"), "ArrowRight"); assert.equal(focused(), "A-3");
  key(seat(el, "A-3"), "ArrowRight"); assert.equal(focused(), "A-4", "across the aisle");
  key(seat(el, "A-4"), "End"); assert.equal(focused(), "A-6");
  key(seat(el, "A-6"), "Home"); assert.equal(focused(), "A-1");
  key(seat(el, "A-1"), "ArrowDown"); assert.equal(focused(), "B-1");
  key(seat(el, "B-1"), "ArrowUp"); assert.equal(focused(), "A-1");
  key(seat(el, "A-1"), "PageDown"); assert.equal(focused(), "C-1");
  key(seat(el, "C-1"), "Enter");
  assert.deepEqual(v(), ["C-1"]);
  key(seat(el, "C-1"), " ");
  assert.deepEqual(v(), []);
  assert.equal(document.activeElement, seat(el, "C-1"));
  void svg;
  dispose();
});

test("SeatPicker: live status — a picked seat taken by someone else is dropped, flagged and announced", () => {
  const v = signal(["C-2", "C-3"]);
  const live = signal({});
  const said = [];
  const [el, dispose] = mount(() => h(SeatPicker, { plan: hall(), "bind:value": v, status: live, motion: false, announce: (s) => said.push(s) }));
  live.set({ "C-3": "taken", "D-5": "held" });
  assert.deepEqual(v(), ["C-2"]);
  assert.ok(seat(el, "C-3").classList.contains("is-taken"));
  assert.ok(seat(el, "D-5").classList.contains("is-held"));
  assert.equal(said.at(-1), "Row C, seat 3 was just taken");
  assert.equal(el.querySelector(".m-seatpicker-note").textContent, "Row C, seat 3 was just taken");
  assert.equal(el.querySelectorAll(".m-seat-flash").length, 0, "motion: false — no flash");
  live.set({});
  assert.ok(seat(el, "C-3").classList.contains("is-available"));
  dispose();
});

test("SeatPicker: gap rule warns or blocks; minTogether hints at seats picked apart", () => {
  const v = signal([]);
  const [el, dispose] = mount(() => h(SeatPicker, { plan: hall(), "bind:value": v, status: { "C-1": "taken" }, gapRule: "block", motion: false, announce: false }));
  seat(el, "C-3").dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual(v(), [], "C-2 would stay alone between C-1 (taken) and C-3");
  assert.equal(el.querySelector(".m-seatpicker-note").textContent, "Please do not leave a single empty seat");
  seat(el, "C-2").dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual(v(), ["C-2"]);
  dispose();
  const w = signal([]);
  const [el2, d2] = mount(() => h(SeatPicker, { plan: hall(), "bind:value": w, status: { "C-1": "taken" }, gapRule: "warn", minTogether: 2, motion: false, announce: false }));
  seat(el2, "C-3").dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual(w(), ["C-3"], "warn lets it through");
  assert.equal(el2.querySelector(".m-seatpicker-note").textContent, "Please do not leave a single empty seat");
  seat(el2, "D-6").dispatchEvent(new Event("click", { bubbles: true }));
  assert.equal(el2.querySelector(".m-seatpicker-note").textContent, "Pick 2 seats side by side");
  seat(el2, "D-6").dispatchEvent(new Event("click", { bubbles: true }));
  seat(el2, "C-4").dispatchEvent(new Event("click", { bubbles: true }));
  assert.equal(el2.querySelector(".m-seatpicker-note").textContent, "", "C-3 and C-4 sit together");
  d2();
});

test("SeatPicker: texts, parts and price format are yours; disabled stops picking; isDisabled blocks seats", () => {
  const v = signal([]);
  const [el, dispose] = mount(() => h(SeatPicker, {
    plan: hall(), "bind:value": v, currency: "EUR", locale: "de-DE", legend: ["states"], controls: ["fit"], minimap: false, summary: false,
    isDisabled: (s) => s.id === "A-5", color: "brand-green", motion: false, announce: false, label: "Konzertsaal",
    labels: { row: (l) => `Reihe ${l}`, seat: (i) => `${i.row}/${i.seat.label}`, fit: "Alles", states: { selected: "gewählt" } },
  }));
  assert.equal(el.querySelector("svg").getAttribute("aria-label"), "Konzertsaal");
  assert.equal(seat(el, "A-1").getAttribute("aria-label").replace(/\s/g, " "), "A/1, VIP, 900 €");
  assert.equal(el.querySelector(".m-seatpicker").getAttribute("data-m-color"), "brand-green");
  assert.equal(el.querySelector(".m-seatpicker-zoomin"), null);
  assert.equal(el.querySelector(".m-seatpicker-fit").getAttribute("aria-label"), "Alles");
  assert.equal(el.querySelector(".m-seatpicker-minimap"), null);
  assert.equal(el.querySelector(".m-seatpicker-summary"), null);
  assert.equal(el.querySelector(".m-seatpicker-legenditem.is-category"), null);
  assert.equal(el.querySelector(".m-seatpicker-legenditem.is-selected").textContent, "gewählt");
  assert.ok(seat(el, "A-5").classList.contains("is-blocked"));
  seat(el, "A-5").dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual(v(), []);
  dispose();
  const [el2, d2] = mount(() => h(SeatPicker, { plan: hall(), "bind:value": v, disabled: true, motion: false, announce: false, rowLabels: false, summary: (s) => h("b", { class: "own" }, `${s.count}/${s.total}`) }));
  seat(el2, "A-1").dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual(v(), []);
  assert.equal(el2.querySelector(".m-seat-rowname"), null);
  assert.equal(el2.querySelector(".own").textContent, "0/0");
  d2();
});

test("SeatPicker: zoom buttons and section press change the view box; a large plan renders and picks", async () => {
  const [el, dispose] = mount(() => h(SeatPicker, { plan: hall(), motion: false, announce: false }));
  const svg = el.querySelector("svg.m-seatpicker-plan");
  const before = svg.getAttribute("viewBox");
  el.querySelector(".m-seatpicker-zoomin").click();
  const zoomed = svg.getAttribute("viewBox");
  assert.notEqual(zoomed, before);
  assert.ok(Number(zoomed.split(" ")[2]) < Number(before.split(" ")[2]));
  assert.ok(svg.classList.contains("is-zoomed"));
  el.querySelector(".m-seatpicker-fit").click();
  assert.equal(svg.getAttribute("viewBox"), before);
  el.querySelector('.m-seat-zone[data-section="1"] .m-seat-zonebg').dispatchEvent(new Event("click", { bubbles: true }));
  assert.notEqual(svg.getAttribute("viewBox"), before, "a press on a section zooms to it");
  dispose();
  // 60 rows × 50 seats: drawn once, one listener on the SVG
  const big = { categories: [{ id: "a", name: "A", price: 100 }], sections: [{ id: "s", name: "S", category: "a", rows: seatRows({ labels: Array.from({ length: 60 }, (_, i) => `R${i + 1}`), count: 50, x: 1000, y: 100 }) }] };
  const v = signal([]);
  const t0 = performance.now();
  const [el2, d2] = mount(() => h(SeatPicker, { plan: big, "bind:value": v, announce: false }));
  assert.equal(el2.querySelectorAll(".m-seat[data-id]").length, 3000);
  seat(el2, "R30-25").dispatchEvent(new Event("click", { bubbles: true }));
  assert.deepEqual(v(), ["R30-25"]);
  assert.ok(performance.now() - t0 < 5000);
  await tick();
  d2();
});
