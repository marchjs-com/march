// `march fix`: applies the safe fixes `march check` found (diagnostics with fixable: true): a missing import (M4003), a
// misspelt prop (M4004), a string style turned into an object (M4301)… Runs check again after each pass (a fix can make
// the next one visible), at most 3 passes. Never touches what it cannot fix mechanically.
//   march fix [--dry-run] [--only M4301,M4003] [--json] [files…]
// JSON: { applied: [{ code, file, line }], diff, remaining: { errors, warnings, fixable }, written: [files] }
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { checkProject } from "./check-project.js";
import { unifiedDiff, applyEdits } from "./diff.js";
import { writeTracked } from "./session.js";

export async function fix({ cwd = process.cwd(), dryRun = false, only = null, files = [], src } = {}) {
  const codes = only?.length ? new Set(only) : null;
  const original = new Map(), current = new Map();
  const applied = [];
  let last;
  for (let pass = 0; pass < 3; pass++) {
    last = await checkProject({ cwd, src, files, size: false, only: ["build", "types", "lint", "a11y", "csp"] });
    const todo = last.diagnostics.filter((d) => d.fixable && (!codes || codes.has(d.code)));
    if (!todo.length) break;
    const byFile = new Map();
    for (const d of todo) for (const e of d.edits) { if (!byFile.has(e.file)) byFile.set(e.file, []); byFile.get(e.file).push({ ...e, d }); }
    let changed = 0;
    for (const [file, edits] of byFile) {
      const before = current.get(file) ?? readFileSync(join(cwd, file), "utf8");
      if (!original.has(file)) original.set(file, before);
      const { text } = applyEdits(before, edits);
      if (text === before) continue;
      current.set(file, text);
      changed++;
      for (const d of new Set(edits.map((e) => e.d))) applied.push({ code: d.code, file, line: d.line });
    }
    if (!changed || dryRun) break;
    // written after each pass: the next check reads the files from disk
    for (const [file, text] of current) if (readFileSync(join(cwd, file), "utf8") !== text) writeTracked(cwd, file, text, "march fix");
  }
  const diff = [...current].map(([file, text]) => unifiedDiff(file, original.get(file), text)).join("");
  const after = dryRun ? null : await checkProject({ cwd, src, files, size: false, only: ["build", "types", "lint", "a11y", "csp"] });
  const s = (after ?? last).summary;
  return { applied, diff, written: dryRun ? [] : [...current.keys()], remaining: { errors: s.errors, warnings: s.warnings, fixable: s.fixable }, dryRun };
}
