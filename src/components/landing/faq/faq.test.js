import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { Faq } = await import("./index.ts");

test("Faq: accordion of questions, split heading, search narrows the list", async () => {
  const el = document.createElement("div"); document.body.appendChild(el);
  const items = [{ q: "Is it free?", a: "Yes" }, { q: "Does it support RTL?", a: "Yes", keywords: "arabic" }];
  const dispose = render(() => h(Faq, { items, layout: "split", title: "Questions", search: true }), el);
  assert.equal(el.querySelector(".m-faq-aside h2").textContent, "Questions");
  assert.equal(el.querySelectorAll(".m-acc-btn").length, 2);
  const input = el.querySelector(".m-faq-search input");
  input.value = "arabic"; input.dispatchEvent(new Event("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(el.querySelectorAll(".m-acc-btn").length, 1);
  assert.match(el.querySelector(".m-acc-title").textContent, /RTL/);
  assert.equal(el.querySelector(".m-faq-count").textContent, "1 of 2 questions");
  dispose();
});

test("Faq: two questions with the same text open on their own", () => {
  const el = document.createElement("div"); document.body.appendChild(el);
  const dispose = render(() => h(Faq, { items: [{ q: "Same?", a: "one" }, { q: "Same?", a: "two" }] }), el);
  const btns = el.querySelectorAll(".m-acc-btn");
  assert.equal(btns.length, 2);
  btns[1].click();
  assert.deepEqual([...btns].map((b) => b.getAttribute("aria-expanded")), ["false", "true"]);
  assert.notEqual(btns[0].getAttribute("aria-controls"), btns[1].getAttribute("aria-controls"));
  dispose();
});

test("Faq: own search texts, own count, no entrance", async () => {
  const el = document.createElement("div"); document.body.appendChild(el);
  const items = [{ q: "Is it free?", a: "Yes" }, { q: "Does it support RTL?", a: "Yes" }];
  const dispose = render(() => h(Faq, { items, layout: "split", title: "Q", search: true, reveal: "none", labels: { search: "Find", empty: "Nope", count: (a, b) => `${a}/${b}` } }), el);
  assert.equal(el.querySelector(".m-faq-aside").tagName, "DIV");
  assert.equal(el.querySelector(".m-faq-aside h2").textContent, "Q");
  const input = el.querySelector(".m-faq-search input");
  assert.equal(input.getAttribute("placeholder"), "Find");
  input.value = "rtl"; input.dispatchEvent(new Event("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(el.querySelector(".m-faq-count").textContent, "1/2");
  input.value = "zzzzqqqq"; input.dispatchEvent(new Event("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(el.querySelector(".m-faq-empty").textContent, "Nope");
  dispose();
});

test("Faq: the count line can be left out", () => {
  const el = document.createElement("div"); document.body.appendChild(el);
  const dispose = render(() => h(Faq, { items: [{ q: "A?", a: "B" }], search: true, count: false }), el);
  assert.ok(el.querySelector(".m-faq-search input"));
  assert.equal(el.querySelector(".m-faq-count"), null);
  dispose();
});
