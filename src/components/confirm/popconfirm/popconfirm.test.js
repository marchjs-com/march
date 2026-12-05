import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { Popconfirm } = await import("./index.ts");
const { Button } = await import("../../actions/button/index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const panelOf = () => document.querySelector(".m-popc-panel");
const press = (el) => el.dispatchEvent(new Event("pointerdown", { bubbles: true }));
const esc = (el) => { const e = new Event("keydown", { bubbles: true, cancelable: true }); Object.assign(e, { key: "Escape" }); el.dispatchEvent(e); };
const btn = (text) => [...panelOf().querySelectorAll("button")].find((b) => b.textContent.includes(text));

test("Popconfirm: the child opens a dialog named by the question; danger focuses Cancel; Confirm runs and closes, focus back", async () => {
  let removed = 0;
  const m = mount(() => h(Popconfirm, { tone: "danger", title: "Delete this comment?", description: "Replies stay.", onConfirm: () => { removed++; } },
    h(Button, { class: "trg" }, "Delete")));
  const trg = m.el.querySelector(".trg");
  assert.equal(trg.getAttribute("aria-haspopup"), "dialog");
  trg.click();
  await tick();
  const panel = panelOf();
  assert.equal(panel.getAttribute("role"), "dialog");
  assert.equal(panel.getAttribute("aria-label"), "Delete this comment?");
  assert.equal(document.getElementById(panel.getAttribute("aria-describedby")).textContent, "Replies stay.");
  assert.equal(document.activeElement, btn("Cancel"), "danger: Cancel first");
  assert.ok(btn("Delete").classList.contains("m-btn-danger"));
  assert.ok(panel.querySelector(".m-popc-icon"), "the warning icon");
  btn("Delete").click();
  await tick();
  assert.equal(removed, 1);
  assert.equal(panelOf(), null);
  assert.equal(document.activeElement, trg, "focus back on the trigger");
  m.dispose();
});

test("Popconfirm: Cancel, Escape and an outside press cancel with their reason; Confirm is focused without danger", async () => {
  const why = [];
  const m = mount(() => h(Popconfirm, { trigger: "Publish", title: "Publish now?", onCancel: (w) => why.push(w), onConfirm: () => {} }));
  const trg = m.el.querySelector("button");
  trg.click();
  await tick();
  assert.equal(document.activeElement, btn("Confirm"), "not danger: Confirm first");
  btn("Cancel").click();
  assert.equal(panelOf(), null);
  trg.click();
  await tick();
  esc(btn("Confirm"));
  assert.equal(panelOf(), null);
  trg.click();
  await tick();
  press(document.body);
  assert.equal(panelOf(), null);
  assert.deepEqual(why, ["cancel", "escape", "outside"]);
  m.dispose();
});

test("Popconfirm: a pending promise keeps it open and busy (outside press ignored); a rejection shows the error; own labels", async () => {
  let finish, fail = true;
  const m = mount(() => h(Popconfirm, { trigger: "Archive", motion: false, icon: false,
    labels: { title: "Arşivlensin mi?", confirm: "Arşivle", cancel: "Kalsın", error: "Arşivlenemedi" },
    onConfirm: () => new Promise((ok, no) => { finish = () => (fail ? no(new Error("Offline")) : ok()); }) }));
  m.el.querySelector("button").click();
  await tick();
  const panel = panelOf();
  assert.ok(panel.classList.contains("m-popover-m-none"));
  assert.equal(panel.getAttribute("aria-label"), "Arşivlensin mi?");
  assert.equal(panel.querySelector(".m-popc-icon"), null);
  btn("Arşivle").click();
  await tick();
  assert.equal(btn("Arşivle").getAttribute("aria-busy"), "true");
  assert.ok(btn("Kalsın").disabled);
  press(document.body);
  assert.ok(panelOf(), "busy: stays open");
  finish();
  await tick();
  assert.equal(panelOf().querySelector("[role=alert]").textContent, "Arşivlenemedi: Offline");
  fail = false;
  btn("Arşivle").click();
  await tick();
  finish();
  await tick();
  assert.equal(panelOf(), null, "closed after success");
  m.dispose();
});

test("Popconfirm: controlled open (bind:open) and disabled", async () => {
  const open = signal(false), seen = [];
  const m = mount(() => [
    h(Popconfirm, { trigger: "A", open: () => open(), setOpen: (v) => { seen.push(v); open.set(v); }, onConfirm: () => {} }),
    h(Popconfirm, { trigger: h(Button, { class: "off" }, "B"), disabled: true }),
  ]);
  open.set(true);
  await tick();
  assert.ok(panelOf());
  btn("Cancel").click();
  assert.deepEqual(seen, [false]);
  assert.equal(panelOf(), null);
  m.el.querySelector(".off").click();
  await tick();
  assert.equal(panelOf(), null, "disabled: does not open");
  m.dispose();
});
