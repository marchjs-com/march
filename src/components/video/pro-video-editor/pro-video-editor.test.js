import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { studio, emptyProject, addTrack, addClip, addMedia } = await import("../../../studio/index.ts");
const { ProVideoEditor, proProject, cutAt } = await import("./index.ts");
const R = await import("../../../video/pro/remap.ts");
const { gradeOf } = await import("../../../video/pro/color/grade.ts");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const tab = (root, name) => [...root.querySelectorAll("[role=tab]")].find((b) => b.textContent.trim() === name);
const make = () => {
  let p = emptyProject({ name: "Doc", fps: 25 });
  p = addTrack(p, { id: "v1", kind: "video" });
  p = addTrack(p, { id: "a1", kind: "audio" });
  p = addMedia(p, { id: "m1", src: "a.mp4", kind: "video", duration: 20, name: "Interview" });
  p = addMedia(p, { id: "m2", src: "b.mp4", kind: "video", duration: 8, name: "Drone" });
  p = addClip(p, { id: "c1", track: "v1", source: { media: "m1" }, start: 0, in: 0, out: 4, name: "Interview" });
  p = addClip(p, { id: "c2", track: "v1", source: { media: "m2" }, start: 4, in: 2, out: 6, name: "Drone" });
  return studio(p);
};

test("ProVideoEditor: the editor with the pro panels; a four-track starting sequence; helpers", async () => {
  let api = null;
  const [el, dispose] = mount(() => h(ProVideoEditor, { effects: false, onReady: (a) => { api = a; } }));
  await tick();
  const root = el.querySelector(".m-ve");
  assert.ok(root.classList.contains("m-pve"));
  assert.deepEqual([...root.querySelectorAll(".m-ve-side [role=tab]")].map((b) => b.textContent.trim()),
    ["Media", "Text", "Inspector", "Bins", "Source", "Speed", "Color", "Trim"], "effects={false}: no Effects panel (the grade still draws)");
  assert.ok(root.querySelector(".m-mb"), "Bins open first");
  assert.deepEqual(api.studio.project().tracks.map((t) => t.name), ["V2", "V1", "A1", "A2"]);
  assert.equal(typeof api.insert, "function");
  assert.equal(proProject("x").tracks.length, 4);
  dispose();
  const s = make();
  assert.deepEqual(cutAt(s.project(), "v1", 3.8) && [cutAt(s.project(), "v1", 3.8).a.id, cutAt(s.project(), "v1", 3.8).b.id, cutAt(s.project(), "v1", 3.8).at], ["c1", "c2", 4]);
  assert.equal(cutAt(s.project(), "a1", 1), null);
});

test("ProVideoEditor: open from the bins, then insert and overwrite at the playhead as one undo step each", async () => {
  const s = make();
  let api = null;
  const [el, dispose] = mount(() => h(ProVideoEditor, { studio: s, effects: false, onReady: (a) => { api = a; } }));
  await tick();
  api.loadSource("m2", { in: 1, out: 3 });
  await tick();
  assert.equal(api.panel(), "source");
  assert.ok(el.querySelector(".m-pve-source .m-vm"), "VideoMonitor in source mode");
  s.setPlayhead(4);
  el.querySelector(".m-pve-insert").click();
  let v1 = s.project().clips.filter((c) => c.track === "v1").sort((a, b) => a.start - b.start);
  assert.deepEqual(v1.map((c) => [c.start, c.in, c.out]), [[0, 0, 4], [4, 1, 3], [6, 2, 6]], "inserted at the playhead, the rest moved on");
  assert.ok(s.project().clips.some((c) => c.track === "a1" && c.start === 4), "its sound on A1");
  await s.undo();
  assert.equal(s.project().clips.length, 2, "one undo step");
  api.overwrite({ sourceIn: 0, sourceOut: 1, programIn: 1 });
  v1 = s.project().clips.filter((c) => c.track === "v1").sort((a, b) => a.start - b.start);
  assert.deepEqual(v1.map((c) => [c.start, c.out - c.in]), [[0, 1], [1, 1], [2, 2], [4, 4]]);
  dispose();
});

test("ProVideoEditor: speed and color panels edit the selected clip; badges on the timeline; trim rolls the cut", async () => {
  const s = make();
  const [el, dispose] = mount(() => h(ProVideoEditor, { studio: s, effects: false, panel: "speed" }));
  await tick();
  assert.ok(el.querySelector(".m-ve-side .m-empty"), "nothing selected: a hint");
  s.select("c1");
  await tick();
  const chip = [...el.querySelectorAll(".m-tr-preset button")].find((b) => b.textContent === "Slow 50%");
  chip.click();
  assert.equal(s.project().clips.find((c) => c.id === "c1").speed, 0.5);
  await tick();
  assert.ok([...el.querySelectorAll(".m-pve-badge")].some((b) => b.textContent.includes("50%")), "speed badge");
  tab(el, "Color").click();
  await tick();
  const sliders = el.querySelectorAll(".m-pve-color .m-pve-prim");
  assert.ok(sliders.length >= 8, "eight primaries");
  const ref = s.project().clips.find((c) => c.id === "c1");
  s.do("updateClip", "c1", { effects: [{ id: "grade", params: { version: 1, nodes: [{ id: "in", kind: "input" }, { id: "out", kind: "output" }], edges: [{ from: "in", to: "out", port: 0 }] } }] });
  assert.ok(gradeOf(s.project().clips.find((c) => c.id === "c1")));
  el.querySelector(".m-pve-reset").click();
  assert.equal(gradeOf(s.project().clips.find((c) => c.id === "c1")), undefined, "reset removes the grade");
  assert.ok(ref);
  s.select(null);
  s.do("updateClip", "c1", { speed: 1 });
  s.setPlayhead(3.9);
  tab(el, "Trim").click();
  await tick();
  assert.ok(el.querySelector(".m-tm"), "TrimMonitor on the cut at the playhead");
  const roll = el.querySelectorAll(".m-tm-steps-roll .m-tm-step");
  roll[roll.length - 1].click();
  const c1 = s.project().clips.find((c) => c.id === "c1"), c2 = s.project().clips.find((c) => c.id === "c2");
  assert.ok(Math.abs(R.endOf(c1) - 4.2) < 1e-6 && Math.abs(c2.start - 4.2) < 1e-6, "+5 frames rolled the cut");
  dispose();
});

test("ProVideoEditor: parts off and own labels", async () => {
  const [el, dispose] = mount(() => h(ProVideoEditor, {
    studio: make(), effects: false, color: false, trim: false, source: false, motion: false,
    labels: { bins: "Library", speed: "Tempo" },
  }));
  await tick();
  const tabs = [...el.querySelectorAll(".m-ve-side [role=tab]")].map((b) => b.textContent.trim());
  assert.deepEqual(tabs.slice(-2), ["Library", "Tempo"]);
  assert.ok(!tabs.includes("Color") && !tabs.includes("Trim") && !tabs.includes("Source"));
  dispose();
});
