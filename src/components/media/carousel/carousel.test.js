import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { mProps } = await import("../../../props/index.ts");
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { Carousel } = await import("./index.ts");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); render(fn, el); return el; };
const mountD = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("Carousel: labelled region, per-view class, labelled buttons; previous disabled at the start", async () => {
  const el = mount(() => h(Carousel, { perView: 2, label: "Features" }, [1, 2, 3, 4].map((n) => h("article", null, String(n)))));
  await tick();
  const root = el.querySelector(".m-carousel");
  assert.equal(root.getAttribute("aria-roledescription"), "carousel");
  assert.equal(root.getAttribute("aria-label"), "Features");
  assert.ok(root.classList.contains("m-carousel-2"));
  assert.equal(root.querySelector(".m-carousel-track").children.length, 4);
  assert.ok(root.querySelector(".m-carousel-prev").disabled);
  assert.equal(root.querySelector(".m-carousel-next").getAttribute("aria-label"), "Next");
  assert.equal(root.querySelectorAll(".m-carousel-dots .m-page-dot").length, 3);
});

test("Carousel: the slide in view is measured from the slides, whatever the gap", async () => {
  const el = mount(() => h(Carousel, { label: "Wide gap" }, [1, 2, 3, 4, 5].map((n) => h("article", null, String(n)))));
  await tick();
  const track = el.querySelector(".m-carousel-track");
  // 100px slides 60px apart (an own gap, not the default 1rem)
  [...track.children].forEach((s, i) => { Object.defineProperty(s, "offsetWidth", { value: 100 }); Object.defineProperty(s, "offsetLeft", { value: i * 160 }); });
  track.scrollLeft = 480;
  track.dispatchEvent(new Event("scroll"));
  await tick();
  assert.equal(el.querySelector(".m-carousel-next").disabled, false);
  track.scrollLeft = 640;
  track.dispatchEvent(new Event("scroll"));
  await tick();
  assert.equal(el.querySelector(".m-carousel-next").disabled, true, "the last slide (4 × 160px) is in view");
});

test("Carousel: own labels, icons, dots and colour; arrows and dots can be left out", async () => {
  const slides = () => [1, 2, 3].map((n) => h("article", null, String(n)));
  const m = mountD(() => [
    mProps(h(Carousel, { labels: { previous: "Back", next: "On", slide: (n) => `Photo ${n}` }, prevIcon: h("i", { class: "p" }), nextIcon: h("i", { class: "n" }), dots: (i, active) => h("b", { class: () => (active() ? "on" : "off") }, String(i + 1)), smooth: false }, slides()), { color: "brand-orange" }),
    h(Carousel, { arrows: false, dots: false }, slides()),
  ]);
  await tick();
  const [a, b] = m.el.querySelectorAll(".m-carousel");
  assert.equal(a.querySelector(".m-carousel-prev").getAttribute("aria-label"), "Back");
  assert.equal(a.querySelector(".m-carousel-next").getAttribute("aria-label"), "On");
  assert.ok(a.querySelector(".m-carousel-prev .p") && a.querySelector(".m-carousel-next .n"));
  assert.equal(a.querySelector(".m-carousel-btn svg"), null);
  const dots = a.querySelectorAll(".m-carousel-dots .m-page-dot");
  assert.equal(dots.length, 3);
  assert.equal(dots[1].getAttribute("aria-label"), "Photo 2");
  assert.ok(dots[0].classList.contains("is-own"));
  assert.equal(dots[0].querySelector("b").className, "on");
  assert.equal(dots[2].textContent, "3");
  assert.equal(a.querySelector(".m-carousel-dots").closest("[data-m-color]")?.getAttribute("data-m-color"), "brand-orange");
  assert.ok(a.classList.contains("is-instant"));
  assert.equal(b.querySelector(".m-carousel-btn"), null);
  assert.equal(b.querySelector(".m-carousel-dots"), null);
  assert.equal(b.querySelector(".m-carousel-track").children.length, 3);
  m.dispose();
});
