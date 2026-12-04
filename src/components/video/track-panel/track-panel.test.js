import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render } = await import("../../../index.ts");
const { TrackPanel, captionBackground } = await import("./index.ts");
const { captionPrefs } = await import("../../../captions/style.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k) => el.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true }));
const audio = [
  { id: "en", label: "English", lang: "en", original: true },
  { id: "en-ad", label: "English", lang: "en", kind: "description" },
  { id: "tr", label: "Türkçe", lang: "tr" },
];
const subtitles = [{ id: "en-cc", label: "English", lang: "en", sdh: true }, { id: "tr", label: "Türkçe", lang: "tr" }];
const radios = (root, cls) => [...root.querySelectorAll(`${cls} [role="radio"]`)];

test("captionBackground: the preset a caption look is closest to", () => {
  assert.equal(captionBackground({ opacity: 0, edge: "none" }), "none");
  assert.equal(captionBackground({ opacity: 0, edge: "shadow" }), "shadow");
  assert.equal(captionBackground({ opacity: 0.78, edge: "none" }), "box");
  assert.equal(captionBackground({ opacity: 0.4, edge: "shadow" }), "glass");
});

test("TrackPanel: two radio lists with tags read in full; picking emits and is remembered", () => {
  const got = [];
  const m = mount(() => h(TrackPanel, { audio, subtitles, remember: "test-tp-1", onAudio: (id) => got.push(["a", id]), onSubtitle: (id) => got.push(["s", id]) }));
  const a = radios(m.el, ".m-tp-audio"), s = radios(m.el, ".m-tp-subs");
  assert.equal(a.length, 3);
  assert.equal(s.length, 3, "Off + two languages");
  assert.match(a[1].textContent, /Audio description/);
  assert.match(a[0].textContent, /Original/);
  assert.match(s[1].textContent, /Subtitles for the deaf and hard of hearing/);
  assert.equal(a[0].getAttribute("aria-checked"), "true", "the first audio by default");
  assert.equal(s[0].getAttribute("aria-checked"), "true", "Off by default");
  a[2].click();
  s[2].click();
  assert.deepEqual(got, [["a", "tr"], ["s", "tr"]]);
  m.dispose();
  const m2 = mount(() => h(TrackPanel, { audio, subtitles, remember: "test-tp-1" }));
  assert.equal(radios(m2.el, ".m-tp-audio")[2].getAttribute("aria-checked"), "true", "remembered audio");
  assert.equal(radios(m2.el, ".m-tp-subs")[2].getAttribute("aria-checked"), "true", "remembered subtitles");
  m2.dispose();
});

test("TrackPanel: caption style is march/captions' shared look: the store, the target and the sample follow; keys move the colour", () => {
  const target = document.createElement("div"), styles = [];
  const m = mount(() => h(TrackPanel, { audio, subtitles, target, remember: false, captionKey: "test-tp-cap", motion: false, onStyle: (st) => styles.push(st) }));
  const store = captionPrefs("test-tp-cap");
  assert.equal(target.style.getPropertyValue("--m-cap-scale"), "1");
  radios(m.el, ".m-tp-size")[3].click();
  assert.equal(target.style.getPropertyValue("--m-cap-scale"), "1.6");
  assert.equal(store().size, 1.6, "written into the shared store CaptionOverlay reads");
  radios(m.el, ".m-tp-bg")[2].click();
  assert.equal(store().opacity, 0.78);
  assert.equal(radios(m.el, ".m-tp-bg")[2].getAttribute("aria-checked"), "true");
  const sw = radios(m.el, ".m-tp-swatches");
  assert.equal(sw.length, 5);
  assert.equal(sw[0].getAttribute("aria-checked"), "true");
  sw[0].focus();
  key(sw[0], "ArrowRight");
  assert.equal(target.style.getPropertyValue("--m-cap-color"), "#ffe14d");
  assert.equal(m.el.querySelector(".m-tp-sample").style.getPropertyValue("--m-cap-color"), "#ffe14d");
  assert.equal(styles.at(-1).color, "#ffe14d");
  assert.equal(styles.at(-1).size, 1.6);
  m.dispose();
});

test("TrackPanel: sections and preview off, own labels, given values win", () => {
  const m = mount(() => h(TrackPanel, { audio, subtitles, audioValue: "en-ad", subtitleValue: "en-cc", remember: false, preview: false, sections: { style: false }, class: "mine",
    labels: { audio: "Sound", subtitles: "Captions", off: "None", adSaid: "Described" } }));
  assert.ok(m.el.querySelector(".m-tp").classList.contains("mine"));
  assert.equal(m.el.querySelector(".m-tp-style"), null);
  assert.equal(m.el.querySelector(".m-tp-sample"), null);
  assert.match(m.el.textContent, /Sound/);
  assert.match(m.el.textContent, /Captions/);
  assert.equal(radios(m.el, ".m-tp-subs")[0].textContent.trim(), "None");
  assert.match(radios(m.el, ".m-tp-audio")[1].textContent, /Described/);
  assert.equal(radios(m.el, ".m-tp-audio")[1].getAttribute("aria-checked"), "true");
  assert.equal(radios(m.el, ".m-tp-subs")[1].getAttribute("aria-checked"), "true");
  m.dispose();
  const m2 = mount(() => h(TrackPanel, { audio, subtitles, remember: false, sections: { audio: false, subtitles: false } }));
  assert.equal(m2.el.querySelector(".m-tp-cols"), null);
  assert.ok(m2.el.querySelector(".m-tp-sample"));
  m2.dispose();
});
