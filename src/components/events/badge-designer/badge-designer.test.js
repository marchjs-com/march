import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { BadgeDesigner, parsePeople } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("parsePeople: semicolons, tabs or commas, empty lines skipped", () => {
  assert.deepEqual(parsePeople("Ayşe Yılmaz; Speaker; HADİ\n\nMert\tGuest\nCan, Host, Nar"), [
    { name: "Ayşe Yılmaz", role: "Speaker", org: "HADİ" }, { name: "Mert", role: "Guest" }, { name: "Can", role: "Host", org: "Nar" },
  ]);
});

test("BadgeDesigner: a badge per person at its real size, with the event and a QR code", async () => {
  const people = signal([{ name: "Ayşe Yılmaz", role: "Speaker", org: "HADİ" }, { name: "Mert Kaya" }]);
  const size = signal("card");
  const m = mount(() => h(BadgeDesigner, { event: "Meetup", get people() { return people(); }, setPeople: (v) => people.set(v), get size() { return size(); }, setSize: (v) => size.set(v) }));
  await tick();
  const cards = () => [...m.el.querySelectorAll(".m-pp-flow .m-badge-card")];
  assert.equal(cards().length, 2);
  assert.equal(cards()[0].getAttribute("aria-label"), "Badge of Ayşe Yılmaz");
  assert.equal(cards()[0].style.getPropertyValue("inline-size"), "86mm");
  assert.match(cards()[0].textContent, /Meetup.*Ayşe Yılmaz.*Speaker.*HADİ/);
  assert.ok(cards()[0].querySelector(".m-qr"));
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Lanyard").click();
  await tick();
  assert.equal(size(), "lanyard");
  assert.equal(cards()[0].style.getPropertyValue("block-size"), "140mm");
  m.dispose();
});

test("BadgeDesigner: the list text writes bind:people", async () => {
  const people = signal([]);
  const m = mount(() => h(BadgeDesigner, { get people() { return people(); }, setPeople: (v) => people.set(v), qr: false }));
  await tick();
  const ta = m.el.querySelector("textarea");
  ta.value = "Ece; Host\nDeniz";
  ta.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  ta.dispatchEvent(new globalThis.Event("change", { bubbles: true }));
  await tick();
  assert.deepEqual(people(), [{ name: "Ece", role: "Host" }, { name: "Deniz" }]);
  assert.equal(m.el.querySelectorAll(".m-pp-flow .m-badge-card").length, 2);
  m.dispose();
});
