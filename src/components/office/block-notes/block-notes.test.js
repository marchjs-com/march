import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (CI runs in English)
const { locale } = await import("../../../core/i18n.ts");
locale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { BlockNotes, blocksFromMarkdown, blocksToMarkdown } = await import("./index.ts");
const { createCollab, memoryRoom } = await import("../../../collab/index.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k, o = {}) => el.dispatchEvent(new Event("keydown", { bubbles: true, cancelable: true, key: k, ...o }));
const tick = () => new Promise((r) => setTimeout(r, 0));
const MD = "# Haftalık plan\n\nBu hafta **üç** iş var.\n\n- [ ] Bütçeyi bitir\n- [x] Tasarımı onayla\n\n> Az ama öz.\n\n1. Pazartesi\n2. Salı\n";

test("BlockNotes: Markdown in, blocks drawn by type, Markdown out", async () => {
  let api;
  const m = mount(() => h(BlockNotes, { markdown: MD, motion: false, api: (a) => { api = a; } }));
  await tick();
  const types = [...m.el.querySelectorAll(".m-bn-block")].map((b) => b.dataset.type);
  assert.deepEqual(types, ["h1", "paragraph", "todo", "todo", "quote", "numbered", "numbered"]);
  assert.ok(m.el.querySelector(".m-bn-todo.is-done"), "a ticked to-do");
  assert.equal(m.el.querySelector(".m-bn-h1 .m-bn-text").textContent, "Haftalık plan");
  assert.ok(m.el.querySelector(".m-bn-paragraph .m-bn-text strong"), "inline bold kept");
  assert.equal([...m.el.querySelectorAll(".m-bn-num")].map((n) => n.textContent).join(" "), "1. 2.");
  assert.equal(api.markdown().trim(), MD.trim());
  assert.equal(blocksToMarkdown(blocksFromMarkdown("- a\n- b")).trim(), "- a\n- b");
  m.dispose();
});

test("BlockNotes: api insert / remove with undo; bind:blocks follows", async () => {
  const page = signal([]);
  let api;
  const m = mount(() => h(BlockNotes, { blocks: page, setBlocks: (v) => page.set(v), markdown: "Merhaba", motion: false, api: (a) => { api = a; } }));
  await tick();
  const id = api.insert({ type: "callout", text: "Dikkat" });
  assert.equal(page().length, 2);
  assert.ok(m.el.querySelector(".m-bn-callout"));
  api.undo();
  await tick();
  assert.equal(page().length, 1);
  api.redo();
  await tick();
  assert.equal(page()[1].id, id);
  api.remove(id);
  assert.equal(page().length, 1);
  m.dispose();
});

test("BlockNotes: Escape selects a block, Delete removes it, Alt+Shift+Down moves it", async () => {
  let api;
  const m = mount(() => h(BlockNotes, { markdown: "bir\n\niki\n\nüç", motion: false, api: (a) => { api = a; } }));
  await tick();
  const [first] = api.blocks();
  const ed = m.el.querySelector(`[data-id="${first.id}"] .m-bn-text`);
  key(ed, "ArrowDown", { altKey: true, shiftKey: true });
  assert.deepEqual(api.blocks().map((b) => b.text), ["iki", "bir", "üç"]);
  key(ed, "Escape");
  assert.ok(m.el.querySelector(`[data-id="${first.id}"]`).classList.contains("is-selected"));
  key(m.el.querySelector(".m-bn-list"), "Delete");
  assert.deepEqual(api.blocks().map((b) => b.text), ["iki", "üç"]);
  m.dispose();
});

test("BlockNotes: readonly has no gutter; labels name the editor", async () => {
  const m = mount(() => h(BlockNotes, { markdown: "Salt okunur", readonly: true, motion: false, labels: { editor: "Toplantı notu" } }));
  await tick();
  assert.equal(m.el.querySelector(".m-bn-gutter"), null);
  assert.equal(m.el.querySelector(".m-bn-text").getAttribute("contenteditable"), "false");
  assert.equal(m.el.querySelector(".m-bn-list").getAttribute("aria-label"), "Toplantı notu");
  m.dispose();
});

// Rule "data changes animate": a new block rises in on the engine (here through the motion hook); motion off is still
test("BlockNotes: an added block plays enter through the motion hook", async () => {
  const seen = [];
  let api;
  const m = mount(() => h(BlockNotes, { markdown: "Bir", motion: (_el, kind) => { seen.push(kind); }, api: (a) => { api = a; } }));
  await tick();
  api.insert("todo");
  assert.ok(seen.includes("enter"), seen.join(","));
  m.dispose();
});

test("BlockNotes: two people write one page through march/collab; undo takes back only one's own", async () => {
  const room = memoryRoom();
  const a = createCollab({ actor: "A", name: "Ada", base: { blocks: {} }, transport: room.join() });
  const b = createCollab({ actor: "B", name: "Can", base: { blocks: {} }, transport: room.join() });
  let one, two;
  const m = mount(() => [
    h(BlockNotes, { collab: a, markdown: "# Ortak not\n\nİlk paragraf.", motion: false, api: (x) => { one = x; } }),
    h(BlockNotes, { collab: b, motion: false, api: (x) => { two = x; } }),
  ]);
  await tick(); await tick();
  assert.equal(two.markdown().trim(), "# Ortak not\n\nİlk paragraf.");
  const mine = two.insert({ type: "todo", text: "Can'ın görevi" });
  const yours = one.insert({ type: "bulleted", text: "Ada'nın maddesi" }, one.blocks()[0].id);
  await tick(); await tick();
  assert.deepEqual(one.blocks().map((x) => x.id), two.blocks().map((x) => x.id), "both see the same order");
  assert.ok(one.blocks().some((x) => x.id === mine) && two.blocks().some((x) => x.id === yours));
  b.setPresence({ selection: [yours] });
  await tick();
  assert.ok(m.el.querySelector(`[data-id="${yours}"] .m-bn-peer`), "Can shows beside the block");
  one.undo();
  await tick(); await tick();
  assert.ok(!two.blocks().some((x) => x.id === yours), "Ada's insert is undone everywhere");
  assert.ok(two.blocks().some((x) => x.id === mine), "Can's block stays");
  m.dispose();
});
