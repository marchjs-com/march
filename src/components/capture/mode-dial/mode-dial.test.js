import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { ModeDial } = await import("./index.ts");
const { camera } = await import("../../../icons/glyphs/camera.ts").catch(() => ({ camera: "📷" }));
const { locale: march_locale } = await import("../../../core/i18n.ts");
march_locale.set("en");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const key = (el, k) => el.dispatchEvent(Object.assign(new globalThis.Event("keydown", { bubbles: true, cancelable: true }), { key: k }));
const OPTIONS = [{ value: "photo", label: "Photo", icon: camera }, { value: "video", label: "Video" }, { value: "portrait", label: "Portrait" }];

test("ModeDial: a radio group, one Tab stop, taps and arrows change the mode", () => {
  const value = signal("photo");
  const [el, dispose] = mount(() => h(ModeDial, { value, options: OPTIONS, onChange: (v) => value.set(v), class: "mine" }));
  const root = el.querySelector(".m-mode");
  assert.equal(root.getAttribute("role"), "radiogroup");
  assert.equal(root.getAttribute("aria-label"), "Camera mode");
  assert.ok(root.classList.contains("mine"));
  const radios = [...root.querySelectorAll("[role=radio]")];
  assert.equal(radios.length, 3);
  assert.deepEqual(radios.map((r) => r.getAttribute("tabindex")), ["0", "-1", "-1"]);
  assert.equal(radios[0].getAttribute("aria-checked"), "true");
  assert.ok(radios[0].querySelector(".m-mode-icon"));
  radios[2].click();
  assert.equal(value(), "portrait");
  assert.equal(radios[2].getAttribute("aria-checked"), "true");
  assert.ok(radios[2].classList.contains("is-on"));
  radios[2].focus();
  key(radios[2], "ArrowLeft");
  assert.equal(value(), "video");
  key(root.querySelector("[aria-checked=true]"), "Home");
  assert.equal(value(), "photo");
  dispose();
});

test("ModeDial: own label, dot off, options can change", () => {
  const options = signal(OPTIONS.slice(0, 2));
  const [el, dispose] = mount(() => h(ModeDial, { value: "video", options, label: "Kip", dot: false, motion: false }));
  const root = el.querySelector(".m-mode");
  assert.equal(root.getAttribute("aria-label"), "Kip");
  assert.equal(root.querySelector(".m-mode-dot").hidden, true);
  assert.ok(root.classList.contains("is-still"));
  options.set(OPTIONS);
  assert.equal(root.querySelectorAll("[role=radio]").length, 3);
  assert.equal(root.querySelector("[aria-checked=true]").textContent, "Video");
  dispose();
});
