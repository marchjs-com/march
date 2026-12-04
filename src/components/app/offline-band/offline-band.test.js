import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document, window } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { OfflineBand } = await import("./index.ts");
const { disposeViewport } = await import("../../../managers/viewport/index.ts");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const band = () => document.querySelector(".m-offline-band");

test("OfflineBand: hidden while online; offline slides in at the top (a toast layer); back online, then gone", async () => {
  const online = signal(true), seen = [];
  const [el, dispose] = mount(() => h(OfflineBand, { online, backFor: 20, onChange: (s) => seen.push(s) }));
  assert.equal(band(), null, "nothing while online");
  const live = el.querySelector(".m-offline-band-live");
  assert.equal(live.getAttribute("role"), "status");
  assert.equal(live.getAttribute("aria-live"), "polite");
  online.set(false);
  const b = band();
  assert.ok(b && b.classList.contains("m-offline-band-top") && b.classList.contains("m-offline-band-ink"));
  assert.ok(b.closest('[data-layer="toast"]'), "the band is in the toast layer");
  assert.equal(b.dataset.state, "offline");
  assert.equal(b.querySelector(".m-offline-band-text").textContent, "You are offline");
  assert.equal(live.textContent, "You are offline");
  online.set(true);
  assert.equal(b.dataset.state, "back");
  assert.equal(b.querySelector(".m-offline-band-text").textContent, "Back online");
  assert.equal(live.textContent, "Back online");
  await wait(40);
  await wait(10);
  assert.equal(band(), null, "leaves after backFor");
  assert.equal(live.textContent, "");
  assert.deepEqual(seen, ["offline", "back", "hidden"]);
  dispose();
});

test("OfflineBand: inline, queued count, retry (busy while its promise runs), own texts", async () => {
  const online = signal(false), queued = signal(3);
  let tries = 0, done;
  const [el, dispose] = mount(() => h(OfflineBand, { online, position: "inline", tone: "warn", queued, onRetry: () => { tries++; return new Promise((r) => { done = r; }); } }));
  const b = el.querySelector(".m-offline-band");
  assert.ok(b.classList.contains("m-offline-band-inline") && b.classList.contains("m-offline-band-warn"));
  assert.equal(b.querySelector(".m-offline-band-queued").textContent, "3 changes will be sent");
  assert.match(el.querySelector(".m-offline-band-live").textContent, /You are offline\. 3 changes will be sent/);
  queued.set(1);
  assert.equal(b.querySelector(".m-offline-band-queued").textContent, "1 change will be sent");
  queued.set(0);
  assert.equal(b.querySelector(".m-offline-band-queued"), null, "0 hides the line");
  const retry = b.querySelector(".m-offline-band-retry");
  assert.equal(retry.textContent.trim(), "Retry");
  retry.click();
  assert.equal(tries, 1);
  assert.equal(retry.getAttribute("aria-busy"), "true");
  done(); await wait(0);
  assert.notEqual(retry.getAttribute("aria-busy"), "true");
  dispose();

  const [el2, dispose2] = mount(() => h(OfflineBand, { online: false, position: "bottom", queued: 2, onRetry: () => {},
    texts: { offline: "BaÄŸlantÄ± yok", queued: (n) => `${n} deÄŸiÅŸiklik bekliyor`, retry: "Tekrar dene" } }));
  const b2 = band();
  assert.ok(b2.classList.contains("m-offline-band-bottom"));
  assert.equal(b2.querySelector(".m-offline-band-text").textContent, "BaÄŸlantÄ± yok");
  assert.equal(b2.querySelector(".m-offline-band-queued").textContent, "2 deÄŸiÅŸiklik bekliyor");
  assert.equal(b2.querySelector(".m-offline-band-retry").textContent.trim(), "Tekrar dene");
  void el2; dispose2();
});

test("OfflineBand: motion false leaves at once and stills the pulse; own icons; backFor 0 skips the back state", () => {
  const online = signal(false);
  const [, dispose] = mount(() => h(OfflineBand, { online, motion: false, backFor: 0, icon: "âš¡", backIcon: false }));
  const b = band();
  assert.equal(b.querySelector(".m-offline-band-glyph").textContent, "âš¡");
  assert.ok(!b.querySelector(".m-offline-band-dot").classList.contains("is-pulse-ring"), "no pulse with motion off");
  online.set(true);
  assert.equal(band(), null, "gone at once, no back state");
  dispose();

  const on2 = signal(false);
  const [, dispose2] = mount(() => h(OfflineBand, { online: on2, motion: "fade" }));
  assert.ok(band().querySelector(".m-offline-band-dot").classList.contains("is-pulse-ring"));
  on2.set(true);
  assert.equal(band().querySelector(".m-offline-band-glyph svg") != null || band().querySelector(".m-offline-band-icon svg") != null, true, "the check glyph");
  dispose2();
});

test("OfflineBand: without `online` it follows the ViewportManager", () => {
  Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
  disposeViewport();
  const [, dispose] = mount(() => h(OfflineBand, { position: "inline" }));
  assert.equal(band(), null);
  globalThis.navigator.onLine = false;
  window.dispatchEvent(new Event("offline"));
  assert.equal(band()?.dataset.state, "offline");
  globalThis.navigator.onLine = true;
  window.dispatchEvent(new Event("online"));
  assert.equal(band()?.dataset.state, "back");
  dispose();
});
