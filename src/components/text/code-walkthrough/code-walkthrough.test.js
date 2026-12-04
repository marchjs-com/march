import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { CodeWalkthrough, parseLines } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const code = "const a = 1;\nconst b = 2;\nconst c = 3;\nconsole.log(a + b + c);";
const steps = [{ lines: "1-2", title: "Two values" }, { lines: 3, title: "A third", body: "c" }, { lines: [4], title: "Print" }];
const focused = (root) => Array.from(root.querySelectorAll(".m-code-line")).map((l, i) => (l.classList.contains("is-focus") ? i + 1 : 0)).filter(Boolean);

test("parseLines: ranges, single numbers and lists", () => {
  assert.deepEqual([...parseLines("3-5, 9")], [3, 4, 5, 9]);
  assert.deepEqual([...parseLines("5-3")], [3, 4, 5]);
  assert.deepEqual([...parseLines(7)], [7]);
  assert.deepEqual([...parseLines([1, 2])], [1, 2]);
  assert.equal(parseLines(undefined).size, 0);
});

test("CodeWalkthrough: the active step's lines light up; next / prev move; the head says where", async () => {
  const seen = [];
  const m = mount(() => h(CodeWalkthrough, { code, lang: "js", steps, onStepChange: (i) => seen.push(i) }));
  await tick();
  const root = m.el.querySelector(".m-walk");
  assert.ok(root.classList.contains("m-walk-split"));
  assert.deepEqual(focused(root), [1, 2]);
  assert.ok(root.querySelector(".m-walk-code").classList.contains("is-dimming"));
  assert.equal(root.querySelector(".m-walk-count").textContent, "Step 1 of 3");
  assert.equal(root.querySelector(".m-walk-title").textContent, "Two values");
  const [prev, next] = root.querySelectorAll(".m-walk-nav button");
  assert.ok(prev.disabled);
  next.click();
  await tick();
  assert.deepEqual(focused(root), [3]);
  assert.equal(root.querySelector(".m-walk-step.is-active").getAttribute("aria-current"), "step");
  assert.match(root.querySelector("[role=status]").textContent, /Step 2 of 3: A third/);
  root.querySelectorAll(".m-walk-step")[2].click();
  await tick();
  assert.deepEqual(focused(root), [4]);
  assert.ok(root.querySelectorAll(".m-walk-nav button")[1].disabled);
  assert.deepEqual(seen, [1, 2]);
  m.dispose();
});

test("CodeWalkthrough: bind:step, stacked, no dimming, own labels", async () => {
  const step = signal(1);
  const m = mount(() => h(CodeWalkthrough, { code, steps, step, setStep: (i) => step.set(i), layout: "stacked", dim: false, labels: { step: (n, t) => `${n}/${t}` } }));
  await tick();
  const root = m.el.querySelector(".m-walk");
  assert.ok(root.classList.contains("m-walk-stacked"));
  assert.equal(root.querySelector(".m-walk-count").textContent, "2/3");
  assert.ok(!root.querySelector(".m-walk-code").classList.contains("is-dimming"));
  root.querySelectorAll(".m-walk-step")[0].dispatchEvent(new globalThis.FocusEvent("focusin", { bubbles: true }));
  assert.equal(step(), 0);
  await tick();
  assert.deepEqual(focused(root), [1, 2]);
  m.dispose();
});
