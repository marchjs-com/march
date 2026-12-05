import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { LoanCalculator, amortize } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("amortize: equal payments, equal principal, zero rate", () => {
  const a = amortize(100000, 6, 12);
  assert.equal(a.months.length, 12);
  assert.equal(a.payment.toFixed(2), "8606.64");
  assert.equal(a.months.at(-1).balance, 0);
  const l = amortize(120000, 12, 12, "linear");
  assert.equal(l.payment, 11200, "10 000 principal + 1 % of 120 000");
  assert.ok(l.lastPayment < l.payment);
  assert.equal(amortize(1200, 0, 12).interest, 0);
});

test("LoanCalculator: figures follow the binds; the method switches the payment label", async () => {
  const amount = signal(100000), method = signal("annuity");
  const seen = [];
  const m = mount(() => h(LoanCalculator, { currency: "USD", rate: 6, months: 12, get amount() { return amount(); }, setAmount: (v) => amount.set(v),
    get method() { return method(); }, setMethod: (v) => method.set(v), onSummary: (s) => seen.push(s.payment) }));
  await tick();
  const pay = () => m.el.querySelector(".m-loan-pay").textContent;
  assert.match(pay(), /Monthly payment/);
  assert.match(pay(), /\$8,606\.64/);
  amount.set(200000);
  await tick();
  assert.match(pay(), /\$17,213\.2\d/);
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Equal principal").click();
  await tick();
  assert.equal(method(), "linear");
  assert.match(pay(), /First monthly payment/);
  assert.match(m.el.querySelector(".m-loan-note").textContent, /estimate/);
  assert.ok(seen.length >= 3);
  m.dispose();
});

test("LoanCalculator: a changed amount glides (a tween starts) when motion is on", async () => {
  setReducedMotion(false);
  const amount = signal(100000);
  const m = mount(() => h(LoanCalculator, { currency: "USD", rate: 6, months: 12, chart: false, get amount() { return amount(); }, setAmount: (v) => amount.set(v) }));
  await tick();
  const first = m.el.querySelector(".m-loan-pay").textContent;
  amount.set(200000);
  await tick(16);
  const mid = m.el.querySelector(".m-loan-pay").textContent;
  assert.ok(!mid.includes("$17,213.2"), "not an instant jump");
  assert.notEqual(first, undefined);
  m.dispose();
  setReducedMotion(true);
});
