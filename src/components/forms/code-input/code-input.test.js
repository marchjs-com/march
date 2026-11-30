import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { CodeInput } = await import("./index.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true, ...init }); for (const k of ["dataTransfer", "clipboardData"]) if (k in init) e[k] = init[k]; el.dispatchEvent(e); return e; };
const type = (el, v) => { el.value = v; fire(el, "input"); };
const key = (el, k, more = {}) => fire(el, "keydown", { key: k, ...more });
void type; void key; void signal;

test("CodeInput: typing advances, paste fills, Backspace goes back, onComplete once", () => {
  const v = signal("");
  const done = [];
  const { el } = mount(() => h(CodeInput, { "bind:value": v, length: 4, groups: [2, 2], onComplete: (c) => done.push(c) }));
  const boxes = el.querySelectorAll("input");
  assert.equal(el.querySelector("[role=group]").getAttribute("dir"), "ltr");
  assert.equal(el.querySelectorAll(".m-otp-sep").length, 1);
  assert.equal(boxes[0].getAttribute("autocomplete"), "one-time-code");
  assert.equal(boxes[1].getAttribute("aria-label"), "Character 2 of 4");
  boxes[0].focus(); type(boxes[0], "7");
  assert.equal(document.activeElement, boxes[1]);
  fire(boxes[1], "paste", { clipboardData: { getData: () => " 12-34 " } });
  assert.equal(v(), "1234");
  assert.deepEqual(done, ["1234"]);
  boxes[3].focus(); type(boxes[3], "");
  key(boxes[3], "Backspace");
  assert.equal(v(), "12");
  assert.equal(document.activeElement, boxes[2]);
});

test("CodeInput: mask turns boxes into password fields", () => {
  const { el } = mount(() => h(CodeInput, { length: 4, mask: true }));
  assert.ok(el.querySelectorAll(".m-otp-box").every((b) => b.getAttribute("type") === "password"));
});

test("CodeInput: the separator can go or be replaced; box names and the pop are yours", () => {
  const off = mount(() => h(CodeInput, { length: 6, groups: [3, 3], separator: false }));
  assert.equal(off.el.querySelector(".m-otp-sep"), null);
  assert.equal(off.el.querySelector(".m-otp-sep-own"), null);
  assert.equal(off.el.querySelectorAll("input").length, 6);
  off.dispose();
  const popped = [];
  const own = mount(() => h(CodeInput, { length: 4, groups: [2, 2], separator: "/", boxLabel: (i, n) => `Digit ${i}/${n}`, animate: (box) => popped.push(box) }));
  assert.equal(own.el.querySelector(".m-otp-sep"), null);
  assert.equal(own.el.querySelector(".m-otp-sep-own").textContent, "/");
  const first = own.el.querySelector("input");
  assert.equal(first.getAttribute("aria-label"), "Digit 1/4");
  type(first, "7");
  assert.ok(popped.length <= 1); // none with reduced motion, one otherwise
  if (popped.length) assert.equal(popped[0], first);
  own.dispose();
  const def = mount(() => h(CodeInput, { length: 4, groups: [2, 2] }));
  assert.ok(def.el.querySelector(".m-otp-sep"));
  assert.equal(def.el.querySelector("input").getAttribute("aria-label"), "Character 1 of 4");
  def.dispose();
});

test("CodeInput: aria-label names the group; name and required reach a native form", () => {
  const v = signal("12");
  const { el } = mount(() => h(CodeInput, { "bind:value": v, length: 4, name: "otp", required: true, "aria-label": "Verification code" }));
  assert.equal(el.querySelector("[role=group]").getAttribute("aria-label"), "Verification code");
  const hidden = el.querySelector("input[type=hidden]");
  assert.equal(hidden.getAttribute("name"), "otp");
  assert.equal(hidden.value, "12");
  v.set("1234");
  assert.equal(hidden.value, "1234");
  assert.ok(el.querySelectorAll(".m-otp-box").every((b) => b.hasAttribute("required")));
});
