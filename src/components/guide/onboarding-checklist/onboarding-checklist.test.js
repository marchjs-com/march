import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { OnboardingChecklist } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });
const STEPS = [
  { id: "profile", title: "Complete your profile", description: "A photo and a bio.", action: "Edit profile" },
  { id: "invite", title: "Invite a teammate", action: "Invite", skippable: true },
  { id: "calendar", title: "Connect your calendar" },
];
const btn = (root, text) => [...root.querySelectorAll("button")].find((b) => b.textContent.includes(text));

test("OnboardingChecklist: heading, ring and \"1 of 3\"; the first unfinished step is open; ARIA of the headers", () => {
  setReducedMotion(true);
  const m = mount(() => h(OnboardingChecklist, { steps: STEPS, done: ["profile"] }));
  const card = m.el.querySelector(".m-ob-card");
  assert.equal(card.tagName, "SECTION");
  assert.equal(document.getElementById(card.getAttribute("aria-labelledby")).textContent, "Get started");
  assert.equal(card.querySelector(".m-ob-count").textContent, "1 of 3");
  assert.equal(card.querySelector(".m-ob-count").getAttribute("aria-live"), "polite");
  assert.ok(card.querySelector(".m-ring"), "the progress ring");
  const rows = card.querySelectorAll(".m-ob-row");
  assert.equal(rows.length, 3);
  assert.equal(rows[0].getAttribute("aria-expanded"), "false");
  assert.equal(rows[1].getAttribute("aria-expanded"), "true", "the first step not done is open");
  assert.ok(rows[0].textContent.includes("Done"), "the check says Done");
  assert.ok(rows[2].textContent.includes("Not done"));
  const panel = document.getElementById(rows[1].getAttribute("aria-controls"));
  assert.equal(panel.getAttribute("role"), "region");
  assert.ok(btn(panel, "Invite") && btn(panel, "Skip"));
  m.dispose();
  setReducedMotion(null);
});

test("OnboardingChecklist: an action returning true marks the step done (bind:done) and opens the next; skip; arrows move between headers", async () => {
  setReducedMotion(true);
  const done = signal([]), log = [];
  const m = mount(() => h(OnboardingChecklist, { steps: STEPS, done: () => done(), setDone: (v) => done.set(v),
    onAction: async (s) => { log.push(s.id); return s.id === "profile"; }, onSkip: (s) => log.push(`skip ${s.id}`) }));
  const card = m.el.querySelector(".m-ob-card");
  btn(card, "Edit profile").click();
  await tick();
  assert.deepEqual(done(), ["profile"]);
  assert.equal(card.querySelector(".m-ob-count").textContent, "1 of 3");
  const rows = card.querySelectorAll(".m-ob-row");
  assert.equal(rows[1].getAttribute("aria-expanded"), "true", "the next step opened");
  btn(card, "Skip").click();
  assert.ok(card.querySelectorAll(".m-ob-step")[1].classList.contains("is-skipped"));
  assert.ok(rows[1].textContent.includes("Skipped"));
  assert.equal(card.querySelector(".m-ob-count").textContent, "2 of 3");
  assert.equal(rows[2].getAttribute("aria-expanded"), "true");
  assert.equal(btn(card, "Start").textContent, "Start", "a step without action text says Start");
  rows[0].focus();
  rows[0].dispatchEvent(key("ArrowDown"));
  assert.equal(document.activeElement, rows[1]);
  rows[0].click();
  assert.equal(rows[0].getAttribute("aria-expanded"), "true", "a click opens another step");
  assert.deepEqual(log, ["profile", "skip invite"]);
  m.dispose();
  setReducedMotion(null);
});

test("OnboardingChecklist: 100% calls onComplete once, celebrates and shows the final message; own labels; a failed action shows its error", async () => {
  const done = signal(["profile", "invite"]), calls = [];
  const m = mount(() => h(OnboardingChecklist, { steps: STEPS, done: () => done(), setDone: (v) => done.set(v),
    celebrate: (el) => calls.push(`burst ${el.className}`), onComplete: () => calls.push("complete"),
    onAction: (s) => (s.id === "calendar" && calls.length === 0 ? Promise.reject(new Error("Calendar offline")) : true),
    labels: { title: "Kurulum", progress: (n, all) => `${n}/${all} adım`, start: "Bağla", complete: "Hazırsınız" } }));
  const card = m.el.querySelector(".m-ob-card");
  assert.equal(card.querySelector(".m-ob-name").textContent, "Kurulum");
  assert.equal(card.querySelector(".m-ob-count").textContent, "2/3 adım");
  btn(card, "Bağla").click();
  await tick();
  assert.equal(card.querySelector("[role=alert]").textContent, "Calendar offline");
  calls.push("retry");
  btn(card, "Bağla").click();
  await tick(5);
  assert.deepEqual(calls, ["retry", "complete", "burst m-ob-ring"]);
  assert.ok(m.el.querySelector(".m-ob").classList.contains("is-complete"));
  assert.equal(card.querySelector(".m-ob-final-title").textContent, "Hazırsınız");
  assert.equal(card.querySelector(".m-ob-list"), null, "the final message replaces the steps");
  m.dispose();
});

test("OnboardingChecklist: folds into the pill and back (focus follows, bind:collapsed), dismiss hides it; floating; motion off", async () => {
  const folded = [], gone = [];
  const m = mount(() => h(OnboardingChecklist, { steps: STEPS, done: ["profile"], floating: true, motion: false, setCollapsed: (v) => folded.push(v), onDismiss: () => gone.push(1) }));
  const root = m.el.querySelector(".m-ob");
  assert.ok(root.classList.contains("m-ob-floating"));
  m.el.querySelector(".m-ob-fold").click();
  await tick();
  const pill = root.querySelector(".m-ob-pill");
  assert.ok(pill, "folded into the pill");
  assert.equal(pill.getAttribute("aria-expanded"), "false");
  assert.equal(pill.getAttribute("aria-label"), "Get started, 1 of 3. Show checklist");
  assert.equal(document.activeElement, pill);
  pill.click();
  await tick();
  assert.equal(document.activeElement, root.querySelector(".m-ob-fold"));
  assert.deepEqual(folded, [true, false]);
  root.querySelector(".m-ob-dismiss").click();
  assert.equal(root.hidden, true);
  assert.deepEqual(gone, [1]);
  m.dispose();
});
