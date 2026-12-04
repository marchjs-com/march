// march/ai/agent — an agent that works through the app's own tools: the model asks, March checks the permission
// (`can`), the input (JSON Schema + the tool's check), asks the user before a dangerous action, runs it, writes every
// call to the audit log and sends the results back, until the model is done. The user's own key (march/vault); no
// server of ours, the app's keys never in the browser.
//
//   import { createAgent } from "march/ai/agent";
//   import { commandTools } from "march/ai/tools";
//   import { auditLog } from "march/ai/audit";
//   const agent = createAgent({ provider: "anthropic", key, model: "claude-sonnet-5-5",
//     system: "You manage the user's tasks.", tools: () => commandTools({ group: "Tasks" }), audit: auditLog() });
//   await agent.run("Add 'buy milk' and delete the done ones");
//   agent.pending()          // the action waiting for the user (an ActionApproval card shows it) → agent.answer(true)
//   agent.busy()  agent.steps()  agent.messages()  agent.cancel()
//
//   runAgent({ …, approve: (req) => approvalCard(req).decision })   // one run, no state (march/app › approvalCard)
//   <AiChat respond={agentRespond({ …, card: approvalCard })} />     // the agent in AiChat, approvals in the answer
import { signal, type Accessor } from "../core/reactive.ts";
import { t } from "../core/i18n.ts";
import { merr } from "../core/err.ts";
import { chat as sendChat, AiError, type ChatMessage, type ChatRequest, type ChatResult, type ContentPart, type JsonSchema, type ToolCall, type Usage, type RetryOptions } from "./index.ts";
import { checkJson, permitted, type AgentTool, type ToolSource } from "./tools.ts";
import type { AuditDecision, AuditLog } from "./audit.ts";

/**
 * An action the agent wants to take that needs the user's yes. The fields an ActionApproval takes as they are
 * (`<ActionApproval request={req} />`, `approvalCard(req)`): `danger` is always true here (a high-risk card).
 */
export interface ApprovalRequest {
  id: string;
  /** The agent run's id. */
  run: string;
  /** The tool's name and its title for people. */
  tool: string;
  title: string;
  /** What it would run with. */
  input: Record<string, unknown>;
  /** It needs approval because it is dangerous. */
  danger: true;
  /** What the model said before asking (its reason). */
  reason?: string;
  /** Aborted when the agent is stopped (close the card). */
  signal: AbortSignal;
}
/**
 * The user's answer: yes / no, or an object (an ActionApproval's decision is one): `note` goes to the model, `input`
 * (with a yes) replaces the input, `always` allows this tool without asking for the rest of the agent's conversation.
 */
export type ApprovalAnswer = boolean | { ok: boolean; note?: string | undefined; input?: unknown; always?: boolean | undefined };
/** One tool call and what became of it. */
export interface AgentStep { id: string; tool: string; title: string; input: Record<string, unknown>; decision: AuditDecision; result?: unknown; error?: string; ms?: number }
export interface AgentResult {
  id: string;
  /** The model's last answer. */
  text: string;
  /** The structured answer (with `output`). */
  data?: unknown;
  /** The whole conversation (send it again with a new message to go on). */
  messages: ChatMessage[];
  steps: AgentStep[];
  usage: Usage;
  /** Done; ran out of steps; stopped by the user. */
  stop: "done" | "max-steps" | "aborted";
}
export interface AgentOptions {
  provider: string;
  key: string;
  model: string;
  system?: string | undefined;
  /** The conversation so far; `prompt` is added to it as the user's message. */
  messages?: readonly ChatMessage[] | undefined;
  prompt?: string | undefined;
  /** The tools (read again before each step, so a permission or availability change counts at once). */
  tools: ToolSource;
  /** Asks the user before a dangerous tool. Without it, dangerous tools are declined (never run unasked). */
  approve?: ((req: ApprovalRequest) => ApprovalAnswer | Promise<ApprovalAnswer>) | undefined;
  /** Tool names the user allowed for good ("Always allow"): they run without asking; an `always` answer adds to it. */
  allowed?: Set<string> | undefined;
  /** The audit log every call goes to (march/ai/audit). */
  audit?: AuditLog | false | undefined;
  /** Model turns at most (default 10): a guard against a loop. */
  maxSteps?: number | undefined;
  /** What the user sees now (march/ai/context › screenContext), added to the system text before each step. */
  context?: (() => string | Promise<string>) | undefined;
  /** A final answer in this shape (JSON Schema), when the work is done. */
  output?: JsonSchema | undefined;
  maxTokens?: number | undefined;
  temperature?: number | undefined;
  /** Retries per request (default 2). */
  retry?: number | RetryOptions | undefined;
  signal?: AbortSignal | undefined;
  onText?: ((delta: string, text: string) => void) | undefined;
  /** When the model calls a tool, before anything is checked or asked. */
  onCall?: ((call: ToolCall, title: string) => void) | undefined;
  /** After each tool call (its decision and result). */
  onStep?: ((step: AgentStep) => void) | undefined;
  /** The chat to send with (default march/ai's chat; an app's AiService.chat, or a stand-in in tests). */
  chat?: ((r: ChatRequest) => Promise<ChatResult>) | undefined;
}

let seq = 0;
const nid = (p: string): string => `${p}${Date.now().toString(36)}${(++seq).toString(36)}`;
type Tool = AgentTool<any, unknown>; // eslint-disable-line @typescript-eslint/no-explicit-any
const titleOf = (tool: Tool, input: Record<string, unknown>): string => (typeof tool.title === "function" ? tool.title(input) : tool.title) ?? tool.name;
const short = (v: unknown): unknown => {
  // a tool's result goes back to the model: keep it small (a huge list would cost the user tokens)
  const s = typeof v === "string" ? v : JSON.stringify(v ?? "done");
  return s.length > 20000 ? `${s.slice(0, 20000)}… (cut: ${s.length} characters)` : v ?? "done";
};
const NAME = /^[A-Za-z0-9_-]{1,64}$/;
/** The tools offered this step: permitted and available, with names every provider accepts, each name once. */
const offer = (list: readonly Tool[]): Tool[] => {
  const seen = new Set<string>();
  for (const x of list) {
    if (!NAME.test(x.name)) throw merr("M3061", `the tool name "${x.name}" is not 1–64 letters, digits, _ or -. Fix: rename it (toolName("${x.name}") makes one from a command id)`);
    if (seen.has(x.name)) throw merr("M3062", `two tools are named "${x.name}". Fix: give one of them another name (commandTool(cmd, { name }) / formTool(form, { name }))`);
    seen.add(x.name);
  }
  return list.filter((x) => permitted(x) && (!x.available || x.available()));
};
const stopped = (): AiError => new AiError("abort", t`Stopped`);

/** Runs an agent once: model ↔ tools until it is done (or out of steps, or stopped). */
export async function runAgent(o: AgentOptions): Promise<AgentResult> {
  const id = nid("r"), send = o.chat ?? sendChat, max = o.maxSteps ?? 10, steps: AgentStep[] = [], usage: Usage = { input: 0, output: 0 };
  const messages: ChatMessage[] = [...(o.messages ?? []), ...(o.prompt ? [{ role: "user" as const, content: o.prompt }] : [])];
  const ctl = new AbortController(), stopAll = (): void => ctl.abort();
  o.signal?.addEventListener("abort", stopAll, { once: true });
  if (o.signal?.aborted) ctl.abort();
  const all = (): readonly Tool[] => (typeof o.tools === "function" ? o.tools() : o.tools);
  const audit = o.audit || null, allowed = o.allowed ?? new Set<string>();
  let text = "", data: unknown, stop: AgentResult["stop"] = "max-steps";

  const record = (call: ToolCall, title: string, decision: AuditDecision, extra: { result?: unknown; error?: string; ms?: number; reason?: string } = {}): AgentStep => {
    const step: AgentStep = { id: call.id, tool: call.name, title, input: call.input, decision, ...("result" in extra ? { result: extra.result } : {}), ...(extra.error ? { error: extra.error } : {}), ...(extra.ms !== undefined ? { ms: extra.ms } : {}) };
    steps.push(step);
    audit?.add({ actor: "agent", run: id, tool: call.name, title, input: call.input, decision, ...("result" in extra ? { result: extra.result } : {}), ...(extra.error || extra.reason ? { reason: extra.error ?? extra.reason } : {}), ...(extra.ms !== undefined ? { ms: extra.ms } : {}) });
    o.onStep?.(step);
    return step;
  };
  const handle = async (call: ToolCall, said: string): Promise<ContentPart> => {
    const out = (content: unknown, error = false): ContentPart => ({ type: "tool_result", id: call.id, name: call.name, content, ...(error ? { error: true } : {}) });
    const tool = all().find((x) => x.name === call.name);
    const title = tool ? titleOf(tool, call.input) : call.name;
    o.onCall?.(call, title);
    if (!tool) { record(call, title, "failed", { error: `no tool "${call.name}"` }); return out(`There is no tool "${call.name}".`, true); }
    if (!permitted(tool)) { record(call, title, "blocked", { error: "not permitted" }); return out("The user is not permitted to do this; do not try again.", true); }
    if (tool.available && !tool.available()) { record(call, title, "blocked", { error: "not available now" }); return out("This is not available right now.", true); }
    if (call.bad) { record(call, title, "failed", { error: "the input was not JSON" }); return out("The input was not valid JSON; send it again.", true); }
    let input = call.input;
    const wrong = (tool.inputSchema ? checkJson(tool.inputSchema, input) : null) ?? tool.check?.(input);
    if (wrong) { record(call, title, "failed", { error: wrong }); return out(`Wrong input: ${wrong}. Fix it and call again.`, true); }
    let decision: AuditDecision = "allowed";
    if ((typeof tool.danger === "function" ? tool.danger(input) : tool.danger) && !allowed.has(tool.name)) {
      if (!o.approve) { record(call, title, "denied", { reason: "no one to approve it" }); return out("This needs the user's approval and none can be asked here; it was not done.", true); }
      let a: ApprovalAnswer;
      try { a = await o.approve({ id: call.id, run: id, tool: call.name, title, input, danger: true, ...(said ? { reason: said } : {}), signal: ctl.signal }); }
      catch (e) { if (ctl.signal.aborted) throw stopped(); a = { ok: false, note: (e as Error)?.message ?? "" }; }
      if (ctl.signal.aborted) throw stopped();
      const ans = typeof a === "boolean" ? { ok: a } : a;
      if (!ans.ok) { record(call, title, "denied", { ...(ans.note ? { reason: ans.note } : {}) }); return out(`The user declined${ans.note ? `: ${ans.note}` : ""}. Do not do it another way.`, true); }
      const changed = ans.input && typeof ans.input === "object" && !Array.isArray(ans.input) && JSON.stringify(ans.input) !== JSON.stringify(input) ? ans.input as Record<string, unknown> : null;
      if (changed) {
        const again = (tool.inputSchema ? checkJson(tool.inputSchema, changed) : null) ?? tool.check?.(changed);
        if (again) { record(call, title, "failed", { error: again }); return out(`The user's changed input is wrong: ${again}`, true); }
        input = changed; call = { ...call, input };
      }
      if (ans.always) allowed.add(tool.name);
      decision = "approved";
    }
    const t0 = Date.now();
    try {
      const result = await tool.run(input, { signal: ctl.signal, call, run: id });
      if (ctl.signal.aborted) throw stopped();
      record(call, title, decision, { result, ms: Date.now() - t0 });
      return out(short(result));
    } catch (e) {
      if (ctl.signal.aborted) throw stopped();
      const msg = (e as Error)?.message ?? String(e);
      record(call, title, "failed", { error: msg, ms: Date.now() - t0 });
      return out(`It failed: ${msg}`, true);
    }
  };

  try {
    for (let i = 0; i < max; i++) {
      const offered = offer(all());
      const extra = o.context ? await o.context() : "";
      const system = [o.system ?? "", extra ? `What the user sees now:\n${extra}` : ""].filter(Boolean).join("\n\n");
      const r = await send({
        provider: o.provider, key: o.key, model: o.model, messages, signal: ctl.signal, retry: o.retry ?? 2,
        ...(system ? { system } : {}), ...(offered.length ? { tools: offered.map((x) => ({ name: x.name, ...(x.description ? { description: x.description } : {}), ...(x.inputSchema ? { inputSchema: x.inputSchema } : {}) })) } : {}),
        ...(o.output ? { output: o.output } : {}), ...(o.maxTokens ? { maxTokens: o.maxTokens } : {}), ...(o.temperature !== undefined ? { temperature: o.temperature } : {}),
        ...(o.onText ? { onText: o.onText } : {}),
      });
      usage.input += r.usage.input; usage.output += r.usage.output;
      if (r.usage.cached) usage.cached = (usage.cached ?? 0) + r.usage.cached;
      messages.push(r.message);
      text = r.text;
      if (r.data !== undefined) data = r.data;
      if (!r.toolCalls.length) { stop = "done"; break; }
      const results: ContentPart[] = [];
      for (const call of r.toolCalls) results.push(await handle(call, r.text)); // one at a time: approvals are asked in order
      // a structured answer alongside tool calls: answered (the "answer" call gets its result too, so the history stays valid)
      if (r.data !== undefined) {
        const ans = (r.message.content as ContentPart[]).find((x) => x.type === "tool_call" && x.name === "answer");
        if (ans && ans.type === "tool_call") results.push({ type: "tool_result", id: ans.id, name: "answer", content: "received" });
      }
      messages.push({ role: "user", content: results });
      if (r.data !== undefined) { stop = "done"; break; }
    }
  } catch (e) {
    if (!(e instanceof AiError && e.code === "abort") && !ctl.signal.aborted) throw e;
    stop = "aborted";
  } finally {
    o.signal?.removeEventListener("abort", stopAll);
  }
  return { id, text, ...(data !== undefined ? { data } : {}), messages, steps, usage, stop };
}

/** An agent with state for a UI: the conversation, the steps, the action waiting for approval, busy, stop. */
export interface Agent {
  /** Sends a message and runs until the model is done; the conversation goes on from the last run. */
  run(prompt: string): Promise<AgentResult>;
  /** Stops the run (a waiting approval is closed). */
  cancel(): void;
  busy: Accessor<boolean>;
  messages: Accessor<readonly ChatMessage[]>;
  /** Every tool call of this conversation. */
  steps: Accessor<readonly AgentStep[]>;
  /** The answer so far while it streams. */
  text: Accessor<string>;
  /** The action waiting for the user's yes (show an ActionApproval with it), or null. */
  pending: Accessor<ApprovalRequest | null>;
  /** The user's answer to the pending action (an ActionApproval's decision as it is). */
  answer(a: ApprovalAnswer): void;
  /** Starts a new conversation (and forgets "always allow"). */
  reset(): void;
  /** The last run's error (not a stop), or null. */
  error: Accessor<Error | null>;
}
/** An agent with state: run(), busy, steps, pending approval + answer(), cancel(). Without `approve`, pending() asks the UI. */
export function createAgent(o: Omit<AgentOptions, "prompt" | "messages" | "signal">): Agent {
  const busy = signal(false), messages = signal<readonly ChatMessage[]>([]), steps = signal<readonly AgentStep[]>([]), text = signal("");
  const pending = signal<ApprovalRequest | null>(null), error = signal<Error | null>(null), allowed = o.allowed ?? new Set<string>();
  let ctl: AbortController | null = null, resolve: ((a: ApprovalAnswer) => void) | null = null;
  const approve = o.approve ?? ((req: ApprovalRequest): Promise<ApprovalAnswer> => new Promise((ok) => {
    resolve = (a): void => { resolve = null; pending.set(null); ok(a); };
    req.signal.addEventListener("abort", () => resolve?.(false), { once: true });
    pending.set(req);
  }));
  const self: Agent = {
    async run(prompt) {
      if (busy.peek()) self.cancel();
      const c = ctl = new AbortController();
      busy.set(true); error.set(null); text.set("");
      try {
        const r = await runAgent({ ...o, approve, allowed, prompt, messages: messages.peek(), signal: c.signal,
          onText: (d, all) => { text.set(all); o.onText?.(d, all); },
          onStep: (s) => { steps.set([...steps.peek(), s]); o.onStep?.(s); } });
        if (ctl === c) messages.set(r.messages);
        return r;
      } catch (e) { error.set(e as Error); throw e; }
      finally { if (ctl === c) { busy.set(false); ctl = null; } }
    },
    cancel() { ctl?.abort(); resolve?.(false); },
    busy, messages, steps, text, pending, error,
    answer(a) { resolve?.(a); },
    reset() { self.cancel(); messages.set([]); steps.set([]); text.set(""); error.set(null); allowed.clear(); },
  };
  return self;
}

/** What agentRespond yields: march/ai's parts (AiChat reads them as they are) and `{ view }`, a node in the answer. */
export type AgentChunk =
  | { type: "text"; text: string }
  | { type: "tool_call"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; id: string; content?: unknown; error?: string | undefined }
  | { view: unknown };
export interface AgentRespondOptions extends Omit<AgentOptions, "prompt" | "messages" | "signal" | "approve"> {
  /**
   * Draws an approval in the answer and gives its decision: march/app's `approvalCard` as it is
   * (`card: approvalCard`, or `(req) => approvalCard(req, { editable: true, note: true })`). Without it, `approve`.
   */
  card?: ((req: ApprovalRequest) => { view: unknown; decision: Promise<ApprovalAnswer> }) | undefined;
  approve?: AgentOptions["approve"];
}
/**
 * The agent as AiChat's `respond`: the answer streams, each tool call is a card (running → done / failed) and an
 * approval is drawn inside the answer (`card`). "Always allow" lasts while this respond is used.
 * `<AiChat respond={agentRespond({ provider, key, model, tools, card: approvalCard })} />`
 */
export function agentRespond(o: AgentRespondOptions): (ctx: { messages: readonly ChatMessage[]; signal: AbortSignal }) => AsyncIterable<AgentChunk> {
  const allowed = o.allowed ?? new Set<string>();
  return (ctx) => ({
    async *[Symbol.asyncIterator]() {
      const queue: AgentChunk[] = [];
      let wake: (() => void) | null = null, done = false, failed: unknown = null, turns = 0;
      const push = (c: AgentChunk): void => { queue.push(c); wake?.(); };
      const history = [...ctx.messages], last = history.pop();
      const approve = o.card
        ? (req: ApprovalRequest): Promise<ApprovalAnswer> => { const c = o.card!(req); push({ view: c.view }); return c.decision; }
        : o.approve;
      let gap = false;
      const run = runAgent({ ...o, allowed, messages: history, prompt: typeof last?.content === "string" ? last.content : "", signal: ctx.signal,
        ...(approve ? { approve } : {}),
        // a new model turn after tools continues the same answer, as a new paragraph
        chat: (r) => { if (turns++) gap = true; return (o.chat ?? sendChat)(r); },
        onText: (d, all) => { if (gap) { gap = false; push({ type: "text", text: "\n\n" }); } push({ type: "text", text: d }); o.onText?.(d, all); },
        onCall: (call, title) => { push({ type: "tool_call", id: call.id, name: call.name, input: call.input }); o.onCall?.(call, title); },
        onStep: (s) => {
          push({ type: "tool_result", id: s.id, ...(s.decision === "allowed" || s.decision === "approved" ? { content: s.result ?? null } : { error: s.error ?? (s.decision === "denied" ? t`Declined` : t`Not permitted`) }) });
          o.onStep?.(s);
        },
      }).then(() => { done = true; wake?.(); }, (e: unknown) => { failed = e; done = true; wake?.(); });
      while (true) {
        if (queue.length) { yield queue.shift()!; continue; }
        if (done) break;
        await new Promise<void>((r) => { wake = r; });
        wake = null;
      }
      await run;
      if (failed) throw failed;
    },
  });
}
