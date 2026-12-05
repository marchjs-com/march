import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { GroupedList } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const PEOPLE = [{ id: "1", name: "Zeynep" }, { id: "2", name: "Ali" }, { id: "3", name: "Ayşe" }, { id: "4", name: "Burak" }, { id: "5", name: "42 Club" }];

test("GroupedList: groups by first letter in order (# last), sticky headers with counts, folding", async () => {
  const folds = [];
  const m = mount(() => h(GroupedList, { items: PEOPLE, motion: false, onCollapsedChange: (ids) => folds.push(ids.join()) }));
  const groups = [...m.el.querySelectorAll(".m-glist-group")].map((g) => g.getAttribute("data-group"));
  assert.deepEqual(groups, ["A", "B", "Z", "#"]);
  const a = m.el.querySelector(".m-glist-group");
  assert.equal(a.querySelectorAll("li").length, 2);
  assert.equal(a.querySelector(".m-glist-count").getAttribute("aria-label"), "2 items");
  const toggle = a.querySelector(".m-glist-toggle");
  assert.equal(toggle.getAttribute("aria-expanded"), "true");
  assert.equal(toggle.getAttribute("aria-controls"), a.querySelector("ul").id);
  toggle.click(); await tick();
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  assert.ok(a.querySelector("ul").hidden);
  toggle.click(); await tick();
  assert.deepEqual(folds, ["A", ""]);
  assert.equal(m.el.querySelector(".m-glist-scroll").getAttribute("aria-label"), "List");
  m.dispose();
});

test("GroupedList: multiple selection with bind:value, open callback, own rows, given groups", async () => {
  const v = signal([]), opened = [];
  const m = mount(() => [
    h(GroupedList, { items: PEOPLE, selection: "multiple", value: v, setValue: (k) => v.set(k), onOpen: (p) => opened.push(p.name), motion: false }),
    h(GroupedList, { groups: [{ id: "todo", title: "To do", items: [{ id: "t1", title: "Write" }] }, { id: "done", title: "Done", items: [] }], row: (it, c) => h("span", { class: "own" }, it.title, c.group), collapsible: false, counts: false }),
  ]);
  const rows = m.el.querySelectorAll(".m-glist")[0].querySelectorAll(".m-glist-row");
  rows[0].click(); rows[1].click(); await tick();
  assert.deepEqual(v(), ["2", "3"]);
  assert.equal(rows[0].getAttribute("aria-pressed"), "true");
  assert.deepEqual(opened, ["Ali", "Ayşe"]);
  rows[0].click(); await tick();
  assert.deepEqual(v(), ["3"]);
  const second = m.el.querySelectorAll(".m-glist")[1];
  assert.equal(second.querySelector(".own").textContent, "Writetodo");
  assert.equal(second.querySelector(".m-glist-toggle"), null, "not collapsible");
  assert.equal(second.querySelector(".m-glist-count"), null);
  assert.deepEqual([...second.querySelectorAll(".m-glist-title")].map((x) => x.textContent), ["To do", "Done"]);
  m.dispose();
});

test("GroupedList: index rail, sortable grips, empty state, Turkish grouping", async () => {
  locale.set("tr");
  const m = mount(() => [
    h(GroupedList, { items: [{ id: "a", name: "Çiğdem" }, { id: "b", name: "can" }, { id: "c", name: "İpek" }], index: true, sortable: true, motion: false }),
    h(GroupedList, { items: [], labels: { empty: "Kişi yok" } }),
  ]);
  const [a, b] = m.el.querySelectorAll(".m-glist");
  assert.deepEqual([...a.querySelectorAll(".m-glist-group")].map((g) => g.getAttribute("data-group")), ["C", "Ç", "İ"]);
  assert.ok(a.querySelector(".m-index-rail"), "the rail");
  assert.equal(a.querySelectorAll(".m-glist-grip").length, 3);
  assert.equal(a.querySelector("li").getAttribute("tabindex"), "0", "sortable rows take the keyboard");
  assert.equal(b.querySelector(".m-empty-title").textContent, "Kişi yok");
  m.dispose();
  locale.set("en");
});
