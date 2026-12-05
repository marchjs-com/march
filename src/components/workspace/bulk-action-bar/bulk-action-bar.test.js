import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { BulkActionBar } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });

test("BulkActionBar: hidden while nothing is selected; shows the count, select all, clear and the actions", async () => {
  setReducedMotion(true);
  const n = signal(0), log = [];
  const m = mount(() => h(BulkActionBar, { count: n, total: 12, onSelectAll: () => log.push("all"), onClear: () => { log.push("clear"); n.set(0); },
    actions: [{ id: "archive", label: "Archive", showLabel: true, onSelect: () => log.push("archive") }] }));
  const bar = m.el.querySelector(".m-bulk-bar");
  assert.equal(bar.tagName, "SECTION");
  assert.equal(bar.getAttribute("aria-label"), "Bulk actions");
  assert.equal(bar.hidden, true);
  n.set(3);
  await tick();
  assert.equal(bar.hidden, false);
  assert.ok(bar.classList.contains("is-open"));
  assert.equal(bar.querySelector(".m-bulk-bar-said").textContent, "3 selected");
  const all = [...bar.querySelectorAll("button")].find((b) => /Select all 12/.test(b.textContent));
  assert.ok(all, "select all N");
  all.click();
  const clear = bar.querySelector(".m-bulk-bar-clear");
  assert.equal(clear.getAttribute("aria-label"), "Clear selection");
  assert.ok(m.el.textContent.includes("Archive"));
  n.set(12);
  await tick();
  assert.ok(![...bar.querySelectorAll("button")].some((b) => /Select all/.test(b.textContent)), "all selected: no select all");
  bar.dispatchEvent(key("Escape"));
  assert.deepEqual(log, ["all", "clear"]);
  await tick();
  assert.equal(bar.hidden, true);
  m.dispose();
  setReducedMotion(null);
});

test("BulkActionBar: own labels, inline placement, motion off and own motion", async () => {
  const n = signal(0), played = [];
  const m = mount(() => [
    h(BulkActionBar, { count: n, placement: "inline", motion: false, labels: { selected: (c) => `${c} dosya`, bar: "Dosyalar", clear: "Bırak" }, onClear: () => {} }),
    h(BulkActionBar, { count: n, motion: (el, shown) => { played.push(shown); } }),
  ]);
  const [a, b] = m.el.querySelectorAll(".m-bulk-bar");
  assert.ok(a.classList.contains("m-bulk-bar-inline"));
  assert.ok(b.classList.contains("m-bulk-bar-floating"));
  n.set(2);
  await tick();
  assert.equal(a.getAttribute("aria-label"), "Dosyalar");
  assert.equal(a.querySelector(".m-bulk-bar-said").textContent, "2 dosya");
  assert.equal(a.querySelector(".m-bulk-bar-clear").getAttribute("aria-label"), "Bırak");
  assert.equal(b.querySelector(".m-bulk-bar-clear"), null, "no onClear: no clear button");
  n.set(0);
  await tick();
  assert.deepEqual(played, [true, false], "own motion runs on show and hide");
  assert.equal(a.hidden, true);
  m.dispose();
});
