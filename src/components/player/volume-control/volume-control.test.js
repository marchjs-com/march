import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { VolumeControl } = await import("./index.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, init); el.dispatchEvent(e); return e; };
const type = (el, v) => { el.value = String(v); fire(el, "input"); };
// a stand-in player: only what VolumeControl reads and calls
const fakePlayer = (v = 0.8) => {
  const volume = signal(v), muted = signal(false), calls = [];
  return { volume, muted, calls, setVolume: (x) => { calls.push(["volume", x]); volume.set(x); }, setMuted: (m) => { calls.push(["muted", m]); muted.set(m); } };
};

test("VolumeControl: a mute toggle (aria-pressed) and a labelled slider; the speaker shows waves by level", () => {
  const { el } = mount(() => h(VolumeControl, { value: 0.8 }));
  const btn = el.querySelector(".m-vol-mute");
  assert.equal(btn.tagName, "BUTTON");
  assert.equal(btn.getAttribute("aria-label"), "Mute");
  assert.equal(btn.getAttribute("aria-pressed"), "false");
  const input = el.querySelector("input[type=range]");
  assert.equal(input.getAttribute("aria-label"), "Volume");
  assert.equal(input.getAttribute("aria-valuetext"), "80%");
  assert.equal(el.querySelectorAll(".m-vol-wave.is-on").length, 3);
  assert.equal(el.querySelector(".m-vol").getAttribute("role"), "group");
});

test("VolumeControl: with a player it calls setVolume / setMuted and follows the player", () => {
  const p = fakePlayer(0.8);
  const { el } = mount(() => h(VolumeControl, { player: p }));
  const btn = el.querySelector(".m-vol-mute"), input = el.querySelector("input[type=range]");
  type(input, 0.3);
  assert.deepEqual(p.calls.at(-1), ["volume", 0.3]);
  assert.equal(el.querySelectorAll(".m-vol-wave.is-on").length, 1);
  fire(btn, "click");
  assert.deepEqual(p.calls.at(-1), ["muted", true]);
  assert.equal(btn.getAttribute("aria-pressed"), "true");
  assert.equal(input.value, "0", "muted shows 0");
  assert.equal(el.querySelectorAll(".m-vol-wave.is-on").length, 0);
  type(input, 0.5);
  assert.equal(p.muted(), false, "moving the slider unmutes");
  p.volume.set(0.6);
  assert.equal(el.querySelectorAll(".m-vol-wave.is-on").length, 2);
});

test("VolumeControl: unmuting at 0 goes back to the last volume; bind:value and bind:muted", () => {
  const v = signal(0.4), m = signal(false), mutes = [];
  const { el } = mount(() => h(VolumeControl, { "bind:value": v, "bind:muted": m, onMute: (x) => mutes.push(x) }));
  const btn = el.querySelector(".m-vol-mute"), input = el.querySelector("input[type=range]");
  type(input, 0);
  assert.equal(v(), 0);
  fire(btn, "click"); // mute
  fire(btn, "click"); // unmute: back to 0.4
  assert.equal(m(), false);
  assert.equal(v(), 0.4);
  assert.deepEqual(mutes, [true, false]);
});

test("VolumeControl: wheel and arrow keys on the button change the volume by step", () => {
  const v = signal(0.5);
  const { el } = mount(() => h(VolumeControl, { "bind:value": v, step: 0.1 }));
  const root = el.querySelector(".m-vol"), btn = el.querySelector(".m-vol-mute");
  const e = fire(root, "wheel", { deltaY: -100 });
  assert.ok(e.defaultPrevented);
  assert.equal(v(), 0.6);
  fire(btn, "keydown", { key: "ArrowDown" });
  assert.equal(v(), 0.5);
  fire(btn, "keydown", { key: "Home" });
  assert.equal(v(), 0);
  fire(btn, "keydown", { key: "End" });
  assert.equal(v(), 1);
});

test("VolumeControl: boost above 100 % is tinted; a mark at 100 %", () => {
  const v = signal(1.5);
  const { el } = mount(() => h(VolumeControl, { "bind:value": v, max: 2 }));
  const root = el.querySelector(".m-vol");
  assert.ok(root.classList.contains("is-boost"));
  assert.ok(el.querySelector(".m-vol-boost"));
  assert.equal(el.querySelector(".m-vol-mark").style.getPropertyValue("inset-inline-start"), "50.00%");
  assert.equal(el.querySelector("input[type=range]").getAttribute("max"), "2");
  v.set(0.9);
  assert.ok(!root.classList.contains("is-boost"));
});

test("VolumeControl: compact opens the slider popover on hover / focus; vertical turns the slider", async () => {
  const { el } = mount(() => h(VolumeControl, { value: 0.5, compact: true, orientation: "vertical" }));
  const root = el.querySelector(".m-vol");
  assert.ok(root.classList.contains("is-compact"));
  assert.equal(el.querySelector("input[type=range]"), null);
  fire(root, "pointerenter");
  await Promise.resolve();
  const input = document.querySelector(".m-vol-pop input[type=range]");
  assert.ok(input, "the slider is in the popover");
  assert.ok(document.querySelector(".m-vol-pop .m-vol-slider.is-vertical"));
});

test("VolumeControl: advanced panel: mono toggle and a bipolar balance knob with their callbacks", async () => {
  const monos = [], bals = [];
  const { el } = mount(() => h(VolumeControl, { value: 0.5, advanced: true, onMono: (x) => monos.push(x), onBalance: (x) => bals.push(x), labels: { settings: "Ses ayarları" } }));
  const gear = el.querySelector(".m-vol-settings");
  assert.equal(gear.getAttribute("aria-label"), "Ses ayarları");
  fire(gear, "click");
  await Promise.resolve();
  const sw = document.querySelector(".m-vol-adv [role=switch]");
  fire(sw, "click");
  assert.deepEqual(monos, [true]);
  const knob = document.querySelector(".m-vol-adv [role=slider]");
  assert.equal(knob.getAttribute("aria-valuemin"), "-1");
  fire(knob, "keydown", { key: "ArrowRight" });
  assert.deepEqual(bals, [0.05]);
  assert.equal(document.querySelector(".m-vol-adv .m-knob-value").textContent, "R 5");
});

test("VolumeControl: own icon, texts and showValue; disabled changes nothing", () => {
  const v = signal(0.5);
  const { el } = mount(() => h(VolumeControl, { "bind:value": v, icon: (lvl, m) => h("i", { class: "mine" }, `${lvl}${m}`), labels: { mute: "Sustur", volume: "Ses" }, showValue: true, disabled: true }));
  assert.equal(el.querySelector(".mine").textContent, "2false");
  assert.equal(el.querySelector(".m-vol-mute").getAttribute("aria-label"), "Sustur");
  assert.equal(el.querySelector("output").textContent, "50%");
  fire(el.querySelector(".m-vol"), "wheel", { deltaY: -1 });
  assert.equal(v(), 0.5);
});
