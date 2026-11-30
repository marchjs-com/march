import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const { StatusBar } = await import("./index.ts");
const { command } = await import("../../../managers/command/index.ts");

test("StatusBar: start and end sides, buttons from actions and commands, tones, live text", async () => {
  const line = signal(1), saved = signal("Kaydedildi");
  let picked = 0, ran = 0;
  const c = command({ id: "sb.format", title: "Format", run: () => { ran++; } });
  const m = mount(() => h(StatusBar, { label: "Editor status", items: [
    { id: "branch", text: "main", onSelect: () => picked++, title: "Switch branch" },
    { id: "errors", text: "2", tone: "danger" },
    { id: "pos", side: "end", text: () => `Ln ${line()}` },
    { id: "fmt", side: "end", command: "sb.format" },
    { id: "save", side: "end", text: saved, live: true, tone: "success" },
  ] }));
  await tick(); await tick();
  const bar = m.el.querySelector(".m-sbar");
  assert.equal(bar.getAttribute("role"), "region");
  assert.equal(bar.getAttribute("aria-label"), "Editor status");
  const end = bar.querySelector(".m-sbar-end");
  assert.ok(end.textContent.includes("Ln 1") && end.textContent.includes("Format"));
  line.set(7);
  assert.ok(end.textContent.includes("Ln 7"));
  const [branch] = bar.querySelectorAll("button.m-sbar-item");
  branch.click();
  assert.equal(picked, 1);
  [...bar.querySelectorAll("button.m-sbar-item")].find((b) => b.textContent === "Format").click();
  await tick();
  assert.equal(ran, 1);
  assert.ok(bar.querySelector(".m-sbar-item.is-danger"));
  saved.set("Kaydediliyor…");
  await tick();
  assert.equal(bar.querySelector('[role="status"]').textContent, "Kaydediliyor…");
  m.dispose();
  c.dispose();
});

test("StatusBar: dot off or your own, more menu label, overflow off", async () => {
  const tone = signal("success");
  const items = [{ id: "save", text: "Saved", tone }, { id: "plain", text: "UTF-8" }];
  const off = mount(() => h(StatusBar, { items, dot: false }));
  await tick();
  assert.equal(off.el.querySelector(".m-sbar-dot"), null);
  off.dispose();
  const own = mount(() => h(StatusBar, { items, pulse: false, moreLabel: "Other states", overflow: false, dot: (tn, it) => h("b", {}, () => `${it.id}:${tn()}`) }));
  await tick(); await tick();
  assert.equal(own.el.querySelector(".m-sbar-dot"), null);
  const marks = own.el.querySelectorAll(".m-sbar-dot-own");
  assert.equal(marks.length, 2);
  assert.equal(marks[0].textContent, "save:success");
  tone.set("busy");
  assert.equal(marks[0].textContent, "save:busy");
  assert.equal(own.el.querySelector(".m-sbar-more button").getAttribute("aria-label"), "Other states");
  assert.equal(own.el.querySelectorAll(".m-sbar-item[hidden]").length, 0);
  own.dispose();
  tone.set("success");
  const def = mount(() => h(StatusBar, { items }));
  await tick();
  assert.equal(def.el.querySelectorAll(".m-sbar-dot").length, 2);
  assert.match(def.el.querySelector(".m-sbar-more button").getAttribute("aria-label"), /More status|Diğer durum/);
  def.dispose();
});

test("StatusBar: a title given later still shows a hint; a command the user may not run is hidden", async () => {
  const hint = signal("");
  const allowed = signal(false);
  const c = command({ id: "sb.secret", title: "Secret", can: () => allowed(), run: () => {} });
  const m = mount(() => h(StatusBar, { items: [{ id: "enc", text: "UTF-8", title: () => hint() }, { id: "sec", command: "sb.secret" }] }));
  await tick(); await tick();
  hint.set("File encoding");
  const enc = [...m.el.querySelectorAll(".m-sbar-item")].find((x) => x.textContent === "UTF-8");
  enc.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
  await tick();
  assert.equal(document.querySelector('[role="tooltip"]')?.textContent, "File encoding");
  enc.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
  m.dispose();
  // overflow off: every item would stay in the bar, so only the permission hides it
  const all = mount(() => h(StatusBar, { overflow: false, items: [{ id: "sec", command: "sb.secret" }] }));
  await tick(); await tick();
  const sec = all.el.querySelector(".m-sbar-item");
  assert.equal(sec.hidden, true);
  allowed.set(true);
  assert.equal(sec.hidden, false);
  all.dispose();
  // no room (the test DOM has no widths): the items go to the "…" menu, but not one the user may not run
  allowed.set(false);
  const more = mount(() => h(StatusBar, { items: [{ id: "enc", text: "UTF-8" }, { id: "sec", command: "sb.secret" }] }));
  await tick(); await tick();
  more.el.querySelector(".m-sbar-more button").click();
  await tick();
  const entries = [...document.querySelectorAll('[role="menuitem"]')].map((x) => x.textContent);
  assert.ok(entries.includes("UTF-8"), entries.join());
  assert.ok(!entries.includes("Secret"), entries.join());
  more.dispose();
  c.dispose();
});
