// The files that tell AI coding agents how to write March in a project: `march create` writes them into a new one,
// `march init-ai` into an existing one. One text (AGENTS.md: the commands, the version-pinned docs, the 30 rules and
// 20 mistakes from docs/ai-rules.md, through the generated cli/ai-rules.gen.js) in the form each tool reads:
//   AGENTS.md                         Codex, Jules, Amp, Cursor, Zed… (the shared file)
//   CLAUDE.md                         Claude Code: imports AGENTS.md (@AGENTS.md)
//   GEMINI.md                         Gemini CLI: imports AGENTS.md (@AGENTS.md)
//   .github/copilot-instructions.md   GitHub Copilot
//   .cursor/rules/march.mdc           Cursor (alwaysApply)
//   .windsurf/rules/march.md          Windsurf (always on)
// Shared files (AGENTS.md, CLAUDE.md, GEMINI.md, copilot-instructions.md) get a marked block: a project's own text
// around it stays, a second run replaces only the block. March's own files (.cursor/…, .windsurf/…) are replaced whole.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { RULES } from "./ai-rules.gen.js";

export const BEGIN = "<!-- march:begin";
export const END = "<!-- march:end -->";
/** Tool → its file. `shared`: other text may live in the file (March writes a marked block). */
export const AI_TOOLS = {
  agents: { file: "AGENTS.md", shared: true },
  claude: { file: "CLAUDE.md", shared: true },
  gemini: { file: "GEMINI.md", shared: true },
  copilot: { file: ".github/copilot-instructions.md", shared: true },
  cursor: { file: ".cursor/rules/march.mdc", shared: false },
  windsurf: { file: ".windsurf/rules/march.md", shared: false },
};

/** The docs of one version, on the CDN (llms.txt lists every page). */
export const docsBase = (version) => `https://cdn.marchjs.com/${version}/ai/`;

/** The rules without their title and the "Where to look next" part (the block says where to look). */
const rulesBody = () => RULES.replace(/^#[^\n]*\n+/, "").replace(/\n## Where to look next[\s\S]*$/, "\n").replace(/^The short form[\s\S]*?\n\n/, "").trim();

/** AGENTS.md's March block: what the app is, its commands, the docs of its version, the rules. */
export function agentsBlock(version, { pm = "npm" } = {}) {
  const docs = docsBase(version);
  const run = (s) => (pm === "npm" ? `npm run ${s}` : `${pm} ${s}`);
  return `${BEGIN} v${version} (march init-ai writes this block; run it again after updating March) -->
## March

This app is written with [March](https://marchjs.com) ${version}: a fine-grained reactive TypeScript framework. Components
run once, \`$\` variables are signals, JSX is compiled by March's esbuild plugin. March is not React: no hooks, no
re-render, no virtual DOM.

### Commands
- \`${run("dev")}\`: dev server with live reload and an error overlay (\`march dev\`)
- \`${run("check")}\`: type-check, March syntax included (\`march check\`: build, types, lint, a11y, CSP, size;
  \`--json\` for tools); run it before you finish
- \`${pm === "npm" ? "npx" : pm} march fix\`: applies the safe fixes \`march check\` marks fixable (\`--dry-run\` shows the diff first)
- \`${pm === "npm" ? "npx" : pm} march why <code>\`: every March error has a code (\`March M2003: …\`); this prints what it means and the fix
- \`${pm === "npm" ? "npm test" : `${pm} test`}\`: tests (\`node --import march/register --test\`, \`renderTest\` from \`march/testing\`)
- \`${run("build")}\`: release build with size budgets (\`march build\`)

### Layout
- \`src/main.tsx\` starts the router; \`src/pages/**\` are the routes (\`users/[id].tsx\` is \`/users/:id\`, \`_layout.tsx\` wraps a folder)
- \`src/components/\`: the app's own components, auto-imported by file name; March's come from \`march/ui\` or their family's
  subpath (\`march/landing\`, \`march/player\`…): each component page gives its import line
- \`public/\`: static files (\`appUrl("media/a.jpg")\` from \`march/base\`)

### Docs for exactly this version
- Rules and mistakes (two pages): ${docs}rules.md
- Full guide: ${docs}instructions.md
- Error codes (M1xxx–M6xxx: what, why, the fix): ${docs}errors.md
- One page per component: ${docs}components/<name>.md (e.g. ${docs}components/button.md)
- One page per module: ${docs}api/<module>.md (\`march/ui\` is api/ui.md, \`march\` is api/core.md)
- Recipes, tasks done the March way with the test that checks them: ${docs}recipes/<name>.md (listed in llms.txt)
- Index of every page: ${docs}llms.txt; all in one file: ${docs}llms-full.txt
Prefer these over memory: March changes between versions.

### MCP server
\`node node_modules/march/cli/march.js mcp\` is a local MCP server (stdio) with the same pages and commands as tools:
get_rules, search_components, get_component, get_recipe, get_page, find_icon, get_tokens, compile, why, check, fix.
Add it to your agent's MCP settings (command \`node\`, those arguments); setup per tool: ${docs}guides/mcp.md

${rulesBody()}
${END}`;
}

/** The text of one tool's file (the whole file for March's own files, the block for shared ones). */
export function aiFileText(tool, version, opts = {}) {
  const docs = docsBase(version);
  const pointer = `${BEGIN} v${version} -->\nThis project uses March ${version}. Read AGENTS.md (its "March" part: commands, docs for this version, rules) before writing code.\n${END}`;
  if (tool === "agents") return agentsBlock(version, opts);
  if (tool === "claude" || tool === "gemini") return `${BEGIN} v${version} -->\n@AGENTS.md\n\nThis project uses March ${version}; AGENTS.md has its commands, version-pinned docs and rules.\n${END}`;
  if (tool === "copilot") return pointer.replace("Read AGENTS.md", `Read AGENTS.md (and ${docs}rules.md)`);
  const body = agentsBlock(version, opts).split("\n").slice(1, -1).join("\n");
  if (tool === "cursor") return `---\ndescription: March ${version}: how to write this app's code (rules, commands, docs)\nglobs:\nalwaysApply: true\n---\n<!-- written by march init-ai for March ${version}; it replaces this file on the next run -->\n${body}\n`;
  if (tool === "windsurf") return `---\ntrigger: always_on\ndescription: March ${version}: how to write this app's code (rules, commands, docs)\n---\n<!-- written by march init-ai for March ${version}; it replaces this file on the next run -->\n${body}\n`;
  throw new Error(`unknown AI tool "${tool}" (${Object.keys(AI_TOOLS).join(", ")})`);
}

/** A shared file with March's block put in (replacing an older block) or appended. */
export function withBlock(current, block) {
  const at = current.indexOf(BEGIN), end = current.indexOf(END, at);
  if (at >= 0 && end > at) return current.slice(0, at) + block + current.slice(end + END.length);
  return current.trim() ? `${current.trimEnd()}\n\n${block}\n` : `${block}\n`;
}

/**
 * Write the AI files into `dir`. `tools`: which (default all). Returns [{ file, action: "created" | "updated" |
 * "unchanged" }]. A March-owned file that was not written by March is kept unless `force`.
 */
export function writeAiFiles(dir, version, { tools = Object.keys(AI_TOOLS), force = false, pm } = {}) {
  const out = [];
  for (const tool of tools) {
    const spec = AI_TOOLS[tool];
    if (!spec) throw new Error(`unknown AI tool "${tool}" (${Object.keys(AI_TOOLS).join(", ")})`);
    const path = join(dir, spec.file);
    const before = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : null;
    const text = aiFileText(tool, version, { pm });
    let next;
    if (spec.shared) next = withBlock(before ?? "", text);
    else if (before != null && !force && !before.includes("written by march init-ai")) { out.push({ file: spec.file, action: "kept (not written by March; --force replaces it)" }); continue; }
    else next = text;
    if (before === next) { out.push({ file: spec.file, action: "unchanged" }); continue; }
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, next);
    out.push({ file: spec.file, action: before == null ? "created" : "updated" });
  }
  return out;
}
