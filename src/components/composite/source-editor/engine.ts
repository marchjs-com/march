// SourceEditor's lazily loaded part: the engine, and the bridge from SourceEditor's language callbacks (the ones
// CodeEditor has: complete, describe, signature, hover, definition, rename, format, fixes, references, inlays, marks)
// to the engine. Suggestions become a completion source of the engine; everything else is answered by a small
// language server that lives in the page (an in-memory JSON-RPC transport), so the engine's own language-server UI
// (signature help, hover cards, go to definition, rename box, quick fixes, references, inlay hints, problems) draws it.
import { Editor } from "#code-engine/editor";
import { clamp } from "../../../core/util.ts";
import { connectLsp } from "#code-engine/lsp/client";
import { defaultKeymap } from "#code-engine/input/keymap";
import { bindingOf, commandLabel } from "#code-engine/commands";
import type { Transport } from "#code-engine/lsp/jsonrpc";
import type { CompletionItem, CompletionSource } from "#code-engine/features/complete/sources";
import type { GhostProvider } from "#code-engine/features/ghost";
import type { CodeCommand, CodeCompletion, CodeCompleteContext, CodeDoc, CodeEdit, CodeFix, CodeLineMark, CodeMark, CodeRange, CodeRename, CodeSignature, CodeSuggestion } from "./types.ts";

export { Editor };

type Maybe<T> = T | null | undefined | Promise<T | null | undefined>;

/** The language callbacks SourceEditor passes on (each read when it is needed, so they stay live). */
export interface LanguageHooks {
  complete: () => ((ctx: CodeCompleteContext) => Maybe<CodeCompletion>) | undefined;
  describe: () => ((item: CodeSuggestion, ctx: { value: string; at: number }) => Maybe<CodeDoc>) | undefined;
  signature: () => ((ctx: { value: string; caret: number }) => Maybe<CodeSignature>) | undefined;
  hover: () => ((ctx: { value: string; at: number }) => Maybe<CodeDoc>) | undefined;
  definition: () => ((ctx: { value: string; at: number }) => Maybe<CodeRange>) | undefined;
  rename: () => ((ctx: { value: string; at: number }) => Maybe<CodeRename>) | undefined;
  format: () => ((value: string) => Maybe<readonly CodeEdit[]>) | undefined;
  fixes: () => ((ctx: { value: string; from: number; to: number }) => Maybe<readonly CodeFix[]>) | undefined;
  references: () => ((ctx: { value: string; at: number }) => Maybe<readonly { from: number; to: number; write?: boolean }[]>) | undefined;
  inlays: () => readonly { at: number; text: string }[] | undefined;
  /** The `source` chip chosen ("all" or none: every row). */
  source: () => string | undefined;
  /** Rows picked with `again` ask for suggestions again; rows with a `head` write it at the top. */
  suggest: () => "list" | "ghost";
}

/** A CodeDoc as Markdown (the engine's hover cards and the suggestion list's side text). */
export function docText(d: CodeDoc | null | undefined): string {
  if (!d) return "";
  const parts: string[] = [];
  if (d.signature) parts.push("```ts\n" + d.signature + "\n```");
  else if (d.kind) parts.push(`*${d.kind}*`);
  if (d.doc) parts.push(d.doc);
  if (d.list?.length) parts.push(d.list.map((x) => `- \`${x.label}\`${x.doc ? ` ${x.doc}` : ""}`).join("\n"));
  return parts.join("\n\n");
}

/** Offset ↔ LSP position (UTF-16, as the engine counts). */
function lines(text: string): number[] {
  const starts = [0];
  for (let i = text.indexOf("\n"); i >= 0; i = text.indexOf("\n", i + 1)) starts.push(i + 1);
  return starts;
}
type Pos = { line: number; character: number };
const toPos = (starts: number[], at: number): Pos => {
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (starts[m]! <= at) lo = m; else hi = m - 1; }
  return { line: lo, character: at - starts[lo]! };
};
const toOffset = (starts: number[], p: Pos): number => (starts[p.line] ?? starts[starts.length - 1]!) + p.character;

/** Snippet text: `$`, `}` and `\` written as themselves. */
const esc = (s: string): string => s.replace(/[\\$}]/g, "\\$&");

/**
 * Wires the callbacks into a running editor: a completion source (and a ghost provider for suggest="ghost") and the
 * in-page language server. Returns `marks(list)` (problems and flashes), `refresh()` (inlays changed) and `dispose()`.
 */
export function bridge(ed: Editor, hooks: LanguageHooks): { marks: (list: readonly CodeMark[], flash: boolean) => void; refresh: () => void; dispose: () => void } {
  const offs: (() => void)[] = [];
  // ---- suggestions: CodeEditor's complete(ctx) as an engine completion source
  /** The rows of the last answer, by the text they insert (a pick is found again by it: `again`, `head`). */
  let picked = new Map<string, CodeSuggestion>();
  const ask = async (pos: number, explicit: boolean, typed: string): Promise<{ res: CodeCompletion; value: string } | null> => {
    const fn = hooks.complete();
    if (!fn) return null;
    const value = ed.getValue();
    const res = await fn({ value, caret: pos, before: value.slice(0, pos), forced: explicit, typed });
    return res ? { res, value } : null;
  };
  const rows = (res: CodeCompletion): CodeSuggestion[] => {
    const chip = hooks.source();
    return res.items.filter((x) => res.all || !chip || chip === "all" || !x.source || x.source === chip);
  };
  const source: CompletionSource = {
    id: "march-complete",
    triggerCharacters: [".", "<", " ", "\"", "'", "=", "{", ":", "/", "@"],
    inStrings: true,
    complete: async (ctx) => {
      const got = await ask(ctx.pos, ctx.explicit, ctx.triggerCharacter ?? "");
      if (!got || ctx.signal.aborted) return [];
      const { res, value } = got;
      const start = ctx.pos - ctx.prefix.length, from = res.from;
      const list = rows(res);
      // the definitions of the first rows (the list shows a row's text beside it; there is no "ask when picked out")
      const describe = hooks.describe();
      const docs = describe ? await Promise.all(list.slice(0, 40).map((x) => (x.doc ? x.doc : Promise.race([Promise.resolve(describe(x, { value, at: ctx.pos })), new Promise<null>((r) => setTimeout(() => r(null), 300))]).catch(() => null)))) : [];
      picked = new Map();
      return list.map((x, i): CompletionItem => {
        let text = x.insert ?? x.label;
        // the engine replaces the word before the caret: the row's own range [from, caret) is made to fit it
        if (from < start) { const typedPart = value.slice(from, start); text = text.startsWith(typedPart) ? text.slice(typedPart.length) : text; }
        else if (from > start) text = value.slice(start, from) + text;
        const back = clamp(x.back ?? 0, 0, text.length);
        picked.set(text, x);
        const doc = docText(x.doc ?? (docs[i] as CodeDoc | null | undefined));
        return {
          label: x.label, kind: "text", ...(x.hint ?? x.group ? { detail: x.hint ?? x.group } : {}), ...(doc ? { doc } : {}),
          ...(back ? { snippet: esc(text.slice(0, text.length - back)) + "$0" + esc(text.slice(text.length - back)) } : { insert: text }),
          boost: 1 + (x.priority ?? 0) / 10 - i / 10000,
        };
      });
    },
  };
  ed.options.completionSources = [...ed.options.completionSources, source];
  offs.push(() => { ed.options.completionSources = ed.options.completionSources.filter((s) => s !== source); });
  // a pick: its import line at the top, and more suggestions right after it when it asks for them
  offs.push(ed.on<{ kind?: string; changes?: { insert?: string }[] }>("change", (c) => {
    if (c.kind !== "complete" && c.kind !== "snippet") return;
    const inserted = c.changes?.[0]?.insert ?? "";
    const row = picked.get(inserted);
    if (!row) return;
    queueMicrotask(() => {
      if (row.head && !ed.getValue().includes(row.head)) {
        // the import line at the top; the carets keep their place in the text below it
        const head = row.head.endsWith("\n") ? row.head : row.head + "\n", n = head.length, sel = ed.getSelection();
        ed.dispatch({ changes: [{ from: 0, to: 0, insert: head }], selection: { ranges: sel.ranges.map((r) => ({ anchor: r.anchor + n, head: r.head + n })), main: sel.main }, kind: "api", scroll: false });
      }
      if (row.again) ed.execCommand("triggerCompletion");
    });
  }));
  // suggest="ghost": the likeliest row written faintly after the caret (Tab takes it)
  const ghost: GhostProvider = async (g) => {
    if (hooks.suggest() !== "ghost") return null;
    const got = await ask(g.pos, false, "");
    if (!got) return null;
    const word = /[\p{L}\p{N}_$]*$/u.exec(g.before)?.[0] ?? "";
    if (!word) return null;
    const best = rows(got.res).find((x) => (x.insert ?? x.label).startsWith(word)) ?? rows(got.res).find((x) => (x.insert ?? x.label).toLowerCase().startsWith(word.toLowerCase()));
    const text = best ? (best.insert ?? best.label) : "";
    return text.length > word.length ? text.slice(word.length) : null;
  };
  ed.options.inlineSuggestProviders = [...ed.options.inlineSuggestProviders, ghost];
  offs.push(() => { ed.options.inlineSuggestProviders = ed.options.inlineSuggestProviders.filter((p) => p !== ghost); });

  // ---- the in-page language server
  let text = ed.getValue(), starts = lines(text);
  const uri = "inmemory://source-editor/" + Math.random().toString(36).slice(2) + ".tsx";
  let toClient: ((msg: unknown) => void) | null = null;
  const send = (msg: unknown): void => { queueMicrotask(() => toClient?.(msg)); };
  const range = (from: number, to: number) => ({ start: toPos(starts, from), end: toPos(starts, Math.max(from, to)) });
  const edits = (list: readonly CodeEdit[]) => list.map((e) => ({ range: range(e.from, e.to), newText: e.text }));
  const caps = () => {
    const c: Record<string, unknown> = { textDocumentSync: 1 };
    if (hooks.signature()) c["signatureHelpProvider"] = { triggerCharacters: ["(", ","], retriggerCharacters: [","] };
    if (hooks.hover()) c["hoverProvider"] = true;
    if (hooks.definition()) c["definitionProvider"] = true;
    if (hooks.rename()) c["renameProvider"] = { prepareProvider: true };
    if (hooks.format()) c["documentFormattingProvider"] = true;
    if (hooks.fixes()) c["codeActionProvider"] = true;
    if (hooks.references()) c["referencesProvider"] = true;
    if (hooks.inlays()) c["inlayHintProvider"] = true;
    return c;
  };
  type P = { textDocument?: { text?: string }; contentChanges?: { text: string }[]; position?: Pos; range?: { start: Pos; end: Pos }; newName?: string };
  const handle = async (method: string, p: P): Promise<unknown> => {
    const at = p.position ? toOffset(starts, p.position) : 0;
    switch (method) {
      case "initialize": return { capabilities: caps() };
      case "shutdown": return null;
      case "textDocument/hover": {
        const d = await hooks.hover()?.({ value: text, at });
        const md = docText(d);
        return md ? { contents: { kind: "markdown", value: md } } : null;
      }
      case "textDocument/signatureHelp": {
        const s = await hooks.signature()?.({ value: text, caret: at });
        if (!s || !s.items.length) return null;
        return {
          activeSignature: s.active, activeParameter: s.arg,
          signatures: s.items.map((it) => {
            let label = it.prefix;
            const parameters = it.params.map((x, i) => {
              if (i) label += it.separator;
              const a = label.length; label += x.label;
              return { label: [a, label.length] as [number, number], ...(x.doc ? { documentation: x.doc } : {}) };
            });
            label += it.suffix;
            return { label, parameters, ...(it.doc ? { documentation: it.doc } : {}) };
          }),
        };
      }
      case "textDocument/definition": {
        const r = await hooks.definition()?.({ value: text, at });
        return r ? { uri, range: range(r.from, r.to) } : null;
      }
      case "textDocument/prepareRename": {
        const r = await hooks.rename()?.({ value: text, at });
        if (!r || "error" in r) throw new Error(r && "error" in r ? r.error : "");
        return { range: range(r.from, r.to), placeholder: text.slice(r.from, r.to) };
      }
      case "textDocument/rename": {
        const r = await hooks.rename()?.({ value: text, at });
        if (!r || "error" in r) return null;
        return { changes: { [uri]: r.locations.map((l) => ({ range: range(l.from, l.to), newText: p.newName ?? "" })) } };
      }
      case "textDocument/formatting": {
        const list = await hooks.format()?.(text);
        return list ? edits(list) : null;
      }
      case "textDocument/codeAction": {
        const r = p.range ?? { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } };
        const list = await hooks.fixes()?.({ value: text, from: toOffset(starts, r.start), to: toOffset(starts, r.end) });
        return (list ?? []).map((f) => ({ title: f.title, kind: "quickfix", edit: { changes: { [uri]: edits(f.edits) } } }));
      }
      case "textDocument/references": {
        const list = await hooks.references()?.({ value: text, at });
        return (list ?? []).map((l) => ({ uri, range: range(l.from, l.to) }));
      }
      case "textDocument/inlayHint": {
        const list = hooks.inlays() ?? [];
        return list.map((x) => ({ position: toPos(starts, x.at), label: x.text, paddingLeft: true }));
      }
      default: return null;
    }
  };
  /** Requests the client is still waiting for (answered with nothing when the editor goes, see dispose). */
  const open = new Set<number | string>();
  const transport: Transport = {
    send: (raw) => {
      const msg = raw as { id?: number | string; method?: string; params?: P };
      if (!msg.method) return;
      const p = msg.params ?? {};
      if (msg.method === "textDocument/didOpen") { text = p.textDocument?.text ?? text; starts = lines(text); diagnostics(); return; }
      if (msg.method === "textDocument/didChange") { const c = p.contentChanges ?? []; text = c[c.length - 1]?.text ?? text; starts = lines(text); return; }
      if (msg.id === undefined) return;
      const id = msg.id;
      open.add(id);
      handle(msg.method, p).then(
        (result) => { if (open.delete(id)) send({ jsonrpc: "2.0", id, result: result ?? null }); },
        (e: unknown) => { if (open.delete(id)) send({ jsonrpc: "2.0", id, error: { code: -32803, message: String((e as Error)?.message ?? e) } }); },
      );
    },
    onMessage: (cb) => { toClient = cb; },
    close: () => { toClient = null; },
  };
  // problems: the error and warning marks, published as the server's diagnostics
  let problems: readonly CodeMark[] = [];
  const diagnostics = (): void => send({ jsonrpc: "2.0", method: "textDocument/publishDiagnostics", params: {
    uri, diagnostics: problems.map((m) => ({ range: range(m.from, m.to), severity: m.kind === "warning" ? 2 : 1, message: m.title ?? "" })),
  } });
  const client = connectLsp(ed, { transport, uri, languageId: "typescript", name: "march" });
  offs.push(() => {
    // the client rejects the requests it still waits for when it closes, and their callers do not catch that: answer
    // them (with nothing) first, at once, so that closing leaves no unhandled rejection behind
    for (const id of [...open]) { open.delete(id); toClient?.({ jsonrpc: "2.0", id, result: null }); }
    void client.dispose();
  });
  return {
    marks(list, flash) {
      problems = list.filter((m) => m.kind === "error" || m.kind === "warning");
      diagnostics();
      if (flash) for (const m of list) if (!m.kind || m.kind === "flash") ed.flash(m.from, Math.max(m.from + 1, m.to));
    },
    refresh() { client.features?.loadInlays(); },
    dispose() { offs.forEach((f) => f()); },
  };
}

// ---- keys -----------------------------------------------------------------------------------------------------------
/** CodeEditor's key names → the engine's commands they stand for. */
const COMMANDS: Record<CodeCommand, readonly string[]> = {
  indent: ["indentOrTab", "indentMore"], outdent: ["outdent", "indentLess"], newline: ["newline", "insertLineBelow", "insertLineAbove"],
  comment: ["toggleComment", "toggleBlockComment"], moveUp: ["moveLineUp"], moveDown: ["moveLineDown"], copyUp: ["copyLineUp"], copyDown: ["copyLineDown"],
  deleteLine: ["deleteLine"], suggest: ["triggerCompletion"], save: ["save"], release: ["toggleTabFocus"],
  find: ["find", "findNext", "findPrev"], replace: ["replace"], goToLine: ["gotoLine"], definition: ["goToDefinition", "peekDefinition"],
  rename: ["rename"], format: ["formatDocument", "formatSelection"], zoom: ["zoomIn", "zoomOut", "zoomReset"], undo: ["undo", "redo"],
};

/** The engine keymap for `keys` (false: none of the editing keys) and `multiline={false}` (no Enter). */
export function keymapFor(keys: false | Partial<Record<CodeCommand, boolean>> | undefined, multiline: boolean, pass: readonly string[] = []): Record<string, string | null> {
  const off = new Set<string>();
  for (const [name, cmds] of Object.entries(COMMANDS) as [CodeCommand, readonly string[]][]) if (keys === false || keys?.[name] === false) cmds.forEach((c) => off.add(c));
  if (!multiline) COMMANDS.newline.forEach((c) => off.add(c));
  const map: Record<string, string | null> = {};
  // keys the page keeps (a command palette's Ctrl+K): their bindings and every chord they start are left out
  const kept = (k: string): boolean => pass.some((p) => k === p || k.startsWith(p + " "));
  for (const [k, c] of Object.entries(defaultKeymap)) if (off.has(c) || kept(k)) map[k] = null;
  return map;
}

/** The rows of the shortcuts menu: the editor's commands that have a key now, with the engine's names for them. */
const MENU = ["indentOrTab", "outdent", "newline", "toggleComment", "moveLineUp", "moveLineDown", "copyLineUp", "copyLineDown", "deleteLine",
  "triggerCompletion", "signatureHelp", "find", "replace", "findNext", "gotoLine", "goToDefinition", "findReferences", "rename", "codeActions",
  "formatDocument", "fold", "unfold", "selectNextOccurrence", "addCursorBelow", "toggleBreakpoint", "zoomIn", "zoomOut", "save", "undo", "redo",
  "commandPalette", "toggleTabFocus"];
export function shortcutRows(ed: Editor): { keys: string; label: string }[] {
  return MENU.map((c) => ({ keys: bindingOf(ed, c), label: commandLabel(ed, c) })).filter((r) => r.keys);
}

// ---- the gutter: breakpoints and the paused line, owned by the app ---------------------------------------------------
/** Lines (1-based) with their kind: breakpoint (default), conditional, log; "off" and other kinds are not drawn by the engine. */
export function setLineMarks(ed: Editor, list: readonly CodeLineMark[]): void {
  const doc = ed.doc;
  ed.markers.breakpoints.set(list.filter((m) => m.line >= 1 && m.line <= doc.lineCount && (m.kind ?? "breakpoint") !== "off").map((m) => {
    const kind = m.kind ?? "breakpoint";
    const value = kind === "conditional" ? { condition: m.title ?? "?" } : kind === "log" ? { log: m.title ?? "" } : {};
    return { pos: doc.lineStart(m.line - 1), assoc: 1, value };
  }));
  ed.layout.lineCache.clear();
  ed.render();
}
