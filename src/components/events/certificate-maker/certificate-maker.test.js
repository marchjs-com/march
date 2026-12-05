import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { CertificateMaker } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("CertificateMaker: a page per name with the words, signers and a verification code", async () => {
  const m = mount(() => h(CertificateMaker, { names: ["Ayşe Yılmaz", "Mert Kaya"], event: "March workshop", date: "2026-12-05", text: "12 hours",
    signers: [{ name: "Deniz Ak", title: "Host" }], verify: (n) => `https://example.com/v/${encodeURIComponent(n)}` }));
  await tick();
  const pages = [...m.el.querySelectorAll(".m-pp-flow .m-cert-page")];
  assert.equal(pages.length, 2);
  assert.equal(pages[0].getAttribute("aria-label"), "Certificate for Ayşe Yılmaz");
  assert.match(pages[0].textContent, /Certificate of participation.*This is to certify that.*Ayşe Yılmaz.*took part in March workshop.*12 hours.*December 5, 2026.*Deniz Ak.*Host/);
  assert.ok(pages[0].querySelector(".m-qr"));
  assert.ok(Number.parseFloat(pages[0].style.getPropertyValue("block-size")) > 500, "one landscape page tall");
  m.dispose();
});

test("CertificateMaker: names and look through the binds", async () => {
  const names = signal(["A"]), look = signal("classic");
  const m = mount(() => h(CertificateMaker, { get names() { return names(); }, setNames: (v) => names.set(v), get look() { return look(); }, setLook: (v) => look.set(v) }));
  await tick();
  const ta = m.el.querySelector("textarea");
  ta.value = "Ece\n\nCan ";
  ta.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  ta.dispatchEvent(new globalThis.Event("change", { bubbles: true }));
  await tick();
  assert.deepEqual(names(), ["Ece", "Can"]);
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Modern").click();
  await tick();
  assert.equal(look(), "modern");
  assert.ok(m.el.querySelector(".m-pp-flow .m-cert-page").classList.contains("is-modern"));
  m.dispose();
});
