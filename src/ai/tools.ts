// march/ai/tools — what an agent may do in an app, as tools: the app's own commands (CommandManager), its forms
// (useForm / a March schema), or a function. Each tool keeps the command's permission (`can`), availability (`when`)
// and danger flag; march/ai/agent asks the user before a dangerous one and writes every call to the audit log.
//
//   import { commandTools, formTool, defineTool, toJsonSchema } from "march/ai/tools";
//   command({ id: "task.add", title: "Add a task", input: { title: { type: "text", required: true } }, run: (_, v) => add(v.title) });
//   command({ id: "task.clear", title: "Delete all tasks", danger: true, can: "tasks.edit", run: clear });
//   const tools = [
//     ...commandTools({ group: "Tasks" }),        // task_add, task_clear (asks first: danger)
//     formTool(form, { name: "fill_signup", description: "Fill in the sign-up form" }),   // the user presses Send
//     defineTool({ name: "today", description: "Today's date", run: () => new Date().toDateString() }),
//   ];
//   toJsonSchema(Product)                         // a March schema as JSON Schema (also chat({ output }))
import type { PermCheck } from "../access/index.ts";
import { can as canAccess } from "../access/index.ts";
import { schema as makeSchema, options as optionsOf, type Schema, type SchemaSpec, type Field } from "../schema/index.ts";
import { pickCommands, commands, type Command, type CommandPick } from "../managers/command/index.ts";
import type { FormController } from "../forms/form.ts";
import { merr } from "../core/err.ts";
import type { AiTool, JsonSchema, ToolCall } from "./index.ts";

/** What a tool's run gets besides its input. */
export interface ToolContext {
  /** Aborted when the agent is stopped. */
  signal: AbortSignal;
  /** The model's call (its id and raw input). */
  call: ToolCall;
  /** The agent run's id. */
  run: string;
}
/**
 * A tool an agent can call: the model sees name, description and inputSchema (an MCP tool definition's shape); the app
 * keeps permission, danger and run.
 */
export interface AgentTool<I = Record<string, unknown>, R = unknown> extends Omit<AiTool, "title"> {
  /** A title for people (the approval card, the audit log). */
  title?: string | ((input: I) => string);
  /** Permission (access/can): a tool the user may not use is not offered, and a call to it is blocked. */
  can?: PermCheck;
  /** Offered right now (reactive, like a command's `when`): false = not offered this step. */
  available?: () => boolean;
  /** Asks the user first (march/ai/agent › approve): always, or for some inputs ("delete more than 10"). */
  danger?: boolean | ((input: I) => boolean);
  /** The input is wrong: a message the model reads to try again (after the JSON Schema check). */
  check?: (input: I) => string | null | undefined;
  run(input: I, ctx: ToolContext): R | Promise<R>;
}
/** Something the app hands to the agent as tools: a list, or a function read again before each step. */
export type ToolSource = readonly AgentTool<any, unknown>[] | (() => readonly AgentTool<any, unknown>[]); // eslint-disable-line @typescript-eslint/no-explicit-any

/** A tool, typed: `defineTool<{ title: string }>({ name, description, inputSchema, run })`. */
export const defineTool = <I = Record<string, unknown>, R = unknown>(t: AgentTool<I, R>): AgentTool<I, R> => t;

/** A command id ("doc.save") as a tool name ("doc_save"): letters, digits, _ and -, at most 64. */
export const toolName = (id: string): string => id.replace(/[^A-Za-z0-9_-]+/g, "_").slice(0, 64) || "tool";

type Any = Record<string, unknown>;
const isSchema = (x: unknown): x is Schema => !!x && typeof x === "object" && Array.isArray((x as Schema).fields) && typeof (x as Schema).validate === "function";
const isJson = (x: unknown): x is JsonSchema => !!x && typeof x === "object" && (x as Any).type === "object" && typeof (x as Any).properties === "object";
/** A March schema, a schema spec ({ title: "text" }) or a JSON Schema, as March schema when it is one (else null). */
const asSchema = (x: unknown): Schema | null => (isSchema(x) ? x : x && typeof x === "object" && !isJson(x) ? makeSchema(x as SchemaSpec) : null);

const fieldJson = (f: Field): JsonSchema | null => {
  const t = f.type, d: Any = {};
  // the label only when it says more than the name ("dueDate" → "Due date" says nothing new)
  const bare = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const desc = [bare(f.label) !== bare(f.name) ? f.label : "", f.help ?? ""].filter(Boolean).join(". ");
  if (desc) d.description = desc;
  const opts = (): unknown[] => optionsOf(f).map((o) => o.value);
  switch (t) {
    case "file": case "password": return null; // never filled by an agent
    case "number": case "money": case "percent": Object.assign(d, { type: "number" }); if (f.min != null) d.minimum = f.min; if (f.max != null) d.maximum = f.max; break;
    case "int": Object.assign(d, { type: "integer" }); if (f.min != null) d.minimum = f.min; if (f.max != null) d.maximum = f.max; break;
    case "bool": d.type = "boolean"; break;
    case "date": Object.assign(d, { type: "string", format: "date" }); break;
    case "datetime": Object.assign(d, { type: "string", format: "date-time" }); break;
    case "time": Object.assign(d, { type: "string", format: "time" }); break;
    case "pick": { const v = opts(); Object.assign(d, v.length ? { enum: v } : { type: "string" }); break; }
    case "multi": { const v = opts(); Object.assign(d, { type: "array", items: v.length ? { enum: v } : { type: "string" } }); break; }
    case "list": Object.assign(d, { type: "array", items: { type: "string" } }); break;
    case "json": break; // any value
    default: {
      d.type = "string";
      if (t === "email") d.format = "email";
      if (t === "url") d.format = "uri";
      const min = f.minLength ?? (typeof f.min === "number" ? f.min : undefined), max = f.maxLength ?? (typeof f.max === "number" ? f.max : undefined);
      if (min != null) d.minLength = min;
      if (max != null) d.maxLength = max;
      if (f.pattern) d.pattern = f.pattern.source;
    }
  }
  if (f.default !== undefined && typeof f.default !== "function") d.default = f.default;
  return d;
};
/** A March schema (or its spec) as JSON Schema: an object with the fields the model may fill (no files, no passwords, no read-only or hidden fields). */
export function toJsonSchema(s: Schema | SchemaSpec): JsonSchema {
  const sch = isSchema(s) ? s : makeSchema(s), properties: Any = {}, required: string[] = [];
  for (const f of sch.fields) {
    if (f.readonly || f.hidden || f.type === "hidden") continue;
    const j = fieldJson(f);
    if (!j) continue;
    properties[f.name] = j;
    if (f.required) required.push(f.name);
  }
  return { type: "object", properties, ...(required.length ? { required } : {}), additionalProperties: false };
}

const typeOk = (t: unknown, v: unknown): boolean => {
  if (t === undefined) return true;
  if (Array.isArray(t)) return t.some((x) => typeOk(x, v));
  switch (t) {
    case "string": return typeof v === "string";
    case "number": return typeof v === "number" && Number.isFinite(v);
    case "integer": return Number.isInteger(v);
    case "boolean": return typeof v === "boolean";
    case "array": return Array.isArray(v);
    case "object": return !!v && typeof v === "object" && !Array.isArray(v);
    case "null": return v === null;
    default: return true;
  }
};
/**
 * Checks a value against a JSON Schema (the subset tools use: type, required, properties, additionalProperties: false,
 * enum, minimum/maximum, minLength/maxLength, pattern, items). The first problem as a message the model can act on, or null.
 */
export function checkJson(s: JsonSchema, v: unknown, path = "input"): string | null {
  const j = s as Any;
  if (!typeOk(j.type, v)) return `${path} must be ${Array.isArray(j.type) ? j.type.join(" or ") : j.type}`;
  if (Array.isArray(j.enum) && !j.enum.some((x) => x === v)) return `${path} must be one of ${j.enum.map((x) => JSON.stringify(x)).join(", ")}`;
  if (typeof v === "number") {
    if (typeof j.minimum === "number" && v < j.minimum) return `${path} must be at least ${j.minimum}`;
    if (typeof j.maximum === "number" && v > j.maximum) return `${path} must be at most ${j.maximum}`;
  }
  if (typeof v === "string") {
    if (typeof j.minLength === "number" && v.length < j.minLength) return `${path} needs at least ${j.minLength} characters`;
    if (typeof j.maxLength === "number" && v.length > j.maxLength) return `${path} allows at most ${j.maxLength} characters`;
    if (typeof j.pattern === "string") { try { if (!new RegExp(j.pattern, "u").test(v)) return `${path} does not match ${j.pattern}`; } catch { /* a pattern this engine cannot read */ } }
  }
  if (Array.isArray(v) && j.items && typeof j.items === "object") {
    for (let i = 0; i < v.length; i++) { const e = checkJson(j.items as JsonSchema, v[i], `${path}[${i}]`); if (e) return e; }
  }
  if (v && typeof v === "object" && !Array.isArray(v)) {
    const o = v as Any, props = (j.properties ?? {}) as Record<string, JsonSchema>;
    for (const r of (j.required ?? []) as string[]) if (o[r] === undefined || o[r] === null || o[r] === "") return `${path}.${r} is required`;
    for (const [k, x] of Object.entries(o)) {
      if (props[k]) { if (x !== undefined) { const e = checkJson(props[k]!, x, `${path}.${k}`); if (e) return e; } }
      else if (j.additionalProperties === false) return `${path}.${k} is not a field (fields: ${Object.keys(props).join(", ") || "none"})`;
    }
  }
  return null;
}

/** How a schema-checked input reaches a tool: the March schema's coerced values, or the input as it is. */
const inputCheck = (inp: unknown): { json: JsonSchema; check: (v: Any) => { error?: string; values: Any } } => {
  const sch = asSchema(inp);
  if (sch) {
    return { json: toJsonSchema(sch), check: (v) => {
      const r = sch.validate(v), errs = Object.entries(r.errors);
      return errs.length ? { error: errs.map(([k, m]) => `${k}: ${m}`).join("; "), values: v } : { values: sch.parse(v) as Any };
    } };
  }
  const json = (inp as JsonSchema | undefined) ?? { type: "object", properties: {} };
  return { json, check: (v) => { const e = checkJson(json, v); return e ? { error: e, values: v } : { values: v }; } };
};

export interface CommandToolOptions {
  /** The tool's name (default: the command id, "doc.save" → "doc_save"). */
  name?: string;
  /** What the model reads (default: the command's description, else its title). */
  description?: string;
  /** The input (default: the command's own `input`): a March schema, its spec or a JSON Schema. Without one the command runs with no arguments. */
  input?: Schema | SchemaSpec | JsonSchema;
  /** Turns the checked input into run()'s arguments (default: [values] with an input, [] without). */
  args?: (input: Any) => unknown[];
  /** Asks the user first (default: the command's `danger`). */
  danger?: boolean | ((input: Any) => boolean);
}
/** One of the app's commands as a tool: the same permission (`can`), availability (`when`), danger and run. */
export function commandTool(cmd: Command | string, o: CommandToolOptions = {}): AgentTool<Any> {
  const c = typeof cmd === "string" ? commands.get(cmd) : cmd;
  if (!c) throw merr("M3031", `no command "${String(cmd)}" for commandTool. Fix: register it with command({ id, … }) before making a tool of it`);
  const spec = c.spec as typeof c.spec & { input?: unknown; agent?: boolean }, inp = o.input ?? spec.input;
  const { json, check } = inputCheck(inp), read = (v: unknown): string | undefined => (typeof v === "function" ? (v as () => string)() : (v as string | undefined));
  const argsOf = o.args ?? ((v: Any): unknown[] => (inp ? [v] : []));
  return {
    name: o.name ?? toolName(c.id),
    description: o.description ?? read(spec.description) ?? c.title(),
    inputSchema: json,
    title: () => c.title(),
    ...(spec.can !== undefined ? { can: spec.can } : {}),
    available: () => c.visible() && c.enabled(...(inp ? [{}] : [])),
    danger: o.danger ?? !!spec.danger,
    check: (v) => check(v).error ?? null,
    async run(v, ctx) {
      const values = check(v).values;
      if (!c.enabled(...argsOf(values))) throw new Error(`"${c.title()}" is not available right now`);
      const off = (): void => c.cancel();
      ctx.signal.addEventListener("abort", off, { once: true });
      try { return await c.run(...argsOf(values)); } finally { ctx.signal.removeEventListener("abort", off); }
    },
  };
}
/** The app's commands as tools: picked by ids, a group or a filter; a command with `agent: false` is never one. */
export function commandTools(pick: CommandPick, o: Omit<CommandToolOptions, "name" | "description" | "input" | "args"> = {}): AgentTool<Any>[] {
  return pickCommands(pick).peek().filter((c) => (c.spec as { agent?: boolean }).agent !== false).map((c) => commandTool(c, o));
}

export interface FormToolOptions {
  /** The tool's name. */
  name: string;
  description?: string;
  /** Submits the form after filling it (default false: the agent fills it in, the user checks it and sends it). */
  submit?: boolean;
  /** Asks the user first (default: only when it submits). */
  danger?: boolean;
  can?: PermCheck;
  title?: string;
}
/** A form (useForm) as a tool: the agent fills its fields on screen (and submits it, with `submit: true`). */
export function formTool(form: FormController<any>, o: FormToolOptions): AgentTool<Any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const { json } = inputCheck(form.schema);
  return {
    name: toolName(o.name),
    description: o.description ?? `Fill in the form${o.submit ? " and send it" : " (the user sends it)"}`,
    inputSchema: { ...json, required: [] }, // a partial fill is fine; the form says what is missing
    title: o.title ?? o.name,
    ...(o.can !== undefined ? { can: o.can } : {}),
    available: () => !form.readonly?.(),
    danger: o.danger ?? !!o.submit,
    async run(v) {
      const known = new Set(form.schema.names()), skipped: string[] = [];
      for (const [k, x] of Object.entries(v)) { if (known.has(k)) form.set(k, x); else skipped.push(k); }
      const ok = form.validate(), errors = { ...form.errors };
      if (!o.submit) return { filled: Object.keys(v).filter((k) => known.has(k)), ...(skipped.length ? { skipped } : {}), ...(ok ? {} : { errors }), note: "The form is filled in on screen; the user checks and sends it." };
      if (!ok) return { sent: false, errors };
      const result = await form.submit();
      return { sent: !form.submitError(), ...(form.submitError() ? { error: form.submitError() } : { result }) };
    },
  };
}

/** Does a tool pass its permission now? */
export const permitted = (t: AgentTool<any, unknown>): boolean => canAccess(t.can); // eslint-disable-line @typescript-eslint/no-explicit-any
