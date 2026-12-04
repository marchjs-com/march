import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { Spoiler } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });

test("Spoiler: hidden content is out of reach; a click reveals it and it becomes plain text", async () => {
  const seen = [], reveals = [];
  const m = mount(() => h(Spoiler, { onRevealedChange: (v) => seen.push(v), reveal: (el, o) => { reveals.push(o.variant); } }, "the butler"));
  const root = m.el.querySelector(".m-spoiler"), content = root.querySelector(".m-spoiler-content");
  assert.ok(root.classList.contains("is-hidden"));
  assert.equal(root.getAttribute("role"), "button");
  assert.equal(root.getAttribute("aria-label"), "Spoiler, show");
  assert.equal(root.getAttribute("aria-expanded"), "false");
  assert.equal(content.getAttribute("aria-hidden"), "true");
  assert.ok(content.hasAttribute("inert"));
  root.click();
  await tick();
  assert.ok(root.classList.contains("is-revealed"));
  assert.equal(root.getAttribute("role"), null, "no longer a button");
  assert.equal(content.getAttribute("aria-hidden"), null);
  assert.ok(!content.hasAttribute("inert"));
  root.click();
  assert.ok(root.classList.contains("is-revealed"), "stays shown without hideAgain");
  assert.deepEqual(seen, [true]);
  assert.deepEqual(reveals, ["blur"]);
  m.dispose();
});

test("Spoiler: keyboard, hideAgain, bind:revealed, own labels, block hint, variants", async () => {
  const on = signal(false);
  const m = mount(() => [
    h(Spoiler, { variant: "bar", hideAgain: true, revealed: on, setRevealed: (v) => on.set(v), labels: { hide: "Gizle" }, motion: false }, "42"),
    h(Spoiler, { block: true, variant: "noise", labels: { hint: "Tap" } }, h("p", null, "scene")),
  ]);
  const [a, b] = m.el.querySelectorAll(".m-spoiler");
  assert.ok(a.classList.contains("m-spoiler-bar"));
  a.dispatchEvent(key("Enter"));
  assert.equal(on(), true);
  assert.equal(a.getAttribute("aria-label"), "Gizle");
  assert.equal(a.getAttribute("aria-expanded"), "true");
  a.dispatchEvent(key(" "));
  assert.equal(on(), false);
  assert.equal(b.tagName, "DIV");
  assert.ok(b.classList.contains("m-spoiler-noise"));
  assert.equal(b.querySelector(".m-spoiler-hint").textContent, "Tap");
  b.click();
  assert.equal(b.querySelector(".m-spoiler-hint"), null);
  m.dispose();
});
