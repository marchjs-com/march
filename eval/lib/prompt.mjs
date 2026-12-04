// The prompts. Every framework gets the same system prompt and the same task text; only one line differs: how to
// deliver the answer in that framework (FRAMEWORKS[fw].deliver). Context modes:
//   none   (default, "cold") nothing else: what the model already knows
//   guide  what an agent finds in a fresh project: for March the AGENTS.md block `march create` writes (cli/ai-files.js,
//          this version); for another framework eval/context/<fw>.md when present, else nothing (the report says so)
//   full   the long guide: for March AI_INSTRUCTIONS.md; for another framework eval/context/<fw>.md when present
// The repair message after a failed attempt is the failure the checker saw; for March that is `march check`'s own
// diagnostics (file:line:col, code, message, fix), so the agent repairs from the same text a person would read.
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, FRAMEWORKS } from "./frameworks.mjs";
import { aiFileText } from "../../cli/ai-files.js";

export const CONTEXTS = ["none", "guide", "full"];

export const SYSTEM = `You are an experienced front-end engineer. You write one complete, working source file for the task you are
given. Reply with exactly one fenced code block containing the whole file and nothing else: no explanations, no
other files, no placeholders. The file runs in a modern browser after a production build; there is no server except
the endpoints the task names. A checker drives the result like a user would: it finds buttons by their visible text
or aria-label, fields by their label (a <label> or aria-label), and other elements by the data-testid values the task
gives, so use exactly the texts and names in the task.`;

export const REPAIR = (failure, fw) => `The checker ran your file and it failed:
${failure}
${fw === "march" && /\bM\d{4}\b/.test(failure) ? "(These are `march check` diagnostics; `march why <code>` explains each code.)\n" : ""}Reply with the complete corrected file in one fenced code block.`;

export const sha = (s) => createHash("sha256").update(s).digest("hex").slice(0, 16);

/** The context text for a framework and mode, or null (that framework runs cold in this mode). */
export function guideFor(fw, context, override = {}) {
  if (context === "none") return null;
  if (override[fw]) { const text = readFileSync(join(ROOT, override[fw]), "utf8"); return { path: override[fw], text, sha: sha(text) }; }
  const own = join("eval", "context", `${fw}.md`);
  if (fw === "march") {
    const version = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;
    const text = context === "guide" ? aiFileText("agents", version) : readFileSync(join(ROOT, "AI_INSTRUCTIONS.md"), "utf8");
    return { path: context === "guide" ? "AGENTS.md (march create)" : "AI_INSTRUCTIONS.md", text, sha: sha(text) };
  }
  if (!existsSync(join(ROOT, own))) return null;
  const text = readFileSync(join(ROOT, own), "utf8");
  return { path: own, text, sha: sha(text) };
}

/** The system prompt and first user message for a task. */
export function promptFor(fw, task, { context = "none", guides = {} } = {}) {
  const guide = guideFor(fw, context, guides);
  const system = guide ? `${SYSTEM}\n\nReference for ${FRAMEWORKS[fw].name} (follow it):\n\n${guide.text}` : SYSTEM;
  const user = `${FRAMEWORKS[fw].deliver}\n\nTask: ${task.title}\n${task.prompt}`;
  return { system, user, guide: guide ? { path: guide.path, sha: guide.sha } : null };
}
