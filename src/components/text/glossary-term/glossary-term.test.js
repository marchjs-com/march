import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { GlossaryTerm, setGlossary, addGlossary, glossaryEntry } = await import("./index.ts");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("glossary: keys and aliases match without case; addGlossary adds", () => {
  setGlossary({ Signal: { title: "Sinyal", definition: "A value.", aliases: ["sinyal"] } });
  assert.equal(glossaryEntry("SIGNAL").definition, "A value.");
  assert.equal(glossaryEntry("Sinyal").title, "Sinyal");
  assert.equal(glossaryEntry("nope"), undefined);
  addGlossary({ KVKK: "Law 6698." });
  assert.equal(glossaryEntry("kvkk").title, "KVKK");
  assert.equal(glossaryEntry("signal").definition, "A value.");
});

test("GlossaryTerm: focus shows the definition card linked with aria-describedby; Escape hides", async () => {
  setGlossary({ signal: { title: "Sinyal", definition: "A value that updates what reads it.", aliases: ["sinyal"] } });
  const m = mount(() => h("p", null, "Bir ", h(GlossaryTerm, null, "sinyal"), "."));
  await tick();
  const word = m.el.querySelector(".m-gloss");
  assert.equal(word.getAttribute("role"), "term");
  assert.equal(word.getAttribute("tabindex"), "0");
  assert.ok(word.classList.contains("m-gloss-dotted"));
  word.dispatchEvent(new globalThis.FocusEvent("focusin", { bubbles: true }));
  await tick();
  const tip = document.querySelector(".m-gloss-tip");
  assert.ok(tip, "the tip shows on focus");
  assert.equal(tip.getAttribute("role"), "tooltip");
  assert.equal(tip.querySelector(".m-gloss-title").textContent, "Sinyal");
  assert.match(tip.querySelector(".m-gloss-def").textContent, /updates/);
  assert.equal(word.getAttribute("aria-describedby"), tip.id);
  word.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await tick();
  assert.equal(document.querySelector(".m-gloss-tip"), null);
  m.dispose();
});

test("GlossaryTerm: an own definition wins, href makes a link, no definition means no tip", async () => {
  setGlossary({});
  const m = mount(() => [
    h(GlossaryTerm, { definition: "Own meaning.", href: "/glossary#flow", variant: "highlight", title: false }, "flow"),
    h(GlossaryTerm, { term: "unknown" }, "word"),
  ]);
  await tick();
  const [a, b] = m.el.querySelectorAll(".m-gloss");
  assert.equal(a.tagName, "A");
  assert.equal(a.getAttribute("href"), "/glossary#flow");
  assert.ok(a.classList.contains("m-gloss-highlight"));
  a.dispatchEvent(new globalThis.FocusEvent("focusin", { bubbles: true }));
  await tick();
  const tip = document.querySelector(".m-gloss-tip");
  assert.equal(tip.querySelector(".m-gloss-title"), null);
  assert.equal(tip.textContent, "Own meaning.");
  a.dispatchEvent(new globalThis.FocusEvent("focusout", { bubbles: true }));
  assert.ok(b.classList.contains("is-missing"));
  b.dispatchEvent(new globalThis.FocusEvent("focusin", { bubbles: true }));
  await tick();
  assert.equal(document.querySelector(".m-gloss-tip"), null);
  m.dispose();
});
