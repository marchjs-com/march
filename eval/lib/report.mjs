// Turns samples into the benchmark's numbers. One row per agent × context × framework:
//   firstTry    share of tasks whose first answer passed (the headline)
//   passAtK     share passed within the allowed attempts (the checker's failure message is sent back for a repair)
//   errors      mean error count of first answers (march check errors, build errors, uncaught exceptions, console errors)
//   codes       how often each March error code stopped a first answer (what to teach better: `march why <code>`)
//   tokens      mean input / output tokens per task, all attempts
//   gzip        median shipped size (JS + CSS, gzip -9, framework runtime included) of first passing answers
//   cost        USD, from prices.json
//   stages      where first answers stopped: extract / march-check / build / mount / test / pass
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./frameworks.mjs";

export function loadPrices() { try { return JSON.parse(readFileSync(join(ROOT, "eval", "prices.json"), "utf8")); } catch { return {}; } }

export function costOf(agent, usage, prices = loadPrices(), override = null) {
  const p = override ?? prices[agent];
  if (!p) return null;
  const read = usage.cacheRead ?? 0;
  return ((usage.input - read) * p.input + read * (p.cacheRead ?? p.input) + usage.output * p.output) / 1e6;
}

const median = (xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const round = (x, d = 3) => (x == null ? null : Math.round(x * 10 ** d) / 10 ** d);

/** samples → rows (sorted: agent, context, firstTry desc). */
export function summarize(samples, prices = loadPrices()) {
  const groups = new Map();
  for (const s of samples) {
    const k = `${s.agent}|${s.context}|${s.fw}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(s);
  }
  const rows = [];
  for (const [k, list] of groups) {
    const [agent, context, fw] = k.split("|");
    const first = list.map((s) => s.attempts[0]?.score).filter(Boolean);
    const stages = {};
    for (const f of first) stages[f.stage] = (stages[f.stage] ?? 0) + 1;
    const usage = list.map((s) => s.attempts.reduce((u, a) => ({ input: u.input + (a.usage?.input ?? 0), output: u.output + (a.usage?.output ?? 0), cacheRead: u.cacheRead + (a.usage?.cacheRead ?? 0) }), { input: 0, output: 0, cacheRead: 0 }));
    const costs = usage.map((u) => costOf(agent, u, prices));
    rows.push({
      agent, context, fw, tasks: list.length,
      firstTry: round(first.filter((f) => f.pass).length / list.length),
      passAtK: round(list.filter((s) => s.attempts.some((a) => a.score?.pass)).length / list.length),
      attempts: round(mean(list.map((s) => s.attempts.length)), 2),
      errors: round(mean(first.map((f) => f.errorCount ?? f.errors?.length ?? 0)), 2),
      tokensIn: Math.round(mean(usage.map((u) => u.input)) ?? 0), tokensOut: Math.round(mean(usage.map((u) => u.output)) ?? 0),
      gzip: median(first.filter((f) => f.pass && f.bytes).map((f) => f.bytes.gzip)),
      cost: costs.every((c) => c != null) ? round(costs.reduce((a, b) => a + b, 0), 4) : null,
      stages,
      codes: Object.fromEntries(Object.entries(first.flatMap((f) => (f.pass ? [] : f.codes ?? [])).reduce((m, c) => ({ ...m, [c]: (m[c] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1])),
      passed: list.filter((s) => s.attempts[0]?.score?.pass).map((s) => s.task).sort(),
    });
  }
  return rows.sort((a, b) => a.agent.localeCompare(b.agent) || a.context.localeCompare(b.context) || b.firstTry - a.firstTry);
}

/** A Markdown table of rows. */
export function markdown(rows) {
  const pct = (x) => (x == null ? "–" : `${Math.round(x * 100)}%`);
  const kb = (b) => (b == null ? "–" : `${(b / 1024).toFixed(1)} KB`);
  const out = ["| Agent | Context | Framework | First try | Within attempts | Errors (1st) | Tokens in / out | Size (gzip) | Cost |", "|---|---|---|---:|---:|---:|---:|---:|---:|"];
  for (const r of rows) out.push(`| ${r.agent} | ${r.context} | ${r.fw} | ${pct(r.firstTry)} | ${pct(r.passAtK)} | ${r.errors ?? "–"} | ${r.tokensIn} / ${r.tokensOut} | ${kb(r.gzip)} | ${r.cost == null ? "–" : `$${r.cost.toFixed(2)}`} |`);
  return out.join("\n");
}

/**
 * The change from an earlier run's rows to these: a Markdown table, and the March rows whose first-try rate dropped by
 * more than `tolerance` (the release check: a guide or API change that makes agents fail more often).
 */
export function compare(before, after, { tolerance = 0.05 } = {}) {
  const key = (r) => `${r.agent}|${r.context}|${r.fw}`;
  const old = new Map(before.map((r) => [key(r), r]));
  const pct = (x) => (x == null ? "–" : `${Math.round(x * 100)}%`);
  const out = ["| Agent | Context | Framework | First try before | now | Change |", "|---|---|---|---:|---:|---:|"];
  const dropped = [];
  for (const r of after) {
    const b = old.get(key(r));
    if (!b) continue;
    const d = Math.round((r.firstTry - b.firstTry) * 1000) / 1000;
    out.push(`| ${r.agent} | ${r.context} | ${r.fw} | ${pct(b.firstTry)} | ${pct(r.firstTry)} | ${d > 0 ? "+" : ""}${Math.round(d * 100)} pt |`);
    if (r.fw === "march" && d < -tolerance) dropped.push(`${r.agent} ${r.context}: ${pct(b.firstTry)} → ${pct(r.firstTry)} (lost: ${b.passed.filter((t) => !r.passed.includes(t)).join(", ") || "–"})`);
  }
  return { text: out.join("\n"), dropped };
}
