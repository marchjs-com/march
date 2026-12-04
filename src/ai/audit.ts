// march/ai/audit — a record of every action an agent took in the app: which tool, with what (personal data masked),
// whether it ran, was approved, declined or blocked, what came back and how long it took. Reactive, so a timeline
// shows it as it grows; `sink` sends each entry on (the app's server, march/managers/log, a file).
//
//   import { auditLog } from "march/ai/audit";
//   const audit = auditLog({ size: 500, sink: (e) => logger().info("agent", e) });
//   runAgent({ …, audit });                 // march/ai/agent adds an entry per tool call
//   audit.entries()                         // reactive, oldest first
//   audit.add({ actor: "user", tool: "doc.delete", decision: "allowed" });   // the app's own entries
import { signal, type Accessor } from "../core/reactive.ts";
import { maskData, type MaskDataOptions } from "./mask.ts";

/** What happened to an action: ran without asking, ran after the user approved, the user declined, not permitted, it threw. */
export type AuditDecision = "allowed" | "approved" | "denied" | "blocked" | "failed";
/** One action. `input` and `result` are masked (march/ai/mask) before they are kept. */
export interface AuditEntry {
  id: string;
  /** When it was decided (ms since 1970). */
  at: number;
  /** Who acted: the agent, or the user (an app's own entries). */
  actor: "agent" | "user" | (string & {});
  /** The tool's (or command's) name. */
  tool: string;
  /** Its title for people ("Delete the task"). */
  title?: string;
  input?: unknown;
  decision: AuditDecision;
  /** Why (the user's note, the missing permission, the error's message). */
  reason?: string;
  result?: unknown;
  /** How long it ran (ms). */
  ms?: number;
  /** The agent run it belongs to (runAgent's id). */
  run?: string;
}
export interface AuditOptions {
  /** How many entries to keep in memory (oldest dropped first). Default 1000. */
  size?: number;
  /** Each new entry (masked), to send on: a server, a log, storage. */
  sink?: (e: AuditEntry) => void;
  /** Masking options (more secret field names, kinds to keep); `false` keeps input and result as they are. */
  mask?: MaskDataOptions | false;
}
export interface AuditLog {
  /** The entries, oldest first (reactive). */
  entries: Accessor<readonly AuditEntry[]>;
  /** Adds an entry (id and time filled in, input and result masked); returns it. */
  add(e: Omit<AuditEntry, "id" | "at"> & Partial<Pick<AuditEntry, "id" | "at">>): AuditEntry;
  /** Calls `fn` with each new entry; returns off. */
  on(fn: (e: AuditEntry) => void): () => void;
  clear(): void;
  /** The entries as JSON lines (to download or send). */
  toJSONL(): string;
}

let n = 0;
const nextId = (): string => `a${Date.now().toString(36)}${(++n).toString(36)}`;

/** A record of agent (and user) actions, masked, reactive; `sink` sends each entry on. */
export function auditLog(o: AuditOptions = {}): AuditLog {
  const size = o.size ?? 1000, list = signal<readonly AuditEntry[]>([], { name: "audit" }), subs = new Set<(e: AuditEntry) => void>();
  if (o.sink) subs.add(o.sink);
  const clean = (v: unknown): unknown => (o.mask === false || v === undefined ? v : maskData(v, o.mask || {}));
  return {
    entries: list,
    add(e) {
      const entry: AuditEntry = { ...e, id: e.id ?? nextId(), at: e.at ?? Date.now() };
      if ("input" in e) entry.input = clean(e.input);
      if ("result" in e) entry.result = clean(e.result);
      if (e.reason) entry.reason = o.mask === false ? e.reason : (clean(e.reason) as string);
      const next = [...list.peek(), Object.freeze(entry)];
      list.set(next.length > size ? next.slice(next.length - size) : next);
      for (const fn of [...subs]) { try { fn(entry); } catch { /* a sink's failure never stops the agent */ } }
      return entry;
    },
    on(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    clear() { list.set([]); },
    toJSONL: () => list.peek().map((e) => JSON.stringify(e)).join("\n"),
  };
}
