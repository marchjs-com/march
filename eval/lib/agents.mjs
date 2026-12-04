// Agents: who writes the answers. `<provider>:<model>` (anthropic:<model>, openai:<model>, gemini:<model>,
// ollama:<model>) call a model over plain HTTP (fetch; no SDKs: March keeps zero dependencies); keys come only
// from the environment (ANTHROPIC_API_KEY, OPENAI_API_KEY + optional OPENAI_BASE_URL for any OpenAI-compatible
// service, GEMINI_API_KEY); nothing is ever written to a run file but the answer and its token counts.
//   reference      the hand-written reference answers in eval/reference/<framework>/ (no model; calibration)
//   mock:<json>    fixed answers for tests: { "<fw>/<task>": "text", "<fw>/<task>#2": "the second attempt" }
// (a recorded run is re-scored with run.mjs --replay <dir>, not through an agent). Only the model providers use the
// network: reference, mock and replay run offline.
// One call: agent.answer({ system, messages, fw, task, attempt }) → { text, usage: { input, output, cacheRead, cacheWrite }, model, ms }
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, FRAMEWORKS } from "./frameworks.mjs";

const need = (name) => {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set: the key is read from the environment only (never pass it on the command line)`);
  return v;
};

async function post(url, headers, body, { retries = 3 } = {}) {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
    if (r.ok) return r.json();
    const text = (await r.text()).slice(0, 300);
    if ((r.status === 429 || r.status >= 500) && i < retries) { await new Promise((ok) => setTimeout(ok, 2000 * 2 ** i)); continue; }
    throw new Error(`${url.replace(/\?.*/, "")} → ${r.status}: ${text}`);
  }
}

const PROVIDERS = {
  // Messages API (raw HTTP); --effort is sent only when given, so a run states what it measured
  anthropic: (model, opts) => async ({ system, messages }) => {
    const d = await post("https://api.anthropic.com/v1/messages", { "x-api-key": need("ANTHROPIC_API_KEY"), "anthropic-version": "2023-06-01" }, {
      model, max_tokens: opts.maxTokens ?? 16000, ...(opts.effort ? { output_config: { effort: opts.effort } } : {}),
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }], messages,
    });
    if (d.stop_reason === "refusal") throw new Error(`refusal (${d.stop_details?.category ?? "?"})`);
    const text = d.content.filter((b) => b.type === "text").map((b) => b.text).join("\n");
    const u = d.usage ?? {};
    return { text, model: d.model, usage: { input: (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), output: u.output_tokens ?? 0, cacheRead: u.cache_read_input_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0 } };
  },
  // OpenAI Chat Completions, or any compatible endpoint (OPENAI_BASE_URL: OpenRouter, a local server…)
  openai: (model, opts) => async ({ system, messages }) => {
    const base = process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1";
    const d = await post(`${base}/chat/completions`, { authorization: `Bearer ${need("OPENAI_API_KEY")}` }, {
      model, messages: [{ role: "system", content: system }, ...messages], ...(opts.effort ? { reasoning_effort: opts.effort } : {}),
    });
    const u = d.usage ?? {};
    return { text: d.choices?.[0]?.message?.content ?? "", model: d.model ?? model, usage: { input: u.prompt_tokens ?? 0, output: u.completion_tokens ?? 0, cacheRead: u.prompt_tokens_details?.cached_tokens ?? 0, cacheWrite: 0 } };
  },
  gemini: (model) => async ({ system, messages }) => {
    const d = await post(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { "x-goog-api-key": need("GEMINI_API_KEY") }, {
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
    });
    const u = d.usageMetadata ?? {};
    const text = (d.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
    return { text, model, usage: { input: u.promptTokenCount ?? 0, output: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0), cacheRead: u.cachedContentTokenCount ?? 0, cacheWrite: 0 } };
  },
  // a local model through Ollama (free): OLLAMA_HOST or http://127.0.0.1:11434
  ollama: (model) => async ({ system, messages }) => {
    const host = process.env.OLLAMA_HOST ?? "http://127.0.0.1:11434";
    const d = await post(`${host}/api/chat`, {}, { model, stream: false, messages: [{ role: "system", content: system }, ...messages], options: { temperature: 0, num_ctx: 32768 } });
    return { text: d.message?.content ?? "", model, usage: { input: d.prompt_eval_count ?? 0, output: d.eval_count ?? 0, cacheRead: 0, cacheWrite: 0 } };
  },
};

/** Paid providers (a run with one needs --yes and a --max-usd budget). */
export const PAID = new Set(["anthropic", "openai", "gemini"]);

/** The reference answer of a task, or null. */
export function referenceAnswer(fw, task) {
  const f = join(ROOT, "eval", "reference", fw, `${task}${FRAMEWORKS[fw].file.slice(3)}`);
  return existsSync(f) ? readFileSync(f, "utf8") : null;
}

/**
 * An agent from its spec. → { id, provider, model, paid, answer(req) }
 * opts: { effort, maxTokens } for model providers; recorded: a run's samples for replay.
 */
export function makeAgent(spec, opts = {}) {
  const [provider, ...rest] = spec.split(":");
  const model = rest.join(":");
  const timed = (fn) => async (req) => { const t0 = Date.now(); const r = await fn(req); return { ...r, ms: Date.now() - t0 }; };
  if (provider === "reference") {
    return { id: "reference", provider, model: "reference", paid: false, answer: timed(async ({ fw, task, attempt }) => {
      const src = attempt === 1 ? referenceAnswer(fw, task) : null;
      return { text: src == null ? "" : `\`\`\`${FRAMEWORKS[fw].fence[0]}\n${src}\`\`\``, model: "reference", usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } };
    }) };
  }
  if (provider === "mock") {
    const map = typeof opts.mock === "object" ? opts.mock : JSON.parse(model || "{}");
    return { id: "mock", provider, model: "mock", paid: false, answer: timed(async ({ fw, task, attempt }) => ({ text: map[`${fw}/${task}#${attempt}`] ?? map[`${fw}/${task}`] ?? "", model: "mock", usage: { input: 10, output: 20, cacheRead: 0, cacheWrite: 0 } })) };
  }
  const make = PROVIDERS[provider];
  if (!make || !model) throw new Error(`unknown agent "${spec}": use reference, mock, ${Object.keys(PROVIDERS).map((p) => `${p}:<model>`).join(", ")}`);
  return { id: `${provider}:${model}`, provider, model, paid: PAID.has(provider), answer: timed(make(model, opts)) };
}
