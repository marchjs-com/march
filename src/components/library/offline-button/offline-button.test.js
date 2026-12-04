// OfflineButton: idle → downloading (ring) → pause / resume → done (check); menu (context menu) removes; labels,
// variants, menu off, accessible name.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";

const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { configureOffline, offline, disposeOffline, simulatedFetcher } = await import("../../../managers/offline/index.ts");
const { OfflineButton } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 15000) => { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) throw new Error("timeout"); await tick(3); } };

const blob = new Blob([new Uint8Array(6000)], { type: "audio/wav" });
let n = 0;
const fresh = (bytesPerSecond = 60_000) => { disposeOffline(); configureOffline({ dbName: `ob-${++n}`, fetcher: simulatedFetcher((u) => (u.endsWith("/song.wav") ? blob : null), { bytesPerSecond, chunk: 1000, latency: 1 }) }); return offline(); };

test("press: download with a ring, pause, resume, done with a check", async () => {
  const m = fresh();
  const { el, dispose } = mount(() => h(OfflineButton, { src: "/song.wav", title: "Song", motion: false, labels: { announce: false } }));
  const btn = el.querySelector("button.m-offline");
  assert.ok(btn.classList.contains("is-idle"));
  assert.equal(btn.getAttribute("aria-label"), "Download: Song");
  assert.equal(btn.getAttribute("aria-haspopup"), "menu");
  assert.ok(el.querySelector(".m-offline-ring .m-ring"), "the ring is a ProgressRing");
  btn.click();
  await until(() => btn.classList.contains("is-downloading") && m.task("/song.wav").loaded() > 0);
  assert.match(btn.getAttribute("aria-label"), /^Downloading: Song, \d+%\. Pause$/);
  assert.ok(el.querySelector(".m-offline-pause"), "pause glyph ready on hover");
  btn.click();
  await until(() => btn.classList.contains("is-paused"));
  assert.match(btn.getAttribute("aria-label"), /Resume$/);
  btn.click();
  await until(() => btn.classList.contains("is-done"), 20000);
  assert.ok(el.querySelector(".m-offline-check.m-checkmark"), "check mark");
  assert.equal(btn.getAttribute("aria-label"), "Downloaded: Song. Download options");
  dispose();
});

test("context menu: remove the saved file; a button for the same URL follows", async () => {
  const m = fresh(1_000_000);
  await m.save("/song.wav", { title: "Song" }).done;
  let removed = null;
  const { el, dispose } = mount(() => [h(OfflineButton, { src: "/song.wav", motion: false, onRemove: (u) => { removed = u; } }), h(OfflineButton, { src: "/song.wav", variant: "chip" })]);
  const [a, b] = el.querySelectorAll("button.m-offline");
  await until(() => a.classList.contains("is-done") && b.classList.contains("is-done"));
  a.dispatchEvent(new globalThis.MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  await tick(10);
  assert.equal(a.getAttribute("aria-expanded"), "true");
  const item = [...document.querySelectorAll("[role=menuitem]")].find((x) => /Remove download/.test(x.textContent));
  assert.ok(item, "remove entry");
  item.click();
  await until(() => removed !== null);
  assert.equal(removed, "http://localhost/song.wav");
  await until(() => b.classList.contains("is-idle"));
  assert.equal(b.querySelector(".m-offline-text").textContent, "Download");
  dispose();
});

test("labels, button variant percent, menu off, error state", async () => {
  fresh();
  const { el, dispose } = mount(() => [
    h(OfflineButton, { src: "/song.wav", variant: "button", size: "lg", labels: { download: "Save offline" }, menu: false, class: "mine", "data-x": "1" }),
    h(OfflineButton, { src: "/missing.wav", motion: false, labels: { announce: false } }),
  ]);
  const [a, b] = el.querySelectorAll("button.m-offline");
  assert.equal(a.querySelector(".m-offline-text").textContent, "Save offline");
  assert.ok(a.classList.contains("m-offline-button") && a.classList.contains("m-offline-lg"));
  assert.equal(a.getAttribute("aria-haspopup"), null);
  const wrap = el.querySelector(".m-offline-wrap");
  assert.ok(wrap.classList.contains("mine"), wrap.className);
  assert.equal(wrap.getAttribute("data-x"), "1");
  a.click();
  await until(() => a.querySelector(".m-offline-pct"));
  assert.match(a.querySelector(".m-offline-pct").textContent, /^\d+%$/);
  b.click();
  await until(() => b.classList.contains("is-error"));
  assert.match(b.getAttribute("aria-label"), /^Download failed: missing\.wav\. Retry$/);
  dispose();
  disposeOffline();
});
