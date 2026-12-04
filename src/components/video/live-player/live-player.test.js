import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { mediaPlayer } = await import("../../../av/index.ts");
const { LivePlayer, liveEdge } = await import("./index.ts");
const mounted = [], players = [];
afterEach(() => { for (const d of mounted.splice(0)) try { d(); } catch {} for (const p of players.splice(0)) try { p.dispose(); } catch {} document.body.textContent = ""; });
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); mounted.push(dispose); return { el, dispose }; };
// the test DOM has no media element API: a virtual player (march/av without an element) whose window is 600 s long
const virtual = () => { const p = mediaPlayer(null, { manager: false }); p.attach = () => {}; const load = p.load; p.load = (it) => load({ ...it, duration: 600 }); players.push(p); return p; };
const msgs = [{ id: "1", text: "Hello from Izmir", time: Date.now(), senderName: "Ada" }];

test("LivePlayer: LIVE badge, viewers, chat beside; Go live once behind, announced", () => {
  const p = virtual(), viewers = signal(1250);
  const m = mount(() => h(LivePlayer, { src: "demo:live", title: "Night concert", live: true, viewers, messages: msgs, onSend: () => {}, player: { player: p } }));
  const root = m.el.querySelector(".m-lp");
  assert.ok(root.classList.contains("is-chatting") && root.classList.contains("is-live"));
  assert.equal(root.querySelector(".m-lp-badge").textContent.trim(), "LIVE");
  assert.equal(root.querySelector(".m-lp-viewers").getAttribute("aria-label"), "1.3K watching");
  assert.match(root.querySelector(".m-lp-chat").textContent, /Hello from Izmir/);
  assert.ok(root.querySelector(".m-lp-composer"));
  assert.equal(liveEdge(p), 600);
  assert.ok(root.querySelector(".m-lp-golive"), "at 0 of a 600 s window: behind");
  root.querySelector(".m-lp-golive").click();
  assert.equal(Math.round(p.time()), 600);
  assert.equal(root.querySelector(".m-lp-golive"), null);
  assert.equal(m.el.querySelector(".m-lp-status").textContent, "Live");
  p.seek(100);
  assert.equal(m.el.querySelector(".m-lp-status").textContent, "Behind the live broadcast");
});

test("LivePlayer: the chat button hides the chat (bind); parts off; own labels", () => {
  const chat = signal(true);
  const m = mount(() => h(LivePlayer, { src: "demo:live", live: true, messages: msgs, "bind:chat": chat, player: { player: virtual() }, labels: { live: "ON AIR", chat: "Talk" } }));
  const root = m.el.querySelector(".m-lp");
  assert.equal(root.querySelector(".m-lp-badge").textContent.trim(), "ON AIR");
  const btn = root.querySelector(".m-lp-chat-btn");
  assert.equal(btn.getAttribute("aria-label"), "Talk");
  btn.click();
  assert.equal(chat(), false);
  assert.equal(root.querySelector(".m-lp-chat"), null);
  assert.equal(root.querySelector(".m-lp-composer"), null);
  const m2 = mount(() => h(LivePlayer, { src: "demo:live", live: true, viewers: 5, messages: msgs, player: { player: virtual() }, class: "mine",
    parts: { badge: false, viewers: false, goLive: false, chat: false } }));
  const r2 = m2.el.querySelector(".m-lp");
  assert.ok(r2.classList.contains("mine"));
  for (const sel of [".m-lp-badge", ".m-lp-viewers", ".m-lp-golive", ".m-lp-chat", ".m-lp-chat-btn"]) assert.equal(r2.querySelector(sel), null, sel);
});

test("LivePlayer: not live: no badge, no Go live", () => {
  const m = mount(() => h(LivePlayer, { src: "demo:vod", live: false, player: { player: virtual() } }));
  const root = m.el.querySelector(".m-lp");
  assert.equal(root.querySelector(".m-lp-badge"), null);
  assert.equal(root.querySelector(".m-lp-golive"), null);
  assert.equal(root.classList.contains("is-chatting"), false);
});
