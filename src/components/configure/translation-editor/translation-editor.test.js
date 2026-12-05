import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { TranslationEditor, parsePlural, previewPlural, pluralCategories, langDir } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const CAT = {
  en: { "cart.title": "Cart", "cart.items": "{n, plural, one {# item} other {# items}}", "cart.empty": "Your cart is empty" },
  tr: { "cart.title": "Sepet", "cart.items": "{n, plural, other {# ürün}}" },
  ar: { "cart.title": "السلة", "cart.items": "{n, plural, one {عنصر واحد} other {# عناصر}}" },
};

test("plural helpers: parse, preview, categories, direction", () => {
  const p = parsePlural(CAT.en["cart.items"]);
  assert.equal(p.variable, "n");
  assert.deepEqual([...p.cases.keys()], ["one", "other"]);
  assert.equal(previewPlural(CAT.en["cart.items"], 1, "en"), "1 item");
  assert.equal(previewPlural("You have {n, plural, =0 {no mail} other {# mails}}!", 0, "en"), "You have no mail!");
  assert.deepEqual(pluralCategories("tr"), ["one", "other"]);
  assert.equal(pluralCategories("ar").length, 6);
  assert.equal(langDir("ar"), "rtl");
  assert.equal(langDir("tr-TR"), "ltr");
});

test("TranslationEditor: missing keys and plural forms per language; edits write bind:catalogs", async () => {
  const cats = signal(CAT), target = signal("tr"), filter = signal("all");
  const m = mount(() => h(TranslationEditor, { get catalogs() { return cats(); }, setCatalogs: (v) => cats.set(v), get target() { return target(); }, setTarget: (v) => target.set(v), get filter() { return filter(); }, setFilter: (v) => filter.set(v) }));
  await tick();
  const rows = () => [...m.el.querySelectorAll(".m-i18n-row")];
  assert.equal(rows().length, 3);
  filter.set("missing");
  await tick();
  assert.deepEqual(rows().map((r) => r.getAttribute("data-key")), ["cart.empty", "cart.items"], "tr lacks the 'one' form and the empty text");
  const ta = rows()[0].querySelector("textarea");
  assert.equal(ta.getAttribute("aria-label"), "Translation of cart.empty");
  ta.value = "Sepetiniz boş";
  ta.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  ta.dispatchEvent(new globalThis.Event("change", { bubbles: true }));
  await tick();
  assert.equal(cats().tr["cart.empty"], "Sepetiniz boş");
  target.set("ar");
  await tick();
  assert.equal(rows().find((r) => r.getAttribute("data-key") === "cart.items").querySelector(".m-i18n-target").getAttribute("dir"), "rtl");
  m.dispose();
});
