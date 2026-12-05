import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { DataExportRequest } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const NOW = new Date(2026, 5, 15, 12, 0);
const now = () => NOW;
const at = (days) => new Date(NOW.getTime() + days * 864e5);
const CATS = [
  { id: "profile", label: "Profile", size: 2048, required: true },
  { id: "messages", label: "Messages", size: 5 * 1024 * 1024 },
  { id: "photos", label: "Photos", size: 300 * 1024 * 1024 },
];
const button = (root, text) => [...root.querySelectorAll("button")].find((b) => b.textContent.includes(text));

test("DataExportRequest: a named region; every category picked by default with its size; the format is a choice", () => {
  const m = mount(() => h(DataExportRequest, { categories: CATS, onRequest: () => {}, now }));
  const root = m.el.querySelector(".m-dx");
  assert.equal(root.tagName, "SECTION");
  assert.equal(root.getAttribute("aria-label"), "Download your data");
  const boxes = [...root.querySelectorAll(".m-dx-cat input[type=checkbox]")];
  assert.equal(boxes.length, 3);
  assert.ok(boxes.every((b) => b.checked), "all by default");
  assert.equal(boxes[0].disabled, true, "a required category cannot be left out");
  assert.ok(root.textContent.includes("5 MB"));
  assert.ok(root.querySelector(".m-dx-total").textContent.startsWith("About "));
  assert.ok(root.textContent.includes("JSON") && root.textContent.includes("CSV") && root.textContent.includes("HTML archive"));
  assert.ok(root.textContent.includes("Machine-readable"), "the picked format says what it is for");
  m.dispose();
});

test("DataExportRequest: leaving a category out, Everything turns mixed; Request sends the choice and shows the requested state", async () => {
  const calls = [];
  let done;
  const m = mount(() => h(DataExportRequest, { categories: CATS, etaHours: 6, now, onRequest: (c) => { calls.push(c); return new Promise((r) => { done = r; }); } }));
  const root = m.el.querySelector(".m-dx");
  const photos = root.querySelectorAll(".m-dx-cat input")[2];
  photos.checked = false; photos.dispatchEvent(new globalThis.Event("change", { bubbles: true }));
  await tick();
  const all = root.querySelector(".m-dx-all input");
  assert.equal(all.indeterminate, true, "some picked: mixed");
  const go = button(root, "Request my data");
  go.click();
  await tick();
  assert.deepEqual(calls, [{ categories: ["profile", "messages"], format: "json" }]);
  assert.equal(go.disabled || go.getAttribute("aria-busy") === "true", true, "busy while the promise runs");
  done();
  await tick(); await tick();
  assert.ok(root.classList.contains("is-requested"));
  assert.ok(root.textContent.includes("Request received"));
  assert.ok(root.textContent.includes("about 6 hours"));
  assert.ok(root.querySelector("[role=progressbar]"), "an indeterminate bar");
  assert.equal(button(root, "Request my data"), undefined, "the form is gone while a request runs");
  m.dispose();
});

test("DataExportRequest: a failing request shows its error and stays on the form", async () => {
  const m = mount(() => h(DataExportRequest, { categories: CATS, now, onRequest: () => Promise.reject(new Error("Too many requests")) }));
  const root = m.el.querySelector(".m-dx");
  button(root, "Request my data").click();
  await tick(); await tick();
  assert.ok(root.querySelector(".m-dx-error").textContent.includes("Too many requests"));
  assert.ok(button(root, "Request my data"));
  m.dispose();
});

test("DataExportRequest: the app's request drives the screen: preparing with progress, ready with download and countdown, expired, failed", async () => {
  const req = signal({ id: 1, status: "preparing", progress: 0.4, requestedAt: at(-1), format: "csv" });
  const got = [];
  const m = mount(() => h(DataExportRequest, { categories: CATS, request: req, now, onRequest: () => {}, onDownload: (r) => { got.push(r.id); } }));
  const root = m.el.querySelector(".m-dx");
  assert.equal(root.querySelector("[role=progressbar]").getAttribute("aria-valuenow"), "40");
  assert.ok(root.textContent.includes("Requested on"));
  req.set({ id: 1, status: "ready", size: 1024 * 1024 * 12, format: "csv", requestedAt: at(-1), expiresAt: at(3) });
  await tick();
  assert.ok(root.classList.contains("is-ready"));
  assert.ok(root.textContent.includes("Your archive is ready"));
  assert.ok(root.textContent.includes("12 MB · CSV"));
  assert.ok(root.textContent.includes("Available until"));
  // the countdown is a lazy part: wait for its module (slower on some Node versions)
  for (let i = 0; i < 200 && !root.querySelector(".m-cd"); i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(root.querySelector(".m-cd").getAttribute("role"), "timer");
  button(root, "Download").click();
  await tick();
  assert.deepEqual(got, [1]);
  req.set({ id: 1, status: "ready", requestedAt: at(-9), expiresAt: at(-2) });
  await tick();
  assert.ok(root.classList.contains("is-expired"), "a ready request past its date counts as expired");
  assert.ok(root.textContent.includes("The download link expired on"));
  assert.ok(button(root, "Request again"), "the form asks again");
  req.set({ id: 2, status: "failed", error: "Archive too large" });
  await tick();
  assert.ok(root.textContent.includes("We could not prepare your archive"));
  assert.ok(root.textContent.includes("Archive too large"));
  m.dispose();
});

test("DataExportRequest: earlier requests, cancel hook, legal slot, own labels, formats, motion off and own motion", async () => {
  setReducedMotion(null);
  const req = signal(null), log = [], played = [];
  const m = mount(() => [
    h(DataExportRequest, {
      categories: CATS, request: req, now, formats: ["html", { value: "xml", label: "XML", hint: "For archives" }], format: "xml",
      history: [{ id: 0, status: "ready", requestedAt: at(-2), expiresAt: at(5), format: "html", categories: ["profile"] }, { id: -1, status: "expired", requestedAt: at(-40), format: "json" }],
      legal: "KVKK md. 11", onRequest: (c) => log.push(c.format), onCancel: () => log.push("cancel"), onDownload: (r) => log.push(`get ${r.id}`),
      labels: { request: "Verileri iste", title: "Verilerin", history: "Geçmiş", status: { expired: "Bitti" } }, motion: false,
    }),
    h(DataExportRequest, { categories: CATS, request: req, now, motion: (el, state) => { played.push(state); } }),
  ]);
  const [a] = m.el.querySelectorAll(".m-dx");
  assert.equal(a.getAttribute("aria-label"), "Verilerin");
  assert.ok(a.textContent.includes("For archives"), "the starting format's hint");
  assert.ok(a.querySelector(".m-dx-legal").textContent.includes("KVKK md. 11"));
  assert.equal(a.querySelectorAll(".m-dx-past").length, 2);
  assert.ok(a.textContent.includes("Geçmiş") && a.textContent.includes("Bitti"));
  button(a.querySelector(".m-dx-history"), "Download").click();
  button(a, "Verileri iste").click();
  await tick();
  req.set({ id: 3, status: "preparing" });
  await tick();
  button(a, "Cancel request").click();
  await tick();
  assert.deepEqual(log, ["get 0", "xml", "cancel"]);
  assert.deepEqual(played, ["preparing"], "own motion gets the new status");
  m.dispose();
  setReducedMotion(true);
});
