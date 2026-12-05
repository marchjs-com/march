import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { BoardingPass } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const BASE = { passenger: "Ayşe Yılmaz", carrier: "HADİ Air", number: "HD 204", date: "2026-12-12", from: { code: "IST", city: "İstanbul", time: "09:40" }, to: { code: "NAV", city: "Nevşehir", time: "11:05" }, gate: "B12", seat: "12A" };

test("BoardingPass: route, facts, status and a QR code", async () => {
  const m = mount(() => h(BoardingPass, { ...BASE, status: "delayed", statusText: "Delayed 25 min" }));
  await tick();
  assert.equal(m.el.querySelector(".m-bpass-route").getAttribute("aria-label"), "From İstanbul to Nevşehir");
  assert.deepEqual([...m.el.querySelectorAll(".m-bpass-code")].map((c) => c.textContent), ["IST", "NAV"]);
  assert.match(m.el.querySelector(".m-bpass-status").textContent, /Delayed 25 min/);
  assert.ok(m.el.querySelector(".m-bpass").classList.contains("is-delayed"));
  const facts = [...m.el.querySelectorAll(".m-bpass-fact")].map((f) => f.textContent);
  assert.ok(facts.includes("SeatSeat".slice(0, 4) + "12A"));
  assert.ok(!facts.some((f) => f.startsWith("Zone")), "a missing fact is left out");
  assert.ok(m.el.querySelector(".m-qr"), "QrCode drawn");
  m.dispose();
});

test("BoardingPass: flips to its back through bind:side; wallet is a hook", async () => {
  const side = signal("front");
  let wallet = 0;
  const m = mount(() => h(BoardingPass, { ...BASE, notes: "Bag drop closes 45 min before.", get side() { return side(); }, setSide: (v) => side.set(v), onWallet: () => wallet++ }));
  await tick();
  [...m.el.querySelectorAll("button")].find((b) => b.textContent.includes("Add to wallet")).click();
  assert.equal(wallet, 1);
  [...m.el.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Show the back").click();
  await tick();
  assert.equal(side(), "back");
  assert.ok(m.el.querySelector(".m-bpass-card").classList.contains("is-flipped"));
  assert.equal(m.el.querySelector(".m-bpass-face.is-front").getAttribute("aria-hidden"), "true");
  assert.match(m.el.querySelector(".m-bpass-notes").textContent, /Bag drop/);
  m.dispose();
});
