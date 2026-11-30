import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { mProps } = await import("../../../props/index.ts");
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { SiteSection } = await import("./index.ts");

test("SiteSection: labelled by its title, tone and width classes", () => {
  const el = document.createElement("div"); document.body.appendChild(el);
  const dispose = render(() => h(SiteSection, { title: "Features", eyebrow: "New", tone: "muted", width: "narrow" }, h("p", {}, "body")), el);
  const s = el.querySelector("section.m-ss");
  assert.ok(s.className.includes("m-ss-muted") && s.className.includes("m-ss-w-narrow"));
  const h2 = s.querySelector("h2");
  assert.equal(h2.textContent, "Features");
  assert.equal(s.getAttribute("aria-labelledby"), h2.id);
  assert.ok(s.textContent.includes("body"));
  dispose();
});

test("SiteSection: own colour, heading without the entrance", () => {
  const el = document.createElement("div"); document.body.appendChild(el);
  const dispose = render(() => mProps(h(SiteSection, { title: "T", reveal: false, class: "mine" }), { color: "brand-purple" }), el);
  const s = el.querySelector("section.m-ss");
  assert.equal(s.getAttribute("data-m-color"), "brand-purple");
  assert.equal(s.getAttribute("reveal"), null);
  assert.equal(s.getAttribute("color"), null);
  assert.ok(s.classList.contains("mine"));
  const head = s.querySelector(".m-ss-head");
  assert.ok(head.classList.contains("is-revealed") && !head.classList.contains("is-pending"));
  dispose();
});

test("SiteSection: tone, width and space are live", () => {
  const tone = signal("muted"), width = signal("narrow"), space = signal("sm");
  const el = document.createElement("div"); document.body.appendChild(el);
  const dispose = render(() => h(SiteSection, { title: "T", get tone() { return tone(); }, get width() { return width(); }, get space() { return space(); } }), el);
  const s = el.querySelector("section.m-ss");
  tone.set("inverse"); width.set("wide"); space.set("lg");
  assert.ok(s.classList.contains("m-ss-inverse") && s.classList.contains("m-ss-w-wide") && s.classList.contains("m-ss-s-lg"), s.className);
  dispose();
});
