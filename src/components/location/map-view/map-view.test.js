import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal, setLocale } = await import("../../../index.ts");
const { manualClock, step } = await import("../../../motion/engine/clock.ts");
const { MapView, project, unproject, fitBounds, distance, boundsOf, mercator, unmercator, circle, clusterPoints, heatRamp } = await import("./index.ts");

setLocale("en");
manualClock(true);
const frame = (n = 2) => { for (let i = 0; i < n; i++) step(16); };
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const named = (el, name) => [...el.querySelectorAll("[aria-label]")].find((x) => x.getAttribute("aria-label") === name) ?? null;
const key = (el, k, o = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, ...o }));

const IZMIR = [27.1428, 38.4237], ISTANBUL = [28.9784, 41.0082];
const PLACES = [
  { id: "kordon", lng: 27.134, lat: 38.433, label: "Kordon gün batımı", color: "brand-orange" },
  { id: "alsancak", lng: 27.143, lat: 38.437, label: "Alsancak konser" },
  { id: "bornova", lng: 27.216, lat: 38.462, label: "Bornova koşusu" },
];

test("geo: project / unproject round trip, mercator square, fitBounds, distance, circle", () => {
  const [x, y] = project(IZMIR, 10);
  const back = unproject([x, y], 10);
  assert.ok(Math.abs(back[0] - IZMIR[0]) < 1e-9 && Math.abs(back[1] - IZMIR[1]) < 1e-9);
  assert.deepEqual(mercator([0, 0]), [0.5, 0.5]);
  assert.ok(Math.abs(unmercator(0.5, 0.5)[1]) < 1e-9);
  const km = distance(IZMIR, { lng: ISTANBUL[0], lat: ISTANBUL[1] }) / 1000;
  assert.ok(km > 320 && km < 340, `İzmir–İstanbul ${km} km`);
  const b = boundsOf([IZMIR, ISTANBUL]);
  assert.deepEqual(b, [[27.1428, 38.4237], [28.9784, 41.0082]]);
  const f = fitBounds(b, { width: 600, height: 400 }, { padding: 20 });
  assert.ok(f.zoom > 5 && f.zoom < 8, `zoom ${f.zoom}`);
  assert.ok(f.center[0] > 27.1 && f.center[0] < 29);
  const ring = circle(IZMIR, 1000, 16);
  assert.equal(ring.length, 17);
  assert.ok(Math.abs(distance(IZMIR, ring[3]) - 1000) < 1);
});

test("clusterPoints groups near points per zoom; heatRamp has 256 colours", () => {
  const pts = PLACES.map((p) => { const [x, y] = mercator([p.lng, p.lat]); return { id: p.id, x, y }; });
  assert.equal(clusterPoints(pts, 6, 50).length, 1);
  assert.equal(clusterPoints(pts, 17, 50).length, 3);
  const r = heatRamp([[0, 0, 255], [255, 0, 0]]);
  assert.equal(r.length, 1024);
  assert.deepEqual([...r.slice(0, 3)], [0, 0, 255]);
  assert.deepEqual([...r.slice(1020, 1023)], [255, 0, 0]);
});

test("MapView: an application with a name and a hint; markers are named buttons with one tab stop", async () => {
  const [el, dispose] = mount(() => h(MapView, { center: IZMIR, zoom: 14, markers: PLACES, label: "Etkinlik haritası", motion: false }));
  frame();
  const map = el.querySelector(".m-map");
  assert.equal(map.getAttribute("role"), "application");
  assert.equal(map.getAttribute("aria-label"), "Etkinlik haritası");
  assert.equal(map.getAttribute("aria-roledescription"), "map");
  assert.match(document.getElementById(map.getAttribute("aria-describedby")).textContent, /Arrow keys move the map/);
  const btns = [...el.querySelectorAll(".m-map-marker")];
  assert.equal(btns.length, 3);
  assert.deepEqual(btns.map((b) => b.getAttribute("aria-label")).sort(), PLACES.map((p) => p.label).sort());
  assert.equal(btns.filter((b) => b.getAttribute("tabindex") === "0").length, 1);
  assert.ok(map.classList.contains("is-plain"), "no tiles: the neutral grid");
  // the zoom buttons are IconButtons with names
  assert.ok(named(el.querySelector(".m-map-controls"), "Zoom in"));
  assert.ok(named(el.querySelector(".m-map-controls"), "Zoom out"));
  dispose();
});

test("MapView: keys pan and zoom; bind:center / bind:zoom follow; Home returns", async () => {
  const center = signal(IZMIR), zoom = signal(12);
  const [el, dispose] = mount(() => h(MapView, { center, setCenter: (c) => center.set(c), zoom, setZoom: (z) => zoom.set(z), motion: false }));
  frame();
  const map = el.querySelector(".m-map");
  key(map, "ArrowRight");
  frame();
  assert.ok(center()[0] > IZMIR[0], "→ moves east");
  assert.ok(Math.abs(center()[1] - IZMIR[1]) < 1e-6);
  key(map, "+");
  frame();
  assert.equal(zoom(), 13);
  key(map, "-"); key(map, "-");
  frame();
  assert.equal(zoom(), 11);
  key(map, "Home");
  frame();
  assert.equal(zoom(), 12);
  assert.ok(Math.abs(center()[0] - IZMIR[0]) < 1e-6);
  // a new value from outside moves the map (jumps: motion off)
  center.set(ISTANBUL);
  frame();
  assert.equal(zoom(), 12, "a centre from outside keeps the zoom");
  dispose();
});

test("MapView: a marker press selects it (onMarkerSelect, aria-pressed, bind:selected); arrows rove between markers", async () => {
  const picked = [];
  const selected = signal(null);
  const [el, dispose] = mount(() => h(MapView, { center: IZMIR, zoom: 12, markers: PLACES, motion: false, selected, setSelected: (v) => selected.set(v), onMarkerSelect: (m) => picked.push(m.id) }));
  frame();
  const btn = [...el.querySelectorAll(".m-map-marker")].find((b) => b.getAttribute("aria-label") === "Bornova koşusu");
  btn.click();
  assert.deepEqual(picked, ["bornova"]);
  assert.equal(selected(), "bornova");
  assert.equal(btn.getAttribute("aria-pressed"), "true");
  assert.ok(btn.classList.contains("is-selected"));
  // roving: from the westmost marker → moves east
  const first = el.querySelector('.m-map-marker[tabindex="0"]');
  first.focus();
  key(first, "End");
  assert.equal(document.activeElement.getAttribute("aria-label"), "Bornova koşusu");
  key(document.activeElement, "Escape");
  assert.ok(document.activeElement.classList.contains("m-map"));
  dispose();
});

test("MapView: cluster joins close markers at a low zoom; a press zooms in; own cluster name", async () => {
  const zoom = signal(6);
  const [el, dispose] = mount(() => h(MapView, { center: IZMIR, zoom, setZoom: (z) => zoom.set(z), markers: PLACES, cluster: true, motion: false, labels: { cluster: (n) => `${n} etkinlik` } }));
  frame();
  const bubble = el.querySelector(".m-map-cluster");
  assert.ok(bubble);
  assert.equal(bubble.getAttribute("aria-label"), "3 etkinlik");
  assert.equal(bubble.textContent, "3");
  bubble.click();
  frame();
  assert.ok(zoom() > 6, `zoomed in to ${zoom()}`);
  zoom.set(16);
  frame();
  assert.equal(el.querySelectorAll(".m-map-marker").length, 3);
  dispose();
});

test("MapView: api (flyTo jumps without motion, project / unproject), own labels, locate hook", async () => {
  let api;
  const located = [];
  const [el, dispose] = mount(() => h(MapView, { center: IZMIR, zoom: 10, motion: false, controls: ["zoom", "locate", "home"],
    labels: { zoomIn: "Yaklaş", locate: "Neredeyim?" }, locate: async () => { located.push(1); return { lng: 27.2, lat: 38.45, accuracy: 30 }; }, api: (a) => { api = a; } }));
  await tick();
  frame();
  assert.ok(api);
  await api.flyTo(ISTANBUL, 11);
  const v = api.view();
  assert.ok(Math.abs(v.center[0] - ISTANBUL[0]) < 1e-6 && v.zoom === 11);
  const px = api.project(ISTANBUL);
  const back = api.unproject(px);
  assert.ok(Math.abs(back[0] - ISTANBUL[0]) < 1e-6 && Math.abs(back[1] - ISTANBUL[1]) < 1e-6);
  assert.ok(el.querySelector('[aria-label="Yaklaş"]'));
  assert.ok(named(el, "Back to the start"));
  el.querySelector('[aria-label="Neredeyim?"]').click();
  await tick(); await tick();
  frame();
  assert.equal(located.length, 1);
  assert.ok(Math.abs(api.view().center[0] - 27.2) < 1e-6, "flies to the position");
  assert.ok(el.querySelector(".m-map-me-dot"), "my position is drawn");
  dispose();
});

test("MapView: draw a polygon with the keyboard (Space adds at the centre, Backspace removes, Enter finishes); Escape cancels", async () => {
  const drawn = [];
  const center = signal(IZMIR);
  const [el, dispose] = mount(() => h(MapView, { center, zoom: 12, motion: false, draw: "polygon", onDraw: (f) => drawn.push(f) }));
  frame();
  const map = el.querySelector(".m-map");
  assert.ok(map.classList.contains("is-drawing"));
  assert.ok(el.querySelector(".m-map-drawhint"));
  const at = (dx) => { key(map, "ArrowRight"); frame(); if (dx) key(map, "ArrowUp"); frame(); };
  key(map, " "); at(); key(map, " "); at(1); key(map, " "); key(map, " ");
  frame();
  assert.equal(el.querySelectorAll(".m-map-vertex").length, 4);
  key(map, "Backspace");
  frame();
  assert.equal(el.querySelectorAll(".m-map-vertex").length, 3);
  key(map, "Enter");
  assert.equal(drawn.length, 1);
  assert.equal(drawn[0].geometry.type, "Polygon");
  assert.equal(drawn[0].geometry.coordinates[0].length, 4, "closed ring");
  key(map, " ");
  frame();
  assert.equal(el.querySelectorAll(".m-map-vertex").length, 1);
  key(map, "Escape");
  frame();
  assert.equal(el.querySelectorAll(".m-map-vertex").length, 0);
  dispose();
});

test("MapView: routes and shapes are drawn as paths; motion false leaves no draw-in dashes; tiles from a template", async () => {
  const [el, dispose] = mount(() => h(MapView, { center: IZMIR, zoom: 12, motion: false, tiles: "https://{s}.tiles.test/{z}/{x}/{y}.png", attribution: "© Test",
    routes: [{ id: "r", path: [IZMIR, [27.2, 38.46]], color: "brand-blue", dash: true, moving: true }],
    shapes: [{ type: "circle", center: IZMIR, radius: 500 }, { type: "polygon", path: [[27.1, 38.4], [27.2, 38.4], [27.15, 38.45]], fill: false }] }));
  frame();
  const line = el.querySelector(".m-map-route-line");
  assert.ok(line.getAttribute("d").startsWith("M"));
  assert.equal(line.getAttribute("pathLength"), null);
  assert.ok(line.getAttribute("stroke-dasharray"), "dashed");
  assert.equal(el.querySelector(".m-map-route").getAttribute("data-m-color"), "brand-blue");
  assert.ok(el.querySelector(".m-map-route-dot"));
  assert.equal(el.querySelectorAll(".m-map-shape").length, 2);
  assert.ok(el.querySelector(".m-map-shape.is-hollow"));
  const img = el.querySelector("img.m-map-tile");
  assert.ok(img, "image tiles");
  assert.match(img.getAttribute("src"), /^https:\/\/[abc]\.tiles\.test\/12\/\d+\/\d+\.png$/);
  assert.equal(el.querySelector(".m-map-attr").textContent, "© Test");
  assert.ok(el.querySelector(".m-map").classList.contains("has-tiles"));
  dispose();
});
