import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { haptic, setHapticDriver, setHaptics, hapticsEnabled, hapticOf, HAPTIC_PATTERNS } = await import("./index.ts");

const press = (el, pointerType) => { const e = new globalThis.Event("pointerdown", { bubbles: true }); Object.assign(e, { pointerType }); el.dispatchEvent(e); };

test("haptic: navigator.vibrate with the kind's pattern; silent without it or before the first tap", () => {
  const calls = [];
  const nav = globalThis.navigator;
  const had = Object.getOwnPropertyDescriptor(nav, "vibrate");
  Object.defineProperty(nav, "vibrate", { configurable: true, value: (p) => { calls.push(p); return true; } });
  assert.equal(haptic("medium"), true);
  assert.equal(haptic(), true, "light by default");
  assert.deepEqual(calls, [HAPTIC_PATTERNS.medium, HAPTIC_PATTERNS.light]);
  Object.defineProperty(nav, "userActivation", { configurable: true, value: { hasBeenActive: false } });
  assert.equal(haptic("heavy"), false, "blocked before the first tap: stays silent");
  delete nav.userActivation;
  delete nav.vibrate;
  if (had) Object.defineProperty(nav, "vibrate", had);
  if (typeof nav.vibrate !== "function") assert.equal(haptic("light"), false, "no vibrate: a no-op");
});

test("haptic: a replaceable driver, the saved global switch, hapticOf for props", () => {
  const got = [];
  setHapticDriver((kind, pattern) => got.push([kind, pattern]));
  haptic("success");
  assert.deepEqual(got, [["success", HAPTIC_PATTERNS.success]]);
  setHaptics(false);
  assert.equal(hapticsEnabled(), false);
  assert.equal(haptic("error"), false);
  assert.equal(globalThis.localStorage.getItem("march:haptics"), "false", "the switch is saved");
  setHaptics(true);
  assert.equal(haptic("error"), true);
  assert.equal(got.length, 2);
  assert.equal(hapticOf(undefined, "light"), "light");
  assert.equal(hapticOf(true, "light"), "light");
  assert.equal(hapticOf(false, "light"), null);
  assert.equal(hapticOf("heavy", "light"), "heavy");
  setHapticDriver(null);
});

test("haptic as an action: fires on touch / pen presses, not the mouse; the cleanup removes it", () => {
  const got = [];
  setHapticDriver((kind) => got.push(kind));
  const el = document.createElement("button"); document.body.appendChild(el);
  const off = haptic(el, "selection");
  press(el, "touch"); press(el, "mouse"); press(el, "pen");
  assert.deepEqual(got, ["selection", "selection"]);
  off();
  press(el, "touch");
  assert.equal(got.length, 2);
  setHapticDriver(null);
});
