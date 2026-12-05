import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { FeatureBeacon, beaconSeen, resetBeacon } = await import("./index.ts");
const { Button } = await import("../../actions/button/index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const panelOf = () => document.querySelector(".m-beacon-panel");
const esc = (el) => { const e = new Event("keydown", { bubbles: true, cancelable: true }); Object.assign(e, { key: "Escape" }); el.dispatchEvent(e); };

test("FeatureBeacon: a named dot on the child's corner opens the tip; Got it hides the dot, remembers it, focus goes to the child", async () => {
  setReducedMotion(true);
  resetBeacon("folders");
  const seen = [];
  const m = mount(() => h(FeatureBeacon, { id: "folders", title: "Shared folders", text: "Work on one folder together.", onSeen: (id) => seen.push(id) },
    h(Button, { class: "child" }, "Folders")));
  const wrap = m.el.querySelector(".m-beacon-wrap");
  assert.ok(wrap.querySelector(".child"));
  const dot = wrap.querySelector(".m-beacon-dot");
  assert.ok(wrap.querySelector(".m-beacon").classList.contains("m-beacon-top-end"));
  assert.equal(dot.getAttribute("aria-label"), "New: Shared folders");
  assert.equal(dot.getAttribute("aria-haspopup"), "dialog");
  assert.ok(dot.querySelector(".m-status-dot"), "the dot's core is a StatusDot");
  dot.click();
  await tick();
  const panel = panelOf();
  assert.equal(panel.getAttribute("aria-label"), "New: Shared folders");
  assert.ok(panel.textContent.includes("New") && panel.textContent.includes("Work on one folder together."));
  assert.equal(document.activeElement.textContent, "Got it");
  [...panel.querySelectorAll("button")].find((b) => b.textContent === "Got it").click();
  await tick();
  assert.equal(panelOf(), null);
  assert.equal(wrap.querySelector(".m-beacon-dot"), null, "the dot is gone");
  assert.deepEqual(seen, ["folders"]);
  assert.equal(beaconSeen("folders"), true, "remembered through the storage manager");
  assert.equal(document.activeElement, wrap.querySelector(".child"));
  m.dispose();
  const again = mount(() => h(FeatureBeacon, { id: "folders", title: "Shared folders" }, "x"));
  assert.equal(again.el.querySelector(".m-beacon-dot"), null, "a seen feature draws no dot");
  again.dispose();
  resetBeacon("folders");
  setReducedMotion(null);
});

test("FeatureBeacon: controlled seen; Escape also counts as seen; Learn more; own labels; corner; media slot", async () => {
  setReducedMotion(true);
  const seen = signal(false), log = [];
  const m = mount(() => h(FeatureBeacon, { id: "pdf", seen: () => seen(), onSeen: (id) => { log.push(id); seen.set(true); }, corner: "bottom-start",
    title: h("b", null, "PDF"), media: h("span", { class: "pic" }, "img"), onLearnMore: () => log.push("more"),
    labels: { badge: "", gotIt: "Tamam", learnMore: "Nasıl?", dot: "Yeni özellik: PDF" } }, "Export"));
  const dot = m.el.querySelector(".m-beacon-dot");
  assert.equal(dot.getAttribute("aria-label"), "Yeni özellik: PDF");
  assert.ok(m.el.querySelector(".m-beacon-bottom-start"));
  dot.click();
  await tick();
  assert.ok(panelOf().querySelector(".m-beacon-media .pic"));
  assert.equal(panelOf().querySelector(".m-beacon-badge"), null, "badge \"\" hides it");
  [...panelOf().querySelectorAll("button")].find((b) => b.textContent === "Nasıl?").click();
  await tick();
  assert.deepEqual(log, ["more", "pdf"]);
  assert.equal(m.el.querySelector(".m-beacon-dot"), null);
  assert.equal(beaconSeen("pdf"), false, "controlled: not remembered");
  m.dispose();
  // Escape closes the tip: seen too
  resetBeacon("esc");
  const n = mount(() => h(FeatureBeacon, { id: "esc", title: "Esc" }, "y"));
  n.el.querySelector(".m-beacon-dot").click();
  await tick();
  esc(panelOf());
  await tick();
  assert.equal(beaconSeen("esc"), true);
  n.dispose();
  resetBeacon("esc");
  setReducedMotion(null);
});

test("FeatureBeacon: on a target (selector): an overlay beside it at its offsets, never inside it; own motion gets the dot", async () => {
  resetBeacon("target");
  const bar = document.createElement("div"), host = document.createElement("button");
  host.id = "export-button";
  Object.defineProperties(host, { offsetTop: { value: 10 }, offsetLeft: { value: 40 }, offsetWidth: { value: 90 }, offsetHeight: { value: 32 } });
  bar.appendChild(host);
  document.body.appendChild(bar);
  const got = [];
  const m = mount(() => h(FeatureBeacon, { id: "target", target: "#export-button", title: "Export", motion: (dot) => { got.push(dot.className); } }));
  await tick();
  const over = bar.querySelector(".m-beacon-on");
  assert.ok(over, "the overlay sits in the target's parent");
  assert.equal(host.querySelector(".m-beacon-dot"), null, "never nested in the target");
  assert.ok(over.querySelector(".m-beacon-dot"));
  assert.equal(over.style.getPropertyValue("left"), "40px");
  assert.equal(over.style.getPropertyValue("width"), "90px");
  assert.equal(m.el.querySelector(".m-beacon-anchor").hidden, true);
  assert.ok(got[0].includes("m-beacon-dot"));
  m.dispose();
  assert.equal(bar.querySelector(".m-beacon-on"), null, "removed with the component");
  bar.remove();
  resetBeacon("target");
});
