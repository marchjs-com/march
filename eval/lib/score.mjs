// Scores one answer, with March's own tools first:
//   extract      the code of the answer (no code: stage "extract")
//   march-check  March answers only: `march check` (build, types, lint, a11y, CSP) in a `march create` project; any
//                error stops here, with its stable code (M1xxx compiler, M40xx types, M41xx lint, M42xx a11y, M43xx CSP)
//   build        esbuild, production, minified, the framework's runtime included (the shipped size)
//   mount        a fresh headless page with the task's setup; the app must draw something without throwing
//   test         the task's behaviour test (tasks.mjs › check), driven like a user would
// → { pass, stage, failure, errors, codes, warnings, bytes, ms, static }
//   errors: march check errors + build errors + uncaught exceptions + console.error lines (the "error count")
//   codes: the March error codes of the errors (what `march why <code>` explains)
// Without a browser (`browser` null: CI, --browser off) scoring is static: it ends after the build, and `static: true`
// says the behaviour test did not run.
import { createHash } from "node:crypto";
import { installHelpers } from "./page-helpers.js";
import { buildAnswer, pageHtml, FRAMEWORKS } from "./frameworks.mjs";
import { checkMarch, diagLine } from "./grade.mjs";

/** A function's source as an expression (`async check(t) {…}` method syntax becomes `async function check(t) {…}`). */
export function fnExpr(fn) {
  const s = fn.toString();
  if (/^(async\s+)?function\b/.test(s) || /^(async\s+)?(\([^)]*\)|\w+)\s*=>/.test(s)) return s;
  return s.replace(/^(async\s+)?/, (m) => `${m}function `);
}

/** The code of an answer: the fenced block in the framework's language (the longest), else any fence, else the text. */
export function extractCode(text, fw) {
  const fences = [...String(text ?? "").matchAll(/```([\w-]*)[^\n]*\n([\s\S]*?)```/g)].map((m) => ({ lang: m[1].toLowerCase(), code: m[2] }));
  const langs = FRAMEWORKS[fw]?.fence ?? [];
  const pick = (list) => list.sort((a, b) => b.code.length - a.code.length)[0]?.code;
  const code = pick(fences.filter((f) => langs.includes(f.lang))) ?? pick(fences) ?? (/(import|export|<template|<script)/.test(text ?? "") ? String(text) : "");
  return code.trim() ? `${code.trim()}\n` : "";
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (s) => createHash("sha256").update(s).digest("hex");

// `march check` results by source: precheck() fills it for many answers in one project (one TypeScript program)
const checked = new Map();

/** Runs `march check` once over every March source given (a run's known answers), so scoring them later is a lookup. */
export async function precheck(sources) {
  const todo = [...new Set(sources.filter((s) => s?.trim()).map((s) => s))].filter((s) => !checked.has(hash(s)));
  if (!todo.length) return;
  const r = await checkMarch(todo.map((source, i) => ({ key: `a${i}`, source })));
  todo.forEach((s, i) => checked.set(hash(s), r.get(`a${i}`)));
}

async function marchCheck(source) {
  if (!checked.has(hash(source))) await precheck([source]);
  return checked.get(hash(source));
}

/** Scores `source` (already extracted code) for a task in a framework; `browser` from lib/browser.mjs, or null (static). */
export async function scoreAnswer(browser, { fw, task, source }) {
  const t0 = Date.now();
  let warnings = [];
  const res = (stage, extra = {}) => {
    const errors = extra.errors ?? [];
    return { pass: stage === "pass", stage, errors, failure: null, bytes: null, ms: Date.now() - t0, static: !browser, warnings, ...extra, codes: [...new Set(extra.codes ?? [])] };
  };
  if (!source?.trim()) return res("extract", { failure: "no code in the answer", errors: ["no code"] });
  if (fw === "march") {
    const c = await marchCheck(source);
    warnings = c.warnings.map((d) => d.code);
    if (c.errors.length) {
      const lines = c.errors.map(diagLine);
      return res("march-check", { failure: lines.slice(0, 5).join("\n"), errors: lines, codes: c.errors.map((d) => d.code) });
    }
  }
  const built = await buildAnswer(fw, source);
  if (!built.ok) return res("build", { failure: built.errors[0], errors: built.errors, codes: built.errors.map((e) => /\bM\d{4}\b/.exec(e)?.[0]).filter(Boolean) });
  if (!browser) return res("pass", { bytes: built.bytes });
  const setup = `(${installHelpers.toString()})();\n${task.setup ? `(${fnExpr(task.setup)})(window.__t);\n` : ""}`;
  browser.site.set({ "/index.html": pageHtml, "/setup.js": setup, "/app.js": built.js, "/app.css": built.css ?? "" });
  const { page } = browser;
  await page.open("/index.html");
  // drawn: something inside #app (or a portal in body) within 3 s
  const drawn = await page.ev(`(async () => { for (let i = 0; i < 120; i++) { if (document.getElementById("app")?.childNodes.length || document.body.children.length > 3) return true; await new Promise((r) => setTimeout(r, 25)); } return false; })()`, 5000);
  await sleep(30);
  const pageCodes = () => page.errors.map((e) => /\bM\d{4}\b/.exec(e)?.[0]).filter(Boolean);
  if (!drawn.value) return res("mount", { failure: page.errors[0] ?? drawn.error ?? "the app drew nothing", errors: [...page.errors], codes: pageCodes(), bytes: built.bytes });
  const out = await page.ev(`(async () => { const t = window.__t; await (${fnExpr(task.check)})(t); return "ok"; })()`, 20000);
  const errors = [...page.errors];
  if (out.error || out.value !== "ok") return res("test", { failure: String(out.error ?? "the test did not finish").replace(/^Error: /, ""), errors, codes: pageCodes(), bytes: built.bytes });
  return res("pass", { errors, codes: pageCodes(), bytes: built.bytes });
}
