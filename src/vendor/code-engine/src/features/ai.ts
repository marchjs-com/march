// AI actions with the app's own model (aiProvider): explain the selection, change it by an
// instruction (Ctrl+I: "fix the bug", "make it async"…) with the result shown as a change to
// accept or reject, a chat beside the code that knows the file and the selection, and inline
// suggestions (aiGhostProvider). The editor sends no request itself: the app decides where the
// text goes (its server, a local model…), so keys never sit in the page.
//
//   aiProvider: async function* ({ task, instruction, selection, before, after, language, messages, signal }) {
//     yield 'text as it streams'   // or: return 'all the text'
//   }
// task: 'explain' | 'edit' | 'chat' | 'complete'.
import { sidePanel } from './plugins.ts';
import { markdownToHtml } from './markdown-preview.ts';
import { wordDiff } from '../diff/diff-view.ts';
import type { Editor } from '../editor.ts';
import type { GhostProvider } from './ghost.ts';
import { setHtml } from '../march-csp.ts';

export type ChatMessage = { role: 'user' | 'assistant', content: string };
export type AiRequest = {
  task: 'explain' | 'edit' | 'chat' | 'complete', instruction?: string, selection: string, before: string, after: string,
  language: string, fileName: string, messages?: ChatMessage[], signal: AbortSignal,
};
export type AiProvider = (req: AiRequest) => AsyncIterable<string> | Promise<string> | string;

/** Text from a provider, chunk by chunk (it may stream or answer at once). */
export async function runProvider(provider: AiProvider, req: AiRequest, onText: (text: string) => void): Promise<string> {
  const r = provider(req);
  let text = '';
  if (r && typeof (r as { [Symbol.asyncIterator]?: unknown })[Symbol.asyncIterator] === 'function') {
    for await (const chunk of r as AsyncIterable<string>) { if (req.signal.aborted) break; text += chunk; onText(text); }
  } else { text = String(await r ?? ''); onText(text); }
  return text;
}

/** The code inside the first fenced block of an answer, or the answer. */
export function codeOf(s: string): string {
  const m = /```[\w+-]*\n([\s\S]*?)```/.exec(s);
  return (m ? m[1] : s).replace(/\n$/, '');
}

export class Ai {
  ed: Editor;
  messages: ChatMessage[] = [];
  abort: AbortController | null = null;
  panel: ReturnType<typeof sidePanel> | null = null;
  constructor(ed: Editor) {
    this.ed = ed;
  }
  dispose() { this.abort?.abort(); this.panel?.close(); }
  get provider() { return this.ed.options.aiProvider; }
  request(task: AiRequest['task'], instruction?: string): AiRequest {
    const ed = this.ed, m = ed.mainRange, from = Math.min(m.anchor, m.head), to = Math.max(m.anchor, m.head);
    this.abort?.abort();
    this.abort = new AbortController();
    return {
      task, instruction, selection: ed.doc.slice(from, to), before: ed.doc.slice(Math.max(0, from - 4000), from), after: ed.doc.slice(to, to + 2000),
      language: ed.lang.name, fileName: ed.workspace?.current?.name ?? '', messages: this.messages.slice(), signal: this.abort.signal,
    };
  }
  ready() {
    if (this.ed.options.aiProvider) return true;
    this.ed.toast(this.ed.phrases.aiNone, 'warn');
    return false;
  }
  open() {
    if (!this.panel || !this.panel.el.isConnected) this.panel = sidePanel(this.ed, { name: 'ai', title: this.ed.phrases.aiTitle + (this.ed.options.aiLabel ? ' · ' + this.ed.options.aiLabel : ''), width: 340 });
    return this.panel;
  }

  /** Explains the selection (or the caret's line). */
  async explain() {
    if (!this.ready()) return false;
    const ed = this.ed;
    if (ed.mainRange.anchor === ed.mainRange.head) { const l = ed.doc.lineAt(ed.mainRange.head); ed.setSelection([{ anchor: ed.doc.lineStart(l), head: ed.doc.lineEnd(l) }], 0); }
    const req = this.request('explain');
    const { body } = this.open();
    body.replaceChildren();
    const out = document.createElement('div');
    out.className = 'ce-ai-answer';
    out.textContent = ed.phrases.aiThinking;
    body.append(out);
    try { await runProvider(this.provider as AiProvider, req, (t) => { setHtml(out, markdownToHtml(t)); }); }
    catch (e) { if (!req.signal.aborted) out.textContent = ed.phrases.aiFailed + ' ' + String((e as Error).message ?? e); }
    return true;
  }

  /** Ctrl+I: an instruction for the selection; the answer becomes a change to accept or reject. */
  edit() {
    if (!this.ready()) return false;
    const ed = this.ed, p = ed.phrases;
    const m = ed.mainRange;
    if (m.anchor === m.head) { const l = ed.doc.lineAt(m.head); ed.setSelection([{ anchor: ed.doc.lineStart(l), head: ed.doc.lineEnd(l) }], 0); }
    const box = document.createElement('div');
    box.className = 'ce-ai-ask';
    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = p.aiAsk;
    input.setAttribute('aria-label', p.aiAsk);
    box.append('✦', input);
    const c = ed.layout.coordsAt(Math.min(ed.mainRange.anchor, ed.mainRange.head)), o = ed.els.layer.getBoundingClientRect(), hr = ed.host.getBoundingClientRect();
    box.style.left = Math.max(8, o.left - hr.left + 12) + 'px';
    box.style.top = Math.max(4, o.top - hr.top + c.y - 40) + 'px';
    ed.host.append(box);
    input.focus();
    const close = () => { box.remove(); ed.focus(); };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'Enter' && input.value.trim()) { e.preventDefault(); const text = input.value.trim(); close(); this.runEdit(text); }
    });
    input.addEventListener('blur', () => setTimeout(() => box.isConnected && close(), 150));
    return true;
  }
  async runEdit(instruction: string) {
    const ed = this.ed, p = ed.phrases;
    const m = ed.mainRange, from = Math.min(m.anchor, m.head), to = Math.max(m.anchor, m.head);
    const original = ed.doc.slice(from, to), version = ed.doc;
    const req = this.request('edit', instruction);
    const { body } = this.open();
    body.replaceChildren();
    const head = document.createElement('div');
    head.className = 'ce-ai-q';
    head.textContent = '✦ ' + instruction;
    const diff = document.createElement('pre');
    diff.className = 'ce-ai-diff';
    diff.textContent = p.aiThinking;
    const bar = document.createElement('div');
    bar.className = 'ce-ai-bar';
    const accept = document.createElement('button');
    accept.type = 'button'; accept.className = 'ce-btn ce-primary'; accept.textContent = p.aiAccept; accept.disabled = true;
    const reject = document.createElement('button');
    reject.type = 'button'; reject.className = 'ce-btn'; reject.textContent = p.aiReject;
    bar.append(accept, reject);
    body.append(head, diff, bar);
    let result = '';
    try {
      const answer = await runProvider(this.provider as AiProvider, req, (t) => { diff.textContent = codeOf(t); });
      result = codeOf(answer);
    } catch (e) { diff.textContent = p.aiFailed + ' ' + String((e as Error).message ?? e); return; }
    if (req.signal.aborted) return;
    // The change, word by word: the old text with what goes struck through, the new one with what comes marked.
    const wd = wordDiff(original, result);
    diff.replaceChildren(marked(original, wd.a, 'del'), document.createElement('hr'), marked(result, wd.b, 'ins'));
    accept.disabled = result === original;
    accept.focus();
    accept.onclick = () => {
      // Still the same text there? (the user may have typed meanwhile)
      if (ed.doc !== version && ed.doc.slice(from, to) !== original) { ed.toast(p.aiStale, 'warn'); return; }
      ed.dispatch({ changes: [{ from, to, insert: result }], selection: { ranges: [{ anchor: from, head: from + result.length }] }, kind: 'ai' });
      ed.flash(from, from + result.length);
      this.panel?.close();
    };
    reject.onclick = () => this.panel?.close();
  }

  /** The chat beside the code. */
  chat() {
    if (!this.ready()) return false;
    const ed = this.ed, p = ed.phrases;
    const { body } = this.open();
    body.replaceChildren();
    const log = document.createElement('div');
    log.className = 'ce-ai-log';
    const input = document.createElement('textarea');
    input.rows = 3;
    input.placeholder = p.aiChatPlaceholder;
    const hint = document.createElement('div');
    hint.className = 'ce-ai-hint';
    hint.textContent = p.aiChatHint;
    body.append(log, input, hint);
    const draw = () => {
      log.replaceChildren(...this.messages.map((msg) => {
        const el = document.createElement('div');
        el.className = 'ce-ai-msg ce-ai-' + msg.role;
        if (msg.role === 'assistant') {
          setHtml(el, markdownToHtml(msg.content));
          // Code in an answer can go into the editor.
          for (const pre of el.querySelectorAll('pre')) {
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'ce-btn ce-ai-insert'; b.textContent = p.aiInsert;
            b.onclick = () => {
              const code = pre.textContent ?? '', r = ed.mainRange, f = Math.min(r.anchor, r.head), t = Math.max(r.anchor, r.head);
              ed.dispatch({ changes: [{ from: f, to: t, insert: code }], selection: { ranges: [{ anchor: f, head: f + code.length }] }, kind: 'ai' });
              ed.flash(f, f + code.length);
            };
            pre.after(b);
          }
        } else el.textContent = msg.content;
        return el;
      }));
      log.scrollTop = log.scrollHeight;
    };
    const send = async () => {
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      this.messages.push({ role: 'user', content: text });
      const answer: ChatMessage = { role: 'assistant', content: '…' };
      this.messages.push(answer);
      draw();
      const req = this.request('chat', text);
      req.messages = this.messages.slice(0, -1);
      try { await runProvider(this.provider as AiProvider, req, (t) => { answer.content = t; draw(); }); }
      catch (e) { answer.content = p.aiFailed + ' ' + String((e as Error).message ?? e); draw(); }
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
    draw();
    input.focus();
    return true;
  }
}

/** A text with some column ranges wrapped in a tag. */
function marked(text: string, ranges: [number, number][], tag: string): HTMLElement {
  const box = document.createElement('div');
  let at = 0;
  for (const [a, b] of ranges) {
    if (a > at) box.append(text.slice(at, a));
    const m = document.createElement(tag);
    m.textContent = text.slice(a, b);
    box.append(m);
    at = b;
  }
  box.append(text.slice(at));
  return box;
}

/**
 * Inline suggestions from the AI provider (for inlineSuggestProviders): the rest of the line or block.
 */
export function aiGhostProvider(provider: AiProvider): GhostProvider {
  return async (ctx) => {
    const ed = ctx.editor;
    const req: AiRequest = { task: 'complete', selection: '', before: ed.doc.slice(Math.max(0, ctx.pos - 4000), ctx.pos), after: ed.doc.slice(ctx.pos, ctx.pos + 1000),
      language: ed.lang.name, fileName: ed.workspace?.current?.name ?? '', signal: ctx.signal };
    const text = await runProvider(provider, req, () => {});
    return ctx.signal.aborted ? null : text;
  };
}

export const AI_CSS = `
.ce-ai-ask{position:absolute;z-index:32;display:flex;align-items:center;gap:6px;width:min(460px,calc(100% - 24px));padding:5px 8px;border-radius:10px;background:var(--ce-panel-bg,#fff);
 border:1px solid #7c3aed;box-shadow:0 8px 24px rgba(124,58,237,.25);color:#7c3aed;font:13px system-ui,sans-serif}
.ce-ai-ask input{flex:1;border:0;outline:none;background:transparent;color:var(--ce-fg,#222);font:inherit}
.ce-ai-q{font-weight:600;color:#7c3aed;margin-bottom:6px}
.ce-ai-diff{white-space:pre-wrap;font:12px/1.5 var(--ce-font,monospace);background:rgba(127,127,127,.08);border-radius:6px;padding:8px;max-height:50vh;overflow:auto}
.ce-ai-diff ins{background:rgba(46,160,67,.22);text-decoration:none}
.ce-ai-diff del{background:rgba(229,72,77,.2)}
.ce-ai-diff hr{border:0;border-top:1px dashed rgba(127,127,127,.4);margin:6px 0}
.ce-ai-bar{display:flex;gap:6px;margin-top:8px}
.ce-ai-answer{font-size:13px}
.ce-ai-answer pre,.ce-ai-msg pre{white-space:pre-wrap;font:12px/1.45 var(--ce-font,monospace);background:rgba(127,127,127,.1);padding:6px 8px;border-radius:6px}
.ce-ai-log{display:flex;flex-direction:column;gap:8px;max-height:calc(100% - 110px);overflow:auto;margin-bottom:8px}
.ce-ai-msg{padding:6px 9px;border-radius:10px;font-size:13px;line-height:1.45}
.ce-ai-msg p{margin:0 0 6px}
.ce-ai-user{align-self:flex-end;background:#7c3aed;color:#fff;max-width:85%;white-space:pre-wrap}
.ce-ai-assistant{background:rgba(127,127,127,.1)}
.ce-ai-insert{margin:2px 0 6px}
.ce-ai-hint{font-size:11px;opacity:.6;margin-top:4px}
`;
