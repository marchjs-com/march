import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { PresenceStack, peersFromPresence } = await import("./index.ts");
const { peerColor, PEER_PALETTE } = await import("../../../ui/format.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const PEERS = [
  { id: "u1", name: "Ayşe", state: "online", activity: "editing" },
  { id: "u2", name: "Mert", state: "idle", typing: true },
  { id: "u3", name: "Deniz", state: "offline" },
  { id: "u4", name: "Ece", state: "active", activity: "viewing" },
  { id: "u5", name: "Can", state: "away" },
  { id: "u6", name: "Zeynep" },
];

test("PresenceStack: avatars sorted by state, +N, peer colours, ARIA", async () => {
  const peers = signal(PEERS);
  const m = mount(() => h(PresenceStack, { peers, max: 4, motion: false }));
  await tick();
  const root = m.el.querySelector(".m-presence");
  assert.equal(root.getAttribute("role"), "group");
  assert.equal(root.getAttribute("aria-label"), "6 people here");
  const items = [...m.el.querySelectorAll(".m-presence-item")];
  assert.deepEqual(items.map((x) => x.getAttribute("data-peer")), ["u1", "u4", "u6", "u2"]);
  assert.ok(items[0].classList.contains("is-online") && items[3].classList.contains("is-idle"));
  assert.equal(items[0].getAttribute("data-m-color"), peerColor("u1"));
  assert.match(items[0].getAttribute("aria-label"), /Ayşe, Online, editing/);
  assert.match(items[3].getAttribute("aria-label"), /typing/);
  assert.ok(items[3].querySelector(".m-presence-typing .m-typing"));
  assert.equal(items[0].getAttribute("tabindex"), "0");
  assert.equal(items[1].getAttribute("tabindex"), "-1");
  const more = m.el.querySelector(".m-presence-more-btn");
  assert.equal(more.getAttribute("aria-label"), "2 more people");
  assert.match(more.textContent, /\+2/);
  m.dispose();
});

test("PresenceStack: live joins, leaves, state change (ring swap) and motion:false end state", async () => {
  const peers = signal(PEERS.slice(0, 2));
  const m = mount(() => h(PresenceStack, { peers, motion: false }));
  await tick();
  assert.equal(m.el.querySelectorAll(".m-presence-item").length, 2);
  assert.ok(m.el.querySelector(".m-presence-more").classList.contains("is-empty"));
  const first = m.el.querySelector('[data-peer="u1"]');
  peers.set([{ ...PEERS[0], state: "away" }, PEERS[1], PEERS[3]]);
  await tick();
  assert.equal(m.el.querySelector('[data-peer="u1"]'), first, "the same node is kept");
  assert.ok(first.classList.contains("is-away"));
  assert.equal(first.querySelectorAll(".m-presence-ring").length, 1);
  assert.ok(first.querySelector(".m-presence-ring.is-away"));
  assert.ok(m.el.querySelector('[data-peer="u4"]'));
  peers.set([PEERS[3]]);
  await tick();
  assert.deepEqual([...m.el.querySelectorAll(".m-presence-item")].map((x) => x.getAttribute("data-peer")), ["u4"]);
  m.dispose();
});

test("PresenceStack: follow (uncontrolled + onFollow), onPeerClick, keyboard roving", async () => {
  const calls = [], clicks = [];
  const m = mount(() => h(PresenceStack, { peers: PEERS.slice(0, 3), motion: false, onFollow: (p) => calls.push(p?.id ?? null), onPeerClick: (p) => clicks.push(p.id) }));
  await tick();
  const [a, b] = m.el.querySelectorAll(".m-presence-item");
  assert.equal(a.getAttribute("aria-pressed"), "false");
  a.click();
  assert.deepEqual(calls, ["u1"]);
  assert.deepEqual(clicks, ["u1"]);
  assert.equal(a.getAttribute("aria-pressed"), "true");
  assert.ok(a.classList.contains("is-following"));
  a.click();
  assert.deepEqual(calls, ["u1", null]);
  a.focus();
  a.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  assert.equal(document.activeElement, b);
  a.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "End", bubbles: true }));
  assert.equal(document.activeElement.getAttribute("data-peer"), "u3");
  m.dispose();
});

test("PresenceStack: texts and parts replaceable or off, palette, layout row", async () => {
  const m = mount(() => h(PresenceStack, {
    peers: PEERS, max: 2, layout: "row", dot: false, typing: false, ring: false, palette: ["cat-1"], tag: (p) => h("i", { class: "own-tag" }, p.name),
    more: (n) => h("b", { class: "own-more" }, `${n}+`),
    labels: { online: "Burada", editing: "yazıyor", group: (n) => `${n} kişi`, more: (n) => `${n} daha` },
  }));
  await tick();
  const root = m.el.querySelector(".m-presence");
  assert.ok(root.classList.contains("m-presence-row"));
  assert.equal(root.getAttribute("aria-label"), "6 kişi");
  const a = m.el.querySelector(".m-presence-item");
  assert.match(a.getAttribute("aria-label"), /Ayşe, Burada, yazıyor/);
  assert.equal(a.getAttribute("data-m-color"), "cat-1");
  assert.equal(m.el.querySelector(".m-presence-dot"), null);
  assert.equal(m.el.querySelector(".m-presence-typing"), null);
  assert.ok(m.el.querySelector(".m-presence-rings.is-off"));
  assert.equal(m.el.querySelector(".own-tag").textContent, "Ayşe");
  assert.equal(m.el.querySelector(".own-more").textContent, "4+");
  assert.equal(m.el.querySelector(".m-presence-more-btn").getAttribute("aria-label"), "4 daha");
  m.dispose();
  const n = mount(() => h(PresenceStack, { peers: PEERS, more: false, tag: false, colorOf: () => "danger" }));
  await tick();
  assert.equal(n.el.querySelector(".m-presence-more"), null);
  assert.equal(n.el.querySelector(".m-presence-tag"), null);
  assert.equal(n.el.querySelector(".m-presence-item").getAttribute("data-m-color"), "danger");
  n.dispose();
});

test("PresenceStack: +N opens a list grouped by state with Follow", async () => {
  const follows = [];
  const m = mount(() => h(PresenceStack, { peers: PEERS, max: 2, motion: false, following: "u4", onFollow: (p) => follows.push(p?.id ?? null) }));
  await tick();
  m.el.querySelector(".m-presence-more-btn").click();
  await tick();
  const panel = document.querySelector(".m-presence-list");
  assert.ok(panel);
  const titles = [...panel.querySelectorAll(".m-presence-group-title")].map((x) => x.textContent);
  assert.deepEqual(titles, ["Online · 3", "Idle · 1", "Away · 1", "Offline · 1"]);
  const rows = panel.querySelectorAll(".m-presence-row");
  assert.equal(rows.length, 6);
  assert.ok(rows[1].classList.contains("is-following"));
  rows[0].querySelector("button").click();
  assert.deepEqual(follows, ["u1"]);
  m.dispose();
});

test("PresenceStack: binds to a PresenceManager-like source, announces joins", async () => {
  const list = signal([{ id: "p1", state: "active", since: 0, meta: { name: "Selin", activity: "viewing" } }]);
  const source = { peers: () => list() };
  assert.equal(peersFromPresence(source)[0].name, "Selin");
  const { announcer } = await import("../../../managers/announcer/index.ts");
  const m = mount(() => h(PresenceStack, { presence: source, announce: true, motion: false }));
  await tick();
  assert.match(m.el.querySelector(".m-presence-item").getAttribute("aria-label"), /Selin, Online, viewing/);
  list.set([...list(), { id: "p2", state: "idle", since: 0, meta: { name: "Kaan" } }]);
  await tick();
  assert.equal(m.el.querySelectorAll(".m-presence-item").length, 2);
  assert.equal(announcer.history()[0].text, "Kaan joined");
  list.set([list()[1]]);
  await tick();
  assert.equal(announcer.history()[0].text, "Selin left");
  assert.equal(PEER_PALETTE.length, 8);
  m.dispose();
});
