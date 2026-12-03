import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/listen" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render } = await import("../../../index.ts");
const { manualClock } = await import("../../../motion/engine/clock.ts");
const { mediaPlayer } = await import("../../../av/index.ts");
const { listenTogether } = await import("../../../av/sync.ts");
const { ListenTogether } = await import("./index.ts");
manualClock(true);
// the test DOM speaks Turkish (installDom)
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const hub = () => { const fns = new Set(); return { send: (m) => { for (const fn of [...fns]) fn(structuredClone(m)); }, listen: (fn) => { fns.add(fn); return () => fns.delete(fn); } }; };
const ITEM = { id: "s", src: "demo:s", title: "Song", duration: 100 };
const opts = { heartbeat: 60_000, presence: false };

test("listeners, host, status chip, invite link with the room; the host-only switch only for the host", async () => {
  const bus = hub();
  const pa = mediaPlayer(ITEM, { duration: 100, manager: false }), pb = mediaPlayer(null, { duration: 100, manager: false });
  let roomA = null;
  const a = mount(() => h(ListenTogether, { player: pa, room: "r", transport: bus, name: "Ada", host: true, options: { ...opts, id: "a" }, motion: false, onReady: (r) => (roomA = r) }));
  const root = a.el.querySelector(".m-lt");
  assert.equal(root.getAttribute("aria-label"), "1 kişi dinliyor");
  assert.equal(root.querySelector(".m-lt-status").textContent.trim(), "Yalnız siz");
  const b = mount(() => h(ListenTogether, { player: pb, room: "r", transport: bus, name: "Bora", options: { ...opts, id: "b" }, motion: false, reactions: ["🔥", "🎉"] }));
  assert.equal(root.getAttribute("aria-label"), "2 kişi dinliyor");
  assert.equal(root.querySelector(".m-lt-status").textContent.trim(), "Siz yönetiyorsunuz");
  const rb = b.el.querySelector(".m-lt");
  assert.equal(rb.querySelector(".m-lt-host").textContent, "Ada");
  assert.match(rb.querySelector(".m-lt-status").textContent, /Eşzamanlı|Eşitleniyor/);
  assert.equal(rb.querySelectorAll(".m-react-e").length, 2);
  // host-only switch: enabled for the host, disabled for the other
  const swA = root.querySelector(".m-lt-hostonly [role=switch]"), swB = rb.querySelector(".m-lt-hostonly [role=switch]");
  assert.equal(swB.disabled, true);
  assert.equal(swA.disabled, false);
  swA.click();
  assert.equal(roomA.hostOnly(), true);
  assert.equal(swB.getAttribute("aria-checked"), "true");
  assert.equal(roomA.inviteUrl("https://x.test/listen"), "https://x.test/listen?listen=r");
  a.dispose(); b.dispose();
});

test("reactions burst for everyone; own burst function; announce; parts off", async () => {
  const bus = hub();
  const pa = mediaPlayer(ITEM, { duration: 100, manager: false }), pb = mediaPlayer(null, { duration: 100, manager: false });
  const got = [], bursts = [];
  const a = mount(() => h(ListenTogether, { player: pa, room: "r2", transport: bus, name: "Ada", host: true, options: { ...opts, id: "a" }, motion: false, announce: true, onReaction: (r) => got.push(r.emoji) }));
  const b = mount(() => h(ListenTogether, { player: pb, room: "r2", transport: bus, name: "Bora", options: { ...opts, id: "b" }, burst: (layer, r) => bursts.push(`${r.name}:${r.emoji}:${layer.className}`),
    status: (s, d) => h("i", { class: "own-status" }, `${s}/${d}`), invite: false, hostControls: false }));
  b.el.querySelector(".m-react-e").click(); // Bora reacts ❤️
  assert.deepEqual(got, ["❤️"]);
  assert.equal(a.el.querySelector(".m-lt-pop .m-lt-pop-emoji").textContent, "❤️");
  assert.equal(a.el.querySelector(".m-lt-pop-name").textContent, "Bora");
  assert.equal(a.el.querySelector(".m-lt-live").textContent, "Bora: ❤️");
  assert.deepEqual(bursts, ["Bora:❤️:m-lt-burst"]);
  assert.ok(b.el.querySelector(".own-status"));
  assert.equal(b.el.querySelector(".m-moment"), null);
  assert.equal(b.el.querySelector(".m-lt-hostonly"), null);
  a.dispose(); b.dispose();
});

test("a room made outside (sync) is used as given and not disposed with the component", () => {
  const p = mediaPlayer(ITEM, { duration: 100, manager: false });
  const room = listenTogether(p, { room: "mine", transport: hub(), id: "x", name: "X", ...opts });
  const m = mount(() => h(ListenTogether, { player: p, sync: room, reactions: false, hostControls: false }));
  assert.equal(m.el.querySelector(".m-lt-bar"), null);
  m.dispose();
  assert.equal(room.listeners().length, 1);
  room.dispose();
});
