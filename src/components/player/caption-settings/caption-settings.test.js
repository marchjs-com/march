import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { CaptionSettings, captionPrefs, CAPTION_DEFAULTS } = await import("./index.ts");
// the test DOM speaks Turkish (installDom)
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("CaptionSettings: writes the saved look per key; preview follows; reset", () => {
  const key = "test-capset-" + Math.random();
  const got = [];
  const m = mount(() => h(CaptionSettings, { storageKey: key, preview: "Örnek", onChange: (p) => got.push(p.color) }));
  const panel = m.el.querySelector(".m-capset");
  assert.equal(panel.getAttribute("role"), "group");
  assert.equal(panel.getAttribute("aria-label"), "Altyazı görünümü");
  assert.equal(panel.querySelector(".m-capset-preview .m-cap-text").textContent, "Örnek");
  const yellow = panel.querySelectorAll(".m-capset-swatches")[0].querySelectorAll("button")[1];
  yellow.click();
  assert.equal(captionPrefs(key)().color, "#fff35c");
  assert.deepEqual(got, ["#fff35c"]);
  assert.equal(panel.querySelector(".m-capset-stage").style.getPropertyValue("--m-cap-color"), "#fff35c");
  panel.querySelector(".m-capset-reset").click();
  assert.deepEqual(captionPrefs(key)(), { ...CAPTION_DEFAULTS });
  m.dispose();
});

test("CaptionSettings: own controls, no preview, no reset, own signal and texts", () => {
  const own = signal({ ...CAPTION_DEFAULTS });
  const m = mount(() => h(CaptionSettings, { value: own, controls: ["size", "position"], preview: false, reset: false, labels: { size: "Büyüklük" } }));
  assert.equal(m.el.querySelector(".m-capset-preview"), null);
  assert.equal(m.el.querySelector(".m-capset-reset"), null);
  assert.equal(m.el.querySelectorAll(".m-field").length, 2);
  assert.ok(m.el.textContent.includes("Büyüklük"));
  const range = m.el.querySelector("input[type=range]");
  range.value = "150";
  range.dispatchEvent(new Event("input", { bubbles: true }));
  assert.equal(own().size, 1.5);
  m.dispose();
});
