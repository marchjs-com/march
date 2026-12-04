// The agent eval suite (eval/) runs offline here: no model, no network, no browser. It checks that the tasks are well
// formed, that every reference answer passes March's own `march check` (March) and builds (every framework), that a
// recorded run re-scores to the same stages and error codes with today's March (a guide or API change that breaks
// answers which used to pass shows up here), the repair loop, the paid-run guard, the prompts and the release compare.
// The behaviour tests in a headless browser run with MARCH_EVAL_BROWSER=1 (and locally with `node eval/run.mjs`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { TASKS } from "../eval/tasks.mjs";
import { FRAMEWORKS } from "../eval/lib/frameworks.mjs";
import { run } from "../eval/run.mjs";
import { promptFor, REPAIR, SYSTEM } from "../eval/lib/prompt.mjs";
import { compare } from "../eval/lib/report.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ids = TASKS.map((t) => t.id);
const quiet = () => {};

// nothing here may reach the network: a model call (or any fetch) fails the test
const realFetch = globalThis.fetch;
globalThis.fetch = async (url) => { throw new Error(`the eval tests are offline: fetch(${url})`); };
process.on("exit", () => { globalThis.fetch = realFetch; });

test("eval: tasks are well formed and every framework has a reference answer for each", () => {
  assert.ok(TASKS.length >= 30, `${TASKS.length} tasks`);
  assert.equal(new Set(ids).size, ids.length, "task ids are unique");
  for (const t of TASKS) {
    assert.ok(t.title && t.prompt && typeof t.check === "function", `${t.id}: title, prompt and check`);
    // ("March" the month may appear: toggle-details)
    assert.ok(!/\b(MarchJS|React|Vue|Svelte)\b|"march/.test(t.prompt), `${t.id}: the prompt names no framework`);
    for (const [fw, f] of Object.entries(FRAMEWORKS)) assert.ok(existsSync(join(ROOT, "eval", "reference", fw, `${t.id}${f.file.slice(3)}`)), `${fw}/${t.id}: a reference answer`);
  }
});

test("eval: every reference answer passes march check (March) and builds (every framework), statically", async () => {
  const r = await run({ agents: ["reference"], frameworks: Object.keys(FRAMEWORKS), tasks: ids, attempts: 1, browser: "off", log: quiet });
  for (const row of r.rows) {
    const failed = r.samples.filter((s) => s.fw === row.fw && !s.attempts[0]?.score.pass).map((s) => `${s.task}: ${s.attempts[0]?.score.failure}`);
    assert.deepEqual(failed, [], `${row.fw}: every reference passes`);
    assert.equal(row.firstTry, 1);
  }
  for (const s of r.samples) assert.equal(s.attempts[0].score.static, true, "static scoring without a browser");
  const march = r.samples.filter((s) => s.fw === "march");
  assert.ok(march.every((s) => s.attempts[0].score.bytes.gzip > 0 && s.attempts[0].score.bytes.gzip < 20 * 1024), "March answers ship small");
});

test("eval: a recorded run re-scores to the same stages and March error codes", async () => {
  const r = await run({ replay: join(ROOT, "eval", "fixtures", "recorded"), frameworks: Object.keys(FRAMEWORKS), tasks: ids, browser: "off", log: quiet });
  const got = Object.fromEntries(r.samples.map((s) => [`${s.fw}/${s.task}`, s.attempts.map((a) => `${a.score.stage}${a.score.codes.length ? ` ${a.score.codes.join(",")}` : ""}`)]));
  assert.deepEqual(got, {
    "march/counter": ["pass"],
    "march/greeting": ["march-check M4002", "pass"],        // React's useState in March: a types error, repaired
    "march/star-rating": ["march-check M4201"],             // an <img> without alt (a11y)
    "march/todo": ["march-check M1020"],                    // a tag closed in the wrong order (compiler)
    "march/toggle-details": ["march-check M4301", "pass"],  // a string style (CSP), repaired
    "react/counter": ["pass"],
    "react/greeting": ["build"],
  });
  const march = r.rows.find((x) => x.fw === "march");
  assert.equal(march.firstTry, 0.2);
  assert.equal(march.passAtK, 0.6);
  assert.deepEqual(Object.keys(march.codes).sort(), ["M1020", "M4002", "M4201", "M4301"]);
  const failure = r.samples.find((s) => s.task === "todo").attempts[0].score.failure;
  assert.match(failure, /^App\.tsx:\d+:\d+ M1020 .+Fix: /, "the failure is march check's own line: place, code, message, fix");
});

test("eval: the repair loop sends march check's diagnostics back and scores the next attempt", async () => {
  const good = readFileSync(join(ROOT, "eval", "reference", "march", "counter.tsx"), "utf8");
  const bad = good.replace("<div>", `<div style="padding: 4px">`);
  const mock = { "march/counter#1": `\`\`\`tsx\n${bad}\`\`\``, "march/counter#2": `Fixed:\n\`\`\`tsx\n${good}\`\`\`` };
  const r = await run({ agents: ["mock"], mock, frameworks: ["march"], tasks: ["counter"], attempts: 3, browser: "off", log: quiet });
  const [s] = r.samples;
  assert.deepEqual(s.attempts.map((a) => a.score.stage), ["march-check", "pass"]);
  assert.deepEqual(s.attempts[0].score.codes, ["M4301"]);
  const msg = REPAIR(s.attempts[0].score.failure, "march");
  assert.match(msg, /M4301/);
  assert.match(msg, /march why <code>/);
  assert.equal(r.rows[0].firstTry, 0);
  assert.equal(r.rows[0].passAtK, 1);
});

test("eval: a paid model runs only with --yes and a budget, and never without a price", async () => {
  const o = { agents: ["openai:some-model"], frameworks: ["march"], tasks: ["counter"], browser: "off", log: quiet };
  await assert.rejects(run(o), /no price/);
  await assert.rejects(run({ ...o, price: "1,2" }), /--yes and --max-usd/);
  await assert.rejects(run({ ...o, price: "1,2", yes: true }), /--yes and --max-usd/);
  const est = await run({ ...o, price: "1,2", dryRun: true });
  assert.ok(est.estimate > 0 && est.jobs === 1);
});

test("eval: prompts are the same for every framework but the delivery line and the context", () => {
  const task = TASKS[0];
  const a = promptFor("march", task), b = promptFor("react", task);
  assert.equal(a.system, SYSTEM);
  assert.equal(a.user.split("\n").slice(1).join("\n"), b.user.split("\n").slice(1).join("\n"));
  const guide = promptFor("march", task, { context: "guide" });
  assert.match(guide.system, /march:begin/, "guide: the AGENTS.md block march create writes");
  assert.equal(guide.guide.path, "AGENTS.md (march create)");
  assert.match(promptFor("march", task, { context: "full" }).system, /## 2\. Syntax cheat sheet/);
  assert.equal(promptFor("react", task, { context: "guide" }).guide, existsSync(join(ROOT, "eval", "context", "react.md")) ? promptFor("react", task, { context: "guide" }).guide : null);
});

test("eval: compare flags a drop in March first-try success", () => {
  const row = (fw, firstTry, passed) => ({ agent: "a", context: "none", fw, firstTry, passed });
  const c = compare([row("march", 0.9, ["x", "y"]), row("react", 0.8, [])], [row("march", 0.8, ["x"]), row("react", 0.5, [])]);
  assert.equal(c.dropped.length, 1);
  assert.match(c.dropped[0], /lost: y/);
  assert.equal(compare([row("march", 0.9, [])], [row("march", 0.88, [])]).dropped.length, 0, "within the tolerance");
});

test("eval: reference answers pass their behaviour tests in a browser", { skip: process.env.MARCH_EVAL_BROWSER !== "1" && "set MARCH_EVAL_BROWSER=1 (needs Chrome / Edge)" }, async () => {
  globalThis.fetch = realFetch; // the browser is driven over its local DevTools port
  const r = await run({ agents: ["reference"], frameworks: Object.keys(FRAMEWORKS), tasks: ids, attempts: 1, browser: "on", log: quiet });
  for (const row of r.rows) assert.equal(row.firstTry, 1, `${row.fw}: ${r.samples.filter((s) => s.fw === row.fw && !s.attempts[0].score.pass).map((s) => s.task).join(", ")}`);
});
