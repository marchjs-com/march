// AiChat (march/app): the conversation UI of an AI assistant, hooks only. The app gives `respond(ctx)`, which
// streams chunks (text deltas, reasoning, tool calls, citations) or returns the whole answer; AiChat never talks to a
// model itself (march/ai's chat() can be plugged in, see docs.md). The answer is Markdown drawn by the safe renderer
// (markdownNodes, never HTML), block by block while it streams: new words fade in on the engine behind a soft caret,
// fenced code becomes a CodeView. Numbered citation chips light their source card; tool calls are cards with their
// input / output (JsonView) and a spinner that turns into a check; reasoning folds into "Thought for 4 s". Messages
// keep a tree: regenerate or edit adds a sibling, "‹ 2/3 ›" switches between them. Stop aborts (AbortSignal).
import "./ai-chat.css";
import { signal, computed, effect, untrack, onCleanup, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { clamp, type Handler } from "../../../core/util.ts";
import { markdownNodes, isSafeLink, type MarkdownOptions } from "../../../dom/markdown.ts";
import { stickToBottom, scrollIntoArea, type StickControls } from "../../../ui/observe.ts";
import { live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { withColor, type ColorToken } from "../../../theme/colors.ts";
import { defineIcon } from "../../../icons/svg.ts";
import type { IconProp } from "../../../icons/types.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { send as sendGlyph } from "../../../icons/glyphs/send.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import { refresh } from "../../../icons/glyphs/refresh.ts";
import { edit as editGlyph } from "../../../icons/glyphs/edit.ts";
import { chevronLeft } from "../../../icons/glyphs/chevronLeft.ts";
import { chevronRight } from "../../../icons/glyphs/chevronRight.ts";
import { arrowDown } from "../../../icons/glyphs/arrowDown.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { user as userGlyph } from "../../../icons/glyphs/user.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { CopyButton } from "../../actions/copy-button/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { Disclosure } from "../../layout/disclosure/index.ts";
import { JsonView } from "../../data/json-view/index.ts";
import { CodeView } from "../../typography/code-view/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { CheckMark } from "../../feedback/check-mark/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { Alert } from "../../feedback/alert/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

const stopGlyph = defineIcon("stop-square", ["M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"]);
const thumbUp = defineIcon("thumbs-up", ["M7 10v12", "M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"]);
const thumbDown = defineIcon("thumbs-down", ["M17 14V2", "M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"]);

/** A tool call of an answer (march/ai: a tool_call part gives id, name, input; its tool_result gives output / error). */
export interface AiToolCall {
  id: string;
  name: string;
  input?: unknown;
  status?: "running" | "done" | "error" | undefined;
  output?: unknown;
  error?: string | undefined;
}
/** A source the answer cites: `[1]` in the text is the first citation, `[id]` names one by id. */
export interface AiCitation { id: string; title: string; href?: string | undefined; snippet?: string | undefined }
/** A file the user attached (the app keeps the file; AiChat shows the name). */
export interface AiAttachment { id: string; name: string }
export type AiChatStatus = "streaming" | "done" | "stopped" | "error";
/** One message of the visible conversation. `{ role, content }` is what march/ai's chat() takes. */
export interface AiChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  reasoning?: string | undefined;
  /** How long the assistant thought (ms). */
  thoughtMs?: number | undefined;
  tools?: readonly AiToolCall[] | undefined;
  citations?: readonly AiCitation[] | undefined;
  attachments?: readonly AiAttachment[] | undefined;
  status?: AiChatStatus | undefined;
  error?: string | undefined;
  feedback?: "up" | "down" | null | undefined;
}
/**
 * What respond() may yield: a text delta (a string or `{ text }`), `{ reasoning }`, `{ tool }` (merged by id),
 * `{ cite }`, `{ view }` (your own node in the answer, e.g. an approval card: march/app's `approvalCard(req).view`;
 * drawn while the chat is open, not kept in `onChange`'s messages); march/ai parts work as they are: `{ type: "text", text }`, `{ type: "tool_call", id, name, input }`,
 * `{ type: "tool_result", id, content, error? }`.
 */
export type AiChatChunk =
  | string
  | { text: string }
  | { reasoning: string }
  | { tool: Partial<AiToolCall> & { id: string } }
  | { cite: AiCitation }
  | { view: unknown }
  | { type: "text"; text: string }
  | { type: "tool_call"; id: string; name: string; input?: unknown }
  | { type: "tool_result"; id: string; content?: unknown; error?: boolean | string | undefined };
/** What respond() gets. */
export interface AiRespondContext {
  /** The conversation up to the question, as `{ role, content }` (march/ai's ChatMessage). */
  messages: { role: "user" | "assistant"; content: string }[];
  /** Aborted by the Stop button, Escape, a new branch or unmounting. */
  signal: AbortSignal;
  /** The files attached to the question. */
  attachments: readonly AiAttachment[];
  /** The full messages of the path (reasoning, tools, citations too). */
  history: AiChatMessage[];
}
export type AiRespond = (ctx: AiRespondContext) => AsyncIterable<AiChatChunk> | Iterable<AiChatChunk> | Promise<string> | string;
/** A starter prompt of the empty chat: its text, or a label with the prompt it sends and an icon. */
export type AiSuggestion = string | { label: string; prompt?: string | undefined; icon?: IconProp };
/** Every text AiChat writes; each is optional. */
export interface AiChatTexts {
  log?: string; greeting?: string; intro?: string; placeholder?: string; message?: string; send?: string; stop?: string;
  copy?: string; regenerate?: string; edit?: string; save?: string; cancel?: string; like?: string; dislike?: string;
  previous?: string; next?: string; thinking?: string; sources?: string; input?: string; output?: string; running?: string;
  done?: string; failed?: string; stopped?: string; error?: string; retry?: string; jump?: string; attach?: string;
  removeAttachment?: string; you?: string; assistant?: string; suggestions?: string; note?: string;
  /** "Thought for 4 s". */
  thought?: (seconds: number) => string;
  /** "2 / 3" between sibling answers, and its spoken form. */
  branch?: (index: number, count: number) => string;
  /** Accessible name of citation chip n. */
  cite?: (n: number, title: string) => string;
}
/** The motion parts; each can be turned off or replaced. */
export interface AiChatMotion {
  /** New words fade in while streaming (default true). */
  words?: boolean | undefined;
  /** The soft caret at the end of a streaming answer (default true). */
  caret?: boolean | undefined;
  /** A new message rises in: true (default), false, or your own `(el, role) => void`. */
  enter?: boolean | ((el: HTMLElement, role: "user" | "assistant") => void) | undefined;
}
/** Controls handed to `api`. */
export interface AiChatApi {
  send(text: string): void;
  stop(): void;
  regenerate(): void;
  clear(): void;
  messages(): AiChatMessage[];
  busy(): boolean;
}

export interface AiChatProps {
  /** The answer hook: streams chunks (AsyncIterable) or returns the answer (Promise<string>); never a service of March. @tr Yanıt kancası: parçaları akıtır (AsyncIterable) ya da yanıtı döndürür (Promise<string>); March'ın bir servisi değildir. */
  respond: AiRespond;
  /** The conversation to start from (read once). @tr Başlangıçtaki konuşma (bir kez okunur). */
  initial?: readonly AiChatMessage[] | undefined;
  /** Called with the visible conversation after each answer, edit, branch switch or rating. @tr Her yanıt, düzenleme, dal değişimi ya da puanlamadan sonra görünen konuşmayla çağrılır. */
  onChange?: Handler<[messages: AiChatMessage[]]> | undefined;
  /** Like / dislike hook; shows the two buttons under answers. @tr Beğen / beğenme kancası; yanıtların altında iki düğmeyi gösterir. */
  onFeedback?: Handler<[message: AiChatMessage, value: "up" | "down" | null]> | undefined;
  /** Starter prompts of the empty chat. @tr Boş sohbetteki başlangıç önerileri. */
  suggestions?: MaybeFn<readonly AiSuggestion[] | undefined>;
  /** The assistant's name (default "Assistant"). @tr Asistanın adı (varsayılan "Assistant"). */
  name?: MaybeFn<string | undefined>;
  /** The model / persona label slot beside the name (text or a node, e.g. a model picker). @tr Adın yanındaki model / kişilik etiketi yuvası (metin ya da düğüm, ör. model seçici). */
  model?: unknown;
  /** Avatars beside messages: true, or your own `{ user, assistant }` nodes (default false). @tr Mesajların yanında avatarlar: true ya da kendi `{ user, assistant }` düğümlerin (varsayılan false). */
  avatars?: boolean | { user?: unknown; assistant?: unknown } | undefined;
  /** "comfortable" (default) or "compact" spacing. @tr "comfortable" (varsayılan) ya da "compact" aralık. */
  density?: MaybeFn<"comfortable" | "compact" | undefined>;
  /** Own texts (every text AiChat writes). @tr Kendi metinlerin (AiChat'in yazdığı her metin). */
  texts?: MaybeFn<AiChatTexts | undefined>;
  /** Own icon of the send button (default: an arrow). @tr Gönder düğmesinin kendi ikonu (varsayılan: ok). */
  sendIcon?: IconProp;
  /** Own icon of the stop button (default: a square). @tr Durdur düğmesinin kendi ikonu (varsayılan: kare). */
  stopIcon?: IconProp;
  /** Own icon of the empty state (default: sparkles; false hides it). @tr Boş durumun kendi ikonu (varsayılan: parıltı; false gizler). */
  icon?: IconProp;
  /** Draws a fenced code block: `(source, lang) => node` (source is an accessor while it streams). Default: CodeView. @tr Çitli kod bloğunu çizer: `(source, lang) => node` (source akarken bir erişimcidir). Varsayılan: CodeView. */
  code?: ((source: () => string, lang: string) => unknown) | undefined;
  /** Options of the Markdown renderer (images, newTab, headingOffset). @tr Markdown çizicisinin seçenekleri (images, newTab, headingOffset). */
  markdown?: MarkdownOptions | undefined;
  /** The message actions (copy, regenerate, edit, branch switcher); false hides them. @tr Mesaj eylemleri (kopyala, yeniden üret, düzenle, dal değiştirici); false gizler. */
  actions?: boolean | { copy?: boolean; regenerate?: boolean; edit?: boolean; branches?: boolean } | undefined;
  /** Shows an attach button; the app opens its own picker and fills `attachments`. @tr Ekle düğmesini gösterir; uygulama kendi seçicisini açar ve `attachments`'ı doldurur. */
  onAttach?: Handler<[]> | undefined;
  /** Files attached to the next question (chips above the field). @tr Sonraki soruya eklenen dosyalar (alanın üstünde çipler). */
  attachments?: MaybeFn<readonly AiAttachment[] | undefined>;
  /** Called when an attachment chip is removed. @tr Bir ek çipi kaldırılınca çağrılır. */
  onRemoveAttachment?: Handler<[attachment: AiAttachment]> | undefined;
  /** Called after a question is sent (clear your attachments here). @tr Bir soru gönderildikten sonra çağrılır (eklerini burada temizle). */
  onSend?: Handler<[text: string]> | undefined;
  /** Receives the controls: send, stop, regenerate, clear, messages, busy. @tr Denetimleri alır: send, stop, regenerate, clear, messages, busy. */
  api?: Handler<[api: AiChatApi]> | undefined;
  /** The composer cannot send. @tr Yazma alanı gönderemez. */
  disabled?: MaybeFn<boolean | undefined>;
  /** The "jump to latest" pill while scrolled up (default true). @tr Yukarı kaydırılmışken "en yeniye git" düğmesi (varsayılan true). */
  jump?: boolean | undefined;
  /** Colour of the send button and your messages (a theme token; default the accent). @tr Gönder düğmesinin ve senin mesajlarının rengi (tema belirteci; varsayılan vurgu rengi). */
  color?: ColorToken | undefined;
  /** Motion: false / "none" stops all; or `{ words, caret, enter }`. Reduced motion is honoured. @tr Hareket: false / "none" hepsini kapatır; ya da `{ words, caret, enter }`. Azaltılmış hareket tercihine uyulur. */
  motion?: MaybeFn<boolean | "none" | AiChatMotion | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

interface Node {
  id: string;
  role: "user" | "assistant";
  parent: Node | null;
  kids: Signal<Node[]>;
  pick: Signal<number>;
  content: Signal<string>;
  reasoning: Signal<string>;
  thoughtMs: Signal<number | undefined>;
  tools: Signal<AiToolCall[]>;
  cites: Signal<AiCitation[]>;
  views: Signal<{ id: string; view: unknown }[]>;
  files: readonly AiAttachment[];
  status: Signal<AiChatStatus | undefined>;
  error: Signal<string | undefined>;
  feedback: Signal<"up" | "down" | null>;
}

let seq = 0;
const uid = (): string => `ai${Date.now().toString(36)}${(++seq).toString(36)}`;
const now = (): number => globalThis.performance?.now() ?? Date.now();

function node(role: "user" | "assistant", parent: Node | null, m: Partial<AiChatMessage> = {}): Node {
  return {
    id: m.id ?? uid(), role, parent, kids: signal<Node[]>([]), pick: signal(0), content: signal(m.content ?? ""), reasoning: signal(m.reasoning ?? ""),
    thoughtMs: signal(m.thoughtMs), tools: signal([...(m.tools ?? [])]), cites: signal([...(m.citations ?? [])]), views: signal([]), files: m.attachments ?? [],
    status: signal(m.status ?? (role === "assistant" ? "done" : undefined)), error: signal(m.error), feedback: signal(m.feedback ?? null),
  };
}
function snap(n: Node): AiChatMessage {
  const m: AiChatMessage = { id: n.id, role: n.role, content: n.content.peek() };
  if (n.reasoning.peek()) m.reasoning = n.reasoning.peek();
  if (n.thoughtMs.peek() != null) m.thoughtMs = n.thoughtMs.peek();
  if (n.tools.peek().length) m.tools = n.tools.peek();
  if (n.cites.peek().length) m.citations = n.cites.peek();
  if (n.files.length) m.attachments = n.files;
  if (n.status.peek()) m.status = n.status.peek();
  if (n.error.peek()) m.error = n.error.peek();
  if (n.feedback.peek()) m.feedback = n.feedback.peek();
  return m;
}

/** Splits Markdown into blocks at blank lines, a fenced code block (open or closed) being one block. */
export function splitBlocks(src: string): string[] {
  const out: string[] = [];
  let cur: string[] = [], fence = false;
  const push = (): void => { if (cur.length) out.push(cur.join("\n")); cur = []; };
  for (const l of src.replace(/\r\n?/g, "\n").split("\n")) {
    if (!fence && /^```\s*[\w-]*\s*$/.test(l)) { push(); fence = true; cur.push(l); continue; }
    if (fence) { cur.push(l); if (/^```\s*$/.test(l) && cur.length > 1) { push(); fence = false; } continue; }
    if (!l.trim()) { push(); continue; }
    cur.push(l);
  }
  push();
  return out;
}

const WORD_MS = 420;
type Block = { src: string; el: HTMLElement; code?: { lang: string; text: Signal<string> } | undefined; len: number; marks: { at: number; t: number }[] };

/** `<AiChat respond={(ctx) => myModel(ctx)} suggestions={["Plan a trip"]} />` */
export function AiChat(props: AiChatProps): Element {
  const T = (): AiChatTexts => val(props.texts) ?? {};
  const mo = (): AiChatMotion | null => { const m = val(props.motion); return still(props.motion) ? null : typeof m === "object" && m ? m : {}; };
  const moveOn = (k: "words" | "caret"): boolean => { const m = mo(); return !!m && m[k] !== false; };
  const acts = (k: "copy" | "regenerate" | "edit" | "branches"): boolean => { const a = props.actions; return a !== false && (typeof a !== "object" || a[k] !== false); };
  const root = node("user", null, { id: "root" });
  const busy = signal(false), pinned = signal(true), draft = signal("");
  let current: { n: Node; ctl: AbortController } | null = null, ready = false, stick: StickControls | null = null;
  let log!: HTMLElement, list!: HTMLElement, field: HTMLTextAreaElement | null = null;

  // the initial conversation: a straight line of nodes
  untrack(() => { let p = root; for (const m of props.initial ?? []) { const n = node(m.role, p, m); p.kids.set([n]); p = n; } });

  /** The visible path: from the root, the picked child at each level. */
  const path = computed((): Node[] => {
    const out: Node[] = [];
    for (let n = root; ;) { const ks = n.kids(); if (!ks.length) break; n = ks[Math.min(n.pick(), ks.length - 1)]!; out.push(n); }
    return out;
  });
  const changed = (): void => { props.onChange?.(untrack(path).map(snap)); };
  const add = (parent: Node, n: Node): void => { const ks = [...parent.kids.peek(), n]; parent.kids.set(ks); parent.pick.set(ks.length - 1); };
  const chain = (n: Node): Node[] => { const out: Node[] = []; for (let p = n.parent; p && p !== root; p = p.parent) out.unshift(p); return out; };

  const stop = (): void => { current?.ctl.abort(); };
  const run = async (a: Node): Promise<void> => {
    stop();
    const ctl = new AbortController();
    current = { n: a, ctl };
    busy.set(true); a.status.set("streaming"); a.error.set(undefined);
    const hist = chain(a), q = hist[hist.length - 1];
    let thinkFrom = 0;
    const endThink = (): void => { if (thinkFrom && a.thoughtMs.peek() == null) a.thoughtMs.set(now() - thinkFrom); };
    const apply = (c: AiChatChunk): void => {
      if (typeof c === "string") { endThink(); a.content.set(a.content.peek() + c); return; }
      if ("type" in c) {
        if (c.type === "text") { endThink(); a.content.set(a.content.peek() + c.text); }
        else if (c.type === "tool_call") apply({ tool: { id: c.id, name: c.name, input: c.input, status: "running" } });
        else if (c.type === "tool_result") apply({ tool: { id: c.id, output: c.content, status: c.error ? "error" : "done", error: typeof c.error === "string" ? c.error : undefined } });
        return;
      }
      if ("text" in c) { endThink(); a.content.set(a.content.peek() + c.text); }
      else if ("reasoning" in c) { if (!thinkFrom) thinkFrom = now(); a.reasoning.set(a.reasoning.peek() + c.reasoning); }
      else if ("tool" in c) {
        endThink();
        const ts = a.tools.peek(), i = ts.findIndex((x) => x.id === c.tool.id);
        const merged = { ...(i >= 0 ? ts[i] : { name: "", status: "running" as const }), ...Object.fromEntries(Object.entries(c.tool).filter(([, v]) => v !== undefined)) } as AiToolCall;
        a.tools.set(i >= 0 ? ts.map((x, j) => (j === i ? merged : x)) : [...ts, merged]);
      } else if ("view" in c) {
        endThink();
        a.views.set([...a.views.peek(), { id: uid(), view: c.view }]);
      } else if ("cite" in c) {
        const cs = a.cites.peek();
        if (!cs.some((x) => x.id === c.cite.id)) a.cites.set([...cs, c.cite]);
      }
    };
    try {
      const r = props.respond({ messages: hist.map((n) => ({ role: n.role, content: n.content.peek() })), signal: ctl.signal, attachments: q?.files ?? [], history: hist.map(snap) });
      if (typeof r === "string") apply(r);
      else if (r && typeof (r as Promise<string>).then === "function") { const s = await (r as Promise<string>); if (!ctl.signal.aborted) apply(String(s ?? "")); }
      else if (r && typeof (r as AsyncIterable<AiChatChunk>)[Symbol.asyncIterator] === "function") {
        for await (const c of r as AsyncIterable<AiChatChunk>) { if (ctl.signal.aborted) break; apply(c); }
      } else if (r) for (const c of r as Iterable<AiChatChunk>) apply(c);
      endThink();
      a.status.set(ctl.signal.aborted ? "stopped" : "done");
    } catch (e) {
      endThink();
      if (ctl.signal.aborted) a.status.set("stopped");
      else { a.status.set("error"); a.error.set(e instanceof Error ? e.message : String(e)); }
    } finally {
      // tools still running when the answer ends are left as they were told; a stop marks them stopped
      if (ctl.signal.aborted) a.tools.set(a.tools.peek().map((x) => (x.status === "running" ? { ...x, status: "error", error: x.error ?? (T().stopped ?? t`Stopped`) } : x)));
      if (current?.n === a) { current = null; busy.set(false); }
      changed();
    }
  };

  const send = (text: string): void => {
    const v = text.trim();
    if (!v || busy.peek() || val(props.disabled)) return;
    const p = untrack(path), parent = p[p.length - 1] ?? root;
    const q = node("user", parent, { content: v, attachments: [...(val(props.attachments) ?? [])] });
    add(parent, q);
    const a = node("assistant", q, { status: "streaming" });
    add(q, a);
    draft.set("");
    props.onSend?.(v);
    stick?.toBottom(!!mo());
    void run(a);
  };
  const regenerate = (a: Node): void => {
    const q = a.parent;
    if (!q || q === root) return;
    const b = node("assistant", q, { status: "streaming" });
    add(q, b);
    void run(b);
  };
  const editUser = (u: Node, text: string): void => {
    const v = text.trim(), parent = u.parent ?? root;
    if (!v) return;
    const q = node("user", parent, { content: v, attachments: u.files });
    add(parent, q);
    const a = node("assistant", q, { status: "streaming" });
    add(q, a);
    void run(a);
  };
  const clear = (): void => { stop(); root.kids.set([]); root.pick.set(0); changed(); };
  onCleanup(stop);
  props.api?.({
    send, stop, clear, busy: () => busy(),
    regenerate: () => { const p = untrack(path), last = p[p.length - 1]; if (last?.role === "assistant") regenerate(last); },
    messages: () => untrack(path).map(snap),
  });

  // ---------- the answer body: Markdown blocks, new words fading in, a caret at the end ----------
  const answerBody = (a: Node, lit: Signal<string | null>): HTMLElement => {
    const md = h("div", { class: "m-aichat-md" }) as HTMLElement;
    const blocks: Block[] = [];
    const caret = h("span", { class: "m-aichat-caret", "aria-hidden": "true" }) as HTMLElement;
    let blink: { cancel(): void } | null = null;
    onCleanup(() => blink?.cancel());

    const citeChip = (key: string): globalThis.Node | string => {
      const cs = a.cites.peek(), i = /^\d+$/.test(key) ? Number(key) - 1 : cs.findIndex((c) => c.id === key);
      const c = cs[i];
      if (!c) return `[${key}]`;
      const n = i + 1;
      return h("button", {
        type: "button", class: () => cx("m-aichat-cite", lit() === c.id && "is-lit"), "data-cite": c.id,
        "aria-label": T().cite?.(n, c.title) ?? t`Source ${n}: ${c.title}`,
        onPointerEnter: () => lit.set(c.id), onPointerLeave: () => lit.set(null), onFocus: () => lit.set(c.id), onBlur: () => lit.set(null),
        onClick: () => {
          lit.set(c.id);
          const card = [...(md.parentElement?.querySelectorAll<HTMLElement>(".m-aichat-source") ?? [])].find((x) => x.dataset["cite"] === c.id);
          scrollIntoArea(card, log, { smooth: !!mo(), margin: 16 });
          if (card && mo()) play(card, [{ transform: "scale(1)" }, { transform: "scale(1.04)" }, { transform: "scale(1)" }], { duration: 360, easing: "out" });
        },
      }, String(n)) as unknown as globalThis.Node;
    };
    // text nodes outside code and links: citation markers become chips; the words after `from` become fading spans
    const dress = (el: Element, b: Block, fresh: boolean, streaming: boolean): void => {
      let off = 0, k = 0;
      const tNow = now(), words = fresh && moveOn("words");
      const walk = (n: ChildNode): void => {
        if (n.nodeType === 3) {
          const s = n.nodeValue ?? "", parts: (globalThis.Node | string)[] = [];
          let changedHere = false;
          for (const piece of s.split(/(\[[\w-]+\])/)) {
            const cm = /^\[([\w-]+)\]$/.exec(piece);
            if (cm && a.cites.peek().length) { const chip = citeChip(cm[1]!); parts.push(chip); changedHere ||= typeof chip !== "string"; off += piece.length; continue; }
            if (!words) { parts.push(piece); off += piece.length; continue; }
            for (const w of piece.split(/(\s+)/)) {
              const start = off; off += w.length;
              if (!w || /^\s+$/.test(w)) { parts.push(w); continue; }
              const mark = [...b.marks].reverse().find((m) => m.at <= start);
              const age = mark ? tNow - mark.t : WORD_MS;
              if (age >= WORD_MS || !streaming && !mark) { parts.push(w); continue; }
              const span = h("span", { class: "m-aichat-w" }, w) as HTMLElement;
              play(span, [{ opacity: 0, filter: "blur(4px)" }, { opacity: 1, filter: "blur(0px)" }], { duration: WORD_MS, delay: Math.min(k++ * 18, 900) - age, easing: "out", fill: "backwards" });
              parts.push(span); changedHere = true;
            }
          }
          if (changedHere) n.replaceWith(...(parts as never[]));
          return;
        }
        if (n.nodeType === 1 && !/^(CODE|PRE|A|BUTTON)$/.test((n as Element).tagName)) [...n.childNodes].forEach(walk);
        else off += n.textContent?.length ?? 0;
      };
      [...el.childNodes].forEach(walk);
    };
    const build = (src: string, old: Block | undefined, streaming: boolean): Block => {
      const fm = /^```\s*([\w-]*)\s*\n?/.exec(src);
      if (fm) {
        const lang = fm[1] ?? "", text = src.slice(fm[0].length).replace(/\n?```\s*$/, "");
        if (old?.code && old.code.lang === lang) { old.code.text.set(text); old.src = src; return old; }
        const sig = signal(text);
        const el = h("div", { class: "m-aichat-blk m-aichat-code" }, props.code ? props.code(() => sig(), lang)
          : h(CodeView, { code: () => sig(), lang, lineNumbers: false, wrapButton: false, buttons: "icon", ...(lang ? {} : { langLabel: false }) })) as HTMLElement;
        return { src, el, code: { lang, text: sig }, len: 0, marks: [] };
      }
      const el = h("div", { class: "m-aichat-blk" }, markdownNodes(src, props.markdown ?? {})) as HTMLElement;
      const len = el.textContent?.length ?? 0;
      const grows = !!old && !old.code && src.startsWith(old.src);
      const b: Block = { src, el, len, marks: grows ? old.marks.filter((m) => now() - m.t < WORD_MS) : [] };
      const from = grows ? old.len : 0;
      if (streaming && len > from) b.marks.push({ at: from, t: now() });
      dress(el, b, streaming, streaming);
      return b;
    };
    const paint = (text: string, streaming: boolean, force: boolean): void => {
      const srcs = splitBlocks(text);
      let i = 0;
      while (!force && i < blocks.length && i < srcs.length && blocks[i]!.src === srcs[i]) i++;
      for (let j = i; j < srcs.length; j++) {
        const old = blocks[j], b = build(srcs[j]!, old, streaming);
        if (old && old !== b) old.el.replaceWith(b.el);
        else if (!old) md.append(b.el);
        blocks[j] = b;
      }
      for (const gone of blocks.splice(srcs.length)) gone.el.remove();
      // the caret sits at the end of the last paragraph / item while the answer streams
      if (streaming && moveOn("caret")) {
        const last = blocks[blocks.length - 1]?.el;
        let at: Element = md;
        if (last && !last.classList.contains("m-aichat-code")) { at = last; while (at.lastElementChild && /^(P|UL|OL|LI|BLOCKQUOTE|H\d)$/.test(at.lastElementChild.tagName)) at = at.lastElementChild; }
        if (caret.parentElement !== at || at.lastChild !== caret) at.append(caret);
        if (!blink) blink = play(caret, [{ opacity: 1 }, { opacity: 0.25 }], { duration: 560, iterations: Infinity, direction: "alternate", easing: "in-out" });
      } else { caret.remove(); blink?.cancel(); blink = null; }
    };
    // citations arriving after the text: re-dress the blocks once
    let citeCount = 0;
    effect(() => {
      const text = a.content(), st = a.status(), cites = a.cites().length;
      untrack(() => {
        const force = cites !== citeCount;
        citeCount = cites;
        paint(text, st === "streaming", force);
      });
    });
    return md;
  };

  const toolCard = (tc: () => AiToolCall): unknown => h(Disclosure, {
    class: () => cx("m-aichat-tool", `is-${tc().status ?? "running"}`),
    title: h("span", { class: "m-aichat-tool-head" },
      h("span", { class: "m-aichat-tool-mark" }, () => {
        if ((tc().status ?? "running") === "running") return h(Spinner, { size: "sm", decorative: true });
        const mark = h(CheckMark, { value: tc().status !== "error", variant: "soft", size: "sm", label: false, motion: false }) as HTMLElement;
        if (ready && mo()) play(mark, [{ opacity: 0, transform: "scale(.3) rotate(-90deg)" }, { opacity: 1, transform: "none" }], { duration: 340, easing: "easeOutBack" });
        return mark;
      }),
      h("code", { class: "m-aichat-tool-name" }, () => tc().name),
      h("span", { class: "m-aichat-tool-status" }, () => { const s = tc().status ?? "running"; return s === "running" ? T().running ?? t`Running…` : s === "error" ? T().failed ?? t`Failed` : T().done ?? t`Done`; })),
    children: h("div", { class: "m-aichat-tool-body" },
      () => (tc().input !== undefined ? [h("div", { class: "m-aichat-tool-label" }, T().input ?? t`Input`), h(JsonView, { value: () => tc().input, open: 2, label: () => T().input ?? t`Input` })] : null),
      () => (tc().output !== undefined ? [h("div", { class: "m-aichat-tool-label" }, T().output ?? t`Output`),
        typeof tc().output === "string" ? h("div", { class: "m-aichat-tool-text" }, String(tc().output)) : h(JsonView, { value: () => tc().output, open: 1, label: () => T().output ?? t`Output` })] : null),
      () => (tc().error ? h("div", { class: "m-aichat-tool-error", role: "status" }, tc().error) : null)),
  });

  const reasoningBox = (a: Node): unknown => { const has = computed(() => !!a.reasoning()); return () => (has() ? h(Disclosure, {
    class: "m-aichat-think",
    title: h("span", { class: "m-aichat-think-head" },
      () => (a.status() === "streaming" && a.thoughtMs() == null ? [h(Spinner, { size: "sm", decorative: true }), h("span", { class: "m-aichat-think-live" }, T().thinking ?? t`Thinking…`)]
        : (() => { const s = Math.max(1, Math.round((a.thoughtMs() ?? 0) / 1000)); return [h("span", { class: "m-aichat-think-icon", "aria-hidden": "true" }, ownIcon(undefined, sparkles, null)), T().thought?.(s) ?? t`Thought for ${s} s`]; })())),
    children: h("div", { class: "m-aichat-think-text" }, () => a.reasoning()),
  }) : null); };

  const sourcesRow = (a: Node, lit: Signal<string | null>): unknown => () => {
    const cs = a.cites();
    if (!cs.length) return null;
    return h("div", { class: "m-aichat-sources" },
      h("div", { class: "m-aichat-sources-title" }, T().sources ?? t`Sources`),
      h("ol", { class: "m-aichat-source-list" }, cs.map((c, i) => {
        const host = c.href && isSafeLink(c.href) ? (() => { try { return new URL(c.href!).host.replace(/^www\./, ""); } catch { return ""; } })() : "";
        const inner = [h("span", { class: "m-aichat-source-n", "aria-hidden": "true" }, String(i + 1)),
          h("span", { class: "m-aichat-source-main" }, h("span", { class: "m-aichat-source-title" }, c.title), host ? h("span", { class: "m-aichat-source-host" }, host) : null,
            c.snippet ? h("span", { class: "m-aichat-source-snippet" }, c.snippet) : null)];
        return h("li", { class: () => cx("m-aichat-source", lit() === c.id && "is-lit"), "data-cite": c.id, onPointerEnter: () => lit.set(c.id), onPointerLeave: () => lit.set(null) },
          c.href && isSafeLink(c.href) ? h("a", { class: "m-aichat-source-card", href: c.href, target: "_blank", rel: "noopener noreferrer nofollow", onFocus: () => lit.set(c.id), onBlur: () => lit.set(null) }, inner)
            : h("div", { class: "m-aichat-source-card" }, inner));
      })));
  };

  const branches = (n: Node): unknown => () => {
    const p = n.parent, ks = p?.kids() ?? [];
    if (!p || ks.length < 2 || !acts("branches")) return null;
    const i = Math.min(p.pick(), ks.length - 1), c = ks.length;
    const go = (d: number): void => { p.pick.set(clamp(i + d, 0, c - 1)); changed(); };
    const said = T().branch?.(i + 1, c) ?? `${i + 1} / ${c}`;
    return h("span", { class: "m-aichat-branch", role: "group", "aria-label": said },
      h(IconButton, { icon: chevronLeft, size: "sm", variant: "ghost", class: "m-aichat-flip", label: () => T().previous ?? t`Previous`, disabled: i === 0, onClick: () => go(-1) }),
      h("span", { class: "m-aichat-branch-n", "aria-hidden": "true" }, said),
      h(IconButton, { icon: chevronRight, size: "sm", variant: "ghost", class: "m-aichat-flip", label: () => T().next ?? t`Next`, disabled: i === c - 1, onClick: () => go(1) }));
  };

  const avatar = (role: "user" | "assistant"): unknown => {
    const av = props.avatars;
    if (!av) return null;
    const own = typeof av === "object" ? av[role] : undefined;
    return h("div", { class: "m-aichat-av" }, own ?? (role === "assistant"
      ? withColor(h(Avatar, { icon: sparkles, size: "sm", label: () => val(props.name) ?? T().assistant ?? t`Assistant` }), props.color ?? "primary")
      : h(Avatar, { icon: userGlyph, size: "sm", label: () => T().you ?? t`You` })));
  };

  const userRow = (u: Node): Element => {
    const editing = signal(false), edited = signal("");
    const save = (): void => { editing.set(false); editUser(u, edited.peek()); };
    return h("div", { class: "m-aichat-msg is-user", "data-id": u.id },
      avatar("user"),
      h("div", { class: "m-aichat-main" },
        () => (editing() ? h("div", { class: "m-aichat-edit" },
          h(Textarea, {
            value: edited, onChange: (v: string) => edited.set(v), rows: 2, class: "m-aichat-edit-input", "aria-label": live(() => T().edit ?? t`Edit message`),
            onKeyDown: (e: KeyboardEvent) => {
              if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); save(); }
              else if (e.key === "Escape") { e.preventDefault(); editing.set(false); }
            },
            ref: (x: HTMLTextAreaElement) => queueMicrotask(() => { x.focus(); x.setSelectionRange?.(x.value.length, x.value.length); }),
          }),
          h("div", { class: "m-aichat-edit-bar" },
            h(Button, { size: "sm", variant: "ghost", onClick: () => editing.set(false) }, () => T().cancel ?? t`Cancel`),
            withColor(h(Button, { size: "sm", variant: "primary", disabled: () => !edited().trim() || busy(), onClick: save }, () => T().save ?? t`Send`), props.color)))
          : [u.files.length ? h("div", { class: "m-aichat-files" }, u.files.map((f) => h(Chip, { size: "sm" }, f.name))) : null,
            withColor(h("div", { class: "m-aichat-bubble" }, () => u.content()), props.color)]),
        () => (editing() || props.actions === false ? null : h("div", { class: "m-aichat-actions", role: "group", "aria-label": () => T().you ?? t`You` },
          acts("copy") ? h(CopyButton, { text: () => u.content(), iconOnly: true, class: "m-aichat-act", label: () => T().copy ?? t`Copy` }) : null,
          acts("edit") ? h(IconButton, { icon: editGlyph, size: "sm", variant: "ghost", class: "m-aichat-act", label: () => T().edit ?? t`Edit message`, disabled: () => busy(), onClick: () => { edited.set(u.content.peek()); editing.set(true); } }) : null,
          branches(u)))));
  };

  const assistantRow = (a: Node): Element => {
    const lit = signal<string | null>(null);
    return h("div", { class: () => cx("m-aichat-msg is-assistant", `is-${a.status() ?? "done"}`), "data-id": a.id, "aria-busy": () => (a.status() === "streaming" ? "true" : null) },
      avatar("assistant"),
      h("div", { class: "m-aichat-main" },
        h("div", { class: "m-aichat-head" },
          h("span", { class: "m-aichat-name" }, () => val(props.name) ?? T().assistant ?? t`Assistant`),
          props.model != null ? h("span", { class: "m-aichat-model" }, props.model) : null),
        reasoningBox(a),
        h("div", { class: "m-aichat-tools" }, h(For as never, { each: a.tools, key: "id", children: (tc: () => AiToolCall) => toolCard(tc) })),
        h("div", { class: "m-aichat-views" }, h(For as never, { each: a.views, key: "id", children: (v: () => { view: unknown }) => untrack(() => { const x = v().view; return typeof x === "function" ? h(x as () => unknown, {}) : x; }) })),
        answerBody(a, lit),
        () => (a.status() === "stopped" ? h("div", { class: "m-aichat-note", role: "status" }, T().stopped ?? t`Stopped`) : null),
        () => (a.status() === "error" ? h(Alert, { tone: "danger", class: "m-aichat-error", actionPlacement: "below",
          action: h(Button, { size: "sm", variant: "secondary", icon: refresh, onClick: () => regenerate(a) }, () => T().retry ?? t`Try again`) },
        a.error() || (T().error ?? t`Something went wrong.`)) : null),
        sourcesRow(a, lit),
        () => (a.status() === "streaming" || props.actions === false ? null : h("div", { class: "m-aichat-actions", role: "group", "aria-label": () => val(props.name) ?? T().assistant ?? t`Assistant` },
          acts("copy") ? h(CopyButton, { text: () => a.content(), iconOnly: true, class: "m-aichat-act", label: () => T().copy ?? t`Copy` }) : null,
          acts("regenerate") ? h(IconButton, { icon: refresh, size: "sm", variant: "ghost", class: "m-aichat-act", label: () => T().regenerate ?? t`Regenerate`, disabled: () => busy(), onClick: () => regenerate(a) }) : null,
          props.onFeedback ? [
            h(IconButton, { icon: thumbUp, size: "sm", variant: "ghost", class: "m-aichat-act m-aichat-like", label: () => T().like ?? t`Good answer`, pressed: () => a.feedback() === "up", onClick: (e: MouseEvent) => rate(a, "up", e) }),
            h(IconButton, { icon: thumbDown, size: "sm", variant: "ghost", class: "m-aichat-act m-aichat-dislike", label: () => T().dislike ?? t`Bad answer`, pressed: () => a.feedback() === "down", onClick: (e: MouseEvent) => rate(a, "down", e) })] : null,
          branches(a)))));
  };
  const rate = (a: Node, v: "up" | "down", e: MouseEvent): void => {
    const next = a.feedback.peek() === v ? null : v;
    a.feedback.set(next);
    const el = (e.currentTarget as Element | null)?.querySelector("svg");
    if (next && el && mo()) play(el, [{ transform: "scale(1) rotate(0deg)" }, { transform: `scale(1.35) rotate(${v === "up" ? -12 : 12}deg)` }, { transform: "scale(1) rotate(0deg)" }], { duration: 380, easing: "easeOutBack" });
    props.onFeedback?.(snap(a), next);
    changed();
  };

  const row = (n: () => Node): Element => {
    const x = untrack(n);
    const el = (x.role === "user" ? userRow(x) : assistantRow(x)) as HTMLElement;
    if (ready) {
      const m = mo(), enter = m?.enter;
      if (typeof enter === "function") queueMicrotask(() => enter(el, x.role));
      else if (m && enter !== false) queueMicrotask(() => play(el, x.role === "user"
        ? [{ opacity: 0, transform: "translateY(14px) scale(.97)" }, { opacity: 1, transform: "none" }]
        : [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: x.role === "user" ? 320 : 260, easing: x.role === "user" ? "easeOutBack" : "out" }));
    }
    return el;
  };

  const suggestionChips = (): unknown => () => {
    const ss = val(props.suggestions) ?? [];
    if (!ss.length) return null;
    return h("div", { class: "m-aichat-suggest", role: "group", "aria-label": () => T().suggestions ?? t`Suggestions` },
      ss.map((s, i) => {
        const o = typeof s === "string" ? { label: s } : s;
        const chip = h(Chip, { icon: o.icon, class: "m-aichat-suggestion", onClick: () => send(o.prompt ?? o.label) }, o.label) as HTMLElement;
        if (mo()) play(chip, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 360, delay: 120 + i * 60, easing: "expo", fill: "backwards" });
        return chip;
      }));
  };

  const empty = (): unknown => () => (path().length ? null : h(Empty, {
    class: "m-aichat-empty",
    icon: props.icon === false ? null : props.icon ?? sparkles,
    title: () => T().greeting ?? t`How can I help?`,
    children: [
      props.model != null ? h("div", { class: "m-aichat-empty-model" }, props.model) : null,
      h("p", { class: "m-aichat-intro" }, () => T().intro ?? ""),
      suggestionChips(),
    ],
  }));

  log = h("div", {
    class: "m-aichat-log", role: "log", tabindex: "0", "aria-label": () => T().log ?? t`Conversation`, "aria-busy": () => (busy() ? "true" : null),
  },
  empty(),
  list = h("div", { class: "m-aichat-list" }, h(For as never, { each: path, key: "id", children: (n: () => Node) => row(n) })) as HTMLElement) as HTMLElement;

  // the composer: a growing Textarea and one round button that is Send or Stop
  let action: HTMLElement | null = null;
  const submit = (): void => { if (busy()) stop(); else send(draft.peek()); };
  effect(() => {
    const b = busy();
    untrack(() => { if (action && ready && mo()) play(action, [{ transform: `scale(.55) rotate(${b ? 90 : -90}deg)`, opacity: 0.3 }, { transform: "scale(1) rotate(0deg)", opacity: 1 }], { duration: 260, easing: "easeOutBack" }); });
  });
  const composer = h("form", {
    class: "m-aichat-compose",
    onSubmit: (e: Event) => { e.preventDefault(); submit(); },
  },
  () => {
    const fs = val(props.attachments) ?? [];
    return fs.length ? h("div", { class: "m-aichat-files" }, fs.map((f) => h(Chip, {
      size: "sm", onRemove: props.onRemoveAttachment ? () => props.onRemoveAttachment?.(f) : undefined, removeLabel: () => `${T().removeAttachment ?? t`Remove`} ${f.name}`,
    }, f.name))) : null;
  },
  h("div", { class: "m-aichat-field" },
    props.onAttach ? h(IconButton, { icon: plus, variant: "ghost", shape: "round", class: "m-aichat-attach", label: () => T().attach ?? t`Attach`, onClick: () => props.onAttach?.() }) : null,
    h(Textarea, {
      value: draft, onChange: (v: string) => draft.set(v), rows: 1, class: "m-aichat-input",
      disabled: live(() => !!val(props.disabled)),
      placeholder: live(() => T().placeholder ?? t`Ask anything`),
      "aria-label": live(() => T().message ?? t`Message`),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!busy()) send(draft.peek()); }
        else if (e.key === "Escape" && busy()) { e.preventDefault(); stop(); }
      },
      ref: (x: HTMLTextAreaElement) => { field = x; },
    }),
    withColor(h(IconButton, {
      variant: "solid", shape: "round", title: false, type: "button", onClick: submit,
      class: () => cx("m-aichat-send", busy() ? "is-stop" : "is-send"),
      label: () => (busy() ? T().stop ?? t`Stop` : T().send ?? t`Send`),
      disabled: () => !busy() && (!draft().trim() || !!val(props.disabled)),
      ref: (x: HTMLElement) => { action = x; },
      icon: () => (busy() ? ownIcon(props.stopIcon, stopGlyph, null) : ownIcon(props.sendIcon, sendGlyph, null)),
    }), props.color)),
  () => (T().note ? h("div", { class: "m-aichat-foot" }, T().note) : null));

  const el = h("div", {
    class: () => cx("m-aichat", `is-${val(props.density) ?? "comfortable"}`, !mo() && "is-still", val(props.class)),
  },
  h("div", { class: "m-aichat-stage" },
    log,
    // "jump to latest": a pill that floats over the end of the log while the reader is scrolled up
    () => {
      if (props.jump === false || pinned() || !path().length) return null;
      const pill = h(Button, {
        variant: "secondary", shape: "pill", size: "sm", class: "m-aichat-jump", icon: arrowDown,
        onClick: () => { stick?.toBottom(!!mo()); field?.focus(); },
      }, () => T().jump ?? t`Jump to latest`) as HTMLElement;
      if (mo()) play(pill, [{ opacity: 0, transform: "translateY(10px) scale(.9)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "easeOutBack" });
      return h("div", { class: "m-aichat-jump-wrap" }, pill);
    }),
  composer) as HTMLElement;

  stick = stickToBottom(log, { threshold: 64, follow: list, onChange: (p) => pinned.set(p) });
  queueMicrotask(() => { stick?.toBottom(false); ready = true; });
  return el;
}
