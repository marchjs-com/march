import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { MixerStrip, formatDb, toDb, fromDb } = await import("./index.ts");
const S = await import("../../../studio/index.ts");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const key = (el, k, more = {}) => el.dispatchEvent(Object.assign(new Event("keydown", { bubbles: true, cancelable: true }), { key: k, ...more }));
const input = (el, v) => { el.value = String(v); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
const tick = () => new Promise((r) => setTimeout(r, 0));

test("dB helpers", () => {
  assert.equal(formatDb(-6), "−6.0 dB");
  assert.equal(formatDb(3.5), "+3.5 dB");
  assert.equal(formatDb(-Infinity), "−∞ dB");
  assert.equal(formatDb(0, false), "0.0");
  assert.ok(Math.abs(toDb(0.5) + 6.02) < 0.01);
  assert.equal(fromDb(-60), 0);
  assert.equal(fromDb(0), 1);
});

test("MixerStrip: renders a group with fader (dB valuetext), pan, toggles, meter, readout, inserts", () => {
  const [el, dispose] = mount(() => h(MixerStrip, { name: "Vox", color: "cat-2", volume: 0.5, pan: -0.3, level: 0.5, inserts: [{ id: "eq" }] }));
  const root = el.querySelector(".m-mixer-strip");
  assert.equal(root.getAttribute("role"), "group");
  assert.equal(root.getAttribute("aria-label"), "Vox");
  assert.equal(root.style.getPropertyValue("--m-mixer-color"), "var(--m-cat-2)");
  const fader = root.querySelector(".m-mixer-strip-fader input[type=range]");
  assert.equal(fader.getAttribute("aria-label"), "Volume");
  assert.equal(fader.getAttribute("aria-valuetext"), "−6.0 dB");
  assert.ok(root.querySelector(".m-mixer-strip-unity"));
  const pan = root.querySelector(".m-mixer-strip-pan [role=slider]");
  assert.equal(pan.getAttribute("aria-valuetext"), "L30");
  const toggles = [...root.querySelectorAll(".m-mixer-strip-toggle")];
  assert.deepEqual(toggles.map((b) => b.getAttribute("aria-label")), ["Mute", "Solo", "Record arm"]);
  assert.deepEqual(toggles.map((b) => b.getAttribute("aria-pressed")), ["false", "false", "false"]);
  assert.ok(root.querySelector(".m-lm [role=meter]"));
  assert.equal(root.querySelector(".m-mixer-strip-readout").textContent, "−6.0");
  const slots = root.querySelectorAll(".m-mixer-strip-slot");
  assert.equal(slots.length, 2, "one filled, one empty");
  assert.equal(slots[0].textContent.includes("eq"), true);
  dispose();
});

test("MixerStrip: controlled callbacks; double click resets to 0 dB; readout resets; insert click / bypass", () => {
  const seen = [];
  const vol = signal(0.25);
  const [el, dispose] = mount(() => h(MixerStrip, {
    name: "Gtr", get volume() { return vol(); }, level: 1, inserts: [{ id: "comp" }],
    onVolumeChange: (v) => seen.push(["vol", Math.round(v * 100) / 100]), onVolumeCommit: (v) => { seen.push(["commit", Math.round(v * 100) / 100]); vol.set(v); },
    onMuteChange: (v) => seen.push(["mute", v]), onSoloChange: (v) => seen.push(["solo", v]), onArmChange: (v) => seen.push(["arm", v]),
    onInsertClick: (i, ref) => seen.push(["insert", i, ref?.id ?? null]), onInsertBypass: (i, b) => seen.push(["bypass", i, b]),
    onPeakReset: () => seen.push(["reset"]), motion: false,
  }));
  const root = el.querySelector(".m-mixer-strip");
  input(root.querySelector(".m-mixer-strip-fader input"), -6);
  assert.deepEqual(seen.slice(0, 2), [["vol", 0.5], ["commit", 0.5]]);
  root.querySelector(".m-mixer-strip-fader").dispatchEvent(new Event("dblclick", { bubbles: true }));
  assert.deepEqual(seen.at(-1), ["commit", 1]);
  for (const b of root.querySelectorAll(".m-mixer-strip-toggle")) b.click();
  assert.deepEqual(seen.slice(-3), [["mute", true], ["solo", true], ["arm", true]]);
  const readout = root.querySelector(".m-mixer-strip-readout");
  assert.ok(readout.classList.contains("is-clip"), "level 1 = clip");
  readout.click();
  assert.equal(readout.classList.contains("is-clip"), false);
  const slots = root.querySelectorAll(".m-mixer-strip-slot-name");
  slots[0].click(); slots[1].click();
  root.querySelector(".m-mixer-strip-bypass").click();
  assert.deepEqual(seen.slice(-4), [["reset"], ["insert", 0, "comp"], ["insert", 1, null], ["bypass", 0, true]]);
  dispose();
});

test("MixerStrip: toggles are one Tab stop with arrow keys (roving)", () => {
  const [el, dispose] = mount(() => h(MixerStrip, { name: "A" }));
  const list = [...el.querySelectorAll(".m-mixer-strip-toggle")];
  assert.deepEqual(list.map((b) => b.getAttribute("tabindex")), ["0", "-1", "-1"]);
  list[0].focus();
  key(list[0], "ArrowRight");
  assert.equal(document.activeElement, list[1]);
  assert.deepEqual(list.map((b) => b.getAttribute("tabindex")), ["-1", "0", "-1"]);
  key(list[1], "End");
  assert.equal(document.activeElement, list[2]);
  dispose();
});

test("MixerStrip: bound to a studio track: values from it, changes as operations, one undo step per release", async () => {
  let p = S.emptyProject({ id: "p" });
  p = S.addTrack(p, { id: "v", kind: "audio", name: "Lead", volume: 1, color: "cat-3", sends: [{ bus: "r", level: 0.2 }] });
  p = { ...p, buses: [{ id: "r", name: "Reverb" }] };
  const s = S.studio(p), previews = [];
  const engine = { meter: () => null, preview: (id, v) => previews.push([id, v]) };
  const [el, dispose] = mount(() => [h(MixerStrip, { studio: s, track: "v", engine, class: "t" }), h(MixerStrip, { studio: s, master: true, class: "m" })]);
  const root = el.querySelector(".t");
  assert.equal(root.getAttribute("aria-label"), "Lead");
  const fader = root.querySelector(".m-mixer-strip-fader input");
  // a drag: input events preview, the change event commits once
  fader.value = "-10"; fader.dispatchEvent(new Event("input", { bubbles: true }));
  fader.value = "-12"; fader.dispatchEvent(new Event("input", { bubbles: true }));
  assert.equal(s.project().tracks[0].volume, 1, "not written while dragging");
  assert.equal(previews.length, 2);
  fader.dispatchEvent(new Event("change", { bubbles: true }));
  assert.ok(Math.abs(s.project().tracks[0].volume - fromDb(-12)) < 1e-6);
  assert.equal(s.history.past().length, 1, "one undo step");
  root.querySelector(".m-mixer-strip-toggle.is-mute").click();
  assert.equal(s.project().tracks[0].muted, true);
  assert.ok(root.classList.contains("is-muted"));
  const send = root.querySelector(".m-mixer-strip-send [role=slider]");
  assert.equal(send.getAttribute("aria-valuenow"), "20");
  key(send, "ArrowUp");
  assert.equal(s.project().tracks[0].sends[0].level, 0.21);
  await s.undo();
  assert.equal(s.project().tracks[0].sends[0].level, 0.2);
  const master = el.querySelector(".m");
  assert.ok(master.classList.contains("is-master"));
  assert.equal(master.querySelector(".m-mixer-strip-pan"), null, "no pan on the master");
  master.querySelector(".m-mixer-strip-toggle.is-limiter").click();
  assert.equal(s.project().master.limiter, true);
  dispose();
});

test("MixerStrip: parts off, own labels, motion off", () => {
  const [el, dispose] = mount(() => h(MixerStrip, {
    name: "B", motion: false, show: { meter: false, pan: false, sends: false, inserts: false, name: false, arm: false, readout: false },
    labels: { mute: "Stumm", solo: "Allein", fader: "Lautstärke", strip: "Kanal" },
  }));
  const root = el.querySelector(".m-mixer-strip");
  assert.ok(root.classList.contains("is-still"));
  assert.equal(root.getAttribute("aria-label"), "Kanal B");
  for (const c of [".m-lm", ".m-mixer-strip-pan", ".m-mixer-strip-inserts", ".m-mixer-strip-name", ".m-mixer-strip-readout", ".is-arm"]) assert.equal(root.querySelector(c), null, c);
  assert.deepEqual([...root.querySelectorAll(".m-mixer-strip-toggle")].map((b) => b.getAttribute("aria-label")), ["Stumm", "Allein"]);
  assert.equal(root.querySelector(".m-mixer-strip-fader input").getAttribute("aria-label"), "Lautstärke");
  // own motion: replaced and switched off
  const calls = [];
  const [el2, d2] = mount(() => h(MixerStrip, { name: "C", motions: { press: (x) => calls.push(x.className), solo: false } }));
  el2.querySelector(".is-solo.m-mixer-strip-toggle").click();
  assert.equal(calls.length, 1);
  d2(); dispose();
});
