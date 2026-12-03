import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { SpeakerLabel, speakerSlot, speakerColor } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("SpeakerLabel: chip, label in the language's capitals, text; color from the name or given", () => {
  const variant = signal("chip");
  const m = mount(() => [h(SpeakerLabel, { name: "Mert", variant, class: "a" }), h(SpeakerLabel, { name: "Ece", variant: "text", color: "brand-pink", class: "b" })]);
  const a = m.el.querySelector(".a");
  assert.equal(a.textContent, "Mert");
  assert.ok(a.classList.contains("m-spk-chip"));
  assert.equal(a.style.getPropertyValue("--m-spk"), `var(--m-cat-${speakerSlot("Mert")})`);
  variant.set("label");
  assert.equal(a.textContent, "[MERT]");
  assert.equal(m.el.querySelector(".b").style.getPropertyValue("--m-spk-text"), "var(--m-brand-pink-text, var(--m-brand-pink))");
  m.dispose();
  const t = mount(() => h(SpeakerLabel, { name: "inci", variant: "label", lang: "tr" }));
  assert.equal(t.el.textContent, "[İNCİ]");
  t.dispose();
  assert.equal(speakerColor("Mert"), `cat-${speakerSlot("Mert")}`);
  assert.equal(speakerColor("Mert", "brand-blue"), "brand-blue");
});
