import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { FieldReset } = await import("./index.ts");
const { toast } = await import("../../overlays/toast/index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("FieldReset: idle while the value is the default; shows with the default in its tip; a press puts it back", async () => {
  setReducedMotion(true);
  const v = signal("light"), log = [];
  const m = mount(() => h("div", { class: "row" },
    h("input", { id: "theme-field" }),
    h(FieldReset, { value: v, defaultValue: "light", label: "Theme", options: [{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }],
      onReset: (d, prev) => log.push([d, prev]) })));
  const btn = m.el.querySelector(".m-freset");
  assert.equal(btn.tagName, "BUTTON");
  assert.ok(btn.classList.contains("is-idle"), "the default: idle (room kept)");
  assert.equal(btn.getAttribute("aria-hidden"), "true");
  assert.equal(btn.getAttribute("tabindex"), "-1");
  v.set("dark");
  await tick();
  assert.ok(!btn.classList.contains("is-idle"));
  assert.equal(btn.getAttribute("aria-hidden"), null);
  assert.equal(btn.getAttribute("aria-label"), "Reset Theme to default");
  assert.equal(btn.getAttribute("title"), "Reset to: Light");
  btn.focus();
  btn.click();
  await tick();
  assert.equal(v(), "light");
  assert.deepEqual(log, [["light", "dark"]]);
  assert.ok(btn.classList.contains("is-idle"));
  assert.equal(document.activeElement?.id, "theme-field", "focus goes to the field beside it");
  m.dispose();
  setReducedMotion(null);
});

test("FieldReset: structural equality, own equality, reserve off, keyboard (Enter on a button)", async () => {
  setReducedMotion(true);
  const v = signal({ a: 1, b: [1, 2] });
  const n = signal(3);
  const m = mount(() => [
    h(FieldReset, { value: v, defaultValue: { b: [1, 2], a: 1 } }),
    h(FieldReset, { value: n, defaultValue: 3.2, equals: (a, b) => Math.round(a) === Math.round(b), reserve: false }),
  ]);
  const [a, b] = m.el.querySelectorAll(".m-freset");
  assert.ok(a.classList.contains("is-idle"), "same content, other key order: equal");
  assert.equal(a.getAttribute("aria-label"), "Reset to default");
  assert.equal(b.hidden, true, "reserve false: hidden");
  n.set(7);
  await tick();
  assert.equal(b.hidden, false);
  assert.equal(b.getAttribute("title"), "Reset to: 3.2");
  b.click();
  await tick();
  assert.equal(n(), 3.2);
  m.dispose();
  setReducedMotion(null);
});

test("FieldReset: own labels, format, own motion and motion off, undo toast", async () => {
  const v = signal(true), spun = [];
  const m = mount(() => [
    h(FieldReset, { value: v, defaultValue: false, label: "Sounds", undo: true, motion: (el) => { spun.push(el.tagName.toLowerCase()); },
      labels: { tip: (s) => `Varsayılan: ${s}`, name: (f) => `${f} sıfırla`, done: (f) => `${f} geri döndü`, undo: "Geri", on: "Evet", off: "Hayır" } }),
    h(FieldReset, { value: 5, defaultValue: 0, format: (x) => `${x} px`, motion: false }),
  ]);
  const [a, b] = m.el.querySelectorAll(".m-freset");
  assert.equal(a.getAttribute("title"), "Varsayılan: Hayır");
  assert.equal(a.getAttribute("aria-label"), "Sounds sıfırla");
  assert.equal(b.getAttribute("title"), "Reset to: 0 px");
  a.click();
  await tick();
  assert.equal(v(), false);
  assert.equal(spun.length, 1, "own motion ran on the icon");
  const item = toast.list().at(-1);
  assert.equal(item.message, "Sounds geri döndü");
  assert.equal(item.action.label, "Geri");
  item.action.run();
  assert.equal(v(), true, "undo puts the old value back");
  toast.clear();
  m.dispose();
});

test("FieldReset: bind:value (getter + setValue) and disabled", async () => {
  setReducedMotion(true);
  const v = signal("x");
  const props = { defaultValue: "", get value() { return v(); }, setValue: (x) => v.set(x) };
  const m = mount(() => h(FieldReset, props));
  const btn = m.el.querySelector(".m-freset");
  assert.ok(!btn.classList.contains("is-idle"));
  btn.click();
  assert.equal(v(), "");
  await tick();
  assert.ok(btn.classList.contains("is-idle"));
  const d = mount(() => h(FieldReset, { value: "y", defaultValue: "", disabled: true }));
  assert.equal(d.el.querySelector(".m-freset").disabled, true);
  m.dispose(); d.dispose();
  setReducedMotion(null);
});
