// SourceEditor (march/ui): the full code editor engine (src/vendor/code-engine, synced from its upstream by
// tools/code-engine/sync.mjs) as a March component. Folder: src/components/composite/source-editor/.
//   <SourceEditor bind:value={$code} language="typescript" height="24rem" options={{ minimap: false }} />
// The engine (≈650 KB minified) is its own chunk: it loads when the editor first comes into view, a Skeleton holds the
// place until then. Its colours come from the March theme (source-editor.css maps --m-* to the engine's --ce-*), it
// follows reduced motion, the page's language and `readonly` / `disabled`; every engine option is a live prop.
// Built from EditorFrame (border, focus ring) and Skeleton (the place holder while the engine loads).
import "./source-editor.css";
import type { Editor, EditorOptions } from "#code-engine/editor";
import { effect, onCleanup, signal, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { cx, val, type ClassProp, type MaybeFn } from "../../../ui/util.ts";
import { model, type ControlProps } from "../../../forms/util.ts";
import { whenVisible } from "../../../ui/observe.ts";
import { still } from "../../../motion/engine/parts.ts";
import { EditorFrame } from "../editor-frame/index.ts";
import { Skeleton } from "../../feedback/skeleton/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { Editor as SourceEditorEngine, EditorOptions as SourceEditorOptions };

/** Options of the engine that SourceEditor sets from its own props (value, language, readOnly, locale, ariaLabel). */
type OwnOptions = "value" | "language" | "readOnly";

export interface SourceEditorProps extends ControlProps<string> {
  /** Language of the text: javascript, typescript, json, css, html, markdown, python… (default "javascript"). @tr Metnin dili: javascript, typescript, json, css, html, markdown, python… (varsayılan "javascript"). */
  language?: MaybeFn<string | undefined>;
  /** Height of the editor, a CSS length (default "20rem"). @tr Düzenleyicinin yüksekliği, bir CSS uzunluğu (varsayılan "20rem"). */
  height?: MaybeFn<string | undefined>;
  /** Every other engine option, live: changing one changes the running editor (wrap, lineNumbers, minimap, keymapMode, folding, completion…). @tr Motorun diğer bütün seçenekleri, canlı: biri değişince çalışan düzenleyici değişir (wrap, lineNumbers, minimap, keymapMode, folding, completion…). */
  options?: MaybeFn<Partial<Omit<EditorOptions, OwnOptions>> | undefined>;
  /** Own colours over the theme's, as engine variables ({ "--ce-keyword": "#c026d3" }); the rest follows the March theme. @tr Temanınkilerin üstüne kendi renklerin, motor değişkenleri olarak ({ "--ce-keyword": "#c026d3" }); gerisi March temasını izler. */
  theme?: MaybeFn<Record<string, string> | null | undefined>;
  /** Animations of the engine: "full", "subtle" or "none"/false (default "full"; reduced motion always means none). @tr Motorun animasyonları: "full", "subtle" ya da "none"/false (varsayılan "full"; azaltılmış hareket her zaman none demektir). */
  motion?: MaybeFn<"full" | "subtle" | "none" | false | undefined>;
  /** Accessible name of the text area (default "Code editor", translated). @tr Metin alanının erişilebilir adı (varsayılan "Code editor", çevrilir). */
  label?: MaybeFn<string | undefined>;
  /** Called with the text on save (Ctrl+S, or autosave after a pause in typing). @tr Kaydetmede metinle çağrılır (Ctrl+S ya da yazmaya ara verilince otomatik kayıt). */
  onSave?: ((value: string) => void) | undefined;
  /** Called once with the running engine: its whole API (commands, folds, diagnostics, LSP, open(source)…). @tr Çalışan motorla bir kez çağrılır: tüm API'si (komutlar, katlamalar, tanılar, LSP, open(source)…). */
  onReady?: ((editor: Editor) => void) | undefined;
  /** Loads the engine at once instead of when the editor first comes into view (default false). @tr Motoru düzenleyici ilk kez görünür olduğunda değil hemen yükler (varsayılan false). */
  eager?: boolean | undefined;
  /** Extra classes on the frame. @tr Çerçeveye eklenen sınıflar. */
  class?: ClassProp;
}

/** The engine module: one lazily loaded chunk, shared by every SourceEditor on the page. */
let engine: Promise<typeof import("#code-engine/editor")> | null = null;
/** Starts loading the engine (hover, idle, route prefetch); the editors that need it wait for the same promise. */
export function preloadSourceEditor(): Promise<unknown> { return (engine ??= import("#code-engine/editor")); }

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
  /** The last option values given to the engine (to send only what changed). */
  const sent = new Map<string, unknown>();
  const label = (): string => val(props.label) ?? props["aria-label"] ?? props.ariaLabel ?? t`Code editor`;

  const host = h("div", { class: "m-source-editor-host" }) as HTMLElement;
  const placeholder = (): unknown => (ready() ? null : failed()
    ? h("p", { class: "m-source-editor-cover m-source-editor-error", role: "alert" }, t`The code editor could not be loaded.`)
    : h("div", { class: "m-source-editor-cover" }, h(Skeleton, { lines: 6, label: t`Loading the code editor` })));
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

  const start = (m: typeof import("#code-engine/editor")): void => {
    if (ed || !host.isConnected) return;
    const opts = untrack(() => ({
      animations: animations(), ...(val(props.options) ?? {}),
      value: get(), language: val(props.language) ?? "javascript", readOnly: readOnly(), locale: ui(), ariaLabel: label(),
    })) as Partial<EditorOptions>;
    if (opts.themeTokens == null) opts.themeTokens = marchTokens();
    for (const [k, v] of Object.entries(opts)) sent.set(k, v);
    const e = new m.Editor(host, opts);
    ed = e;
    const theme = untrack(() => val(props.theme));
    if (theme) e.setTheme(theme);
    e.on("change", () => { const v = e.getValue(); sent.set("value", v); if (v !== untrack(get)) set(v); });
    e.on("save", () => props.onSave?.(e.getValue()));
    e.on("focus", () => props.onFocus?.(new FocusEvent("focus")));
    e.on("blur", () => props.onBlur?.(new FocusEvent("blur")));
    ready.set(true);
    props.onReady?.(e);
  };
  const load = (): void => {
    preloadSourceEditor().then((m) => start(m as typeof import("#code-engine/editor")), () => failed.set(true));
  };
  if (props.eager) queueMicrotask(load);
  else onCleanup(whenVisible(body, (visible) => { if (visible) load(); }));

  // live props → the running engine (each only when its value changed)
  effect(() => { const v = get(); if (ready() && ed && v !== ed.getValue()) { sent.set("value", v); ed.setValue(v); } });
  effect(() => { const l = val(props.language) ?? "javascript"; if (ready()) setOpt("language", l); });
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
  onCleanup(() => { ed?.dispose(); ed = null; });

  return h(EditorFrame, {
    class: () => cx("m-source-editor", val(props.class)),
    disabled: () => !!val(props.disabled),
    readonly: () => !!val(props.readonly),
    style: () => ({ "--m-source-editor-h": val(props.height) ?? "20rem" }),
  }, body) as Element;
}
