#!/usr/bin/env node
// The agent benchmark and eval suite (method: eval/README.md). Offline unless a model provider is named:
//   node eval/run.mjs                                   reference answers, every framework and task (no model)
//   node eval/run.mjs --replay eval/fixtures/recorded   re-score recorded answers with today's March (no model)
//   node eval/run.mjs --agents ollama:<model> --frameworks march --context guide       (a local model, free)
//   node eval/run.mjs --agents anthropic:<model>,openai:<model> --max-usd 20 --yes     (paid: opt-in, local only)
//   --frameworks march,react,vue,svelte   --tasks counter,todo   --context none|guide|full (or a list)
//   --attempts 3 (1 = first try only)   --label <name>   --effort low|medium|high   --price <in>,<out> (USD / MTok)
//   --browser auto|on|off  (off: static scoring, `march check` + build only; auto: off when no Chrome / Edge is found)
//   --compare <run.json>  print the change against an earlier run; exit 1 when a March first-try rate dropped by more
//                         than --tolerance (default 0.05)
//   --concurrency 4   --dry-run (prompts and the cost estimate only)   --no-save   --json (rows on stdout)
// A paid provider runs only with --yes and a --max-usd budget; the run stops before a call that could pass it.
// Writes eval/runs/<label>/run.json (settings, versions, hashes, rows) and samples.jsonl (every answer, its token
// counts and its score). Keys are read from the environment and never written.
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { execSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { TASKS, taskById } from "./tasks.mjs";
import { FRAMEWORKS, ROOT } from "./lib/frameworks.mjs";
import { makeAgent, referenceAnswer } from "./lib/agents.mjs";
import { promptFor, REPAIR, SYSTEM, CONTEXTS, sha } from "./lib/prompt.mjs";
import { openBrowser, findBrowser } from "./lib/browser.mjs";
import { scoreAnswer, extractCode, precheck } from "./lib/score.mjs";
import { summarize, markdown, costOf, loadPrices, compare } from "./lib/report.mjs";

const argv = process.argv.slice(2);
const flag = (k, d = null) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
const has = (k) => argv.includes(k);
const list = (k, all) => { const v = flag(k); return !v || v === "all" ? all : v.split(",").map((s) => s.trim()).filter(Boolean); };

/** Whether to score in a browser: "on" (fails without one), "off", or "auto". */
export const useBrowser = (mode = "auto") => (mode === "on" ? true : mode === "off" ? false : !!findBrowser());

export async function run(opts) {
  const { agents: agentSpecs = ["reference"], frameworks, tasks, contexts = ["none"], attempts = 3, effort, maxUsd = 0, yes, dryRun, price, concurrency = 4, log = console.log, replay, browser: browserMode = "auto" } = opts;
  for (const f of frameworks) if (!FRAMEWORKS[f]) throw new Error(`unknown framework ${f} (${Object.keys(FRAMEWORKS).join(", ")})`);
  for (const t of tasks) if (!taskById[t]) throw new Error(`unknown task ${t}`);
  for (const c of contexts) if (!CONTEXTS.includes(c)) throw new Error(`unknown context ${c} (${CONTEXTS.join(", ")})`);
  const prices = loadPrices();
  const priceOverride = price ? { input: +price.split(",")[0], output: +price.split(",")[1] } : null;

  // the jobs: agent × context × framework × task (replay: the recorded samples)
  let jobs;
  if (replay) {
    const recorded = readFileSync(join(replay, "samples.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
    jobs = recorded.filter((s) => frameworks.includes(s.fw) && tasks.includes(s.task)).map((s) => ({ replayOf: s, agent: { id: s.agent, paid: false }, context: s.context, fw: s.fw, task: taskById[s.task] }));
  } else {
    const agents = agentSpecs.map((s) => makeAgent(s, { effort, mock: opts.mock }));
    jobs = agents.flatMap((agent) => contexts.flatMap((context) => frameworks.flatMap((fw) => tasks.map((id) => ({ agent, context, fw, task: taskById[id] })))));
    const paid = agents.filter((a) => a.paid);
    if (paid.length) {
      // estimate: prompt chars / 3.5 tokens in, 2 500 out per attempt; the worst case uses every attempt
      let est = 0;
      for (const j of jobs.filter((x) => x.agent.paid)) {
        const p = promptFor(j.fw, j.task, { context: j.context });
        const u = { input: Math.ceil((p.system.length + p.user.length) / 3.5), output: 2500, cacheRead: 0 };
        const c = costOf(j.agent.id, u, prices, priceOverride);
        if (c == null) throw new Error(`no price for ${j.agent.id} in eval/prices.json: add it or pass --price <in>,<out>`);
        est += c;
      }
      log(`Paid agents: ${paid.map((a) => a.id).join(", ")} · ${jobs.length} samples · estimated $${est.toFixed(2)} for first tries, up to $${(est * attempts).toFixed(2)} with ${attempts} attempts`);
      if (dryRun) return { estimate: est, jobs: jobs.length };
      if (!yes || !(maxUsd > 0)) throw new Error("a paid run needs --yes and --max-usd <budget>");
    } else if (dryRun) return { estimate: 0, jobs: jobs.length };
  }

  // `march check` over every March answer already known (recorded or reference) in one project: one TypeScript program
  const known = jobs.filter((j) => j.fw === "march").flatMap((j) => (j.replayOf ? j.replayOf.attempts.map((a) => extractCode(a.text, "march")) : j.agent.id === "reference" ? [referenceAnswer("march", j.task.id) ?? ""] : []));
  await precheck(known);

  const browser = useBrowser(browserMode) ? await openBrowser() : null;
  let spent = 0;
  let stopped = null;
  const samples = [];
  // scoring uses the one page: one at a time; model calls run `concurrency` at once
  let lock = Promise.resolve();
  const scoreLocked = (args) => { const p = lock.then(() => scoreAnswer(browser, args)); lock = p.catch(() => {}); return p; };
  const slim = (s) => ({ pass: s.pass, stage: s.stage, failure: s.failure, errorCount: s.errors.length, errors: s.errors.slice(0, 5), codes: s.codes, warnings: s.warnings, bytes: s.bytes, ms: s.ms, static: s.static });

  async function doJob(j) {
    const sample = { agent: j.agent.id, context: j.context, fw: j.fw, task: j.task.id, attempts: [] };
    if (j.replayOf) {
      for (const a of j.replayOf.attempts) {
        const score = await scoreLocked({ fw: j.fw, task: j.task, source: extractCode(a.text, j.fw) });
        sample.attempts.push({ ...a, score: slim(score) });
        if (score.pass) break;
      }
      sample.guide = j.replayOf.guide ?? null;
      return sample;
    }
    const p = promptFor(j.fw, j.task, { context: j.context });
    sample.guide = p.guide;
    const messages = [{ role: "user", content: p.user }];
    for (let n = 1; n <= attempts; n++) {
      if (stopped) break;
      if (j.agent.paid) {
        const room = costOf(j.agent.id, { input: Math.ceil((p.system.length + JSON.stringify(messages).length) / 3.5), output: 4000, cacheRead: 0 }, prices, priceOverride);
        if (spent + room > maxUsd) { stopped = `budget: $${spent.toFixed(2)} spent of $${maxUsd}`; break; }
      }
      let r;
      try { r = await j.agent.answer({ system: p.system, messages, fw: j.fw, task: j.task.id, attempt: n }); } catch (e) { r = { text: "", usage: { input: 0, output: 0 }, ms: 0, error: String(e.message ?? e).slice(0, 300) }; }
      if (j.agent.paid) spent += costOf(j.agent.id, r.usage, prices, priceOverride) ?? 0;
      const score = r.error ? { pass: false, stage: "agent", failure: r.error, errors: [r.error], codes: [], warnings: [], bytes: null, ms: 0, static: !browser } : await scoreLocked({ fw: j.fw, task: j.task, source: extractCode(r.text, j.fw) });
      sample.attempts.push({ n, text: r.text, usage: r.usage, ms: r.ms, model: r.model, score: slim(score) });
      if (score.pass || r.error || !r.text) break;
      messages.push({ role: "assistant", content: r.text }, { role: "user", content: REPAIR(score.failure ?? "unknown failure", j.fw) });
    }
    return sample;
  }

  try {
    let next = 0, done = 0;
    const workers = Array.from({ length: Math.max(1, Math.min(concurrency, jobs.length)) }, async () => {
      while (next < jobs.length) {
        const j = jobs[next++];
        const s = await doJob(j);
        samples.push(s);
        done++;
        const first = s.attempts[0]?.score, a = s.attempts.at(-1)?.score;
        log(`${String(done).padStart(4)}/${jobs.length} ${a?.pass ? "✓" : "✗"} ${s.agent} ${s.context} ${s.fw.padEnd(6)} ${s.task.padEnd(18)} ${a?.pass ? `try ${s.attempts.length}` : `${a?.stage ?? "skipped"}: ${(a?.failure ?? stopped ?? "").split("\n")[0].slice(0, 110)}`}${first && !first.pass && a?.pass ? ` (try 1: ${first.stage} ${first.codes?.join(" ") ?? ""})` : ""}`);
      }
    });
    await Promise.all(workers);
  } finally {
    await browser?.close();
  }
  samples.sort((a, b) => `${a.agent}|${a.context}|${a.fw}|${a.task}`.localeCompare(`${b.agent}|${b.context}|${b.fw}|${b.task}`));
  return { samples, rows: summarize(samples, prices), spent, stopped, browser: browser?.exe ?? null };
}

/** What a run was made with: enough to reproduce it. */
export function runMeta(o, result) {
  const git = (c) => { try { return execSync(c, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return null; } };
  return {
    date: new Date().toISOString(), commit: git("git rev-parse HEAD"), node: process.version,
    agents: o.replay ? `replay of ${o.replay}` : o.agents, frameworks: Object.fromEntries(o.frameworks.map((f) => [f, FRAMEWORKS[f].version()])),
    tasks: o.tasks.length, tasksSha: sha(readFileSync(join(ROOT, "eval", "tasks.mjs"), "utf8")), systemSha: sha(SYSTEM),
    contexts: o.contexts, attempts: o.attempts, effort: o.effort ?? null, scoring: result.browser ? "browser" : "static", browser: result.browser,
    spentUsd: Math.round(result.spent * 100) / 100, stopped: result.stopped, rows: result.rows,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const replay = flag("--replay") ? resolve(flag("--replay")) : null;
  const o = {
    agents: list("--agents", ["reference"]), frameworks: list("--frameworks", Object.keys(FRAMEWORKS)), tasks: list("--tasks", TASKS.map((t) => t.id)),
    contexts: list("--context", ["none"]), attempts: Number(flag("--attempts", "3")), effort: flag("--effort"), maxUsd: Number(flag("--max-usd", "0")),
    yes: has("--yes"), dryRun: has("--dry-run"), price: flag("--price"), concurrency: Number(flag("--concurrency", "4")), replay,
    browser: flag("--browser", "auto"), log: has("--json") ? () => {} : console.log,
  };
  try {
    const r = await run(o);
    if (o.dryRun) process.exit(0);
    let exit = 0;
    if (has("--json")) console.log(JSON.stringify(r.rows, null, 1));
    else {
      console.log(`\n${markdown(r.rows)}`);
      if (!r.browser) console.log("\nStatic scoring (no browser): `march check` and the build only; the behaviour tests did not run.");
      if (r.stopped) console.log(`\nStopped early: ${r.stopped}`);
    }
    if (flag("--compare")) {
      const c = compare(JSON.parse(readFileSync(resolve(flag("--compare")), "utf8")).rows ?? [], r.rows, { tolerance: Number(flag("--tolerance", "0.05")) });
      if (!has("--json")) console.log(`\n${c.text}`);
      if (c.dropped.length) { console.error(`✖ March first-try success dropped: ${c.dropped.join("; ")}`); exit = 1; }
    }
    if (!has("--no-save") && !o.dryRun) {
      const label = flag("--label") ?? (replay ? null : `${new Date().toISOString().slice(0, 10)}-${o.agents.map((a) => a.replace(/[^\w.-]+/g, "_")).join("+")}`);
      if (label) {
        const dir = join(ROOT, "eval", "runs", label);
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, "run.json"), `${JSON.stringify(runMeta(o, r), null, 1)}\n`);
        writeFileSync(join(dir, "samples.jsonl"), r.samples.map((s) => JSON.stringify(s)).join("\n") + "\n");
        if (!has("--json")) console.log(`\nSaved eval/runs/${label}/`);
      }
    }
    process.exit(exit);
  } catch (e) {
    console.error(`✖ ${e.message}`);
    process.exit(1);
  }
}
