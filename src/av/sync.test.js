// march/av/sync: listenTogether over an in-memory transport (host election, state, drift nudges, hard seeks, commands,
// host-only, clock offset, reactions, leaving) and over the default crossTab channel with the PresenceManager.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testing/dom.ts";

installDom({ url: "http://localhost/player" });
const { manualClock, step } = await import("../motion/engine/clock.ts");
const { mediaPlayer } = await import("./index.ts");
const { listenTogether, roomFromUrl } = await import("./sync.ts");
const { presence, disposePresence } = await import("../managers/presence/index.ts");
const { disposeIdle } = await import("../managers/idle/index.ts");
const { disposeWindow } = await import("../managers/window/index.ts");
const { resetChannelTabs } = await import("../channel/index.ts");
manualClock(true);

let clock = 1_000_000;
const tick = (ms) => { clock += ms; step(ms); };
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ""} ${a} ≈ ${b}`);
const flush = () => new Promise((r) => setTimeout(r, 0));

/** Every listener on one in-memory bus (delivered at once, like a channel in one page). */
function hub() {
  const fns = new Set();
  return { send: (m) => { for (const fn of [...fns]) fn(structuredClone(m)); }, listen: (fn) => { fns.add(fn); return () => fns.delete(fn); } };
}
const ITEM = { id: "song", src: "demo:song", title: "Song", duration: 120 };
const pair = (o = {}) => {
  const bus = hub();
  const pa = mediaPlayer(ITEM, { duration: 120, manager: false });
  const pb = mediaPlayer(null, { duration: 120, manager: false });
  const base = { room: "r1", transport: bus, heartbeat: 60_000, presence: false, now: () => clock };
  const a = listenTogether(pa, { ...base, id: "a", name: "Ada", host: true, ...o.a });
  const b = listenTogether(pb, { ...base, id: "b", name: "Bora", now: o.bNow ?? base.now, ...o.b });
  return { bus, base, pa, pb, a, b };
};

test("the host's state reaches a new listener: same item, same play state, same time", async () => {
  const { pa, pb, a, b } = pair();
  assert.equal(a.isHost(), true);
  assert.equal(b.hostId(), "a");
  assert.equal(pb.item()?.id, "song");
  assert.deepEqual(a.listeners().map((l) => [l.name, l.host, l.me]), [["Ada", true, true], ["Bora", false, false]]);
  assert.equal(a.status(), "host");
  pa.seek(30);
  await pa.play();
  await flush();
  assert.equal(pb.playing(), true);
  tick(1000);
  b.resync();
  near(pb.time(), pa.time(), 0.05, "follows");
  assert.equal(b.status(), "in-sync");
  a.dispose(); b.dispose();
});

let shift = 0;
test("a small drift nudges the rate (0.97–1.03), a large one seeks; drift is reported", async () => {
  const { pa, pb, a, b } = pair({ bNow: () => clock + shift });
  await pa.play();
  await flush();
  tick(500);
  b.resync();
  pb.seek(pb.time() - 0.12); // 120 ms behind: below the hard seek, not a user command
  b.resync();
  near(b.drift(), -120, 5, "drift");
  assert.equal(pb.rate(), 1.03);
  assert.equal(b.status(), "drifting");
  // the nudge closes the gap; back in tolerance the rate returns to the host's
  for (let i = 0; i < 40; i++) { tick(100); b.resync(); }
  assert.equal(pb.rate(), 1);
  near(pb.time(), pa.time(), 0.04);
  // far off (a stall, a sleeping tab: here the listener's clock jumps 1 s) → a hard seek, not a nudge
  shift = 1000;
  b.resync();
  assert.equal(pb.rate(), 1);
  near(pb.time(), pa.time() + 1, 0.02, "hard seek");
  shift = 0;
  a.dispose(); b.dispose();
});

test("a listener's seek, pause and new item go to the host and back to everyone; host-only pulls them back", async () => {
  const { pa, pb, a, b } = pair();
  await pa.play();
  await flush();
  pb.seek(80);
  near(pa.time(), 80, 0.001, "host seeked");
  pb.pause();
  assert.equal(pa.playing(), false);
  pb.load({ id: "other", src: "demo:other", title: "Other", duration: 90 });
  assert.equal(pa.item()?.id, "other");
  // only the host controls
  a.setHostOnly(true);
  assert.equal(b.hostOnly(), true);
  assert.equal(b.canControl(), false);
  pb.seek(10);
  assert.notEqual(Math.round(pa.time()), 10);
  near(pb.time(), pa.time(), 0.01, "pulled back");
  await pb.play();
  await flush();
  assert.equal(pa.playing(), false);
  assert.equal(pb.playing(), false);
  b.setHostOnly(false); // only the host may change it
  assert.equal(a.hostOnly(), true);
  a.dispose(); b.dispose();
});

test("clock offset: a listener whose clock runs 500 ms ahead still lands on the host's moment", async () => {
  const { pa, pb, a, b } = pair({ bNow: () => clock + 500 });
  await pa.play();
  await flush();
  for (let i = 0; i < 8; i++) { tick(250); b.resync(); }
  near(b.offset(), 500, 1, "offset");
  assert.equal(b.rtt(), 0);
  tick(1000);
  b.resync();
  near(pb.time(), pa.time(), 0.05);
  a.dispose(); b.dispose();
});

test("leaving: the next listener (smallest id) becomes the host; reactions reach everyone", async () => {
  const { bus, base, pa, pb, a, b } = pair();
  const pc = mediaPlayer(null, { duration: 120, manager: false });
  const c = listenTogether(pc, { ...base, id: "c", name: "Cem" });
  assert.equal(c.hostId(), "a");
  const got = [];
  c.onReaction((r) => got.push(`${r.name}:${r.emoji}:${r.me}`));
  b.onReaction((r) => got.push(`b saw ${r.emoji}`));
  b.react("🔥");
  assert.deepEqual(got.sort(), ["Bora:🔥:false", "b saw 🔥"]);
  a.dispose();
  assert.equal(b.hostId(), null);
  tick(40_000);
  c.resync();
  b.resync();
  assert.equal(b.isHost(), true);
  assert.equal(c.hostId(), "b");
  assert.equal(b.listeners().length, 2);
  void bus; void pa; void pb;
  b.dispose(); c.dispose();
});

test("invite links carry the room (and a moment); roomFromUrl reads it", () => {
  const { a, b } = pair();
  assert.equal(a.inviteUrl("https://x.test/ep?x=1"), "https://x.test/ep?x=1&listen=r1");
  assert.equal(a.inviteUrl("https://x.test/ep?listen=old#t=1:00", 83), "https://x.test/ep?listen=r1#t=1:23");
  assert.equal(roomFromUrl("https://x.test/ep?listen=friday%20mix#t=3"), "friday mix");
  assert.equal(roomFromUrl("https://x.test/"), null);
  a.dispose(); b.dispose();
});

test("default transport: two listeners in one page meet on the crossTab channel and appear as presence peers", async () => {
  const p1 = mediaPlayer(ITEM, { duration: 120, manager: false });
  const p2 = mediaPlayer(null, { duration: 120, manager: false });
  const one = listenTogether(p1, { room: "tabs", id: "t1", name: "Bir", host: true, heartbeat: 60_000, now: () => clock });
  const two = listenTogether(p2, { room: "tabs", id: "t2", name: "İki", heartbeat: 60_000, now: () => clock });
  assert.equal(two.hostId(), "t1");
  assert.equal(p2.item()?.id, "song");
  const ids = presence().peers().map((p) => p.id);
  assert.ok(ids.includes("tabs:t1") && ids.includes("tabs:t2"), ids.join());
  two.dispose();
  assert.equal(one.listeners().length, 1);
  assert.ok(!presence().peers().some((p) => p.id === "tabs:t2"));
  one.dispose();
  disposePresence(); disposeIdle(); disposeWindow(); resetChannelTabs();
});
