import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { TagInput } = await import("./index.ts");

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true, ...init }); if ("clipboardData" in init) e.clipboardData = init.clipboardData; el.dispatchEvent(e); return e; };
const type = (el, v) => { el.value = v; fire(el, "input"); };
const key = (el, k, more = {}) => fire(el, "keydown", { key: k, ...more });
const names = (el) => el.querySelectorAll(".m-tag").map((x) => x.getAttribute("data-tag"));

test("TagInput: delimiters and Enter add tags, Backspace on the empty field removes the last, list ARIA", () => {
  const v = signal(["design"]);
  const added = [];
  const { el, dispose } = mount(() => h(TagInput, { "bind:value": v, "aria-label": "Topics", onAdd: (t) => added.push(t) }));
  const field = el.querySelector(".m-tags");
  assert.equal(field.getAttribute("role"), "list");
  assert.equal(el.querySelectorAll("[role=listitem]").length, 2); // one tag + the text field
  const input = el.querySelector("input");
  type(input, "code, music,  web");
  assert.deepEqual(v(), ["design", "code", "music"]);
  assert.equal(input.value, "  web"); // the unfinished part stays in the field
  key(input, "Enter");
  assert.deepEqual(v(), ["design", "code", "music", "web"]);
  assert.equal(input.value, "");
  assert.deepEqual(added, ["code", "music", "web"]);
  assert.equal(el.querySelector("[role=status]").textContent, "web added");
  assert.deepEqual(names(el), ["design", "code", "music", "web"]);
  assert.equal(el.querySelectorAll(".m-tag")[1].getAttribute("aria-label"), "code, 2 of 4");
  key(input, "Backspace");
  assert.deepEqual(v(), ["design", "code", "music"]);
  dispose();
});

test("TagInput: paste splits lines, max with counter, duplicates and validate refuse with a message", () => {
  const v = signal([]);
  const refused = [];
  const { el, dispose } = mount(() => h(TagInput, {
    "bind:value": v, max: 4, counter: true,
    validate: (t) => (t.length > 8 ? "Too long" : true),
    onInvalid: (tag, why) => refused.push(`${why}:${tag}`),
  }));
  const input = el.querySelector("input");
  const e = fire(input, "paste", { clipboardData: { getData: () => "alpha\nbeta\r\ngamma" } });
  assert.ok(e.defaultPrevented);
  assert.deepEqual(v(), ["alpha", "beta"]);
  assert.equal(input.value, "gamma");
  key(input, "Enter");
  assert.equal(el.querySelector(".m-tags-count").textContent, "3 / 4");
  type(input, "ALPHA");
  key(input, "Enter");
  assert.deepEqual(v(), ["alpha", "beta", "gamma"]);
  assert.equal(el.querySelector(".m-tags-error").textContent, "alpha is already added");
  assert.equal(input.getAttribute("aria-invalid"), "true");
  assert.ok(input.getAttribute("aria-describedby").includes(el.querySelector(".m-tags-error").id));
  type(input, "much-too-long");
  assert.equal(el.querySelector(".m-tags-error"), null); // typing clears the error
  key(input, "Enter");
  assert.equal(el.querySelector(".m-tags-error").textContent, "Too long");
  type(input, "delta"); key(input, "Enter");
  assert.equal(v().length, 4);
  assert.ok(input.hasAttribute("readonly"));
  assert.equal(input.getAttribute("placeholder"), "Up to 4 tags");
  type(input, "omega"); key(input, "Enter");
  assert.deepEqual(refused, ["duplicate:ALPHA", "invalid:much-too-long", "limit:omega"]);
  dispose();
});

test("TagInput: a refused part stays in the field (without its delimiter) with the reason", () => {
  const v = signal([]);
  const { el, dispose } = mount(() => h(TagInput, { "bind:value": v, validate: (t) => !t.includes("!") || "No marks" }));
  const input = el.querySelector("input");
  type(input, "ok, bad!, ");
  assert.deepEqual(v(), ["ok"]);
  assert.equal(input.value, "bad!");
  assert.equal(el.querySelector(".m-tags-error").textContent, "No marks");
  type(input, "bad,");
  assert.deepEqual(v(), ["ok", "bad"]);
  assert.equal(input.value, "");
  dispose();
});

test("TagInput: suggestions come from Combobox, chosen ones leave the list, no match offers Enter", async () => {
  const v = signal(["React"]);
  const { el, dispose } = mount(() => h(TagInput, { "bind:value": v, suggestions: ["React", "Redux", "Remix", "Vue"] }));
  const input = el.querySelector("[role=combobox]");
  input.focus();
  type(input, "re");
  const opts = () => document.querySelectorAll("[role=option]").map((o) => o.textContent);
  assert.deepEqual(opts(), ["Redux", "Remix"]);
  key(input, "Enter");
  assert.deepEqual(v(), ["React", "Redux"]);
  assert.equal(input.value, "");
  type(input, "zig");
  await tick(5);
  assert.equal(document.querySelector(".m-listbox-status").textContent, 'Press Enter to add "zig"');
  key(input, "Enter");
  assert.deepEqual(v(), ["React", "Redux", "zig"]);
  dispose();
});

test("TagInput: keyboard on tags moves and removes; colours per tag; texts and the remove button are yours", async () => {
  const v = signal(["one", "two", "three"]);
  const { el, dispose } = mount(() => h(TagInput, {
    "bind:value": v, colorOf: (t) => (t === "two" ? "brand-green" : null), color: "info", removeIcon: false,
    labels: { tag: (t, i, n) => `${t} (${i}/${n})`, moved: (t, i) => `${t} → ${i}` },
  }));
  const tags = () => el.querySelectorAll(".m-tag");
  assert.equal(tags()[1].getAttribute("data-m-color"), "brand-green");
  assert.equal(tags()[0].getAttribute("data-m-color"), "info");
  assert.equal(el.querySelector(".m-chip2-x"), null);
  assert.equal(tags()[0].getAttribute("aria-label"), "one (1/3)");
  const first = tags()[0];
  first.focus();
  key(first, "ArrowRight", { altKey: true });
  assert.deepEqual(v(), ["two", "one", "three"]);
  assert.equal(el.querySelector("[role=status]").textContent, "one → 2");
  await tick();
  assert.equal(document.activeElement, first);
  key(first, "Delete");
  assert.deepEqual(v(), ["two", "three"]);
  dispose();
  const auto = mount(() => h(TagInput, { value: ["x", "y"], color: "auto", reorder: false, disabled: true }));
  assert.match(auto.el.querySelector(".m-tag").getAttribute("data-m-color"), /^cat-[1-8]$/);
  const t0 = auto.el.querySelector(".m-tag");
  key(t0, "ArrowRight", { ctrlKey: true });
  key(t0, "Backspace");
  assert.equal(auto.el.querySelectorAll(".m-tag").length, 2);
  auto.dispose();
});
