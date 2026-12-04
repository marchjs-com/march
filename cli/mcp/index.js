// `march mcp`                         the MCP server on stdio (an agent starts it; setup per tool: docs/mcp.md)
// `march mcp tools`                   list the tools
// `march mcp call <tool> ['<json>']`  run one tool and print its answer (the same answers without an MCP client)
//   --cwd <dir>   the project the tools look at (default: the current directory)
import { resolve } from "node:path";
import { createMcpServer, serveStdio } from "./server.js";
import { TOOLS, INSTRUCTIONS } from "./tools.js";
import { marchVersion } from "./data.js";

export function marchMcp({ cwd = process.cwd() } = {}) {
  return createMcpServer({ name: "march", version: marchVersion(), instructions: INSTRUCTIONS, tools: TOOLS, context: { cwd } });
}

export const USAGE = "usage: march mcp [tools | call <tool> '<json args>'] [--cwd dir]";

/** @returns {Promise<number>} exit code (0 ok, 1 the tool reported an error, 2 usage) */
export async function main(argv) {
  const at = argv.indexOf("--cwd");
  const cwd = at >= 0 && argv[at + 1] ? resolve(argv[at + 1]) : process.cwd();
  const rest = at >= 0 ? argv.filter((_, i) => i !== at && i !== at + 1) : argv;
  const server = marchMcp({ cwd });
  if (rest[0] === "tools") {
    for (const t of TOOLS) console.log(`${t.name.padEnd(18)} ${t.description.split(/\. |: /)[0]}`);
    return 0;
  }
  if (rest[0] === "call") {
    let args;
    try { args = rest[2] ? JSON.parse(rest[2]) : {}; } catch (e) { console.error(`arguments must be JSON: ${e.message}`); return 2; }
    const r = await server.handle({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: rest[1], arguments: args } });
    if (r.error) { console.error(r.error.message); return 2; }
    for (const c of r.result.content) console.log(c.text);
    return r.result.isError ? 1 : 0;
  }
  if (rest.length) { console.error(USAGE); return 2; }
  process.stderr.write(`march mcp ${marchVersion()}: ${TOOLS.length} tools on stdio, project ${cwd}\n`);
  await serveStdio(server);
  return 0;
}
