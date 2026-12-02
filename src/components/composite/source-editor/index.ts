// SourceEditor (march/ui): the full code editor engine (src/vendor/code-engine, synced from its upstream by
// tools/code-engine/sync.mjs) as a March component. Folder: src/components/composite/source-editor/.
//   <SourceEditor bind:value={$code} language="typescript" height="24rem" options={{ minimap: false }} />
// The engine (≈650 KB minified) is its own chunk: it loads when the editor first comes into view, a Skeleton holds the
// place until then. Its colours come from the March theme (source-editor.css maps --m-* to the engine's --ce-*), it
// follows reduced motion, the page's language and `readonly` / `disabled`; every engine option is a live prop.
// CodeEditor's props work here too: the language callbacks (complete, describe, signature, hover, definition, rename,
// format, fixes, references, inlays) reach the engine through engine.ts (a completion source and an in-page language
// server); marks, goTo, keys, multiline, the foot line (message, status, copy, shortcuts, source chips) and the
// debugger's gutter (lineMarks, activeLine, onGutter) are wired here.
// Built from EditorFrame (border, focus ring, foot bar) and Skeleton (while the engine loads); the foot line (foot.ts,
// loaded only when there is one) from StatusDot, Button, Chip, Dropdown + Kbd (the shortcuts menu) and CopyButton.
import "./source-editor.css";
import type { Editor, EditorOptions } from "#code-engine/editor";
import { effect, onCleanup, signal, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import type { Handler } from "../../../core/util.ts";
import type { FootProps } from "./foot.ts";
import { cx, val, type ClassProp, type MaybeFn } from "../../../ui/util.ts";
import { model, type ControlProps } from "../../../forms/util.ts";
import { whenVisible, observeSize } from "../../../ui/observe.ts";
import { still } from "../../../motion/engine/parts.ts";
import { EditorFrame } from "../editor-frame/index.ts";
import { Skeleton } from "../../feedback/skeleton/index.ts";
import { lazy } from "../../../dom/lazy.ts";
import { clamp } from "../../../core/util.ts";
import type {
  CodeActiveLine, CodeCommand, CodeCompleteContext, CodeCompletion, CodeDoc, CodeEdit, CodeFix, CodeLineMark, CodeMark, CodeRange,
  CodeRename, CodeShortcut, CodeSignature, CodeSource, CodeSuggestion,
} from "./types.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { Editor as SourceEditorEngine, EditorOptions as SourceEditorOptions };
// the suggestion helper for JSX and the shapes of the editor's data
export { jsxCompleter, type JsxProp } from "./jsx.ts";
export type {
  CodeActiveLine, CodeCommand, CodeCompleteContext, CodeCompletion, CodeDoc, CodeEdit, CodeFix, CodeLineMark, CodeMark, CodeParam, CodeRange,
  CodeRename, CodeShortcut, CodeSignature, CodeSource, CodeSuggestion,
} from "./types.ts";

/** Options of the engine that SourceEditor sets from its own props (value, language, readOnly). */
type OwnOptions = "value" | "language" | "readOnly";
type Maybe<T> = T | null | undefined | Promise<T | null | undefined>;

export interface SourceEditorProps extends ControlProps<string> {
  /** Language of the text: javascript, typescript, json, css, html, markdown, python… (default "javascript"). @tr Metnin dili: javascript, typescript, json, css, html, markdown, python… (varsayılan "javascript"). */
  language?: MaybeFn<string | undefined>;
  /** The same as `language` (the name CodeEditor and form widgets use); `language` wins. @tr `language` ile aynı (CodeEditor'ın ve form bileşenlerinin kullandığı ad); `language` önceliklidir. */
  lang?: MaybeFn<string | undefined>;
  /** Height of the editor, a CSS length (default "20rem"; one line with `multiline={false}`). @tr Düzenleyicinin yüksekliği, bir CSS uzunluğu (varsayılan "20rem"; `multiline={false}` ile tek satır). */
  height?: MaybeFn<string | undefined>;
  /** Every other engine option, live: changing one changes the running editor (wrap, lineNumbers, minimap, keymapMode, folding, completion…). @tr Motorun diğer bütün seçenekleri, canlı: biri değişince çalışan düzenleyici değişir (wrap, lineNumbers, minimap, keymapMode, folding, completion…). */
  options?: MaybeFn<Partial<Omit<EditorOptions, OwnOptions>> | undefined>;
  /** Own colours over the theme's, as engine variables ({ "--ce-keyword": "#c026d3" }); the rest follows the March theme. @tr Temanınkilerin üstüne kendi renklerin, motor değişkenleri olarak ({ "--ce-keyword": "#c026d3" }); gerisi March temasını izler. */
  theme?: MaybeFn<Record<string, string> | null | undefined>;
  /** Animations of the engine: "full", "subtle" or "none"/false (default "full"; reduced motion always means none). @tr Motorun animasyonları: "full", "subtle" ya da "none"/false (varsayılan "full"; azaltılmış hareket her zaman none demektir). */
  motion?: MaybeFn<"full" | "subtle" | "none" | false | undefined>;
  /** Accessible name of the text area (default "Code editor", translated). @tr Metin alanının erişilebilir adı (varsayılan "Code editor", çevrilir). */
  label?: MaybeFn<string | undefined>;
  /** Called with the text on Ctrl+S (⌘S); with `options.autosave` (ms) also after that pause in typing. @tr Ctrl+S (⌘S) ile metinle çağrılır; `options.autosave` (ms) verilirse yazmaya o kadar ara verilince de. */
  onSave?: ((value: string) => void) | undefined;
  /** Called once with the running engine: its whole API (commands, folds, diagnostics, LSP, open(source)…). @tr Çalışan motorla bir kez çağrılır: tüm API'si (komutlar, katlamalar, tanılar, LSP, open(source)…). */
  onReady?: ((editor: Editor) => void) | undefined;
  /** Loads the engine at once instead of when the editor first comes into view (default false). @tr Motoru düzenleyici ilk kez görünür olduğunda değil hemen yükler (varsayılan false). */
  eager?: boolean | undefined;

  // ---- language callbacks (the same as CodeEditor's)
  /** Suggestions for the caret's place, as CodeEditor's `complete` (`{ from, to?, items }`; rows with `insert`, `back`, `again`, `head`, `priority`, `source`, `doc`): they join the engine's list. @tr İmlecin yeri için öneriler, CodeEditor'ın `complete`'i gibi (`{ from, to?, items }`; `insert`, `back`, `again`, `head`, `priority`, `source`, `doc` alanlı satırlar): motorun listesine katılır. */
  complete?: ((ctx: CodeCompleteContext) => Maybe<CodeCompletion>) | undefined;
  /** The definition of a suggestion row (kind, signature, documentation), shown beside the list (asked for the first rows of each answer). @tr Bir öneri satırının tanımı (türü, imzası, belgesi), listenin yanında gösterilir (her yanıtın ilk satırları için sorulur). */
  describe?: ((item: CodeSuggestion, ctx: { value: string; at: number }) => Maybe<CodeDoc>) | undefined;
  /** Inside a call's parentheses: its signature, the parameter being written lit (asked on "(" and ","). @tr Bir çağrının parantezleri içinde: imzası, yazılan parametre vurgulu ("(" ve "," ile sorulur). */
  signature?: ((ctx: { value: string; caret: number }) => Maybe<CodeSignature>) | undefined;
  /** The card over a word under the pointer (its kind, signature, documentation). @tr İmlecin altındaki kelimenin üstünde açılan kart (türü, imzası, belgesi). */
  hover?: ((ctx: { value: string; at: number }) => Maybe<CodeDoc>) | undefined;
  /** Where the name at a place is defined (F12, Ctrl+click). @tr Bir yerdeki adın tanımlandığı yer (F12, Ctrl+tık). */
  definition?: ((ctx: { value: string; at: number }) => Maybe<CodeRange>) | undefined;
  /** The name's range and every place it is written (F2: rename), or why it cannot be renamed. @tr Adın aralığı ve yazıldığı her yer (F2: yeniden adlandır) ya da neden adlandırılamayacağı. */
  rename?: ((ctx: { value: string; at: number }) => Maybe<CodeRename>) | undefined;
  /** The edits that format the text (Shift+Alt+F, the Format button). @tr Metni biçimlendiren düzenlemeler (Shift+Alt+F, Biçimlendir düğmesi). */
  format?: ((value: string) => Maybe<readonly CodeEdit[]>) | undefined;
  /** Quick fixes for a range (Ctrl+.). @tr Bir aralık için hızlı düzeltmeler (Ctrl+.). */
  fixes?: ((ctx: { value: string; from: number; to: number }) => Maybe<readonly CodeFix[]>) | undefined;
  /** Every place the name at a place is used (Shift+F12). @tr Bir yerdeki adın kullanıldığı her yer (Shift+F12). */
  references?: ((ctx: { value: string; at: number }) => Maybe<readonly { from: number; to: number; write?: boolean }[]>) | undefined;
  /** Small notes written inside the text (types after names), reactive. @tr Metnin içine yazılan küçük notlar (adlardan sonra türler), reaktif. */
  inlays?: MaybeFn<readonly { at: number; text: string }[] | undefined>;
  /** How suggestions come while typing: "list" (default) or "ghost" (the likeliest row written faintly after the caret; Tab takes it; the list opens on `listOn` characters and Ctrl+Space). @tr Yazarken önerilerin gelişi: "list" (varsayılan) ya da "ghost" (en olası satır imleçten sonra soluk yazılır; Tab alır; liste `listOn` karakterleriyle ve Ctrl+Space ile açılır). */
  suggest?: "list" | "ghost" | undefined;
  /** With suggest="ghost": characters that still open the list (default "."). @tr suggest="ghost" iken listeyi yine açan karakterler (varsayılan "."). */
  listOn?: string | undefined;

  // ---- marks, caret, keys
  /** Marked ranges (reactive): "flash" lights up once, "error" and "warning" are underlined problems with their `title`. @tr İşaretli aralıklar (reaktif): "flash" bir kez parlar, "error" ve "warning" `title`'lı altı çizili sorunlardır. */
  marks?: MaybeFn<readonly CodeMark[] | undefined>;
  /** How a "flash" mark shows: "glow" (default) or "none" / false. @tr "flash" işaretinin görünüşü: "glow" (varsayılan) ya da "none" / false. */
  flash?: "glow" | "none" | false | undefined;
  /** Put the caret (or a selection) there, focused and in view: a new object each time. @tr İmleci (ya da seçimi) oraya koy, odaklı ve görünür: her seferinde yeni bir nesne. */
  goTo?: MaybeFn<{ from: number; to?: number | undefined } | null | undefined>;
  /** The editor's keys: `false` turns them off (Tab moves the focus); `{ comment: false, … }` single ones (CodeEditor's names). @tr Düzenleyici tuşları: `false` kapatır (Tab odağı taşır); `{ comment: false, … }` tek tek kapatır (CodeEditor'ın adları). */
  keys?: false | Partial<Record<CodeCommand, boolean>> | undefined;
  /** Keys the page keeps, in the engine's names ("Mod-k" for Ctrl/⌘+K): the editor leaves them, and every chord they start, to the page (a command palette, the app's shortcuts). @tr Sayfanın kendine aldığı tuşlar, motorun adlarıyla (Ctrl/⌘+K için "Mod-k"): düzenleyici onları ve başlattıkları her akoru sayfaya bırakır (komut paleti, uygulamanın kısayolları). */
  passKeys?: readonly string[] | undefined;
  /** Enter writes a new line (default true); false: one line of code (no Enter, pasted lines joined, no gutter). @tr Enter yeni satır yazar (varsayılan true); false: tek satır kod (Enter yok, yapıştırılan satırlar birleşir, oluk yok). */
  multiline?: boolean | undefined;
  /** Called with the text size after Ctrl + = / - / 0 (to keep it). @tr Ctrl + = / - / 0 sonrası yazı boyutuyla çağrılır (saklamak için). */
  onFontSizeChange?: Handler<[px: number | undefined]> | undefined;

  // ---- the foot line
  /** The foot line: what the owner says about the code (a text or a node; reactive). Not given or `false`: no foot bar (the engine's own status bar stays). @tr Alt satır: sahibinin kod hakkında söylediği (metin ya da düğüm; reaktif). Verilmezse ya da `false`: alt çubuk yok (motorun kendi durum çubuğu kalır). */
  message?: MaybeFn<unknown>;
  /** The dot before the message: "ok" (default) or "error"; `false`: no dot. @tr Mesajdan önceki nokta: "ok" (varsayılan) ya da "error"; `false`: nokta yok. */
  status?: MaybeFn<"ok" | "error" | false | undefined>;
  /** Pressing the message (it becomes a button): e.g. open the list of problems. @tr Mesaja basınca (mesaj düğme olur): ör. sorunlar listesini aç. */
  onMessage?: Handler<[]> | undefined;
  /** Your own node at the end of the foot line. @tr Alt satırın sonunda kendi düğümün. */
  hint?: unknown;
  /** The copy button in the foot line (default true). @tr Alt satırdaki kopyala düğmesi (varsayılan true). */
  copy?: boolean | undefined;
  /** Text of the copy button (default "Copy", translated). @tr Kopyala düğmesinin metni (varsayılan "Copy", çevrilir). */
  copyLabel?: MaybeFn<string> | undefined;
  /** The shortcuts button in the foot line: a menu of the editor's keys (default true). @tr Alt satırdaki kısayollar düğmesi: düzenleyicinin tuşlarının menüsü (varsayılan true). */
  shortcuts?: boolean | undefined;
  /** More rows for the shortcuts menu (the app's keys), under the editor's. @tr Kısayollar menüsüne ek satırlar (uygulamanın tuşları), düzenleyicininkilerin altında. */
  moreShortcuts?: MaybeFn<readonly CodeShortcut[] | undefined>;
  /** Name of the shortcuts button and its menu (default "Keyboard shortcuts", translated). @tr Kısayollar düğmesinin ve menüsünün adı (varsayılan "Keyboard shortcuts", çevrilir). */
  shortcutsLabel?: MaybeFn<string> | undefined;
  /** The Format button in the foot line, shown when `format` is given (default true). @tr Alt satırdaki Biçimlendir düğmesi, `format` verildiğinde görünür (varsayılan true). */
  formatButton?: boolean | undefined;
  /** Text of the Format button (default "Format", translated). @tr Biçimlendir düğmesinin metni (varsayılan "Format", çevrilir). */
  formatLabel?: MaybeFn<string> | undefined;
  /** Chips in the foot line that filter suggestion rows by their `source` ("all": every row). @tr Alt satırda öneri satırlarını `source` değerine göre süzen çipler ("all": her satır). */
  sources?: readonly CodeSource[] | undefined;
  /** The chosen chip (default: the first). @tr Seçili çip (varsayılan: ilki). */
  source?: MaybeFn<string | undefined>;
  /** Called with the chip a person picked. @tr Seçilen çiple çağrılır. */
  onSourceChange?: Handler<[value: string]> | undefined;

  // ---- the debugger's gutter
  /** Marks in the gutter by line (1-based): "breakpoint" (default), "conditional" and "log" (their `title` is the condition / message). Given: the app owns them (a click or F9 calls `onGutter`). @tr Oluktaki işaretler, satıra göre (1'den başlar): "breakpoint" (varsayılan), "conditional" ve "log" (`title` koşul / iletidir). Verilirse sahibi uygulamadır (tık ya da F9 `onGutter`'ı çağırır). */
  lineMarks?: MaybeFn<readonly CodeLineMark[] | undefined>;
  /** The line a debugger stopped on (1-based, or `{ line }`), lit and scrolled into view. @tr Hata ayıklayıcının durduğu satır (1'den başlar ya da `{ line }`), vurgulu ve görünüme kaydırılmış. */
  activeLine?: MaybeFn<CodeActiveLine | number | null | undefined>;
  /** A press on the gutter at a line, or F9 at the caret's line (1-based). @tr Bir satırda oluğa basış ya da imlecin satırında F9 (1'den başlar). */
  onGutter?: Handler<[line: number, e: MouseEvent | KeyboardEvent]> | undefined;
  /** Extra classes on the frame. @tr Çerçeveye eklenen sınıflar. */
  class?: ClassProp;
}

type EngineModule = typeof import("./engine.ts");
/** Each SourceEditor's frame → its running engine (sourceEditorOf). */
const running = new WeakMap<Element, Editor>();
/**
 * The running engine of the SourceEditor an element is in (or is): its text, selection, caret, commands. Undefined
 * outside one, or before its engine has loaded. `sourceEditorOf(document.activeElement)?.getSelection()`
 */
export function sourceEditorOf(el: Element | null | undefined): Editor | undefined {
  const frame = el?.closest?.(".m-source-editor");
  return frame ? running.get(frame) : undefined;
}
/** The engine module: one lazily loaded chunk, shared by every SourceEditor on the page. */
let engine: Promise<EngineModule> | null = null;
/** Starts loading the engine (hover, idle, route prefetch); the editors that need it wait for the same promise. */
export function preloadSourceEditor(): Promise<unknown> { return (engine ??= import("./engine.ts")); }

/** The page's March tokens (--m-*) and their values: offered after `var(--` in CSS (the engine's themeTokens). */
function marchTokens(): Record<string, string> {
  const out: Record<string, string> = {};
  if (typeof getComputedStyle !== "function") return out;
  const cs = getComputedStyle(document.documentElement);
  for (let i = 0; i < cs.length; i++) {
    const name = cs.item(i);
    if (name.startsWith("--m-")) out[name] = cs.getPropertyValue(name).trim();
  }
  return out;
}

/** A one-line editor: no gutter, no wrap, none of the panels around the text. */
/** The foot line, a part of its own: most editors have none. */
const Foot = lazy<FootProps>(() => import("./foot.ts").then((m) => ({ default: m.SourceEditorFoot as (p: FootProps) => Element })));

const ONE_LINE: Partial<EditorOptions> = {
  lineNumbers: "off", wrap: false, folding: false, minimap: false, overviewRuler: false, statusBar: false, stickyScroll: false,
  highlightActiveLine: false, indentGuides: false, breadcrumbs: false, codeLens: false, rulers: [], breakpoints: false, bookmarks: false,
};

/**
 * A full code editor (the March code engine): syntax trees, folding, completion, value editors, find / replace,
 * minimap, multi-cursor, Vim / Emacs keys, a language server client and more, themed by the March theme.
 * `<SourceEditor bind:value={$code} language="typescript" />`
 */
export function SourceEditor(props: SourceEditorProps): Element {
  const [get, set] = model(props, "");
  const ready = signal(false);
  const failed = signal(false);
  let ed: Editor | null = null;
  let mod: EngineModule | null = null;
  let lang: ReturnType<EngineModule["bridge"]> | null = null;
  let frame: Element | null = null;
  /** Stops waiting for the host to get a width (start). */
  let waiting: (() => void) | null = null;
  /** The last option values given to the engine (to send only what changed). */
  const sent = new Map<string, unknown>();
  const label = (): string => val(props.label) ?? props["aria-label"] ?? props.ariaLabel ?? t`Code editor`;
  const multiline = props.multiline !== false;
  const chosen = signal<string | undefined>(untrack(() => val(props.source)) ?? props.sources?.[0]?.value);
  effect(() => { const s = val(props.source); if (s !== undefined) chosen.set(s); });

  const host = h("div", { class: "m-source-editor-host" }) as HTMLElement;
  const placeholder = (): unknown => (ready() ? null : failed()
    ? h("p", { class: "m-source-editor-cover m-source-editor-error", role: "alert" }, t`The code editor could not be loaded.`)
    : h("div", { class: "m-source-editor-cover" }, h(Skeleton, { lines: multiline ? 6 : 1, label: t`Loading the code editor` })));
  const body = h("div", { class: "m-source-editor-body" }, host, placeholder) as HTMLElement;

  const setOpt = (name: string, value: unknown): void => {
    if (!ed || Object.is(sent.get(name), value)) return;
    sent.set(name, value);
    (ed.setOption as (n: string, v: unknown) => void)(name, value);
  };
  const animations = (): "full" | "subtle" | "none" => {
    const m = val(props.motion);
    return still(m) ? "none" : m === "subtle" ? "subtle" : "full";
  };
  const readOnly = (): boolean => !!(val(props.readonly) || val(props.disabled));
  const ui = (): string => (locale().split("-")[0] === "tr" ? "tr" : "en");
  const ghost = props.suggest === "ghost";

  // the app owns the gutter's breakpoints when it gives lineMarks: what the engine changed by itself (a click, F9) is
  // reported through onGutter and drawn back from lineMarks
  let applied = new Set<number>();
  const drawMarks = (list: readonly CodeLineMark[]): void => {
    if (!ed || !mod) return;
    mod.setLineMarks(ed, list);
    applied = new Set(ed.getBreakpoints());
  };

  const start = (m: EngineModule): void => {
    if (ed || !host.isConnected) return;
    // a box with no width yet (a panel still opening, a tab not laid out): the engine would lay the text out for that
    // width, so it starts once the box has one
    if (host.clientWidth < 1 && typeof ResizeObserver === "function") {
      if (!waiting) waiting = observeSize(host, (size) => { if (size.width >= 1) { waiting?.(); waiting = null; start(m); } });
      return;
    }
    mod = m;
    const own = untrack(() => val(props.options)) ?? {};
    const opts = untrack(() => ({
      // onSave is Ctrl+S (as in CodeEditor): the engine's autosave only when options.autosave asks for it
      animations: animations(), autosave: 0,
      ...(multiline ? {} : ONE_LINE),
      ...(ghost ? { completeOnType: false } : {}),
      ...(props.keys !== undefined || !multiline || props.passKeys?.length ? { keymap: m.keymapFor(props.keys, multiline, props.passKeys) } : {}),
      ...own,
      value: get(), language: val(props.language) ?? val(props.lang) ?? "javascript", readOnly: readOnly(), locale: ui(), ariaLabel: label(),
    })) as Partial<EditorOptions>;
    if (opts.themeTokens == null) opts.themeTokens = marchTokens();
    for (const [k, v] of Object.entries(opts)) sent.set(k, v);
    const e = new m.Editor(host, opts);
    ed = e;
    if (props.keys === false) e.tabFocusMode = true;
    const theme = untrack(() => val(props.theme));
    if (theme) e.setTheme(theme);
    e.on("change", () => {
      let v = e.getValue();
      // one line: pasted or dropped lines are joined
      if (!multiline && /[\r\n]/.test(v)) { v = v.replace(/\r?\n/g, " "); const at = e.mainRange.head; e.setValue(v); e.setSelection([{ anchor: Math.min(at, v.length), head: Math.min(at, v.length) }], 0); }
      sent.set("value", v);
      if (v !== untrack(get)) set(v);
    });
    e.on("save", () => props.onSave?.(e.getValue()));
    e.on("focus", () => props.onFocus?.(new FocusEvent("focus")));
    e.on("blur", () => props.onBlur?.(new FocusEvent("blur")));
    e.on<number>("zoom", (px) => props.onFontSizeChange?.(px));
    e.on<number[]>("breakpoints", (lines) => {
      if (!props.onGutter && !props.lineMarks) return;
      const now = new Set(lines), diff = [...now].filter((l) => !applied.has(l)).concat([...applied].filter((l) => !now.has(l)));
      // one line toggled is a person's press; more lines moved together is an edit carrying them along
      if (diff.length === 1) props.onGutter?.(diff[0]! + 1, new MouseEvent("click"));
      if (props.lineMarks) queueMicrotask(() => drawMarks(untrack(() => val(props.lineMarks)) ?? []));
      else applied = now;
    });
    // the language callbacks: a completion source, a ghost provider and the in-page language server
    const hasLanguage = !!(props.complete || props.signature || props.hover || props.definition || props.rename || props.format || props.fixes || props.references || props.inlays || props.marks);
    if (hasLanguage) {
      lang = m.bridge(e, {
        complete: () => props.complete, describe: () => props.describe, signature: () => props.signature, hover: () => props.hover,
        definition: () => props.definition, rename: () => props.rename, format: () => props.format, fixes: () => props.fixes,
        references: () => props.references, inlays: () => untrack(() => val(props.inlays)), source: () => untrack(chosen),
        suggest: () => (ghost ? "ghost" : "list"),
      });
      if (ghost && props.listOn !== "") {
        // with ghost text the list still opens on the member characters
        const chars = (props.listOn ?? ".").split("");
        e.options.completionSources = [...e.options.completionSources, { id: "march-list-on", triggerCharacters: chars, complete: () => [] }];
      }
    }
    if (frame) running.set(frame, e);
    ready.set(true);
    props.onReady?.(e);
  };
  const load = (): void => {
    preloadSourceEditor().then((m) => start(m as EngineModule), () => failed.set(true));
  };
  if (props.eager) queueMicrotask(load);
  // without IntersectionObserver (a test DOM: no layout either) the engine loads only when asked for (eager)
  else if (typeof globalThis.IntersectionObserver === "function") onCleanup(whenVisible(body, (visible) => { if (visible) load(); }));

  // live props → the running engine (each only when its value changed)
  effect(() => { const v = get(); if (ready() && ed && v !== ed.getValue()) { sent.set("value", v); ed.setValue(v); } });
  effect(() => { const l = val(props.language) ?? val(props.lang) ?? "javascript"; if (ready()) setOpt("language", l); });
  effect(() => { const r = readOnly(); if (ready()) setOpt("readOnly", r); });
  effect(() => { const l = ui(); if (ready()) setOpt("locale", l); });
  effect(() => { const l = label(); if (ready()) setOpt("ariaLabel", l); });
  effect(() => { const a = animations(); if (ready() && !(val(props.options)?.animations)) setOpt("animations", a); });
  effect(() => {
    const o = val(props.options) ?? {};
    if (!ready()) return;
    for (const [k, v] of Object.entries(o)) if (k !== "value" && k !== "language" && k !== "readOnly") setOpt(k, v);
  });
  effect(() => { const th = val(props.theme); if (ready() && ed) ed.setTheme(th ?? null); });
  effect(() => { const list = val(props.marks) ?? []; if (ready() && lang) lang.marks(list, props.flash !== false && props.flash !== "none"); });
  effect(() => { val(props.inlays); if (ready() && lang) lang.refresh(); });
  effect(() => {
    const g = val(props.goTo);
    if (!ready() || !ed || !g) return;
    const n = ed.doc.length, from = clamp(g.from, 0, n), to = clamp(g.to ?? g.from, 0, n);
    ed.setSelection([{ anchor: from, head: to }], 0, { scroll: "center" });
    ed.focus();
  });
  effect(() => { const list = val(props.lineMarks); if (ready() && list) drawMarks(list); });
  effect(() => {
    const a = val(props.activeLine);
    if (!ready() || !ed) return;
    const line = a == null ? null : typeof a === "number" ? a : a.line;
    ed.setExecutionLine(line == null ? null : line - 1);
    if (line != null) ed.setSelection([{ anchor: ed.doc.lineStart(Math.min(ed.doc.lineCount, line) - 1), head: ed.doc.lineStart(Math.min(ed.doc.lineCount, line) - 1) }], 0, { scroll: "center", kind: "reveal" });
  });
  onCleanup(() => { waiting?.(); waiting = null; lang?.dispose(); lang = null; ed?.dispose(); ed = null; });

  // ---- the foot line: the owner's message with its dot, the source chips, then the hint, Format, shortcuts and copy
  const hasFoot = (props.message !== undefined && props.message !== false) || props.hint != null || !!props.sources?.length;
  const foot = !hasFoot ? undefined : h(Foot, {
    props, text: get, chosen, readOnly,
    keys: () => (ready() && ed && mod ? mod.shortcutRows(ed) : []),
    run: (c: string) => { ed?.execCommand(c); },
  });

  frame = h(EditorFrame, {
    class: () => cx("m-source-editor", !multiline && "is-one-line", val(props.class)),
    disabled: () => !!val(props.disabled),
    readonly: () => !!val(props.readonly),
    style: () => ({ "--m-source-editor-h": val(props.height) ?? (multiline ? "20rem" : "2.5rem") }),
    ...(hasFoot ? { foot, showFoot: () => val(props.message) !== false, footProps: { divider: true, class: "m-source-editor-foot" } } : {}),
  }, body) as Element;
  return frame;
}
