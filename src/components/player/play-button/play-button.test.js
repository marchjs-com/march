import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { PlayButton } = await import("./index.ts");
const { MORPH_ICONS } = await import("../../../motion/morph.ts");
// the test DOM speaks Turkish (installDom): "Oynat" = Play, "Duraklat" = Pause, "Yükleniyor" = Loading
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
// a stand-in for march/av's MediaPlayer: only what PlayButton reads and calls
function fakePlayer() {
  const playing = signal(false), waiting = signal(false);
  return { playing, waiting, toggle: async () => { playing.set(!playing.peek()); } };
}

test("PlayButton: drives a player; label, aria-pressed and the icon follow it", async () => {
  const p = fakePlayer();
  const m = mount(() => h(PlayButton, { player: p, motion: false }));
  const btn = m.el.querySelector("button.m-play");
  assert.equal(btn.getAttribute("aria-label"), "Oynat");
  assert.equal(btn.getAttribute("aria-pressed"), "false");
  assert.equal(btn.querySelector("path").getAttribute("d"), MORPH_ICONS.play);
  btn.click();
  await Promise.resolve();
  assert.equal(p.playing(), true);
  assert.equal(btn.getAttribute("aria-label"), "Duraklat");
  assert.equal(btn.getAttribute("aria-pressed"), "true");
  assert.ok(btn.classList.contains("is-playing"));
  assert.equal(btn.querySelector("path").getAttribute("d"), MORPH_ICONS.pause);
  m.dispose();
});

test("PlayButton: the ring shows while the player waits; ring={false} or an own ring", () => {
  const p = fakePlayer();
  p.playing.set(true);
  const m = mount(() => [h(PlayButton, { player: p, class: "a" }), h(PlayButton, { player: p, ring: false, class: "b" }), h(PlayButton, { player: p, ring: h("i", { class: "mine" }), class: "c" })]);
  const a = m.el.querySelector(".a");
  assert.equal(a.querySelector(".m-play-ring"), null);
  p.waiting.set(true);
  assert.ok(a.querySelector(".m-play-ring.m-loading"));
  assert.equal(a.getAttribute("aria-busy"), "true");
  assert.equal(a.getAttribute("aria-label"), "Yükleniyor");
  assert.equal(m.el.querySelector(".b .m-play-ring"), null);
  assert.ok(m.el.querySelector(".c .m-play-ring-own .mine"));
  m.dispose();
});

test("PlayButton: alone with bind:playing and onToggle; Enter / Space press it (a native button)", () => {
  const on = signal(false), seen = [];
  const m = mount(() => h(PlayButton, { playing: on, onToggle: (v) => seen.push(v), variant: "glass", size: "xl", shape: "square", color: "brand-blue" }));
  const btn = m.el.querySelector("button");
  assert.equal(btn.type, "button");
  for (const c of ["m-play-glass", "m-play-xl", "m-play-square"]) assert.ok(btn.classList.contains(c), c);
  assert.equal(btn.getAttribute("data-m-color"), "brand-blue");
  btn.click();
  assert.equal(on(), true);
  btn.click();
  assert.deepEqual(seen, [true, false]);
  m.dispose();
});

test("PlayButton: own icons and labels; disabled does nothing", () => {
  const seen = [];
  const m = mount(() => [
    h(PlayButton, { playIcon: h("b", { class: "p" }, "▶"), pauseIcon: h("b", { class: "q" }, "❚❚"), labels: { play: "Start", pause: "Hold" }, class: "own", motion: false }),
    h(PlayButton, { disabled: true, onToggle: (v) => seen.push(v), class: "off" }),
  ]);
  const own = m.el.querySelector(".own");
  assert.equal(own.getAttribute("aria-label"), "Start");
  assert.ok(own.querySelector(".m-play-icon-pause").classList.contains("is-off"));
  own.click();
  assert.equal(own.getAttribute("aria-label"), "Hold");
  assert.ok(own.querySelector(".m-play-icon-play").classList.contains("is-off"));
  assert.ok(!own.querySelector(".m-play-icon-pause").classList.contains("is-off"));
  const off = m.el.querySelector(".off");
  assert.ok(off.disabled);
  off.dispatchEvent(new globalThis.MouseEvent("click", { bubbles: true }));
  assert.deepEqual(seen, []);
  m.dispose();
});

test("PlayButton: an own motion function gets the glyph and the new state", () => {
  const calls = [];
  const m = mount(() => h(PlayButton, { motion: (el, on) => calls.push([el.tagName.toLowerCase(), on]) }));
  m.el.querySelector("button").click();
  assert.deepEqual(calls, [["svg", true]]);
  m.dispose();
});
