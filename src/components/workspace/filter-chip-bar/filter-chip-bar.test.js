import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { FilterChipBar } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });
const OPTS = [{ value: "open", label: "Open", count: 12 }, { value: "mine", label: "Mine", count: 3 }, { value: "urgent", label: "Urgent", count: 1200 }, { value: "old", label: "Old", disabled: true }];
const hits = (el) => [...el.querySelectorAll(".m-chip2-hit")];

test("FilterChipBar: multiple toggles with counts, bind:value, clear all, toolbar name", async () => {
  const v = signal([]), seen = [];
  const m = mount(() => h(FilterChipBar, { options: OPTS, value: v, setValue: (x) => v.set(x), onChange: (x) => seen.push(x.join("+")), motion: false }));
  const bar = m.el.querySelector(".m-filter-bar");
  assert.equal(bar.getAttribute("role"), "toolbar");
  assert.equal(bar.getAttribute("aria-label"), "Filters");
  assert.equal(m.el.querySelector(".m-filter-chip-count").textContent, "12");
  hits(m.el)[0].click(); await tick();
  hits(m.el)[1].click(); await tick();
  assert.deepEqual(v(), ["open", "mine"]);
  assert.equal(hits(m.el)[0].getAttribute("aria-pressed"), "true");
  assert.ok(hits(m.el)[3].disabled, "a disabled filter");
  const clear = [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Clear all");
  assert.ok(clear);
  clear.click(); await tick();
  assert.deepEqual(v(), []);
  assert.ok(![...m.el.querySelectorAll("button")].some((b) => b.textContent === "Clear all"), "nothing selected: no clear");
  assert.deepEqual(seen, ["open", "open+mine", ""]);
  m.dispose();
});

test("FilterChipBar: single choice, removable applied chips first, Delete takes one off, own labels", async () => {
  const v = signal("mine");
  const m = mount(() => h(FilterChipBar, { options: OPTS, value: v, setValue: (x) => v.set(x), multiple: false, removable: true, selectedFirst: true, counts: false, motion: false,
    labels: { bar: "Süzgeç", remove: (l) => `${l} çıkar`, clearAll: "Sıfırla" } }));
  assert.equal(m.el.querySelector(".m-filter-chip-count"), null, "counts off");
  assert.equal(hits(m.el)[0].textContent, "Mine", "selected first");
  assert.equal(m.el.querySelector(".m-chip2-x").getAttribute("aria-label"), "Mine çıkar");
  hits(m.el)[1].click(); await tick();
  assert.equal(v(), "open", "single: the new one replaces it");
  hits(m.el)[0].click(); await tick();
  assert.equal(v(), null, "pressing it again turns it off");
  hits(m.el)[2].click(); await tick();
  const first = hits(m.el)[0];
  first.dispatchEvent(key("Delete")); await tick();
  assert.equal(v(), null);
  assert.equal(m.el.querySelector(".m-filter-bar").getAttribute("aria-label"), "Süzgeç");
  m.dispose();
});

test("FilterChipBar: overflow menu keeps the first chips and the selected ones; wrap; motion hook", async () => {
  const appeared = [];
  const m = mount(() => [
    h(FilterChipBar, { options: OPTS, value: ["urgent"], overflow: "menu", max: 1, motion: (el, i) => appeared.push(i) }),
    h(FilterChipBar, { options: OPTS, overflow: "wrap", motion: false }),
  ]);
  await tick();
  const [a, b] = m.el.querySelectorAll(".m-filter-bar");
  assert.deepEqual(hits(a).map((x) => /^[A-Za-z]+/.exec(x.textContent)[0]), ["Open", "Urgent"], "first chip + the selected one");
  const more = a.querySelector(".m-filter-bar-more");
  assert.ok(more, "+N menu");
  assert.equal(more.getAttribute("aria-label"), "2 more filters");
  assert.ok(b.classList.contains("m-filter-bar-wrap"));
  assert.deepEqual(appeared, [0, 1], "each chip appears through the motion hook");
  m.dispose();
});
