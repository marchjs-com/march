import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { QrCode } = await import("./index.ts");
const { qr } = await import("../../../qr/index.ts");
locale.set("en");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));

test("QrCode: draws bands and three eyes, role img with the value as name", () => {
  let code = null;
  const m = mount(() => h(QrCode, { value: "https://hadi.app/i/7Q2", motion: false, onCode: (c) => { code = c; } }));
  const card = m.el.querySelector(".m-qr-card");
  assert.equal(card.getAttribute("role"), "img");
  assert.equal(card.getAttribute("aria-label"), "QR code: https://hadi.app/i/7Q2");
  assert.equal(m.el.querySelectorAll(".m-qr-eye").length, 3);
  assert.ok(m.el.querySelectorAll(".m-qr-band").length >= 3);
  assert.equal(code.version, qr("https://hadi.app/i/7Q2").version);
  const svg = m.el.querySelector(".m-qr-svg");
  assert.equal(svg.getAttribute("viewBox"), `0 0 ${code.size + 4} ${code.size + 4}`, "margin 2 by default");
  m.dispose();
});

test("QrCode: a logo raises the error correction to H and clears the centre", () => {
  let a = null, b = null;
  const m = mount(() => [h(QrCode, { value: "HELLO", motion: false, onCode: (c) => { a = c; } }), h(QrCode, { value: "HELLO", logo: h("b", { class: "own-logo" }), motion: false, onCode: (c) => { b = c; } })]);
  assert.equal(a.ecc, "M");
  assert.equal(b.ecc, "H");
  assert.ok(m.el.querySelector(".m-qr-logo .own-logo"));
  assert.ok(m.el.querySelectorAll(".m-qr")[1].classList.contains("has-logo"));
  m.dispose();
});

test("QrCode: shapes, eyes, colours, background and caption", () => {
  const m = mount(() => h(QrCode, { value: "abc", shape: "dot", eyes: "circle", color: "brand-blue", eyeColor: "brand-pink", background: "none", caption: "Scan", label: "Join", motion: false }));
  const root = m.el.querySelector(".m-qr");
  assert.equal(root.getAttribute("data-m-color"), "brand-blue");
  assert.ok(root.classList.contains("m-qr-bg-none"));
  assert.equal(m.el.querySelector(".m-qr-card").getAttribute("data-m-eye-color"), "brand-pink");
  assert.equal(m.el.querySelectorAll(".m-qr-eye circle").length, 6);
  assert.match(m.el.querySelector(".m-qr-band").getAttribute("d"), /a\.45/);
  assert.equal(m.el.querySelector("figcaption").textContent, "Scan");
  assert.equal(m.el.querySelector(".m-qr-card").getAttribute("aria-label"), "Join");
  m.dispose();
});

test("QrCode: a live value redraws; motion off swaps at once", async () => {
  const v = signal("one");
  const m = mount(() => h(QrCode, { value: v, motion: false }));
  const first = m.el.querySelector(".m-qr-svg");
  v.set("two two two two two two two two two two two two two two two two two two two two");
  await tick();
  const svgs = m.el.querySelectorAll(".m-qr-svg");
  assert.equal(svgs.length, 1);
  assert.notEqual(svgs[0], first);
  m.dispose();
});

test("QrCode: too long a text shows the fallback and calls onError", () => {
  let err = null;
  const long = "x".repeat(3000);
  const m = mount(() => [h(QrCode, { value: long, motion: false, onError: (e) => { err = e; } }), h(QrCode, { value: long, fallback: (e) => h("i", { class: "own-fb" }, e.name), motion: false })]);
  assert.ok(err instanceof RangeError);
  assert.match(m.el.querySelector(".m-qr-error").textContent, /too long/);
  assert.equal(m.el.querySelector(".own-fb").textContent, "RangeError");
  assert.equal(m.el.querySelector(".m-qr-svg"), null);
  m.dispose();
});

test("QrCode: own reveal function gets the svg; reveal false draws without it", () => {
  const phases = [];
  const m = mount(() => [h(QrCode, { value: "a", reveal: (el, phase) => { phases.push([el.tagName.toLowerCase(), phase]); } }), h(QrCode, { value: "b", reveal: false })]);
  assert.deepEqual(phases, [["svg", "enter"]]);
  assert.equal(m.el.querySelectorAll(".m-qr-svg").length, 2);
  m.dispose();
});
