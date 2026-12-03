import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/ep/4" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { MomentShare, seekToMoment } = await import("./index.ts");
// the test DOM speaks Turkish (installDom)
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const fakePlayer = (o = {}) => {
  const fns = {};
  return { time: signal(o.time ?? 0), duration: signal(o.duration ?? 0), item: signal(o.item ?? null), seek(s) { this.time.set(s); this.seeks.push(s); }, seeks: [],
    on(type, fn) { (fns[type] ??= new Set()).add(fn); return () => fns[type].delete(fn); }, fire(type) { for (const fn of [...(fns[type] ?? [])]) fn(this); } };
};
const input = (root, cls) => root.querySelector(`input.${cls}`);
const type = (el, v) => { el.value = v; el.dispatchEvent(new globalThis.Event("input", { bubbles: true })); };

test("inline: the link carries #t= from the time; Start at off drops it; the field picks another moment", () => {
  const time = signal(83);
  const seen = [];
  const m = mount(() => h(MomentShare, { time, url: "https://x.test/ep/4#t=0:10", inline: true, motion: false, onStartAtChange: (v) => seen.push(v) }));
  const root = m.el.querySelector(".m-moment.is-inline");
  assert.equal(root.getAttribute("role"), "group");
  assert.equal(root.getAttribute("aria-label"), "Bu anı paylaş");
  assert.equal(root.querySelector(".m-moment-clock").textContent, "1:23");
  assert.equal(input(root, "m-moment-url").value, "https://x.test/ep/4#t=1:23");
  time.set(95);
  assert.equal(input(root, "m-moment-url").value, "https://x.test/ep/4#t=1:35");
  const sw = root.querySelector('[role="switch"]');
  assert.match(sw.closest("label")?.textContent ?? root.querySelector(".m-moment-start").textContent, /1:35 anından başlat/);
  sw.click();
  assert.deepEqual(seen, [false]);
  assert.equal(input(root, "m-moment-url").value, "https://x.test/ep/4");
  type(input(root, "m-moment-time"), "2:05");
  assert.equal(input(root, "m-moment-url").value, "https://x.test/ep/4#t=2:05", "typing a time turns Start at back on");
  time.set(10); // edited: the prop no longer moves it
  assert.equal(root.querySelector(".m-moment-clock").textContent, "2:05");
  type(input(root, "m-moment-time"), "abc");
  assert.match(root.textContent, /1:23 gibi bir zaman yazın/);
  m.dispose();
});

test("popover: the moment is the player's time when it opens; copy reports the link; own texts; no field / copy", async () => {
  const p = fakePlayer({ time: 61.7, duration: 200, item: { src: "a", title: "Song" } });
  const shared = [];
  Object.defineProperty(globalThis.navigator, "clipboard", { value: { writeText: async () => {} }, configurable: true });
  const m = mount(() => h(MomentShare, { player: p, url: "https://x.test/s", motion: false, labels: { trigger: "Moment", title: "Send" }, onShare: (...a) => shared.push(a) }));
  const btn = m.el.querySelector("button");
  assert.equal(btn.textContent.trim(), "Moment");
  btn.click();
  await tick();
  const panel = document.querySelector(".m-moment-pop");
  assert.ok(panel, "panel open");
  assert.match(panel.textContent, /Send/);
  assert.equal(input(panel, "m-moment-url").value, "https://x.test/s#t=1:01");
  p.time.set(150); // the snapshot stays while it is open
  assert.equal(input(panel, "m-moment-url").value, "https://x.test/s#t=1:01");
  panel.querySelector(".m-copy").click();
  await tick(); await tick();
  assert.deepEqual(shared, [["https://x.test/s#t=1:01", "copy", 61.7]]);
  assert.equal(panel.querySelector(".m-moment-share"), null, "no navigator.share in the test DOM");
  m.dispose();
  const m2 = mount(() => h(MomentShare, { time: 5, url: "/x", inline: true, pick: false, copy: false, qr: (u) => h("i", { class: "qr" }, u) }));
  assert.equal(m2.el.querySelector(".m-moment-time"), null);
  assert.equal(m2.el.querySelector(".m-copy"), null);
  assert.equal(m2.el.querySelector(".qr").textContent, "/x#t=0:05");
  m2.dispose();
});

test("native share where the browser has one", async () => {
  const calls = [];
  Object.defineProperty(globalThis.navigator, "share", { value: async (d) => { calls.push(d); }, configurable: true });
  const got = [];
  const m = mount(() => h(MomentShare, { time: 30, url: "/v", inline: true, title: "Talk", onShare: (...a) => got.push(a) }));
  m.el.querySelector(".m-moment-share").click();
  await tick();
  assert.deepEqual(calls, [{ url: "/v#t=0:30", title: "Talk" }]);
  assert.deepEqual(got, [["/v#t=0:30", "native", 30]]);
  delete globalThis.navigator.share;
  m.dispose();
});

test("seekToMoment: seeks now when the length is known, else on loadedmetadata; null without a moment", () => {
  const a = fakePlayer({ duration: 100 });
  assert.equal(seekToMoment(a, "https://x.test/#t=1:23"), 83);
  assert.deepEqual(a.seeks, [83]);
  const b = fakePlayer();
  assert.equal(seekToMoment(b, { href: "https://x.test/?t=40" }), 40);
  assert.deepEqual(b.seeks, []);
  b.fire("loadedmetadata");
  b.fire("loadedmetadata");
  assert.deepEqual(b.seeks, [40]);
  assert.equal(seekToMoment(fakePlayer(), "https://x.test/"), null);
});
