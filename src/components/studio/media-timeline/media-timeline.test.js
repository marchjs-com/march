import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const S = await import("../../../studio/index.ts");
const { MediaTimeline, TIMELINE_KEYS, keyMatches } = await import("./index.ts");

const project = () => {
  let p = S.emptyProject({ id: "p", fps: 30 });
  p = S.addTrack(p, { id: "v", kind: "video", name: "Video 1" });
  p = S.addTrack(p, { id: "a", kind: "audio", name: "Voice" });
  p = S.addTrack(p, { id: "t", kind: "text", name: "Titles" });
  p = S.addClip(p, { id: "c1", track: "v", start: 0, in: 0, out: 4, sourceDuration: 10, name: "Intro" });
  p = S.addClip(p, { id: "c2", track: "v", start: 4, in: 2, out: 6, sourceDuration: 10, name: "Talk" });
  p = S.addClip(p, { id: "c3", track: "a", start: 0, in: 0, out: 6, sourceDuration: 6, name: "Voice", ext: { peaks: Array.from({ length: 60 }, (_, i) => (i % 7) / 7) } });
  p = S.addClip(p, { id: "c4", track: "t", start: 1, in: 0, out: 2, text: "Hello" });
  p = S.addClip(p, { id: "far", track: "v", start: 500, in: 0, out: 2, name: "Far away" });
  p = S.addMarker(p, { id: "m1", time: 2.5, label: "Hook" });
  p = S.addMarker(p, { id: "ch", time: 0, duration: 4, kind: "chapter", label: "Opening" });
  return p;
};
const mount = (props) => {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const dispose = render(() => h(MediaTimeline, props), el);
  // the fake DOM has no scroll offsets: start at 0 as a browser does
  Object.assign(el.querySelector(".m-mtl-scroll"), { scrollLeft: 0, scrollTop: 0 });
  return [el, dispose];
};
const tick = () => new Promise((r) => setTimeout(r, 0));
const key = (el, k, more = {}) => el.dispatchEvent(Object.assign(new Event("keydown", { bubbles: true, cancelable: true }), { key: k, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...more }));
const ptr = (el, type, x, y = 10, more = {}) => el.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", button: 0, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...more }));
const clip = (el, id) => el.querySelector(`#${el.querySelector(".m-mtl").id}-c-${id}`);
// drag from x0 to x1 (px; zoom 100 → 100 px per second)
const dragOn = (target, x0, x1, y0 = 10, y1 = y0, more = {}) => { ptr(target, "pointerdown", x0, y0, more); ptr(document, "pointermove", x1, y1, more); ptr(document, "pointerup", x1, y1, more); };

test("MediaTimeline: grid of tracks, headers, clips drawn per kind, only the visible ones, ruler, markers", async () => {
  const s = S.studio(project());
  const [el, dispose] = mount({ studio: s, thumbnails: (c) => (c.id === "c2" ? ["/a.jpg", "/b.jpg"] : []) });
  await tick();
  const grid = el.querySelector(".m-mtl-grid");
  assert.equal(grid.getAttribute("role"), "grid");
  assert.equal(grid.getAttribute("tabindex"), "0");
  assert.equal(el.querySelectorAll(".m-mtl-lane[role=row]").length, 3);
  assert.deepEqual(el.querySelectorAll(".m-mtl-head").map((x) => x.querySelector(".m-mtl-track-name").textContent), ["Video 1", "Voice", "Titles"]);
  assert.equal(el.querySelectorAll(".m-mtl-head")[1].querySelectorAll(".m-mtl-toggle").length, 5, "audio tracks get record arm");
  assert.equal(el.querySelectorAll(".m-mtl-head")[0].querySelectorAll(".m-mtl-toggle").length, 4);
  // virtualized: the clip at 500 s is far outside the visible range
  assert.deepEqual(el.querySelectorAll(".m-mtl-clip").map((c) => c.getAttribute("data-id")).sort(), ["c1", "c2", "c3", "c4"]);
  const c1 = clip(el, "c1");
  assert.equal(c1.getAttribute("role"), "gridcell");
  assert.equal(c1.getAttribute("aria-label"), "Intro, 00:00:00:00 to 00:00:04:00");
  assert.equal(c1.style.getPropertyValue("--m-mtl-l"), "4");
  assert.equal(clip(el, "c2").style.getPropertyValue("--m-mtl-s"), "4");
  assert.equal(clip(el, "c3").style.getPropertyValue("--m-mtl-y"), "56px", "second row");
  assert.ok(clip(el, "c3").querySelector(".m-mtl-wave"), "audio peaks: a Waveform");
  assert.equal(clip(el, "c2").querySelectorAll(".m-mtl-film img").length, 2, "video thumbnails: Pictures");
  assert.ok(c1.querySelector(".m-mtl-sheen"), "no thumbnails: a gradient");
  assert.equal(clip(el, "c4").querySelector(".m-mtl-text").textContent, "Hello");
  assert.ok(el.querySelector(".m-mtl-lane").getAttribute("aria-owns").includes(c1.id), "a row owns its clips");
  assert.ok(el.querySelector(".m-mtl-ruler.m-time-ruler"), "TimeRuler on top");
  assert.ok(el.querySelectorAll(".m-time-ruler-tick.is-major").length > 3);
  assert.equal(el.querySelectorAll(".m-mtl-marker").length, 2);
  assert.ok(el.querySelector(".m-mtl-marker.is-chapter"));
  // scrolling far right brings the far clip in
  const sc = el.querySelector(".m-mtl-scroll");
  sc.scrollLeft = 49500; sc.dispatchEvent(new Event("scroll"));
  assert.ok(clip(el, "far"), "the far clip is drawn once in view");
  assert.equal(clip(el, "c1"), null, "and the first one left the DOM");
  dispose();
});

test("MediaTimeline: keyboard: tools, split at the playhead, delete / ripple, undo, markers, arrows, nudge; live region", async () => {
  const s = S.studio(project()), tools = [], edits = [];
  const [el, dispose] = mount({ studio: s, onToolChange: (x) => tools.push(x), onEdit: (op) => edits.push(op.op) });
  const grid = el.querySelector(".m-mtl-grid");
  key(grid, "b"); key(grid, "y"); key(grid, "v");
  assert.deepEqual(tools, ["blade", "slip", "select"]);
  assert.ok(el.querySelector(".m-mtl").classList.contains("is-tool-select"));
  s.setPlayhead(2);
  s.select(["c1"]);
  key(grid, "s");
  assert.equal(s.project().clips.filter((c) => c.track === "v").length, 4, "c1 split in two");
  assert.equal(S.clipEnd(S.clipById(s.project(), "c1")), 2);
  await tick();
  assert.equal(el.querySelector(".m-sr-only[aria-live=polite]").textContent, "Split clip at 00:00:02:00");
  key(grid, "Delete", { shiftKey: true });
  assert.equal(S.clipById(s.project(), "c2").start, 2, "ripple delete closed the gap");
  key(grid, "z", { ctrlKey: true });
  await tick(); await tick();
  assert.equal(S.clipById(s.project(), "c1") != null, true, "undo brings it back");
  key(grid, "m");
  assert.equal(s.project().markers.length, 3);
  // arrows walk the clips; Alt+arrow nudges a frame
  s.select(null);
  key(grid, "ArrowRight");
  const first = s.selection()[0];
  assert.ok(first);
  assert.equal(grid.getAttribute("aria-activedescendant"), clip(el, first).id);
  key(grid, "ArrowDown");
  assert.equal(S.clipById(s.project(), s.selection()[0]).track, "a");
  const start = S.clipById(s.project(), s.selection()[0]).start;
  key(grid, "ArrowRight", { altKey: true });
  assert.equal(Math.round(S.clipById(s.project(), s.selection()[0]).start * 30), Math.round(start * 30) + 1, "one frame later");
  key(grid, "Escape");
  assert.deepEqual(s.selection(), []);
  assert.deepEqual(edits.slice(0, 2), ["split", "remove"]);
  assert.ok(edits.includes("addMarker") && edits.includes("move"));
  assert.ok(keyMatches({ key: "Z", ctrlKey: true, metaKey: false, shiftKey: true, altKey: false }, TIMELINE_KEYS.redo));
  assert.ok(keyMatches({ key: "+", ctrlKey: false, metaKey: false, shiftKey: true, altKey: false }, TIMELINE_KEYS.zoomIn), "punctuation ignores Shift");
  dispose();
});

test("MediaTimeline: mouse: move commits once through studio.do, snaps to edges with a guide; trim, blade, fade, cross-track", async () => {
  const s = S.studio(project()), edits = [];
  const [el, dispose] = mount({ studio: s, onEdit: (op) => edits.push(op) });
  await tick();
  // drag c4 (text, starts at 1 s) by +1.47 s: its start (2.47 s) is 3 px from the marker at 2.5 s
  const c4 = clip(el, "c4");
  ptr(c4, "pointerdown", 100, 120);
  ptr(document, "pointermove", 247, 120);
  assert.equal(el.querySelector(".m-mtl-snap").textContent, "Marker", "the snap guide names its target");
  assert.equal(S.clipById(s.project(), "c4").start, 1, "the studio is untouched while dragging");
  assert.equal(c4.style.getPropertyValue("--m-mtl-s"), "2.5", "the preview shows the snapped place");
  ptr(document, "pointerup", 247, 120);
  assert.equal(S.clipById(s.project(), "c4").start, 2.5);
  assert.equal(edits.length, 1);
  assert.equal(edits[0].op, "move");
  assert.equal(el.querySelector(".m-mtl-snap"), null, "the guide leaves");
  // Ctrl held: no snapping (frame-rounded)
  dragOn(clip(el, "c4"), 250, 347, 120, 120, { ctrlKey: true });
  assert.equal(S.clipById(s.project(), "c4").start, 3.466667);
  // trim the end of c2 (8 s) to 7 s
  dragOn(clip(el, "c2").querySelector("[data-edge=end]"), 800, 700);
  assert.equal(S.clipEnd(S.clipById(s.project(), "c2")), 7);
  assert.equal(edits.at(-1).op, "trim");
  // blade tool: a click splits
  s.select(null);
  const tl = signal("blade");
  dispose();
  const [el2, dispose2] = mount({ studio: s, tool: tl, setTool: (x) => tl.set(x) });
  ptr(clip(el2, "c2"), "pointerdown", 610);
  ptr(document, "pointerup", 610);
  assert.ok(s.project().clips.some((c) => c.track === "v" && c.start === 6.1), "split at 6.1 s");
  // fade in handle on the audio clip: 0 → 1 s
  tl.set("select");
  dragOn(clip(el2, "c3").querySelector("[data-fade=in]"), 0, 100, 60, 60);
  assert.deepEqual(S.clipById(s.project(), "c3").fadeIn, { length: 1, curve: "equal-power" });
  assert.ok(clip(el2, "c3").querySelector(".m-mtl-fadeshape.is-in polygon"));
  // a video clip dragged down onto the audio row stays on its track (kinds must match)
  dragOn(clip(el2, "c1"), 50, 50 + 300, 10, 70);
  assert.equal(S.clipById(s.project(), "c1").track, "v");
  dispose2();
});

test("MediaTimeline: track header toggles, zoom (keys, bind:zoom, onZoom), transport playhead, seek, Space", async () => {
  const s = S.studio(project()), zooms = [], seeks = [];
  const z = signal(100);
  const tp = S.transport({ duration: () => s.duration() });
  const [el, dispose] = mount({ studio: s, transport: tp, zoom: z, setZoom: (v) => z.set(v), onZoom: (v) => zooms.push(v), onSeek: (t) => seeks.push(t) });
  await tick();
  const mute = el.querySelector(".m-mtl-head .m-mtl-toggle.is-muted");
  assert.equal(mute.getAttribute("aria-pressed"), "false");
  mute.dispatchEvent(new Event("click", { bubbles: true }));
  assert.equal(s.project().tracks[0].muted, true);
  assert.equal(el.querySelector(".m-mtl-head .m-mtl-toggle.is-muted").getAttribute("aria-pressed"), "true");
  el.querySelectorAll(".m-mtl-head")[1].querySelector(".m-mtl-toggle.is-armed").dispatchEvent(new Event("click", { bubbles: true }));
  assert.equal(s.project().tracks[1].armed, true);
  const grid = el.querySelector(".m-mtl-grid");
  key(grid, "+");
  assert.equal(z(), 125);
  key(grid, "-");
  assert.equal(z(), 100);
  assert.deepEqual(zooms, [125, 100]);
  assert.equal(el.querySelector(".m-mtl").style.getPropertyValue("--m-mtl-zoom"), "100");
  el.querySelector(".m-mtl-zoom-in").dispatchEvent(new Event("click", { bubbles: true }));
  assert.equal(z(), 125);
  // the playhead follows the transport (written on the overlay as a custom property)
  tp.seek(3);
  assert.equal(el.querySelector(".m-mtl-over").style.getPropertyValue("--m-mtl-ph"), "3");
  key(grid, "End");
  assert.equal(tp.time(), s.duration());
  assert.equal(seeks.at(-1), s.duration());
  key(grid, "Home");
  assert.equal(tp.time(), 0);
  key(grid, " ");
  assert.equal(tp.playing(), true, "Space plays");
  key(grid, "k");
  assert.equal(tp.playing(), false, "K stops");
  tp.dispose();
  dispose();
});

test("MediaTimeline: parts off, own labels, keymap, slots and the api", async () => {
  const s = S.studio(project());
  let api = null;
  const [el, dispose] = mount({
    studio: s, ruler: false, markers: false, playhead: false, headers: false, class: "mine",
    keymap: { split: false, toolBlade: "x" },
    labels: { timeline: "Edit", snap: "Magnet", clip: (c) => `clip ${c.id}`, announce: (k, d) => `${k}:${d}` },
    renderClip: (c) => (c.id === "c1" ? h("i", { class: "own" }, "mine") : null),
    clipBadges: (c) => (c.speed ? null : h("b", { class: "badge" }, "100%")),
    renderLane: (tk) => (tk.kind === "text" ? h("div", { class: "own-lane" }, "captions") : null),
    toolbarStart: (a) => h("span", { class: "start-slot" }, String(a.zoom())),
    toolbarEnd: h("span", { class: "end-slot" }, "end"),
    onReady: (a) => { api = a; },
  });
  await tick();
  const root = el.querySelector(".m-mtl");
  assert.ok(root.classList.contains("mine"));
  assert.equal(root.getAttribute("aria-label"), "Edit");
  assert.equal(el.querySelector(".m-mtl-ruler"), null);
  assert.equal(el.querySelector(".m-mtl-markers"), null);
  assert.equal(el.querySelector(".m-mtl-playline"), null);
  assert.equal(el.querySelector(".m-mtl-head"), null);
  assert.equal(el.querySelector(".m-mtl-magnet").getAttribute("aria-label"), "Magnet");
  assert.equal(clip(el, "c1").querySelector(".own").textContent, "mine");
  assert.equal(clip(el, "c1").getAttribute("aria-label"), "clip c1");
  assert.ok(clip(el, "c2").querySelector(".m-mtl-sheen"), "null: the default drawing");
  assert.ok(clip(el, "c2").querySelector(".m-mtl-badges .badge"));
  assert.equal(el.querySelector(".own-lane").textContent, "captions");
  assert.equal(clip(el, "c4"), null, "an own lane replaces its clips");
  assert.equal(el.querySelector(".start-slot").textContent, "100");
  assert.ok(el.querySelector(".end-slot"));
  const grid = el.querySelector(".m-mtl-grid");
  s.setPlayhead(2); s.select(["c1"]);
  key(grid, "s");
  assert.equal(s.project().clips.length, 5, "split is off");
  key(grid, "x");
  assert.equal(api.tool(), "blade");
  api.setTool("hand");
  assert.ok(root.classList.contains("is-tool-hand"));
  api.selectClips(["c2"]);
  assert.deepEqual(api.selection(), ["c2"]);
  api.seek(1.5);
  assert.equal(api.playhead(), 1.5);
  key(grid, "Delete");
  await tick();
  assert.equal(el.querySelector(".m-sr-only").textContent, "remove:1 clip");
  dispose();
});

test("MediaTimeline: api timeAt / trackAt; headers and trackHeight switch live without a rebuild", async () => {
  const s = S.studio(project());
  const headers = signal(true), rowH = signal(56);
  let api = null;
  const [el, dispose] = mount({ studio: s, headers, trackHeight: rowH, onReady: (a) => { api = a; } });
  await tick();
  const grid = el.querySelector(".m-mtl-grid");
  grid.getBoundingClientRect = () => ({ left: 100, right: 2100, top: 40, bottom: 208, width: 2000, height: 168 });
  assert.equal(api.timeAt(350), 2.5, "zoom 100: 250 px past the lanes' start");
  assert.equal(api.timeAt(50), 0, "before the start: 0");
  assert.equal(api.trackAt(40 + 60).id, "a", "second row");
  assert.equal(api.trackAt(30), null, "above the rows");
  assert.equal(api.trackAt(40 + 3 * 56 + 1), null, "below the rows");
  api.setZoom(200);
  assert.equal(api.timeAt(350), 1.25, "follows the zoom");
  el.querySelector(".m-mtl").setAttribute("dir", "rtl");
  assert.equal(api.timeAt(2100 - 250), 1.25, "rtl: from the inline end");
  el.querySelector(".m-mtl").removeAttribute("dir");
  const root = el.querySelector(".m-mtl");
  assert.equal(el.querySelectorAll(".m-mtl-head").length, 3);
  headers.set(false);
  assert.equal(el.querySelector(".m-mtl-head"), null);
  assert.ok(root.classList.contains("is-headless"));
  assert.equal(el.querySelector(".m-mtl"), root, "same timeline");
  headers.set(true);
  assert.equal(el.querySelectorAll(".m-mtl-head").length, 3);
  rowH.set(80);
  assert.equal(clip(el, "c3").style.getPropertyValue("--m-mtl-y"), "80px");
  assert.equal(api.trackAt(40 + 100).id, "a");
  dispose();
});

test("MediaTimeline: motions: own move / add motions run after edits; motion off runs none", async () => {
  const runs = [];
  const own = { move: (el, o) => { runs.push(["move", el.getAttribute("data-id"), o.dx]); }, add: (el) => { runs.push(["add", el.getAttribute("data-id")]); }, split: false, snap: false };
  const s = S.studio(project());
  const [el, dispose] = mount({ studio: s, motions: own });
  await tick();
  const grid = el.querySelector(".m-mtl-grid");
  s.select(["c4"]);
  key(grid, "ArrowRight", { altKey: true, shiftKey: true });
  assert.deepEqual(runs[0].slice(0, 2), ["move", "c4"]);
  assert.ok(Math.abs(runs[0][2] + 100 / 3) < 0.01, "FLIP from 10 frames earlier");
  s.setPlayhead(2); s.select(["c3"]);
  key(grid, "s");
  await tick();
  assert.ok(runs.some((r) => r[0] === "add"), "the new right half pops in");
  dispose();
  const runs2 = runs.length;
  const s2 = S.studio(project());
  const [el2, dispose2] = mount({ studio: s2, motions: own, motion: false });
  await tick();
  s2.select(["c4"]);
  key(el2.querySelector(".m-mtl-grid"), "ArrowRight", { altKey: true });
  await tick();
  assert.equal(runs.length, runs2, "motion off: nothing runs");
  dispose2();
});

test("MediaTimeline: markers: drag to move, double-click renames with a text field, Delete removes", async () => {
  const s = S.studio(project());
  const [el, dispose] = mount({ studio: s });
  await tick();
  const m1 = el.querySelectorAll(".m-mtl-marker").find((m) => m.textContent === "Hook");
  assert.equal(m1.getAttribute("aria-label"), "Hook, 00:00:02:15");
  dragOn(m1, 250, 380, 5, 5, { ctrlKey: true });
  assert.equal(s.project().markers.find((m) => m.id === "m1").time, 3.8);
  const moved = el.querySelectorAll(".m-mtl-marker").find((m) => m.textContent === "Hook");
  moved.dispatchEvent(new Event("dblclick", { bubbles: true }));
  await tick();
  const input = document.querySelector(".m-mtl-rename");
  assert.ok(input, "a text field opens");
  input.value = "Drop"; input.dispatchEvent(new Event("input", { bubbles: true }));
  key(input, "Enter");
  assert.equal(s.project().markers.find((m) => m.id === "m1").label, "Drop");
  key(el.querySelectorAll(".m-mtl-marker").find((m) => m.textContent === "Drop"), "Delete");
  assert.equal(s.project().markers.some((m) => m.id === "m1"), false);
  dispose();
});
