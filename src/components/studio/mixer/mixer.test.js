import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { Mixer } = await import("./index.ts");
const S = await import("../../../studio/index.ts");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const key = (el, k, more = {}) => el.dispatchEvent(Object.assign(new Event("keydown", { bubbles: true, cancelable: true }), { key: k, ...more }));
const make = () => {
  let p = S.emptyProject({ id: "p" });
  p = S.addTrack(p, { id: "a", kind: "audio", name: "Drums", color: "cat-1" });
  p = S.addTrack(p, { id: "t", kind: "text", name: "Titles" });
  p = S.addTrack(p, { id: "b", kind: "audio", name: "Bass", color: "cat-5" });
  p = { ...p, buses: [{ id: "r", name: "Reverb" }] };
  return S.studio(p);
};

test("Mixer: a strip per sound track in order, bus strips, the master; region named", () => {
  const s = make();
  const [el, dispose] = mount(() => h(Mixer, { studio: s }));
  const root = el.querySelector(".m-mixer");
  assert.equal(root.getAttribute("role"), "region");
  assert.equal(root.getAttribute("aria-label"), "Mixer");
  const names = [...root.querySelectorAll(".m-mixer-tracks .m-mixer-strip")].map((x) => x.getAttribute("aria-label"));
  assert.deepEqual(names, ["Drums", "Bass"], "the text track has no strip");
  assert.equal(root.querySelector(".m-mixer-buses .m-mixer-strip").getAttribute("aria-label"), "Reverb");
  assert.ok(root.querySelector(".m-mixer-master .m-mixer-strip.is-master .is-limiter"));
  // track order and new tracks follow the project; a strip stays while its track changes
  const drums = root.querySelector(".m-mixer-tracks .m-mixer-strip");
  s.do("updateTrack", "a", { volume: 0.5 });
  assert.equal(root.querySelector(".m-mixer-tracks .m-mixer-strip"), drums, "not rebuilt");
  s.do("moveTrack", "b", 0);
  assert.deepEqual([...root.querySelectorAll(".m-mixer-tracks .m-mixer-strip")].map((x) => x.getAttribute("aria-label")), ["Bass", "Drums"]);
  dispose();
});

test("Mixer: changes go through the studio; sends to the bus; one undo step per fader release", async () => {
  const s = make();
  const [el, dispose] = mount(() => h(Mixer, { studio: s }));
  const strip = el.querySelector(".m-mixer-tracks .m-mixer-strip");
  const fader = strip.querySelector(".m-mixer-strip-fader input");
  for (const v of [-3, -6, -9]) { fader.value = String(v); fader.dispatchEvent(new Event("input", { bubbles: true })); }
  fader.dispatchEvent(new Event("change", { bubbles: true }));
  assert.equal(s.history.past().length, 1);
  assert.ok(s.project().tracks[0].volume < 0.4);
  key(strip.querySelector(".m-mixer-strip-send [role=slider]"), "End");
  assert.deepEqual(s.project().tracks[0].sends, [{ bus: "r", level: 1 }]);
  el.querySelector(".m-mixer-buses .is-mute").click();
  assert.equal(s.project().buses[0].muted, true);
  await s.undo();
  assert.equal(s.project().buses[0].muted, undefined);
  dispose();
});

test("Mixer: Ctrl+arrows jump to the same control of the next strip", () => {
  const s = make();
  const [el, dispose] = mount(() => h(Mixer, { studio: s }));
  const faders = [...el.querySelectorAll(".m-mixer-strip-fader input")];
  faders[0].focus();
  key(faders[0], "ArrowRight", { ctrlKey: true });
  assert.equal(document.activeElement, faders[1]);
  assert.equal(s.history.past().length, 0, "the fader did not move");
  key(faders[1], "End", { ctrlKey: true });
  assert.equal(document.activeElement, faders.at(-1));
  dispose();
});

test("Mixer: parts off, narrow, own labels, insert click with target, motion off", () => {
  const s = make(), seen = [];
  const [el, dispose] = mount(() => h(Mixer, {
    studio: s, width: "narrow", sends: false, buses: false, master: false, show: { arm: false }, motion: false,
    labels: { mixer: "Pult", tracks: "Spuren", mute: "Stumm" }, onInsertClick: (target, i, ref) => seen.push([target, i, ref]),
  }));
  const root = el.querySelector(".m-mixer");
  assert.equal(root.getAttribute("aria-label"), "Pult");
  assert.ok(root.classList.contains("is-narrow") && root.classList.contains("is-still"));
  assert.equal(root.querySelector(".m-mixer-tracks").getAttribute("aria-label"), "Spuren");
  for (const c of [".m-mixer-buses", ".m-mixer-master", ".m-mixer-strip-sends", ".is-arm"]) assert.equal(root.querySelector(c), null, c);
  assert.ok(root.querySelector(".m-mixer-strip.is-narrow"));
  assert.equal(root.querySelector(".is-mute").getAttribute("aria-label"), "Stumm");
  root.querySelector(".m-mixer-strip-slot-name").click();
  assert.deepEqual(seen, [["a", 0, null]]);
  dispose();
});
