import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { ProfileCompletion } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

const STEPS = [
  { id: "photo", label: "Add a photo", weight: 2, done: true },
  { id: "bio", label: "Write a short bio", hint: "Two sentences are enough", weight: 1 },
  { id: "phone", label: "Verify your phone", weight: 3, action: "Verify" },
  { id: "skills", label: "List your skills", weight: 4, done: true },
];
const done = (list, id) => list.map((s) => (s.id === id ? { ...s, done: true } : s));

test("ProfileCompletion: the percent from the weights, steps ticked, the next best step highlighted, weights shown", () => {
  const m = mount(() => h(ProfileCompletion, { steps: STEPS, onAction: () => {} }));
  const root = m.el.querySelector(".m-completion");
  assert.equal(root.tagName, "SECTION");
  assert.equal(document.getElementById(root.getAttribute("aria-labelledby")).textContent, "Complete your profile");
  const ring = root.querySelector(".m-completion-meter svg");
  assert.equal(ring.getAttribute("aria-label"), "Profile completion: 60% of 100", "6 of 10 weight");
  assert.equal(root.querySelector(".m-completion-sub").textContent, "2 steps left");
  const steps = [...root.querySelectorAll(".m-completion-step")];
  assert.deepEqual(steps.map((s) => s.classList.contains("is-done")), [true, false, false, true]);
  assert.ok(steps[0].textContent.includes("Done"), "a done step says so");
  assert.ok(steps[1].textContent.includes("To do"));
  const next = root.querySelector(".is-next");
  assert.equal(next.dataset.step, "phone", "the open step that adds the most");
  assert.ok(next.textContent.includes("Next best step"));
  assert.equal(next.querySelector(".m-completion-weight").textContent, "+30%");
  assert.ok(next.querySelector(".m-completion-action").classList.contains("m-btn-primary"));
  assert.equal(next.querySelector(".m-completion-action").getAttribute("aria-label"), "Verify: Verify your phone");
  assert.equal(steps[0].querySelector(".m-completion-action"), null, "no action on a done step");
  m.dispose();
});

test("ProfileCompletion: an action is a hook with a busy button and its error", async () => {
  const calls = [];
  let fail;
  const m = mount(() => h(ProfileCompletion, { steps: STEPS, onAction: (s) => { calls.push(s.id); return new Promise((_, no) => { fail = no; }); } }));
  const button = m.el.querySelector('[data-step="bio"] .m-completion-action');
  button.click();
  await tick();
  assert.deepEqual(calls, ["bio"]);
  assert.equal(button.getAttribute("aria-busy"), "true");
  fail(new Error("Could not open the editor"));
  await tick(); await tick();
  assert.equal(button.getAttribute("aria-busy"), null);
  assert.equal(m.el.querySelector('[data-step="bio"] .m-completion-error').textContent, "Could not open the editor");
  m.dispose();
});

test("ProfileCompletion: reaching 100% folds the list, calls onComplete once, and the toggle shows it again", async () => {
  const steps = signal(STEPS);
  let completed = 0;
  const m = mount(() => h(ProfileCompletion, { steps, onComplete: () => { completed++; } }));
  const list = m.el.querySelector(".m-completion-steps");
  steps.set(done(steps(), "bio"));
  await tick();
  assert.equal(m.el.querySelector(".m-completion-sub").textContent, "1 step left");
  assert.equal(completed, 0);
  steps.set(done(steps(), "phone"));
  await tick();
  assert.equal(completed, 1);
  assert.ok(m.el.querySelector(".m-completion").classList.contains("is-complete"));
  assert.ok(m.el.querySelector(".m-completion-title").textContent.includes("Your profile is complete"));
  assert.equal(list.hidden, true, "folded");
  const toggle = m.el.querySelector(".m-completion-toggle");
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  toggle.click();
  await tick();
  assert.equal(list.hidden, false);
  assert.equal(toggle.textContent, "Hide steps");
  steps.set([...steps()]);
  await tick();
  assert.equal(completed, 1, "only once");
  m.dispose();
});

test("ProfileCompletion: starting complete does not call onComplete; bar variant, own labels, no weights, no next, collapse off", () => {
  let completed = 0;
  const all = STEPS.map((s) => ({ ...s, done: true }));
  const m = mount(() => [
    h(ProfileCompletion, { class: "a", steps: all, onComplete: () => { completed++; } }),
    h(ProfileCompletion, { class: "b", steps: STEPS, variant: "bar", weights: false, next: false, collapse: false, onAction: () => {},
      labels: { title: "Profilini tamamla", left: (n) => `${n} adım kaldı`, action: "Ekle", meter: "Profil" } }),
  ]);
  assert.equal(completed, 0);
  assert.equal(m.el.querySelector(".a .m-completion-steps").hidden, true, "folded from the start");
  const b = m.el.querySelector(".b");
  assert.ok(b.classList.contains("m-completion-bar"));
  assert.equal(b.querySelector("[role=progressbar]").getAttribute("aria-label"), "Profil");
  assert.equal(b.querySelector(".m-completion-title").textContent, "Profilini tamamla");
  assert.equal(b.querySelector(".m-completion-sub").textContent, "2 adım kaldı");
  assert.equal(b.querySelector(".m-completion-weight"), null);
  assert.equal(b.querySelector(".is-next"), null);
  assert.equal(b.querySelector('[data-step="bio"] .m-completion-action').textContent, "Ekle");
  m.dispose();
});

test("ProfileCompletion: own motion folds the list; motion off folds at once", async () => {
  setReducedMotion(false);
  const played = [];
  const a = signal(STEPS), b = signal(STEPS);
  const m = mount(() => [
    h(ProfileCompletion, { class: "own", steps: a, celebrate: false, motion: (el, complete) => { played.push([el.className, complete]); } }),
    h(ProfileCompletion, { class: "off", steps: b, motion: false }),
  ]);
  a.set(a().map((s) => ({ ...s, done: true })));
  b.set(b().map((s) => ({ ...s, done: true })));
  await tick();
  assert.deepEqual(played, [["m-completion-steps", true]]);
  assert.equal(m.el.querySelector(".off .m-completion-steps").hidden, true);
  setReducedMotion(true);
  m.dispose();
});
