import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { PollCard } = await import("./index.ts");
locale.set("en");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const OPTS = [{ id: "a", label: "Park", votes: 6 }, { id: "b", label: "Café", votes: 3, emoji: "☕" }, { id: "c", label: "Beach", votes: 1 }];

test("PollCard: radiogroup before the vote; one tap votes and shows results", async () => {
  const voted = [];
  const m = mount(() => h(PollCard, { question: "Where?", options: OPTS, onVote: (ids) => voted.push(ids), motion: false }));
  const group = m.el.querySelector(".m-poll-options");
  assert.equal(group.getAttribute("role"), "radiogroup");
  assert.equal(group.getAttribute("aria-labelledby"), m.el.querySelector(".m-poll-question").id);
  const radios = m.el.querySelectorAll('[role="radio"]');
  assert.equal(radios.length, 3);
  assert.equal(m.el.querySelector(".m-poll-bar"), null, "no results before the vote");
  radios[1].click();
  await tick();
  assert.deepEqual(voted, [["b"]]);
  assert.equal(m.el.querySelectorAll(".m-poll-bar").length, 3);
  assert.ok(m.el.querySelector('[data-option="b"]').classList.contains("is-mine"));
  assert.ok(m.el.querySelector('[data-option="a"]').classList.contains("is-leader"));
  assert.match(m.el.querySelector(".m-poll-total").textContent, /11/, "optimistic total");
  assert.ok(m.el.querySelector(".m-poll-change"));
  m.dispose();
});

test("PollCard: multiple picks then Vote; a rejected vote rolls back", async () => {
  const mine = signal([]);
  const m = mount(() => h(PollCard, { question: "Q", options: OPTS, multiple: true, voted: mine, setVoted: (v) => mine.set(v), onVote: () => Promise.reject(new Error("x")), motion: false }));
  const boxes = m.el.querySelectorAll('[role="checkbox"]');
  assert.equal(boxes.length, 3);
  const vote = m.el.querySelector(".m-poll-vote button, .m-poll-vote");
  boxes[0].click(); boxes[2].click();
  await tick();
  assert.equal(m.el.querySelector('[data-option="a"]').getAttribute("aria-checked"), "true");
  m.el.querySelector(".m-poll-vote").click();
  assert.deepEqual(mine(), ["a", "c"]);
  await tick(); await tick();
  assert.deepEqual(mine(), [], "rolled back");
  m.dispose();
});

test("PollCard: closed shows final results; quiz marks right and wrong; labels replace texts", () => {
  const m = mount(() => [
    h(PollCard, { question: "Q", options: OPTS, closed: true, labels: { final: "Bitti" }, motion: false }),
    h(PollCard, { question: "2+2?", options: [{ id: "x", label: "4", votes: 2 }, { id: "y", label: "5", votes: 1 }], correct: "x", voted: ["y"], motion: false }),
  ]);
  const [a, b] = m.el.querySelectorAll(".m-poll");
  assert.equal(a.querySelector(".m-poll-final").textContent, "Bitti");
  assert.equal(a.querySelector('[role="radio"]'), null);
  assert.ok(b.querySelector('[data-option="x"]').classList.contains("is-right"));
  assert.ok(b.querySelector('[data-option="y"]').classList.contains("is-wrong"));
  assert.equal(b.querySelector(".m-poll-change"), null, "a quiz answer is final");
  m.dispose();
});

test("PollCard: live votes move the bar (a tween, not a jump) and keep the row", async () => {
  const opts = signal(OPTS);
  const m = mount(() => h(PollCard, { question: "Q", options: opts, results: "always" }));
  await tick();
  const row = m.el.querySelector('[data-option="c"]');
  opts.set(OPTS.map((o) => (o.id === "c" ? { ...o, votes: 10 } : o)));
  await tick();
  assert.equal(m.el.querySelector('[data-option="c"]'), row, "same node");
  assert.ok(row.classList.contains("is-leader"));
  m.dispose();
});

test("PollCard: own reveal gets each row; the end time is shown", async () => {
  const phases = [];
  const m = mount(() => h(PollCard, { question: "Q", options: OPTS, results: "always", endsAt: new Date(Date.now() + 2 * 86_400_000), reveal: (el, p) => { phases.push(p); } }));
  await tick();
  assert.deepEqual(phases, ["reveal", "reveal", "reveal"]);
  assert.match(m.el.querySelector(".m-poll-left").textContent, /Ends/);
  m.dispose();
});
