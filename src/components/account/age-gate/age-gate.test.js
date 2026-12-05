import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { AgeGate, ageOn, fieldOrder } = await import("./index.ts");
const { storage } = await import("../../../managers/storage/index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const NOW = new Date(2026, 5, 15, 12, 0);
const now = () => NOW;
const button = (root, text) => [...root.querySelectorAll("button")].find((b) => b.textContent.includes(text));
const type = (input, text) => { input.value = text; input.dispatchEvent(new globalThis.Event("input", { bubbles: true })); };
const key = (k) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });
const fill = (root, d, m, y) => { type(root.querySelector(".m-age-day input"), d); type(root.querySelector(".m-age-month input"), m); type(root.querySelector(".m-age-year input"), y); };

test("ageOn: whole years against the clock; a 29 February birthday counts from 1 March; field order follows the locale", () => {
  assert.equal(ageOn("2008-06-15", NOW), 18, "the birthday itself counts");
  assert.equal(ageOn("2008-06-16", NOW), 17, "one day short");
  assert.equal(ageOn("2008-02-29", new Date(2026, 1, 28)), 17, "28 February of a common year: not yet");
  assert.equal(ageOn("2008-02-29", new Date(2026, 2, 1)), 18, "1 March: the birthday has passed");
  assert.equal(ageOn("2008-02-29", new Date(2028, 1, 29)), 20, "a leap year has the day itself");
  assert.deepEqual(fieldOrder("en-US"), ["month", "day", "year"]);
  assert.deepEqual(fieldOrder("tr"), ["day", "month", "year"]);
  assert.deepEqual(fieldOrder("ja"), ["year", "month", "day"]);
});

test("AgeGate: a labelled group with three fields in the locale's order; old enough shows the content and calls onPass without the date", async () => {
  const passed = [];
  const m = mount(() => h(AgeGate, { now, locale: "tr", onPass: (r) => passed.push(r) }, h("p", { class: "secret" }, "Content")));
  const root = m.el.querySelector(".m-age");
  const group = root.querySelector("[role=group]");
  assert.equal(document.getElementById(group.getAttribute("aria-labelledby")).textContent, "Age check");
  assert.deepEqual([...root.querySelectorAll(".m-age-fields .m-field")].map((f) => f.className.match(/m-age-(\w+)/)[1]), ["day", "month", "year"]);
  assert.equal(root.querySelector(".m-age-year input").getAttribute("autocomplete"), "bday-year");
  assert.equal(root.querySelector(".secret"), null, "the content waits behind the gate");
  assert.ok(root.textContent.includes("We don't store your date of birth."));
  fill(root, "15", "06", "2008");
  root.querySelector(".m-age-year input").dispatchEvent(key("Enter"));
  await tick();
  assert.ok(root.classList.contains("is-passed"));
  assert.ok(root.querySelector(".secret"));
  assert.deepEqual(passed, [{ age: 18 }], "no birth date unless asked");
  m.dispose();
});

test("AgeGate: errors for a missing, impossible or future date; too young is blocked with an exit and a retry", async () => {
  const log = [];
  const m = mount(() => h(AgeGate, { now, minAge: 21, retry: true, onBlock: (r) => log.push(["block", r.age]), onExit: () => log.push(["exit"]) }));
  const root = m.el.querySelector(".m-age");
  button(root, "Continue").click();
  await tick();
  assert.equal(root.querySelector(".m-age-error").textContent, "Enter your full date of birth.");
  assert.equal(root.querySelector(".m-age-error").getAttribute("role"), "alert");
  fill(root, "30", "02", "2000");
  button(root, "Continue").click();
  await tick();
  assert.equal(root.querySelector(".m-age-error").textContent, "That is not a real date.");
  fill(root, "01", "01", "2027");
  button(root, "Continue").click();
  await tick();
  assert.equal(root.querySelector(".m-age-error").textContent, "That date is in the future.");
  fill(root, "16", "06", "2005");
  button(root, "Continue").click();
  await tick();
  assert.ok(root.classList.contains("is-blocked"));
  assert.ok(root.textContent.includes("You must be 21 or older"));
  assert.deepEqual(log, [["block", 20]]);
  button(root, "Leave").click();
  button(root, "I entered it wrong").click();
  await tick();
  assert.ok(root.classList.contains("is-ask"));
  assert.equal(root.querySelector(".m-age-year input").value, "", "fields cleared");
  assert.deepEqual(log.at(-1), ["exit"]);
  m.dispose();
});

test("AgeGate: yes / no mode; a remembered pass opens the gate next time; keepBirthDate hands the date over and stores it", async () => {
  storage().session.removeSync("gate-test");
  const passed = [];
  const a = mount(() => h(AgeGate, { now, mode: "confirm", remember: "session", storageKey: "gate-test", onPass: (r) => passed.push(r) }, "Ok"));
  const root = a.el.querySelector(".m-age");
  assert.ok(root.textContent.includes("Are you 18 or older?"));
  button(root, "Yes, I am").click();
  await tick();
  assert.ok(root.classList.contains("is-passed"));
  assert.deepEqual(passed, [{ age: undefined }]);
  assert.deepEqual(storage().session.getSync("gate-test"), { passed: true, minAge: 18 });
  a.dispose();
  const b = mount(() => h(AgeGate, { now, remember: "session", storageKey: "gate-test" }, "Ok"));
  assert.ok(b.el.querySelector(".m-age").classList.contains("is-passed"), "remembered");
  b.dispose();
  const c = mount(() => h(AgeGate, { now, minAge: 21, remember: "session", storageKey: "gate-test" }, "Ok"));
  assert.ok(c.el.querySelector(".m-age").classList.contains("is-ask"), "a pass for 18 does not open a gate of 21");
  fill(c.el, "01", "02", "1990");
  button(c.el, "Continue").click();
  await tick();
  assert.deepEqual(storage().session.getSync("gate-test"), { passed: true, minAge: 21 }, "the date is not stored");
  c.dispose();
  const kept = [];
  const d = mount(() => h(AgeGate, { now, keepBirthDate: true, remember: "session", storageKey: "gate-test2", onPass: (r) => kept.push(r) }));
  assert.equal(d.el.querySelector(".m-age-privacy"), null);
  fill(d.el, "01", "02", "1990");
  button(d.el, "Continue").click();
  await tick();
  assert.deepEqual(kept, [{ age: 36, birthDate: "1990-02-01" }]);
  assert.equal(storage().session.getSync("gate-test2").birthDate, "1990-02-01");
  d.dispose();
});

test("AgeGate: picker mode, own labels and icons, blocked content, motion off and own motion", async () => {
  setReducedMotion(null);
  const played = [];
  const m = mount(() => [
    h(AgeGate, { now, mode: "picker", motion: false, icons: { gate: false }, labels: { title: "Yaş", submit: "Gir" } }),
    h(AgeGate, { now, mode: "confirm", blockedContent: h("p", { class: "own-block" }, "Hayır"), motion: (el, state) => { played.push(state); } }),
  ]);
  const [a, b] = m.el.querySelectorAll(".m-age");
  assert.ok(a.querySelector(".m-date"), "a DatePicker");
  assert.equal(a.querySelector(".m-age-icon"), null);
  assert.ok(a.textContent.includes("Yaş") && button(a, "Gir"));
  button(a, "Gir").click();
  await tick();
  assert.equal(a.querySelector(".m-age-error").textContent, "Enter your full date of birth.");
  button(b, "No").click();
  await tick();
  assert.ok(b.querySelector(".own-block"));
  assert.deepEqual(played, ["blocked"]);
  m.dispose();
  setReducedMotion(true);
});
