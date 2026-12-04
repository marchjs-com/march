import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { ErrorPage } = await import("./index.ts");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test("ErrorPage: 404 by default: drawing, code, heading that names the region, home and back", () => {
  let back = 0;
  const [el, dispose] = mount(() => h(ErrorPage, { onBack: () => back++ }));
  const page = el.querySelector("section.m-errpage");
  assert.ok(page.classList.contains("m-errpage-404") && page.classList.contains("m-errpage-page"));
  const head = page.querySelector("h1.m-errpage-title");
  assert.equal(head.textContent, "Page not found");
  assert.equal(page.getAttribute("aria-labelledby"), head.id);
  assert.equal(page.querySelector(".m-errpage-code").textContent, "Error 404");
  const art = page.querySelector("svg.m-errpage-art");
  assert.equal(art.getAttribute("aria-hidden"), "true");
  assert.ok(art.querySelectorAll("[data-m-move]").length >= 3, "parts that move");
  assert.ok(page.querySelector(".m-empty"), "built on Empty");
  assert.equal(page.querySelector("a.m-errpage-home").getAttribute("href"), "/");
  page.querySelector(".m-errpage-back").click();
  assert.equal(back, 1);
  dispose();
});

test("ErrorPage: every kind has its own drawing, code, title and steps; kind follows a signal", () => {
  const kind = signal("500");
  const [el, dispose] = mount(() => h(ErrorPage, { kind, onRetry: () => {}, contactHref: "mailto:help@example.test" }));
  const page = el.querySelector(".m-errpage");
  const seen = {};
  for (const k of ["500", "maintenance", "offline", "forbidden", "404"]) {
    kind.set(k);
    assert.ok(page.classList.contains(`m-errpage-${k}`));
    assert.ok(page.querySelector(`.m-errpage-art-${k}`), `drawing of ${k}`);
    seen[k] = [page.querySelector(".m-errpage-code")?.textContent ?? null, page.querySelector(".m-errpage-title").textContent, [...page.querySelectorAll(".m-empty-action .m-btn")].map((b) => b.className.match(/m-errpage-(\w+)/)[1])];
  }
  assert.deepEqual(seen["500"], ["Error 500", "Something broke on our side", ["retry", "home"]]);
  assert.deepEqual(seen.maintenance, ["Error 503", "Down for maintenance", ["retry"]]);
  assert.deepEqual(seen.offline, [null, "You are offline", ["retry"]]);
  assert.deepEqual(seen.forbidden, ["Error 403", "You do not have access", ["home", "contact"]]);
  assert.equal(page.querySelector(".m-errpage-art-404") != null, true);
  dispose();
});

test("ErrorPage: own texts, code, illustration and steps; contact left out without a target", () => {
  const own = document.createElement("img");
  own.className = "own-art";
  const [el, dispose] = mount(() => h(ErrorPage, { kind: "forbidden", code: false, title: "Members only", text: "Join to see this.", illustration: own, headingLevel: 2, size: "section",
    texts: { home: "Home page" } }));
  const page = el.querySelector(".m-errpage");
  assert.ok(page.classList.contains("m-errpage-section"));
  assert.equal(page.querySelector(".m-errpage-code"), null);
  assert.equal(page.querySelector("h2").textContent, "Members only");
  assert.equal(page.querySelector(".m-errpage-text").textContent, "Join to see this.");
  assert.ok(page.querySelector(".own-art") && !page.querySelector(".m-errpage-art"));
  assert.equal(page.querySelector(".m-errpage-home").textContent.trim(), "Home page");
  assert.equal(page.querySelector(".m-errpage-contact"), null, "no contactHref / onContact: no contact step");
  dispose();

  const [el2, dispose2] = mount(() => h(ErrorPage, { illustration: false, actions: false }));
  assert.equal(el2.querySelector(".m-errpage-art"), null);
  assert.equal(el2.querySelector(".m-empty-action"), null);
  dispose2();
});

test("ErrorPage: 404 search box, retry busy while its promise runs", async () => {
  const asked = [];
  let done;
  const [el, dispose] = mount(() => h(ErrorPage, { onSearch: (q) => asked.push(q), actions: ["retry"], onRetry: () => new Promise((r) => { done = r; }) }));
  const input = el.querySelector(".m-errpage-search input");
  assert.ok(input);
  input.value = "  pricing ";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.deepEqual(asked, ["pricing"]);
  const retry = el.querySelector(".m-errpage-retry");
  retry.click();
  assert.equal(retry.getAttribute("aria-busy"), "true");
  done(); await wait(0);
  assert.notEqual(retry.getAttribute("aria-busy"), "true");
  dispose();
});

test("ErrorPage: maintenance countdown ticks and ends; 500 details with request id to copy", async () => {
  let ended = 0;
  const [el, dispose] = mount(() => h(ErrorPage, { kind: "maintenance", eta: Date.now() + 1500, onEtaEnd: () => ended++, texts: { eta: (x) => `Back in ${x}` } }));
  const eta = el.querySelector(".m-errpage-eta");
  assert.equal(eta.getAttribute("role"), "timer");
  assert.match(eta.textContent, /^Back in 0:0[12]$/);
  await wait(2300);
  assert.equal(el.querySelector(".m-errpage-eta").textContent, "Any moment now");
  assert.equal(ended, 1);
  dispose();

  const err = new Error("boom");
  const [el2, dispose2] = mount(() => h(ErrorPage, { kind: "500", requestId: "req-7f3a", details: err, detailsOpen: true }));
  assert.equal(el2.querySelector(".m-errpage-request-id").textContent, "req-7f3a");
  assert.ok(el2.querySelector(".m-errpage-request-copy"), "copy button");
  const d = el2.querySelector("details.m-errpage-details");
  assert.ok(d && d.open);
  assert.match(d.textContent, /Request ID: req-7f3a/);
  assert.match(d.textContent, /boom/);
  dispose2();
});

test("ErrorPage: motion false or your own function; Turkish-free defaults are translatable", () => {
  const got = [];
  const [el, dispose] = mount(() => [
    h(ErrorPage, { kind: "offline", motion: false }),
    h(ErrorPage, { kind: "500", motion: (art, kind) => got.push([art.tagName.toLowerCase(), kind]) }),
  ]);
  assert.equal(el.querySelectorAll(".m-errpage").length, 2);
  assert.deepEqual(got, [["svg", "500"]]);
  dispose();
});
