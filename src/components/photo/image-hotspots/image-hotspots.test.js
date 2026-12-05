import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { ImageHotspots } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k) => { const e = new Event("keydown", { bubbles: true, cancelable: true }); Object.assign(e, { key: k }); el.dispatchEvent(e); };
const SPOTS = [
  { id: "lamp", x: 0.2, y: 0.3, title: "Arc lamp", price: "₺2.450", href: "/p/lamp", text: "Brass" },
  { id: "sofa", x: 0.6, y: 0.7, title: "Linen sofa" },
];

test("ImageHotspots: named pins at their place; a press opens the card; bind:open; onSpot", async () => {
  const open = signal(null), seen = [];
  const m = mount(() => h(ImageHotspots, { src: "/room.jpg", alt: "Room", spots: SPOTS, get open() { return open(); }, setOpen: (v) => open.set(v), onSpot: (s) => seen.push(s.id) }));
  const pins = [...m.el.querySelectorAll(".m-hot-pin")];
  assert.equal(pins.length, 2);
  assert.equal(pins[0].getAttribute("aria-label"), "Arc lamp");
  assert.equal(pins[0].style.getPropertyValue("left"), "20%");
  assert.equal(pins[1].style.getPropertyValue("top"), "70%");
  assert.equal(m.el.querySelector("img").getAttribute("alt"), "Room");
  pins[0].click();
  await tick();
  assert.equal(open(), "lamp");
  assert.deepEqual(seen, ["lamp"]);
  const card = document.querySelector(".m-hot-card");
  assert.ok(card.textContent.includes("Arc lamp") && card.textContent.includes("₺2.450") && card.textContent.includes("Brass"));
  assert.ok(card.querySelector("a")?.getAttribute("href")?.endsWith("/p/lamp"), card.querySelector(".m-hot-cta")?.outerHTML);
  open.set(null);
  await tick();
  assert.equal(document.querySelector(".m-hot-card"), null);
  m.dispose();
});

test("ImageHotspots: Show tags reveals labels; tag variant shows them always; arrows move between pins", async () => {
  const m = mount(() => h(ImageHotspots, { src: "/a.jpg", spots: SPOTS }));
  const all = [...m.el.querySelectorAll("button")].find((b) => b.textContent.includes("Show tags"));
  all.click();
  await tick();
  assert.ok(m.el.querySelector(".m-hot-pin").classList.contains("is-tag"));
  assert.equal(all.textContent.includes("Hide tags"), true);
  const pins = [...m.el.querySelectorAll(".m-hot-pin")];
  pins[0].focus();
  key(pins[0], "ArrowRight");
  assert.equal(pins[1].getAttribute("tabindex"), "0");
  assert.equal(pins[0].getAttribute("tabindex"), "-1");
  m.dispose();
  const t = mount(() => h(ImageHotspots, { variant: "tag", spots: SPOTS }, h("span", { class: "own" }, "media")));
  assert.ok(t.el.querySelector(".own"));
  assert.ok(t.el.querySelector(".m-hot-pin").classList.contains("is-tag"));
  assert.equal([...t.el.querySelectorAll("button")].some((b) => b.textContent.includes("Show tags")), false);
  t.dispose();
});
