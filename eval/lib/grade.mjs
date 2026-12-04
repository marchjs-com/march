// The static half of grading: what March's own `march check` says about an answer (build, types, lint, a11y, CSP), with
// its stable error codes. A March answer is graded inside the project `march create` makes (its tsconfig.json and
// march.config.js), exactly where an agent's code would live; many answers are checked in ONE project (one TypeScript
// program), each as src/<key>.tsx. Other frameworks have no `march check`: their static grade is their build.
//   checkMarch([{ key, source }]) → Map key → { errors: [diagnostic], warnings: [diagnostic] }
// A diagnostic is exactly what `march check --json` prints ({ code, severity, category, file, line, column, message,
// fix, docs, … }); the repair prompt quotes its code, message and fix.
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkProject } from "../../cli/check-project.js";
import { projectFiles } from "../../cli/templates.js";

const PROJECT_FILES = ["tsconfig.json", "march.config.js"];

/** `march check` (everything but size, which needs a release build of a whole app) over many answers at once. */
export async function checkMarch(answers) {
  const out = new Map(answers.map((a) => [a.key, { errors: [], warnings: [] }]));
  if (!answers.length) return out;
  const dir = mkdtempSync(join(tmpdir(), "march-eval-check-"));
  try {
    const files = projectFiles("eval", "0.0.0");
    for (const f of PROJECT_FILES) writeFileSync(join(dir, f), files[f]);
    mkdirSync(join(dir, "src"));
    const fileOf = new Map();
    for (const a of answers) { const f = `src/${a.key.replace(/[^\w.-]+/g, "_")}.tsx`; fileOf.set(f, a.key); writeFileSync(join(dir, f), a.source); }
    const r = await checkProject({ cwd: dir, size: false });
    for (const d of r.diagnostics) {
      const key = fileOf.get(d.file);
      if (key == null) continue;
      const { edits, ...rest } = d;
      out.get(key)[d.severity === "error" ? "errors" : "warnings"].push({ ...rest, file: "App.tsx" });
    }
    return out;
  } finally {
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* windows may hold it a moment */ }
  }
}

/** One line per diagnostic, the way the repair prompt and the report show it: `App.tsx:3:7 M4003 message. Fix: …`. */
export const diagLine = (d) => `${d.file}:${d.line}:${d.column} ${d.code} ${d.message}${d.fix ? `. Fix: ${d.fix}` : ""}`.replace(/\.\. Fix/, ". Fix");
