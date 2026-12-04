import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { TranslatedText, languageName } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const button = (root) => root.querySelector(".m-trx-switch");

test("TranslatedText: shows the translation with its language; the switch shows the original in its own", async () => {
  const seen = [];
  const m = mount(() => h(TranslatedText, { original: "Merhaba dünya", text: "Hello world", from: "tr", to: "en", source: "MT", onShowOriginalChange: (v) => seen.push(v) }));
  const root = m.el.querySelector(".m-trx"), text = root.querySelector(".m-trx-text");
  assert.equal(text.textContent, "Hello world");
  assert.equal(text.getAttribute("lang"), "en");
  assert.match(root.querySelector(".m-trx-note").textContent, /Translated from/);
  assert.match(root.querySelector(".m-trx-note").textContent, /MT/);
  assert.equal(button(root).textContent, "Show original");
  button(root).click();
  await tick();
  assert.equal(text.textContent, "Merhaba dünya");
  assert.equal(text.getAttribute("lang"), "tr");
  assert.equal(button(root).textContent, "Show translation");
  assert.deepEqual(seen, [true]);
  m.dispose();
});

test("TranslatedText: the hook translates (loading, then text); a failure keeps the original with a retry", async () => {
  let fail = true, calls = 0;
  const translate = async (o, from, to) => { calls++; if (fail) throw new Error("x"); return `${o} → ${to}`; };
  const m = mount(() => h(TranslatedText, { original: "Selam", from: "tr", to: "de", translate }));
  const root = m.el.querySelector(".m-trx");
  assert.ok(root.querySelector(".m-skel, [aria-busy], .m-skeleton") || root.querySelector("[role=status]"), "loading shows");
  await tick(); await tick();
  assert.equal(root.querySelector(".m-trx-text").textContent, "Selam", "failure: the original");
  assert.ok(root.querySelector(".m-trx-bar.is-failed"));
  fail = false;
  button(root).click();
  await tick(); await tick();
  assert.equal(calls, 2);
  assert.equal(root.querySelector(".m-trx-text").textContent, "Selam → de");
  assert.equal(root.querySelector(".m-trx-text").getAttribute("lang"), "de");
  m.dispose();
});

test("TranslatedText: bind:showOriginal, RTL direction, own labels, no bar; no translation = original only", async () => {
  const orig = signal(false);
  const m = mount(() => [
    h(TranslatedText, { original: "مرحبا", text: "Hi", from: "ar", to: "en", showOriginal: orig, setShowOriginal: (v) => orig.set(v), labels: { showOriginal: "Asıl" }, swap: false }),
    h(TranslatedText, { original: "Only", bar: false }),
  ]);
  const [a, b] = m.el.querySelectorAll(".m-trx");
  assert.equal(button(a).textContent, "Asıl");
  orig.set(true);
  assert.equal(a.querySelector(".m-trx-text").getAttribute("dir"), "rtl");
  assert.equal(b.querySelector(".m-trx-text").textContent, "Only");
  assert.equal(b.querySelector(".m-trx-bar"), null);
  m.dispose();
});

test("languageName: a code becomes a name in the reader's language", () => {
  assert.equal(languageName("tr", "en"), "Turkish");
  assert.equal(languageName(undefined, "en"), "");
});
