import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { ErrorBox } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); render(fn, el); return el; };
const mountD = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("ErrorBox: an Error's message, role alert, retry runs; a default message", () => {
  let n = 0;
  const el = mount(() => [h(ErrorBox, { title: "Could not load", error: new Error("503"), retry: () => n++ }), h(ErrorBox, {})]);
  const [a, b] = el.querySelectorAll(".m-errorbox");
  assert.equal(a.getAttribute("role"), "alert");
  assert.equal(a.querySelector(".m-errorbox-title").textContent, "Could not load");
  assert.equal(a.querySelector("p").textContent, "503");
  a.querySelector("button").click();
  assert.equal(n, 1);
  assert.equal(b.querySelector("p").textContent, "Something went wrong.");
  assert.equal(b.querySelector("button"), null);
});

test("ErrorBox: own retry label (text or node) and message", () => {
  const m = mountD(() => [h(ErrorBox, { message: "Offline", retry: () => {}, retryLabel: "Reconnect" }), h(ErrorBox, { retry: () => {}, retryLabel: h("b", { class: "mine" }, "Again") })]);
  const [a, b] = m.el.querySelectorAll(".m-errorbox");
  assert.equal(a.querySelector(".m-errorbox-text").textContent, "Offline");
  assert.equal(a.querySelector(".m-errorbox-retry").textContent, "Reconnect");
  assert.equal(b.querySelector(".m-errorbox-retry .mine").textContent, "Again");
  m.dispose();
});

test("ErrorBox: a plain object error shows its JSON, an empty one the default text (never [object Object])", () => {
  const a = mount(() => h(ErrorBox, { error: { code: 503, reason: "busy" } }));
  assert.equal(a.querySelector(".m-errorbox-text").textContent, '{"code":503,"reason":"busy"}');
  const b = mount(() => h(ErrorBox, { error: {} }));
  assert.equal(b.querySelector(".m-errorbox-text").textContent, "Something went wrong.");
  const c = mount(() => h(ErrorBox, { error: new Error("Offline") }));
  assert.equal(c.querySelector(".m-errorbox-text").textContent, "Offline");
});
