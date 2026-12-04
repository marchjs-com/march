import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { StoryCamera } = await import("./index.ts");

locale.set("en");
const proto = Object.getPrototypeOf(document.createElement("canvas"));
const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === "measureText" ? () => ({ width: 10 }) : String(k).startsWith("create") ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
proto.getContext = function () { return ctx; };
proto.toBlob = function (cb, type) { cb(new Blob(["img"], { type })); };
globalThis.URL.createObjectURL ??= () => "blob:x";
globalThis.URL.revokeObjectURL ??= () => {};
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const until = async (ok, ms = 3000) => { const end = Date.now() + ms; while (!ok()) { if (Date.now() > end) throw new Error("timed out"); await new Promise((r) => setTimeout(r, 10)); } };
const key = (el, k) => el.dispatchEvent(Object.assign(new globalThis.Event("keydown", { bubbles: true, cancelable: true }), { key: k }));

test("StoryCamera: a region with its keys; no camera in this browser → the message and Use demo", async () => {
  const m = mount(() => h(StoryCamera, {}));
  try {
    const root = m.el.querySelector("[role=region]");
    assert.equal(root.getAttribute("aria-label"), "Story camera");
    assert.match(root.getAttribute("aria-keyshortcuts"), /Space/);
    const open = [...root.querySelectorAll("button")].find((b) => /Open camera/.test(b.textContent));
    assert.ok(open, "nothing is asked before a press");
    open.click();
    await until(() => /no camera support/.test(root.textContent));
    assert.ok([...root.querySelectorAll("button")].some((b) => /Use demo/.test(b.textContent)));
  } finally { m.dispose(); }
});

test("StoryCamera: Escape closes; parts and texts are replaceable", async () => {
  let closed = 0;
  const feed = document.createElement("canvas"); feed.width = 720; feed.height = 1280;
  const m = mount(() => h(StoryCamera, { source: feed, motion: false, labels: { region: "Hikâye" }, onClose: () => closed++, class: "mine" }));
  try {
    const root = m.el.querySelector("[role=region]");
    assert.equal(root.getAttribute("aria-label"), "Hikâye");
    assert.ok(m.el.querySelector(".m-scam.mine, .mine"));
    assert.ok(root.querySelector(".m-scam-close"));
    key(root, "Escape");
    assert.equal(closed, 1);
  } finally { m.dispose(); }
});
