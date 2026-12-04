// March's error catalog: one entry per stable error code. The compiler, the runtime, march/testing, the components and
// the CLI checks throw or report these codes; `march why <code>` prints an entry; the CDN ships it as errors.json and
// marchjs.com/e/<code> shows it.
//
// Ranges: M1xxx compiler · M2xxx runtime core (h / dom, reactive, store, pipes, sx, m:props, router, extensions, lazy)
// · M3xxx runtime modules (db, forms, schema, net, managers, theme / ui, vault, motion, channel, consent, testing, sw)
// · M4xxx `march check` findings (M40xx build / types, M41xx lint, M42xx a11y, M43xx CSP, M44xx size, M45xx keyboard
// robot and screenshots) · M5xxx components · M6xxx CLI and tools (edit, migrate, sandbox, session, config).
//
// Entry: { title, severity: "error" | "warning", what, why, fix, bad?, good?, fixable?, since, retired? }
//   what  — what happened, one sentence      why — why March forbids it / what it protects
//   fix   — the exact change to make          bad / good — the smallest code that shows it
// A code is never reused; a code that is no longer thrown keeps its entry with retired: "<version>".
import { COMPILER } from "./compiler.js";
import { CORE } from "./core.js";
import { MODULES } from "./modules.js";
import { CHECKS } from "./checks.js";
import { COMPONENTS } from "./components.js";
import { TOOLS } from "./tools.js";

export const DOCS = "https://marchjs.com/e/";
export const AREAS = { 1: "compiler", 2: "runtime", 3: "module", 4: "check", 5: "component", 6: "tool" };

/** @type {Record<string, { title: string, severity: "error" | "warning", what: string, why: string, fix: string, bad?: string, good?: string, fixable?: boolean, since: string, retired?: string }>} */
export const ERRORS = { ...COMPILER, ...CORE, ...MODULES, ...CHECKS, ...COMPONENTS, ...TOOLS };

/** One entry with its code, area and docs link (undefined for an unknown code). */
export function explain(code) {
  const c = String(code).toUpperCase().replace(/^(\d)/, "M$1");
  const e = ERRORS[c];
  return e && { code: c, area: AREAS[c[1]], docs: DOCS + c, ...e };
}

/** The codes in a text (an error message, a log): "March M2003: …" → ["M2003"]. */
export const codesIn = (text) => [...new Set(String(text).match(/\bM[1-6]\d{3}\b/g) ?? [])].filter((c) => c in ERRORS);

const AREA_TITLE = { compiler: "Compiler (M1xxx)", runtime: "Runtime core (M2xxx)", module: "Runtime modules (M3xxx)", check: "march check findings (M4xxx)", component: "Components (M5xxx)", tool: "CLI and tools (M6xxx)" };

/** cdn.marchjs.com/<version>/errors.json: every entry with its code, area and docs link (marchjs.com/e/<code> is built from it). */
export function errorsJson(version) {
  return { version, docs: DOCS, count: Object.keys(ERRORS).length, errors: Object.fromEntries(Object.keys(ERRORS).sort().map((c) => { const { code, ...e } = explain(c); return [code, e]; })) };
}

/** The catalog as one Markdown page (ai/errors.md on the CDN): per area, each code with what, why, the fix and examples. */
export function errorsPage(version) {
  const fence = "```";
  const out = [`# March ${version}: error codes`, "",
    "Every error and warning March reports carries a stable code (`M` + 4 digits): the compiler (`March compile error in App.tsx:3:9: M1020: …`), the runtime (`March M2003: … → marchjs.com/e/M2003`; `err.code === \"M2003\"`), `march check` diagnostics and the CLI. A code never changes meaning. `march why <code>` prints its entry; `march check --json` lists findings with their codes; `march fix` applies the ones marked fixable. In a production build a runtime error keeps only its code and link.", ""];
  for (const [area, head] of Object.entries(AREA_TITLE)) {
    const codes = Object.keys(ERRORS).filter((c) => AREAS[c[1]] === area).sort();
    if (!codes.length) continue;
    const lang = area === "check" || area === "tool" ? "" : "tsx";
    out.push(`## ${head}`, "");
    for (const c of codes) {
      const e = ERRORS[c];
      out.push(`### ${c}: ${e.title}`, "", `${e.severity}${e.fixable ? ", fixable with `march fix`" : ""}${e.retired ? `, retired in ${e.retired}` : ""}. ${DOCS}${c}`, "",
        `- What: ${e.what}`, `- Why: ${e.why}`, `- Fix: ${e.fix}`, "");
      if (e.bad) out.push("Bad:", "", `${fence}${lang}`, e.bad, fence, "");
      if (e.good) out.push("Good:", "", `${fence}${lang}`, e.good, fence, "");
    }
  }
  return out.join("\n");
}
