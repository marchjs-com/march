import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { ShareSheet, share, canShareNative } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 2000) => { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) return; await tick(5); } };
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const DATA = { title: "Trip photos", text: "Look at these", url: "https://example.com/trip" };

test("share(): unsupported without navigator.share; shared / cancelled with it", async () => {
  assert.equal(canShareNative(DATA), false);
  assert.equal(await share(DATA), "unsupported");
  navigator.share = async () => {};
  assert.equal(await share(DATA), "shared");
  navigator.share = async () => { const e = new Error("x"); e.name = "AbortError"; throw e; };
  assert.equal(await share(DATA), "cancelled");
  navigator.share = undefined;
});

test("ShareSheet: without the system sheet ours opens: preview, link with Copy, targets, QR code", async () => {
  const open = signal(false), log = [];
  const opened = [];
  globalThis.open = (url) => { opened.push(url); return null; };
  const m = mount(() => h(ShareSheet, { get open() { return open(); }, setOpen: (v) => open.set(v), data: DATA, onShare: (x) => log.push(x),
    targets: [{ id: "board", label: "Post to the board", onSelect: (d) => log.push(`board:${d.url}`) }] }));
  assert.equal(document.querySelector(".m-share"), null);
  open.set(true);
  // the Drawer may load a part lazily (Node 22): wait for the sheet
  await until(() => document.querySelector(".m-share"));
  const sheet = document.querySelector(".m-share");
  assert.ok(sheet, "our sheet is open");
  assert.ok(sheet.querySelector(".m-share-card").textContent.includes("Trip photos"));
  assert.ok(sheet.querySelector(".m-share-card-url").textContent.includes("example.com"));
  assert.equal(sheet.querySelector(".m-share-url").textContent, "https://example.com/trip");
  const button = (name) => [...document.querySelectorAll(".m-share button")].find((b) => b.textContent.includes(name));
  button("E-mail").click();
  assert.ok(opened[0].startsWith("mailto:?subject=Trip%20photos&body=Look%20at%20these%0Ahttps"));
  button("Post to the board").click();
  button("QR code").click();
  await tick();
  assert.ok(document.querySelector(".m-share-qr"), "the QR code opens");
  assert.deepEqual(log, ["email", "board", "board:https://example.com/trip", "qr"]);
  m.dispose();
});

test("ShareSheet: the system sheet first; shared closes it without ours", async () => {
  const open = signal(false), log = [];
  navigator.share = async () => {};
  const m = mount(() => h(ShareSheet, { get open() { return open(); }, setOpen: (v) => open.set(v), data: DATA, onShare: (x) => log.push(x) }));
  open.set(true);
  await tick(5);
  assert.deepEqual(log, ["native"]);
  assert.equal(open(), false);
  assert.equal(document.querySelector(".m-share"), null);
  navigator.share = undefined;
  m.dispose();
});
