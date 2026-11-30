// motion.flat(true): one switch for a design canvas (or a print): no motion, and components that pin or swap content
// as you scroll lay every state out one after another.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../index.ts");
const { motion, flatLayout, reducedMotion } = await import("./index.ts");
const { ScrollStory, HorizontalScroll } = await import("../components/landing/index.ts");

test("motion.flat: reduced motion, data-m-flat on the root, stacked ScrollStory, flat HorizontalScroll; off again restores", async () => {
  assert.equal(motion.flat(), false);
  const host = document.createElement("div"); document.body.appendChild(host);
  const dispose = render(() => [
    h(ScrollStory, { steps: [{ title: "Bir", body: "a", media: h("i", {}, "1") }, { title: "İki", body: "b", media: h("i", {}, "2") }] }),
    h(HorizontalScroll, {}, "A", "B", "C"),
  ], host);
  motion.flat(true);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(flatLayout(), true);
  assert.equal(reducedMotion(), true, "flat implies no motion");
  assert.ok(document.documentElement.hasAttribute("data-m-flat"));
  assert.ok(document.documentElement.hasAttribute("data-m-reduced"));
  const story = host.querySelector(".m-story");
  assert.ok(story.classList.contains("is-stacked"), "every step with its own picture, one after another");
  assert.equal(story.querySelectorAll(".m-story-steps i").length, 2, "the pictures moved into their steps");
  assert.ok(host.querySelector(".m-hs").classList.contains("is-flat"));
  motion.flat(false);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(document.documentElement.hasAttribute("data-m-flat"), false);
  assert.equal(story.classList.contains("is-stacked"), false);
  dispose();
});

test("motion.flat gives the app's reduced-motion override back when it ends", async () => {
  const { setReducedOverride } = await import("./engine/prefs.ts");
  setReducedOverride(false); // the app forced motion on
  motion.flat(true);
  assert.equal(reducedMotion(), true);
  motion.flat(false);
  assert.equal(reducedMotion(), false, "the override the app had is back");
  setReducedOverride(null);
});
