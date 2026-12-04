import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { UpdatePrompt } = await import("./index.ts");
const { swState } = await import("../../../sw/index.ts");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const card = () => document.querySelector(".m-update-prompt");

test("UpdatePrompt: follows march/sw: a card in the bottom corner (toast layer) while a new version waits", async () => {
  swState.set("ready");
  const [el, dispose] = mount(() => h(UpdatePrompt, {}));
  assert.equal(card(), null, "nothing while there is no update");
  swState.set("update");
  const c = card();
  assert.ok(c.classList.contains("m-update-prompt-card") && c.classList.contains("m-update-prompt-bottom"));
  assert.ok(c.closest('[data-layer="toast"]'));
  assert.equal(c.getAttribute("role"), "region");
  assert.equal(document.getElementById(c.getAttribute("aria-labelledby")).textContent, "A new version is ready");
  assert.equal(el.querySelector(".m-update-prompt-live").textContent, "A new version is ready");
  assert.equal(c.querySelector(".m-update-prompt-reload").textContent.trim(), "Reload");
  assert.equal(c.querySelector(".m-update-prompt-later").textContent.trim(), "Later");
  swState.set("ready");
  await wait(400);
  assert.ok(!card(), "gone after its exit");
  dispose();
  swState.set("off");
});

test("UpdatePrompt: driven by state: progress while installing, Reload calls onUpdate (busy, no reload of its own)", async () => {
  const state = signal("installing"), progress = signal(40);
  let updates = 0, done;
  const [, dispose] = mount(() => h(UpdatePrompt, { state, progress, position: "inline", version: "2.4", onUpdate: () => { updates++; return new Promise((r) => { done = r; }); } }));
  const c = card();
  assert.equal(c.dataset.state, "installing");
  assert.match(c.querySelector(".m-update-prompt-title").textContent, /Getting the new version…\s*Version 2\.4/);
  const bar = c.querySelector("[role=progressbar]");
  assert.equal(bar.getAttribute("aria-valuenow"), "40");
  progress.set(null);
  assert.equal(bar.getAttribute("aria-valuenow"), null, "indeterminate");
  assert.equal(c.querySelector(".m-update-prompt-reload"), null, "no Reload until ready");
  state.set("ready");
  assert.equal(c.querySelector("[role=progressbar]"), null);
  const reload = c.querySelector(".m-update-prompt-reload");
  reload.click();
  assert.equal(updates, 1);
  assert.equal(reload.getAttribute("aria-busy"), "true");
  done(); await wait(0);
  assert.notEqual(reload.getAttribute("aria-busy"), "true");
  dispose();
});

test("UpdatePrompt: Later and Escape snooze it, it comes back after `snooze` ms; snooze false has no Later", async () => {
  const until = [];
  const [, dispose] = mount(() => h(UpdatePrompt, { state: "ready", snooze: 30, motion: false, onSnooze: (u) => until.push(u) }));
  card().querySelector(".m-update-prompt-later").click();
  assert.equal(card(), null, "away");
  assert.equal(until.length, 1);
  assert.ok(until[0] > Date.now() - 5);
  await wait(60);
  assert.ok(card(), "back after the snooze");
  card().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(card(), null, "Escape is Later");
  dispose();

  const [, dispose2] = mount(() => h(UpdatePrompt, { state: "ready", snooze: false }));
  assert.equal(card().querySelector(".m-update-prompt-later"), null);
  card().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.ok(card(), "stays");
  dispose2();
});

test("UpdatePrompt: band, what's new list, own texts and icon, motion off", () => {
  const [, dispose] = mount(() => h(UpdatePrompt, { state: "ready", variant: "band", position: "top", notes: ["Faster search", "Dark charts"], notesOpen: true, icon: false, motion: "none",
    texts: { title: "Yeni sürüm hazır", reload: "Yenile", later: "Sonra", whatsNew: "Yenilikler" } }));
  const c = card();
  assert.ok(c.classList.contains("m-update-prompt-band") && c.classList.contains("m-update-prompt-top"));
  assert.equal(c.querySelector(".m-update-prompt-icon"), null);
  assert.match(c.querySelector(".m-update-prompt-title").textContent, /Yeni sürüm hazır/);
  assert.equal(c.querySelector(".m-update-prompt-reload").textContent.trim(), "Yenile");
  const notes = c.querySelector("details.m-update-prompt-notes");
  assert.ok(notes.open);
  assert.match(notes.querySelector("summary").textContent, /Yenilikler/);
  assert.deepEqual([...notes.querySelectorAll("li")].map((li) => li.textContent), ["Faster search", "Dark charts"]);
  dispose();
});
