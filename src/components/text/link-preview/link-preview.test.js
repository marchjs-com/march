import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { LinkPreview, safeHttpUrl } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("LinkPreview: given data makes one safe link card; without data the host shows", async () => {
  const opened = [];
  const m = mount(() => [
    h(LinkPreview, { url: "https://www.example.com/a", data: { title: "Example", description: "Desc", siteName: "Ex", image: "/i.png" }, onOpen: (u) => opened.push(u) }),
    h(LinkPreview, { url: "https://www.example.org/x" }),
    h(LinkPreview, { url: "javascript:alert(1)" }),
  ]);
  const [a, b, c] = m.el.querySelectorAll(".m-lp");
  const link = a.querySelector("a.m-lp-link");
  assert.equal(link.getAttribute("href"), "https://www.example.com/a");
  assert.equal(link.getAttribute("target"), "_blank");
  assert.equal(link.getAttribute("rel"), "noopener noreferrer");
  assert.match(a.querySelector(".m-lp-title").textContent, /^Example/);
  assert.equal(a.querySelector(".m-lp-host").textContent, "Ex");
  assert.ok(a.querySelector(".m-lp-media img"));
  link.click();
  assert.deepEqual(opened, ["https://www.example.com/a"]);
  assert.match(b.querySelector(".m-lp-title").textContent, /^example\.org/);
  assert.equal(c.querySelector("a"), null, "not http(s): no link");
  m.dispose();
});

test("LinkPreview: the unfurl hook loads (busy, skeleton) and fills; a new url aborts the old call", async () => {
  const url = signal("https://a.test/1"), aborted = [];
  const unfurl = (u, { signal: s }) => new Promise((res) => { s.addEventListener("abort", () => aborted.push(u)); setTimeout(() => res({ title: `T ${u}` }), 5); });
  const m = mount(() => h(LinkPreview, { url, unfurl, variant: "row" }));
  const root = m.el.querySelector(".m-lp");
  assert.equal(root.getAttribute("aria-busy"), "true");
  url.set("https://a.test/2");
  assert.deepEqual(aborted, ["https://a.test/1"]);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(root.getAttribute("aria-busy"), null);
  assert.match(root.querySelector(".m-lp-title").textContent, /T https:\/\/a\.test\/2/);
  assert.ok(root.classList.contains("m-lp-row"));
  m.dispose();
});

test("LinkPreview: compact, no image, remove button, own labels", async () => {
  let removed = 0;
  const m = mount(() => h(LinkPreview, { url: "https://x.test", data: { title: "X", image: "/x.png", description: "D" }, variant: "compact", onRemove: () => removed++, labels: { remove: "Kaldır" } }));
  const root = m.el.querySelector(".m-lp");
  assert.equal(root.querySelector(".m-lp-media"), null);
  assert.equal(root.querySelector(".m-lp-desc"), null);
  const btn = root.querySelector(".m-lp-remove");
  assert.equal(btn.getAttribute("aria-label"), "Kaldır");
  btn.click();
  assert.equal(removed, 1);
  m.dispose();
});

test("safeHttpUrl: only http and https", () => {
  assert.ok(safeHttpUrl("https://a.b"));
  assert.ok(safeHttpUrl("http://a.b"));
  assert.equal(safeHttpUrl("data:text/html,x"), null);
  assert.equal(safeHttpUrl("nope"), null);
});
