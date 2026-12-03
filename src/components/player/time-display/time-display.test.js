import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { TimeDisplay, clockText } = await import("./index.ts");
// the test DOM speaks Turkish (installDom), so the texts below are the Turkish ones
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
// a stand-in for march/av's MediaPlayer: only what TimeDisplay reads
const fakePlayer = (o = {}) => ({ time: signal(o.time ?? 0), duration: signal(o.duration ?? 0), live: signal(!!o.live) });

test("clockText: minutes, and hours from an hour on", () => {
  assert.equal(clockText(83), "1:23");
  assert.equal(clockText(3723), "1:02:03");
  assert.equal(clockText(83, true), "0:01:23");
});

test("TimeDisplay: elapsed / total from a player; it follows time; a tap walks the modes", () => {
  const p = fakePlayer({ time: 83, duration: 245 });
  const seen = [];
  const m = mount(() => h(TimeDisplay, { player: p, motion: false, onModeChange: (x) => seen.push(x) }));
  const btn = m.el.querySelector("button.m-time-display");
  assert.equal(btn.textContent, "1:23 / 4:05");
  assert.equal(btn.getAttribute("aria-label"), "4:05 içinde 1:23 geçti");
  assert.equal(btn.getAttribute("aria-live"), "off");
  p.time.set(84);
  assert.equal(btn.textContent, "1:24 / 4:05");
  btn.click();
  assert.equal(btn.textContent, "−2:41");
  assert.equal(btn.getAttribute("aria-label"), "4:05 içinde 2:41 kaldı");
  btn.click();
  assert.equal(btn.textContent, "1:24");
  btn.click();
  assert.deepEqual(seen, ["remaining", "elapsed", "total"]);
  m.dispose();
});

test("TimeDisplay: values without a player; toggle={false} is a timer; hours; own format and modes", () => {
  const t = signal(5);
  const m = mount(() => [
    h(TimeDisplay, { time: t, duration: 3700, mode: "both", toggle: false, class: "a" }),
    h(TimeDisplay, { time: 61, duration: 120, format: (s) => `${Math.round(s)}s`, modes: ["elapsed", "remaining"], mode: "elapsed", class: "b" }),
  ]);
  const a = m.el.querySelector(".a");
  assert.equal(a.tagName, "SPAN");
  assert.equal(a.getAttribute("role"), "timer");
  assert.equal(a.textContent, "0:00:05 · −1:01:35");
  const b = m.el.querySelector(".b");
  assert.equal(b.textContent, "61s");
  b.click();
  assert.equal(b.textContent, "−59s");
  b.click();
  assert.equal(b.textContent, "61s");
  m.dispose();
});

test("TimeDisplay: bind:mode writes back; a live stream shows the badge (own node, or none)", () => {
  const mode = signal("elapsed");
  const p = fakePlayer({ live: true });
  const m = mount(() => [
    h(TimeDisplay, { time: 10, duration: 20, mode, class: "bound" }),
    h(TimeDisplay, { player: p, class: "live" }),
    h(TimeDisplay, { live: true, liveBadge: h("b", { class: "own" }, "On air"), class: "own-live" }),
  ]);
  m.el.querySelector(".bound").click();
  assert.equal(mode(), "total");
  const live = m.el.querySelector(".live");
  assert.ok(live.classList.contains("is-live"));
  assert.equal(live.querySelector(".m-badge").textContent.trim(), "CANLI");
  assert.equal(live.getAttribute("aria-label"), "Canlı");
  live.click();
  assert.ok(live.querySelector(".m-badge"));
  assert.equal(m.el.querySelector(".own-live .own").textContent, "On air");
  m.dispose();
});
