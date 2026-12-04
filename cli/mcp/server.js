// `march mcp`: a local Model Context Protocol server over stdio (JSON-RPC 2.0, one message per line). No dependency:
// the protocol needs initialize, tools/list, tools/call and ping. Agents (any MCP client)
// start it as a child process: `march mcp` or `node <march>/cli/march.js mcp`. Nothing listens on a port and nothing
// leaves the machine except reads of cdn.marchjs.com's public data (cached). Setup per client: docs/mcp.md.
//
// stdout carries protocol messages only: while the server runs, console.log / console.info go to stderr so a tool that
// prints (the type checker, a build) cannot corrupt the stream.
import { createInterface } from "node:readline";

/** Protocol versions this server speaks, newest first (the client's is echoed when known). */
export const PROTOCOLS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const err = (id, code, message, data) => ({ jsonrpc: "2.0", id, error: { code, message, ...(data === undefined ? {} : { data }) } });
const ok = (id, result) => ({ jsonrpc: "2.0", id, result });

/** A tool's return value as MCP content: text as is, anything else as JSON (compact: agents pay per token). */
export function toContent(value) {
  if (value && typeof value === "object" && Array.isArray(value.content)) return value; // already a tool result
  const text = typeof value === "string" ? value : JSON.stringify(value, null, 1);
  return { content: [{ type: "text", text }] };
}

/** Checks `args` against a tool's input schema (required keys and primitive types only); returns a problem or null. */
function badArgs(schema, args) {
  if (!schema) return null;
  if (args === null || typeof args !== "object" || Array.isArray(args)) return "arguments must be an object";
  for (const k of schema.required ?? []) if (args[k] === undefined) return `missing argument "${k}"`;
  for (const [k, v] of Object.entries(args)) {
    const want = schema.properties?.[k]?.type;
    if (!want || v === undefined || v === null) continue;
    const is = Array.isArray(v) ? "array" : Number.isInteger(v) && want === "integer" ? "integer" : typeof v;
    if (want !== is && !(want === "number" && is === "integer") && !(want === "integer" && is === "number" && Number.isInteger(v))) return `argument "${k}" must be ${want}`;
  }
  return null;
}

/**
 * @param {{ name: string, version: string, instructions?: string,
 *   tools: { name: string, title?: string, description: string, inputSchema: object, annotations?: object,
 *            run: (args: any, ctx: any) => any }[], context?: any }} o
 * @returns {{ handle: (msg: any) => Promise<any | null> }}  a response, or null for a notification
 */
export function createMcpServer({ name, version, instructions, tools, context = {} }) {
  const byName = new Map(tools.map((t) => [t.name, t]));
  const listed = tools.map(({ name, title, description, inputSchema, annotations }) => ({ name, ...(title ? { title } : {}), description, inputSchema, ...(annotations ? { annotations } : {}) }));
  async function handle(msg) {
    if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return msg && "id" in msg && !("result" in msg || "error" in msg) ? err(msg.id ?? null, -32600, "invalid request") : null;
    const { id, method, params = {} } = msg;
    const note = !("id" in msg);
    if (note) return null; // notifications/initialized, notifications/cancelled …: nothing to answer
    switch (method) {
      case "initialize": {
        const asked = params.protocolVersion;
        return ok(id, {
          protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name, title: "March", version },
          ...(instructions ? { instructions } : {}),
        });
      }
      case "ping": return ok(id, {});
      case "tools/list": return ok(id, { tools: listed });
      case "tools/call": {
        const tool = byName.get(params.name);
        if (!tool) return err(id, -32602, `unknown tool: ${params.name}`);
        const args = params.arguments ?? {};
        const bad = badArgs(tool.inputSchema, args);
        if (bad) return ok(id, { content: [{ type: "text", text: `${tool.name}: ${bad}` }], isError: true });
        try {
          return ok(id, toContent(await tool.run(args, context)));
        } catch (e) {
          return ok(id, { content: [{ type: "text", text: `${tool.name} failed: ${e?.message ?? e}` }], isError: true });
        }
      }
      // optional lists a client may ask for: empty, not an error
      case "resources/list": return ok(id, { resources: [] });
      case "resources/templates/list": return ok(id, { resourceTemplates: [] });
      case "prompts/list": return ok(id, { prompts: [] });
      default: return err(id, -32601, `method not found: ${method}`);
    }
  }
  return { handle };
}

/** Serve over stdio until stdin ends. Requests are answered as they finish (a slow tool does not hold up a ping). */
export function serveStdio(server, { input = process.stdin, output = process.stdout, log = (m) => process.stderr.write(`${m}\n`) } = {}) {
  // keep stdout for the protocol
  console.log = console.info = console.debug = (...a) => process.stderr.write(`${a.join(" ")}\n`);
  const send = (m) => output.write(`${JSON.stringify(m)}\n`);
  const rl = createInterface({ input, crlfDelay: Infinity });
  const pending = new Set();
  rl.on("line", (line) => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch { send(err(null, -32700, "parse error")); return; }
    const batch = Array.isArray(msg) ? msg : [msg];
    for (const m of batch) {
      const p = server.handle(m).then((r) => { if (r) send(r); }, (e) => { log(`march mcp: ${e?.stack ?? e}`); if (m?.id !== undefined) send(err(m.id, -32603, String(e?.message ?? e))); });
      pending.add(p); p.finally(() => pending.delete(p));
    }
  });
  return new Promise((done) => rl.on("close", async () => { await Promise.allSettled([...pending]); done(); }));
}
