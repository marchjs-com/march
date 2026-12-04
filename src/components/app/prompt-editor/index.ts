// PromptEditor (march/app): a prompt template editor. A system and a user section where `{{variable}}`
// placeholders turn into chips while they are typed, a variables panel made from the template (a field per variable,
// typed by its default: text, number, yes / no; `{{name:default}}` gives one inline), saved templates (pick, save,
// rename: the app keeps them), characters and an estimate of tokens, and a side-by-side run: one output column per
// variant the app chooses (settings, models), each streamed through the app's `run` hook, with Stop, Copy and an
// optional word diff against the first column. No model and no network of its own: `run` is the app's.
//
// The chips are drawn by a mirror behind a transparent Textarea (the text field stays the browser's own: typing, IME,
// spelling, undo, screen readers); the chip's colour never changes the text's metrics, so the caret stays in place.
import "./prompt-editor.css";
import { h } from "../../../dom/h.ts";
import { signal, computed, effect, untrack, batch } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, rest, uid, type ClassProp, type MaybeFn, type Handler } from "../../../ui/util.ts";
import { model } from "../../../forms/util.ts";
import { stickToBottom } from "../../../ui/observe.ts";
import { labelWithKey } from "../../../ui/key-label.ts";
import { formatCount } from "../../../ui/format.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { xCircle } from "../../../icons/glyphs/xCircle.ts";
import { save as saveIcon } from "../../../icons/glyphs/save.ts";
import { edit as editIcon } from "../../../icons/glyphs/edit.ts";
import { braces } from "../../../icons/glyphs/braces.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { NumberInput } from "../../forms/number-input/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { CopyButton } from "../../actions/copy-button/index.ts";
import { SectionLabel } from "../../typography/section-label/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A variable's value: text, a number or yes / no (the type comes from its default). */
export type PromptValue = string | number | boolean;
/** How a variable is asked for: its default (which sets the field's type), a label, a hint, several lines. */
export interface PromptVariable { default?: PromptValue | undefined; label?: string | undefined; hint?: string | undefined; multiline?: boolean | undefined }
/** A saved template (the app keeps the list). */
export interface PromptTemplate { id: string; name: string; system?: string | undefined; user: string; vars?: Record<string, PromptValue> | undefined }
/** One output column: an id, a label and whatever settings the app's `run` reads (model, temperature…). */
export interface PromptVariant { id: string; label: string; hint?: string | undefined; [setting: string]: unknown }
/** What `run` gets: the filled prompt (system + user), each section, the variables, the column's variant and an abort signal. */
export interface PromptRunContext { prompt: string; system: string; user: string; vars: Record<string, PromptValue>; variant: PromptVariant; signal: AbortSignal }
/** The app's run hook: the whole answer, or its pieces as they come (an async iterable: an async generator, a stream). */
export type PromptRun = (ctx: PromptRunContext) => AsyncIterable<string> | Promise<string> | string;
/** A column's state. */
export type PromptRunStatus = "idle" | "running" | "done" | "stopped" | "error";
/** Texts of a PromptEditor. */
export interface PromptEditorLabels {
  system?: string; user?: string; variables?: string; noVariables?: string; templates?: string; save?: string; rename?: string;
  renameField?: string; untitled?: string; run?: string; stop?: string; copy?: string; diff?: string; output?: string;
  waiting?: string; stopped?: string; failed?: string; done?: string; systemPlaceholder?: string; userPlaceholder?: string;
  /** "1,240 characters · ~310 tokens" */
  count?: (chars: number, tokens: number) => string;
}
/** Animations: chips pop in, rows and columns rise; `false` keeps everything still, or your own `(el, what) => …`. */
export type PromptMotion = "pop" | false | "none" | ((el: HTMLElement, what: "chip" | "variable" | "column") => unknown);

export interface PromptEditorProps {
  /** The user section (bind:user). @tr Kullanıcı bölümü (bind:user). */
  user?: string | undefined;
  /** Writes the user section back (set by `bind:user`). @tr Kullanıcı bölümünü geri yazar (`bind:user` bunu verir). */
  setUser?: ((v: string) => void) | undefined;
  /** The system section (bind:system). @tr Sistem bölümü (bind:system). */
  system?: string | undefined;
  /** Writes the system section back (set by `bind:system`). @tr Sistem bölümünü geri yazar (`bind:system` bunu verir). */
  setSystem?: ((v: string) => void) | undefined;
  /** Show the system section (default true). @tr Sistem bölümünü göster (varsayılan true). */
  systemSection?: boolean | undefined;
  /** The variables' values (bind:vars). @tr Değişkenlerin değerleri (bind:vars). */
  vars?: Record<string, PromptValue> | undefined;
  /** Writes the values back (set by `bind:vars`). @tr Değerleri geri yazar (`bind:vars` bunu verir). */
  setVars?: ((v: Record<string, PromptValue>) => void) | undefined;
  /** Per variable: default (sets the field's type), label, hint, multiline. @tr Değişken başına: varsayılan (alanın türünü belirler), etiket, ipucu, çok satır. */
  variables?: MaybeFn<Record<string, PromptVariable> | undefined>;
  /** The saved templates (the app keeps them); none: no template bar. @tr Kayıtlı şablonlar (uygulama tutar); yoksa şablon çubuğu yok. */
  templates?: MaybeFn<readonly PromptTemplate[] | undefined>;
  /** The id of the template being edited (bind:active). @tr Düzenlenen şablonun id'si (bind:active). */
  active?: string | null | undefined;
  /** Writes the active template's id back (set by `bind:active`). @tr Etkin şablonun id'sini geri yazar (`bind:active` bunu verir). */
  setActive?: ((id: string | null) => void) | undefined;
  /** A template was picked: its sections and values are loaded. @tr Bir şablon seçildi: bölümleri ve değerleri yüklenir. */
  onPick?: Handler<[template: PromptTemplate]> | undefined;
  /** Save: the current sections and values, with the active template's id (none: a new one). @tr Kaydet: geçerli bölümler ve değerler, etkin şablonun id'siyle (yoksa yeni). */
  onSave?: Handler<[template: Omit<PromptTemplate, "id"> & { id?: string | undefined }]> | undefined;
  /** Rename: the active template and its new name. @tr Yeniden adlandır: etkin şablon ve yeni adı. */
  onRename?: Handler<[template: PromptTemplate, name: string]> | undefined;
  /** The run hook: `({ prompt, system, user, vars, variant, signal }) => AsyncIterable<string> | Promise<string>`; none: no run part. @tr Çalıştırma kancası: `({ prompt, system, user, vars, variant, signal }) => AsyncIterable<string> | Promise<string>`; yoksa çalıştırma bölümü yok. */
  run?: PromptRun | undefined;
  /** The output columns, side by side (default one). @tr Yan yana çıktı sütunları (varsayılan bir). */
  variants?: MaybeFn<readonly PromptVariant[] | undefined>;
  /** Mark the words that differ from the first column (default false; the toggle shows with two or more columns). @tr İlk sütundan farklı kelimeleri işaretle (varsayılan false; anahtar iki ya da daha çok sütunda görünür). */
  diff?: boolean | undefined;
  /** Token estimate for the counter (default: characters ÷ 4); `false` hides the count. @tr Sayaç için token tahmini (varsayılan: karakter ÷ 4); `false` sayacı gizler. */
  countTokens?: ((text: string) => number) | false | undefined;
  /** Called when a run ends: every column's text by variant id. @tr Bir çalıştırma bitince çağrılır: her sütunun metni, varyant id'sine göre. */
  onRunEnd?: Handler<[outputs: Record<string, string>]> | undefined;
  /** Rows of each section (default 4). @tr Her bölümün satır sayısı (varsayılan 4). */
  rows?: number | undefined;
  /** Monospace sections (default false). @tr Eş aralıklı bölümler (varsayılan false). */
  mono?: boolean | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: PromptEditorLabels | undefined;
  /** Chips pop in, variables and columns rise (default "pop"); `false` or your own `(el, what) => …`. @tr Çipler belirir, değişkenler ve sütunlar yükselir (varsayılan "pop"); `false` ya da kendi `(el, what) => …` fonksiyonun. */
  motion?: PromptMotion | undefined;
  /** Not editable (the run still works). @tr Düzenlenemez (çalıştırma yine çalışır). */
  readonly?: boolean | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  /** Other attributes (`id`, `data-*`) go to the root. */
  [attr: string]: unknown;
}

/** A placeholder: `{{name}}` or `{{name:default}}`. */
const VAR = /\{\{\s*([\p{L}_][\p{L}\p{N}_.-]*)\s*(?::([^}]*))?\}\}/gu;
/** The variables of a text, in order, each once, with their inline default. */
export function promptVariables(...texts: string[]): { name: string; default?: string }[] {
  const out = new Map<string, { name: string; default?: string }>();
  for (const s of texts) for (const m of s.matchAll(VAR)) {
    const name = m[1]!, d = m[2];
    const v = out.get(name);
    if (!v) out.set(name, d !== undefined ? { name, default: d.trim() } : { name });
    else if (v.default === undefined && d !== undefined) v.default = d.trim();
  }
  return [...out.values()];
}
/** Fill a template: each `{{name}}` takes its value (or its default); one without either stays as written. */
export function fillPrompt(text: string, vars: Record<string, PromptValue | undefined>, defaults: Record<string, PromptValue | undefined> = {}): string {
  return text.replace(VAR, (all, name: string, d: string | undefined) => {
    const v = vars[name] ?? defaults[name] ?? (d !== undefined ? d.trim() : undefined);
    return v === undefined || v === "" ? all : String(v);
  });
}

/** A word diff: the pieces of `b`, each marked when it is not in `a` (whitespace kept). Long texts: no marks. */
export function wordDiff(a: string, b: string): { text: string; changed: boolean }[] {
  const A = a.split(/(\s+)/), B = b.split(/(\s+)/);
  const n = A.length, m = B.length;
  if (n * m > 1_500_000) return [{ text: b, changed: false }];
  const L: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i]![j] = A[i] === B[j] ? L[i + 1]![j + 1]! + 1 : Math.max(L[i + 1]![j]!, L[i]![j + 1]!);
  const out: { text: string; changed: boolean }[] = [];
  const push = (text: string, changed: boolean): void => { const last = out[out.length - 1]; if (last && last.changed === changed) last.text += text; else out.push({ text, changed: changed && !!text.trim() }); };
  let i = 0, j = 0;
  while (j < m) {
    if (i < n && A[i] === B[j]) { push(B[j]!, false); i++; j++; }
    else if (i < n && L[i + 1]![j]! >= L[i]![j + 1]!) i++;
    else { push(B[j]!, !/^\s*$/.test(B[j]!)); j++; }
  }
  return out;
}

const isIterable = (x: unknown): x is AsyncIterable<string> => !!x && typeof (x as AsyncIterable<string>)[Symbol.asyncIterator] === "function";

/**
 * `<PromptEditor bind:user={$user} bind:system={$system} bind:vars={$vars} run={myRun} variants={[{ id: "a", label: "Precise", temperature: 0.2 }, { id: "b", label: "Creative", temperature: 0.9 }]} />`
 */
export function PromptEditor(props: PromptEditorProps): Element {
  const [user, setUser] = model<string>(props, "", "user");
  const [system, setSystem] = model<string>(props, "", "system");
  const [vars, setVars] = model<Record<string, PromptValue>>(props, {}, "vars");
  const [active, setActive] = model<string | null>(props, null, "active");
  const L = (): PromptEditorLabels => props.labels ?? {};
  const id = uid("m-prompt");
  const moves = (): boolean => !still(props.motion);
  const enter = (el: HTMLElement, what: "chip" | "variable" | "column", delay = 0): void => {
    if (!moves()) return;
    const m = props.motion;
    if (typeof m === "function") { m(el, what); return; }
    if (what === "chip") play(el, { transform: ["scale(.55)", "scale(1)"], opacity: [0, 1] }, { duration: 320, easing: "back" });
    else play(el, { transform: ["translateY(8px)", "none"], opacity: [0, 1] }, { duration: 300, easing: "expo", delay });
  };

  // ---- variables: from both sections, typed by their default
  const found = computed(() => promptVariables(props.systemSection === false ? "" : system(), user()));
  const spec = (name: string): PromptVariable => val(props.variables)?.[name] ?? {};
  const defaults = (): Record<string, PromptValue | undefined> => {
    const d: Record<string, PromptValue | undefined> = {};
    for (const v of found()) d[v.name] = spec(v.name).default ?? v.default;
    return d;
  };
  const valueOf = (name: string): PromptValue | undefined => vars()[name] ?? defaults()[name];
  const setVar = (name: string, v: PromptValue): void => setVars({ ...untrack(vars), [name]: v });
  const filled = (): { system: string; user: string } => ({ system: fillPrompt(system(), vars(), defaults()), user: fillPrompt(user(), vars(), defaults()) });

  // ---- one section: the chip mirror behind a transparent Textarea
  let seenChips = new Set<string>();
  const section = (which: "system" | "user"): Element => {
    const get = which === "system" ? system : user, set = which === "system" ? setSystem : setUser;
    const mirror = h("div", { class: cx("m-input m-textarea m-prompt-mirror", props.mono && "m-mono"), "aria-hidden": "true" }) as HTMLElement;
    effect(() => {
      const text = get();
      vars(); // a value filled in or cleared changes a chip's look
      untrack(() => {
        const parts: Node[] = [];
        let at = 0;
        const now = new Set<string>();
        for (const m of text.matchAll(VAR)) {
          if (m.index! > at) parts.push(document.createTextNode(text.slice(at, m.index)));
          const name = m[1]!;
          const v = valueOf(name);
          const chip = h("span", { class: cx("m-prompt-chip", (v === undefined || v === "") && "is-empty") }, m[0]) as HTMLElement;
          const key = `${which}:${name}:${m.index}`;
          now.add(key);
          if (!seenChips.has(key) && seenChips.size + now.size > 0 && first === false) enter(chip, "chip");
          parts.push(chip);
          at = m.index! + m[0].length;
        }
        parts.push(document.createTextNode(text.slice(at) + "\n"));
        mirror.replaceChildren(...parts);
        // a chip pops once: when its placeholder is first complete (moving it by typing before it does not pop it again)
        const names = new Set([...now].map((k) => k.split(":").slice(0, 2).join(":")));
        seenChips = new Set([...[...seenChips].filter((k) => !k.startsWith(`${which}:`)), ...[...now].filter((k) => names.has(k.split(":").slice(0, 2).join(":")))]);
        for (const k of now) seenChips.add(k.split(":").slice(0, 2).join(":"));
      });
    });
    const labelId = `${id}-${which}`;
    return h("div", { class: cx("m-prompt-section", `m-prompt-${which}`) },
      h(SectionLabel, { class: "m-prompt-section-label", label: () => (which === "system" ? L().system ?? t`System` : L().user ?? t`User`), id: labelId }),
      h("div", { class: "m-prompt-field" }, mirror,
        h(Textarea, {
          class: "m-prompt-text", rows: props.rows ?? 4, mono: props.mono, readonly: props.readonly, labelledby: labelId,
          placeholder: which === "system" ? L().systemPlaceholder ?? t`How the assistant should behave` : L().userPlaceholder ?? t`Write the prompt; {{name}} adds a variable`,
          get value() { return get(); }, setValue: set,
          onKeyDown: (e: KeyboardEvent) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && props.run) { e.preventDefault(); void runAll(); }
            else if (e.key === "Escape" && running()) { e.preventDefault(); stop(); }
          },
        })));
  };

  // ---- the variables panel: one row per variable, kept while the variable stays (focus survives typing)
  const rows = new Map<string, HTMLElement>();
  const row = (name: string): HTMLElement => {
    const s = spec(name), fid = `${id}-v-${name}`;
    const d = defaults()[name];
    const control = typeof d === "boolean"
      ? h(Toggle, { id: fid, get value() { return !!valueOf(name); }, setValue: (v: boolean | null) => setVar(name, !!v), label: s.label ?? name })
      : typeof d === "number"
        ? h(NumberInput, { id: fid, get value() { const v = valueOf(name); return typeof v === "number" ? v : v == null || v === "" ? null : Number(v); }, setValue: (v: number | null) => setVar(name, v ?? 0) })
        : s.multiline
          ? h(Textarea, { id: fid, rows: 2, get value() { return String(valueOf(name) ?? ""); }, setValue: (v: string) => setVar(name, v) })
          : h(TextInput, { id: fid, get value() { return String(valueOf(name) ?? ""); }, setValue: (v: string) => setVar(name, v), placeholder: d === undefined ? "" : String(d) });
    return h("div", { class: "m-prompt-var", "data-var": name },
      typeof d === "boolean" ? null : h("label", { class: "m-prompt-var-label", for: fid }, h("span", { class: "m-prompt-chip" }, `{{${name}}}`), s.label ? h("span", { class: "m-prompt-var-name" }, s.label) : null),
      control,
      s.hint ? h("p", { class: "m-prompt-var-hint" }, s.hint) : null) as HTMLElement;
  };
  const varRows = (): unknown => {
    const list = found();
    return untrack(() => {
      const keep = new Set(list.map((v) => v.name));
      for (const k of [...rows.keys()]) if (!keep.has(k)) rows.delete(k);
      if (!list.length) return h("p", { class: "m-prompt-novars" }, L().noVariables ?? t`Write {{name}} in the prompt to add a variable.`);
      return list.map((v, i) => {
        let r = rows.get(v.name);
        if (!r) { r = row(v.name); rows.set(v.name, r); if (!first) enter(r, "variable", i * 0); }
        return r;
      });
    });
  };

  // ---- templates
  const renaming = signal(false);
  const currentTemplate = (): PromptTemplate | undefined => val(props.templates)?.find((x) => x.id === active());
  const pick = (tpl: PromptTemplate): void => {
    batch(() => { setActive(tpl.id); setUser(tpl.user); setSystem(tpl.system ?? ""); setVars({ ...(tpl.vars ?? {}) }); });
    renaming.set(false);
    props.onPick?.(tpl);
  };
  const templateBar = (): unknown => props.templates === undefined ? null : h("div", { class: "m-prompt-templates", role: "group", "aria-label": () => L().templates ?? t`Saved templates` },
    h(SectionLabel, { class: "m-prompt-section-label", label: () => L().templates ?? t`Templates` }),
    h("div", { class: "m-prompt-template-list" }, () => (val(props.templates) ?? []).map((tpl) =>
      renaming() && tpl.id === active()
        ? h(TextInput, {
          class: "m-prompt-rename", size: "sm", value: tpl.name, get ariaLabel() { return L().renameField ?? t`Template name`; }, autofocus: true,
          ref: (el: HTMLInputElement) => queueMicrotask(() => { el.focus?.(); el.select?.(); }),
          onKeyDown: (e: KeyboardEvent) => {
            if (e.key === "Enter") { e.preventDefault(); const name = (e.target as HTMLInputElement).value.trim(); renaming.set(false); if (name && name !== tpl.name) props.onRename?.(tpl, name); }
            else if (e.key === "Escape") { e.preventDefault(); renaming.set(false); }
          },
          onBlur: () => renaming.set(false),
        })
        : h(Chip, { class: "m-prompt-template", size: "sm", selected: () => tpl.id === active(), onClick: () => pick(tpl) }, tpl.name))),
    h("div", { class: "m-prompt-template-tools" },
      props.onRename ? h(IconButton, { class: "m-prompt-rename-btn", size: "sm", icon: editIcon, label: () => L().rename ?? t`Rename`, disabled: () => !currentTemplate(), onClick: () => renaming.set(true) }) : null,
      props.onSave ? h(Button, { class: "m-prompt-save", size: "sm", variant: "secondary", icon: saveIcon, onClick: () => {
        const cur = currentTemplate();
        props.onSave?.({ id: cur?.id, name: cur?.name ?? L().untitled ?? t`Untitled`, system: untrack(system), user: untrack(user), vars: { ...untrack(vars) } });
      } }, () => L().save ?? t`Save`) : null));

  // ---- counts
  const counter = (): unknown => {
    if (props.countTokens === false) return null;
    const f = filled();
    const text = `${props.systemSection === false ? "" : f.system}${f.user}`;
    const tokens = props.countTokens ? props.countTokens(text) : Math.ceil(text.length / 4);
    return (L().count ?? ((c: number, k: number) => t`${formatCount(c, "full")} characters · ~${formatCount(k, "full")} tokens`))(text.length, tokens);
  };

  // ---- the run: one column per variant
  type Col = { text: ReturnType<typeof signal<string>>; status: ReturnType<typeof signal<PromptRunStatus>>; ms: ReturnType<typeof signal<number>>; error: ReturnType<typeof signal<string>>; node?: HTMLElement };
  const cols = new Map<string, Col>();
  const colOf = (v: PromptVariant): Col => {
    let c = cols.get(v.id);
    if (!c) { c = { text: signal(""), status: signal<PromptRunStatus>("idle"), ms: signal(0), error: signal("") }; cols.set(v.id, c); }
    return c;
  };
  const variants = (): readonly PromptVariant[] => { const v = val(props.variants); return v && v.length ? v : [{ id: "output", label: L().output ?? t`Output` }]; };
  const running = signal(false);
  const diffOn = signal(!!props.diff);
  const said = signal("");
  let ctl: AbortController | null = null;
  const stop = (): void => { ctl?.abort(); };
  async function runAll(): Promise<void> {
    const runFn = props.run;
    if (!runFn || untrack(running)) return;
    ctl?.abort();
    const c = new AbortController();
    ctl = c;
    running.set(true);
    said.set("");
    const f = untrack(filled), vs = untrack(variants), sys = props.systemSection === false ? "" : f.system;
    const prompt = sys ? `${sys}\n\n${f.user}` : f.user;
    const outputs: Record<string, string> = {};
    await Promise.all(vs.map(async (variant, i) => {
      const col = colOf(variant);
      batch(() => { col.text.set(""); col.status.set("running"); col.error.set(""); col.ms.set(0); });
      if (col.node && !untrack(() => !moves())) enter(col.node, "column", i * 70);
      const t0 = Date.now();
      try {
        const r = await runFn({ prompt, system: sys, user: f.user, vars: { ...untrack(vars) }, variant, signal: c.signal });
        if (isIterable(r)) {
          for await (const piece of r) { if (c.signal.aborted) break; col.text.set(col.text.peek() + piece); }
        } else if (!c.signal.aborted) col.text.set(String(r ?? ""));
        col.status.set(c.signal.aborted ? "stopped" : "done");
      } catch (e) {
        if (c.signal.aborted) col.status.set("stopped");
        else { col.error.set(e instanceof Error ? e.message : String(e)); col.status.set("error"); }
      }
      col.ms.set(Date.now() - t0);
      outputs[variant.id] = col.text.peek();
    }));
    if (ctl === c) { ctl = null; running.set(false); }
    said.set(c.signal.aborted ? L().stopped ?? t`Stopped` : L().done ?? t`Done`);
    props.onRunEnd?.(outputs);
  }
  const column = (v: PromptVariant, i: number): HTMLElement => {
    const col = colOf(v);
    if (col.node) return col.node;
    const body = h("div", { class: "m-prompt-out-text", tabindex: "0", role: "region", "aria-label": v.label, "aria-busy": () => (col.status() === "running" ? "true" : null) },
      () => {
        const text = col.text();
        const base = i > 0 && diffOn() && col.status() === "done" ? cols.get(variants()[0]!.id) : undefined;
        if (!base || base.status() !== "done") return text;
        return wordDiff(base.text(), text).map((p) => (p.changed ? h("mark", { class: "m-prompt-diff" }, p.text) : p.text));
      },
      () => (col.status() === "running" ? h("span", { class: "m-prompt-caret", "aria-hidden": "true" }) : null),
      () => (col.status() === "idle" && !col.text() ? h("span", { class: "m-prompt-out-empty" }, L().waiting ?? t`Run the prompt to see the answer here.`) : null),
      () => (col.error() ? h("p", { class: "m-prompt-out-error", role: "alert" }, `${L().failed ?? t`Failed`}: ${col.error()}`) : null)) as HTMLElement;
    const node = h("section", { class: () => cx("m-prompt-col", `is-${col.status()}`), "aria-labelledby": `${id}-c-${v.id}` },
      h("header", { class: "m-prompt-col-head" },
        h("span", { class: "m-prompt-col-title", id: `${id}-c-${v.id}` }, v.label),
        v.hint ? h("span", { class: "m-prompt-col-hint" }, v.hint) : null,
        () => (col.status() === "running" ? h(Spinner, { size: "sm", decorative: true }) : null)),
      body,
      h("footer", { class: "m-prompt-col-foot" },
        h("span", { class: "m-prompt-col-meta" }, () => {
          const s = col.status();
          if (s === "idle") return "";
          const n = col.text().length;
          return `${formatCount(n, "full")} ${t`chars`}${s === "running" ? "" : ` · ${(col.ms() / 1000).toFixed(1)} s`}${s === "stopped" ? ` · ${L().stopped ?? t`Stopped`}` : ""}`;
        }),
        h(CopyButton, { class: "m-prompt-copy", iconOnly: true, text: () => col.text(), label: () => L().copy ?? t`Copy` }))) as HTMLElement;
    stickToBottom(body, { follow: body });
    col.node = node;
    return node;
  };
  const runPart = (): unknown => !props.run ? null : h("div", { class: "m-prompt-run" },
    h("div", { class: "m-prompt-run-bar" },
      () => (running()
        ? h(Button, { class: "m-prompt-stop", variant: "secondary", size: "sm", icon: xCircle, onClick: stop, title: labelWithKey(L().stop ?? t`Stop`, "Escape") }, () => L().stop ?? t`Stop`)
        : h(Button, { class: "m-prompt-run-btn", variant: "primary", size: "sm", icon: playIcon, onClick: () => void runAll(), title: labelWithKey(L().run ?? t`Run`, "mod+Enter") }, () => L().run ?? t`Run`)),
      () => (variants().length > 1 ? h(Toggle, { class: "m-prompt-diff-toggle", value: diffOn, label: () => L().diff ?? t`Show differences` }) : null),
      h(LiveStatus, { visible: false, text: said })),
    h("div", { class: "m-prompt-cols", style: () => ({ "--m-prompt-cols": String(Math.min(variants().length, 4)) }) }, () => variants().map(column)));

  let first = true;
  const root = h("div", { ...rest(props, ["user", "setUser", "system", "setSystem", "systemSection", "vars", "setVars", "variables", "templates", "active", "setActive", "onPick", "onSave", "onRename", "run", "variants", "diff", "countTokens", "onRunEnd", "rows", "mono", "labels", "motion", "readonly"]), class: () => cx("m-prompt", val(props.class)) },
    templateBar(),
    h("div", { class: "m-prompt-main" },
      h("div", { class: "m-prompt-editor" },
        props.systemSection === false ? null : section("system"),
        section("user"),
        h("div", { class: "m-prompt-foot" }, h("span", { class: "m-prompt-count" }, counter))),
      h("aside", { class: "m-prompt-vars", "aria-label": () => L().variables ?? t`Variables` },
        h(SectionLabel, { class: "m-prompt-section-label", label: () => L().variables ?? t`Variables`, icon: braces, count: () => found().length || null }),
        h("div", { class: "m-prompt-var-list" }, varRows))),
    runPart());
  first = false;
  return root as Element;
}
