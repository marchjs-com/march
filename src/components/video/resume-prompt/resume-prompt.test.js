import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { ResumePrompt } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 5));

test("ResumePrompt: shows the time, the watched bar, and focuses Resume", async () => {
  const open = signal(false);
  const m = mount(() => h(ResumePrompt, { open, position: 754, duration: 2580, title: "The Lighthouse", image: "/p.jpg", motion: false }));
  assert.equal(m.el.querySelector(".m-resume-panel"), null);
  open.set(true);
  assert.equal(m.el.querySelector(".m-resume-go").textContent.trim(), "Resume from 12:34");
  assert.equal(m.el.querySelector(".m-resume-restart").textContent.trim(), "Start over");
  assert.equal(m.el.querySelector(".m-resume-time").textContent, "12:34 of 43:00");
  const bar = m.el.querySelector("[role=progressbar]");
  assert.equal(bar.getAttribute("aria-valuetext"), "12:34 of 43:00");
  assert.equal(Math.round(Number(bar.getAttribute("aria-valuenow"))), 29);
  const panel = m.el.querySelector(".m-resume-panel");
  assert.equal(panel.getAttribute("aria-labelledby"), m.el.querySelector(".m-resume-title").id);
  await tick();
  assert.equal(document.activeElement, m.el.querySelector(".m-resume-go"));
  m.dispose();
});

test("ResumePrompt: Resume gives the position, Start over calls back", () => {
  const got = [];
  const m = mount(() => h(ResumePrompt, { open: true, position: 90, duration: 600, motion: false, onResume: (s) => got.push(s), onRestart: () => got.push("restart") }));
  m.el.querySelector(".m-resume-go").click();
  m.el.querySelector(".m-resume-restart").click();
  assert.deepEqual(got, [90, "restart"]);
  m.dispose();
});

test("ResumePrompt: no bar, own texts, no title, class", () => {
  const m = mount(() => h(ResumePrompt, { open: true, position: 65, duration: 600, progress: false, class: "mine", motion: false,
    labels: { resume: (t) => `Continue at ${t}`, restart: "From the top" } }));
  assert.ok(m.el.querySelector(".m-resume").classList.contains("mine"));
  assert.equal(m.el.querySelector("[role=progressbar]"), null);
  assert.equal(m.el.querySelector(".m-resume-title"), null);
  assert.equal(m.el.querySelector(".m-resume-panel").getAttribute("aria-label"), "Resume playback");
  assert.equal(m.el.querySelector(".m-resume-go").textContent.trim(), "Continue at 1:05");
  assert.equal(m.el.querySelector(".m-resume-restart").textContent.trim(), "From the top");
  m.dispose();
});
