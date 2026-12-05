// SettingsTransfer (march/settings): settings export and import. Export downloads the current settings as a pretty
// JSON file (march/table's download). Import takes a file (FileUpload: drop or choose, on march/behaviors/dropzone) or
// pasted text, checks it (JSON, unknown keys, wrong types against a simple schema or the current values' types), then
// shows what would change, per key (added / changed / removed, old → new), each with a checkbox; "Apply selected" hands
// the new settings to your hook (busy, error, done). The comparison is march/diff's structural JSON diff (jsonTree);
// `diffSettings(a, b)` and `checkSettings(data, current, schema)` are exported as pure helpers.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop value|source|onApply|fileName|space|schema|allowUnknown|wrap|unwrap|onExport|paste|removals|keyLabel|format|labels|motion
//   ON press Export → EMIT onExport(text, name) → download JSON
//   COMPOSE FileUpload (accept .json) | Textarea + Button Compare | REACT source → PARSE json → VALIDATE (unknown keys, types)
//   DERIVE changes = diffSettings(current, imported) (march/diff jsonTree); STATE picked keys
//   RENDER Alert problems, Checkbox per change + Badge kind + old → new (MIRROR rtl arrow), Checkbox all (indeterminate)
//   ANIMATE rows in (play, stagger; RESPECT reduced-motion / motion off via still())
//   ON press Apply → EMIT onApply(next, picked changes) → SHOW spinner → Alert success | error
import "./settings-transfer.css";
import { signal, computed, effect, untrack, batch } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { isPlain } from "../../../core/equal.ts";
import { jsonTree } from "../../../diff/json.ts";
import { download } from "../../../table/export.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { formatCount, errorText } from "../../../ui/format.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { live } from "../../../forms/util.ts";
import { download as downloadIcon } from "../../../icons/glyphs/download.ts";
import { arrowRight } from "../../../icons/glyphs/arrowRight.ts";
import type { IconProp } from "../../../icons/types.ts";
import { Button } from "../../actions/button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Alert } from "../../feedback/alert/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { FileUpload } from "../../forms/file-upload/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { valueText } from "../values.ts";
import tr from "./tr.ts";

messages("tr", tr);

type Values = Record<string, unknown>;

/** One top-level setting that differs: added (only in the new), changed, or removed (only in the old). */
export interface SettingsChange { key: string; kind: "add" | "change" | "remove"; before?: unknown; after?: unknown }

/**
 * The settings that differ between `a` (current) and `b` (new), one entry per top-level key, in `b`'s key order then
 * the keys only `a` has. Nested objects compare by content (march/diff's structural JSON diff).
 */
export function diffSettings(a: Values | null | undefined, b: Values | null | undefined): SettingsChange[] {
  const root = jsonTree(a ?? {}, b ?? {});
  return (root.children ?? []).filter((n) => n.kind !== "same" || n.changes > 0).map((n): SettingsChange => {
    const key = String(n.key);
    if (n.kind === "add") return { key, kind: "add", after: n.after };
    if (n.kind === "remove") return { key, kind: "remove", before: n.before };
    return { key, kind: "change", before: n.before, after: n.after };
  });
}

/** A type a setting must have: a JSON type name or your own check. */
export type SettingType = "string" | "number" | "boolean" | "object" | "array" | ((value: unknown) => boolean);
/** The expected type of each known key. */
export type SettingsSchema = Record<string, SettingType>;
/** Something wrong with an imported file: not JSON, not an object, an unknown key, or a value of the wrong type. */
export interface SettingsProblem { kind: "json" | "shape" | "unknown" | "type"; key?: string | undefined; expected?: string | undefined; got?: string | undefined; message?: string | undefined }

const typeOf = (v: unknown): string => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);

/**
 * Check imported data against the known keys: `schema` when given, else the current values (their keys and types; a
 * current null / undefined takes any type). Returns the values that passed and what was wrong; unknown keys are
 * dropped unless `allowUnknown`.
 */
export function checkSettings(data: unknown, current: Values, schema?: SettingsSchema | null, allowUnknown = false): { values: Values; problems: SettingsProblem[] } {
  if (!isPlain(data) || Array.isArray(data)) return { values: {}, problems: [{ kind: "shape", got: typeOf(data) }] };
  const values: Values = {}, problems: SettingsProblem[] = [];
  for (const [key, v] of Object.entries(data)) {
    const known = schema ? key in schema : key in current;
    if (!known) { if (allowUnknown) values[key] = v; else problems.push({ kind: "unknown", key }); continue; }
    const want = schema ? schema[key] : current[key] == null ? null : typeOf(current[key]);
    const ok = want == null || (typeof want === "function" ? want(v) : typeOf(v) === want);
    if (ok) values[key] = v;
    else problems.push({ kind: "type", key, expected: typeof want === "string" ? want : undefined, got: typeOf(v) });
  }
  return { values, problems };
}

/** Own texts. */
export interface SettingsTransferLabels {
  region?: string | undefined; export?: string | undefined; exportHint?: string | undefined; exportButton?: string | undefined;
  import?: string | undefined; drop?: string | undefined; paste?: string | undefined; pastePlaceholder?: string | undefined; compare?: string | undefined;
  notJson?: ((reason: string) => string) | undefined; notObject?: string | undefined;
  unknown?: ((key: string) => string) | undefined; wrongType?: ((key: string, expected: string, got: string) => string) | undefined;
  skipped?: ((n: number) => string) | undefined;
  differences?: ((n: number) => string) | undefined; selectAll?: string | undefined; selected?: ((n: number, total: number) => string) | undefined;
  added?: string | undefined; changed?: string | undefined; removed?: string | undefined;
  same?: string | undefined; apply?: ((n: number) => string) | undefined; cancel?: string | undefined;
  applied?: ((n: number) => string) | undefined; failed?: ((reason: string) => string) | undefined;
  on?: string | undefined; off?: string | undefined; empty?: string | undefined;
}

/** How the rows of a comparison come in: "rise" (default), "none" / false, or your own `(row, index) => playback`. */
export type SettingsTransferMotion = "rise" | "none" | false | ((row: HTMLElement, index: number) => Played | void);

export interface SettingsTransferProps {
  /** The current settings (an object or an accessor): what Export writes and what an import is compared with. @tr Şu anki ayarlar (nesne ya da erişimci): Dışa aktar'ın yazdığı ve içe aktarılanla karşılaştırılan. */
  value: MaybeFn<Values>;
  /** Applies the picked changes: gets the new settings and the changes (may return a promise: busy, then done or its error). @tr Seçilen değişiklikleri uygular: yeni ayarları ve değişiklikleri alır (söz döndürebilir: meşgul, sonra tamam ya da hatası). */
  onApply?: ((next: Values, changes: SettingsChange[]) => unknown) | undefined;
  /** The exported file's name (default "settings.json"). @tr Dışa aktarılan dosyanın adı (varsayılan "settings.json"). */
  fileName?: MaybeFn<string | undefined>;
  /** Indent of the exported JSON (default 2; 0: one line). @tr Dışa aktarılan JSON'un girintisi (varsayılan 2; 0: tek satır). */
  space?: number | undefined;
  /** The type of each known key; default: the current values' keys and types. @tr Bilinen her anahtarın türü; varsayılan: şu anki değerlerin anahtarları ve türleri. */
  schema?: SettingsSchema | undefined;
  /** Take keys the settings do not know (default false: listed and skipped). @tr Ayarların bilmediği anahtarları da al (varsayılan false: listelenir ve atlanır). */
  allowUnknown?: boolean | undefined;
  /** The exported file's shape (default the settings themselves): `(values) => ({ version: 2, settings: values })`. @tr Dışa aktarılan dosyanın biçimi (varsayılan ayarların kendisi): `(values) => ({ version: 2, settings: values })`. */
  wrap?: ((values: Values) => unknown) | undefined;
  /** The settings inside an imported file (pairs with `wrap`): `(data) => data.settings`. @tr İçe aktarılan dosyadaki ayarlar (`wrap` ile eş): `(data) => data.settings`. */
  unwrap?: ((data: unknown) => unknown) | undefined;
  /** Called with the JSON text and file name on Export; return false to skip the download (send it elsewhere). @tr Dışa aktarırken JSON metni ve dosya adıyla çağrılır; indirmeyi atlamak için false döndür (başka yere gönder). */
  onExport?: ((text: string, fileName: string) => unknown) | undefined;
  /** An import from elsewhere to compare (a backup from your server, a scanned code): JSON text or an object; read each time it changes. @tr Başka yerden gelen ve karşılaştırılacak içe aktarma (sunucundaki yedek, taranmış bir kod): JSON metni ya da nesne; her değiştiğinde okunur. */
  source?: MaybeFn<string | Values | null | undefined>;
  /** Called with the changes of a checked import (before anything is applied). @tr Denetlenmiş bir içe aktarmanın değişiklikleriyle çağrılır (bir şey uygulanmadan önce). */
  onCompare?: Handler<[changes: SettingsChange[]]> | undefined;
  /** The paste box (default true). @tr Yapıştırma kutusu (varsayılan true). */
  paste?: boolean | undefined;
  /** List keys the import lacks as "removed" (unticked; default true). @tr İçe aktarılanda olmayan anahtarları "kaldırıldı" olarak listeler (işaretsiz; varsayılan true). */
  removals?: boolean | undefined;
  /** Show the Export part (default true). @tr Dışa aktarma bölümünü gösterir (varsayılan true). */
  exportable?: boolean | undefined;
  /** A key's display name ("theme" → "Theme"). @tr Bir anahtarın görünen adı ("theme" → "Tema"). */
  keyLabel?: ((key: string) => string) | undefined;
  /** A value's display text in the comparison. @tr Karşılaştırmada bir değerin görünen metni. */
  format?: ((key: string, value: unknown) => string) | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: SettingsTransferLabels | undefined;
  /** Icon of the Export button (default ↓; false: none). @tr Dışa aktar düğmesinin ikonu (varsayılan ↓; false: yok). */
  exportIcon?: IconProp;
  /** How the comparison rows come in: "rise" (default), "none" / false, or `(row, index) => playback`. @tr Karşılaştırma satırlarının gelişi: "rise" (varsayılan), "none" / false ya da `(row, index) => playback`. */
  motion?: MaybeFn<SettingsTransferMotion | undefined>;
  /** Extra classes on the section. @tr Bölüme eklenen sınıflar. */
  class?: ClassProp;
}

/**
 * Settings import / export: Export downloads JSON; Import reads a file or pasted text, checks it and shows each
 * differing key with a checkbox; Apply selected hands the result to `onApply`.
 * `<SettingsTransfer value={$settings} onApply={(next) => $settings = next} fileName="hadi-settings.json" />`
 */
export function SettingsTransfer(props: SettingsTransferProps): Element {
  const L = (): SettingsTransferLabels => props.labels ?? {};
  const current = (): Values => val(props.value) ?? {};
  const words = () => ({ on: L().on ?? t`On`, off: L().off ?? t`Off`, empty: L().empty ?? t`Empty` });
  const keyName = (k: string): string => props.keyLabel?.(k) ?? k;
  const show = (k: string, v: unknown): string => props.format?.(k, v) ?? valueText(v, words(), undefined, 80);

  // the import: what was read (null: nothing yet), its problems, the picked keys, the apply state
  const imported = signal<Values | null>(null);
  const problems = signal<SettingsProblem[]>([]);
  const pasted = signal("");
  const picked = signal<ReadonlySet<string>>(new Set());
  const busy = signal(false);
  const done = signal<number | null>(null);
  const failure = signal<string | null>(null);
  // keys the file lacks are removals (listed only with `removals`, unticked)
  const changes = computed(() => {
    const next = imported();
    if (!next) return [];
    const skipped = new Set(problems().map((p) => p.key));
    // a key skipped for its type is not a removal: the file had it
    return diffSettings(current(), next).filter((c) => c.kind !== "remove" || (props.removals !== false && !skipped.has(c.key)));
  });
  const chosen = (): SettingsChange[] => changes().filter((c) => picked().has(c.key));

  // ── export ───────────────────────────────────────────────────────────────────────────────────
  const exportNow = (): void => {
    const name = val(props.fileName) ?? "settings.json";
    const data = props.wrap ? props.wrap(untrack(current)) : untrack(current);
    const text = JSON.stringify(data, null, props.space ?? 2);
    if (props.onExport?.(text, name) === false) return;
    download(name, text, "application/json;charset=utf-8");
  };

  // ── import ───────────────────────────────────────────────────────────────────────────────────
  const read = (text: string | Values): void => {
    let data: unknown;
    batch(() => { done.set(null); failure.set(null); });
    try { data = typeof text === "string" ? JSON.parse(text) : text; } catch (e) {
      batch(() => { imported.set(null); problems.set([{ kind: "json", message: errorText(e) }]); });
      return;
    }
    const res = checkSettings(props.unwrap ? props.unwrap(data) : data, untrack(current), props.schema, props.allowUnknown);
    const bad = res.problems.some((p) => p.kind === "shape");
    batch(() => {
      problems.set(res.problems);
      imported.set(bad ? null : res.values);
      // added and changed keys start ticked; removals start unticked (an import is often partial)
      picked.set(new Set(untrack(changes).filter((c) => c.kind !== "remove").map((c) => c.key)));
    });
    if (!bad) props.onCompare?.(untrack(changes));
  };
  // an import handed over by the app: read each time it changes
  effect(() => { const src = val(props.source); if (src != null) untrack(() => read(src)); });
  const fromFile = async (file: unknown): Promise<void> => {
    const f = (Array.isArray(file) ? file[0] : file) as File | null | undefined;
    if (!f) return;
    try { read(await f.text()); } catch (e) { problems.set([{ kind: "json", message: errorText(e) }]); }
  };
  const cancel = (): void => batch(() => { imported.set(null); problems.set([]); picked.set(new Set()); failure.set(null); });
  const apply = async (): Promise<void> => {
    const list = untrack(chosen);
    if (!list.length || untrack(busy)) return;
    const next: Values = { ...untrack(current) };
    for (const c of list) { if (c.kind === "remove") delete next[c.key]; else next[c.key] = c.after; }
    batch(() => { busy.set(true); failure.set(null); });
    try {
      await props.onApply?.(next, list);
      batch(() => { busy.set(false); done.set(list.length); imported.set(null); problems.set([]); pasted.set(""); });
    } catch (e) {
      batch(() => { busy.set(false); failure.set(L().failed?.(errorText(e)) ?? t`Could not apply the settings: ${errorText(e)}`); });
    }
  };
  const toggle = (key: string, on: boolean): void => {
    const next = new Set(untrack(picked));
    if (on) next.add(key); else next.delete(key);
    picked.set(next);
  };

  // ── parts ────────────────────────────────────────────────────────────────────────────────────
  const problemText = (p: SettingsProblem): string => {
    if (p.kind === "json") return L().notJson?.(p.message ?? "") ?? t`This is not valid JSON: ${p.message ?? ""}`;
    if (p.kind === "shape") return L().notObject ?? t`The file must hold an object of settings.`;
    if (p.kind === "unknown") return L().unknown?.(keyName(p.key ?? "")) ?? t`Unknown setting “${keyName(p.key ?? "")}” is skipped.`;
    return L().wrongType?.(keyName(p.key ?? ""), p.expected ?? "", p.got ?? "") ?? t`“${keyName(p.key ?? "")}” should be ${p.expected ?? "?"}, not ${p.got ?? "?"}: skipped.`;
  };
  const kindText = (k: SettingsChange["kind"]): string => (k === "add" ? L().added ?? t`Added` : k === "remove" ? L().removed ?? t`Removed` : L().changed ?? t`Changed`);
  const TONE = { add: "success", change: "info", remove: "danger" } as const;

  const enter = (list: HTMLElement): void => {
    const m = untrack(() => val(props.motion)) ?? "rise";
    if (still(m)) return;
    [...list.children].forEach((row, i) => {
      if (typeof m === "function") m(row as HTMLElement, i);
      else play(row, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 240, delay: Math.min(i, 12) * 30, easing: "out", fill: "backwards" });
    });
  };

  const row = (c: SettingsChange): Element => {
    const on = (): boolean => picked().has(c.key);
    return h("li", { class: () => cx("m-stransfer-row", `is-${c.kind}`, on() && "is-picked"), "data-key": c.key },
      h(Checkbox, { class: "m-stransfer-check", value: live(on), onChange: (v: boolean) => toggle(c.key, !!v), label: keyName(c.key) }),
      h(Badge, { class: "m-stransfer-kind", size: "xs", tone: TONE[c.kind] }, kindText(c.kind)),
      h("div", { class: "m-stransfer-values" },
        c.kind !== "add" ? h("del", { class: "m-stransfer-old" }, show(c.key, c.before)) : null,
        c.kind === "change" ? h("span", { class: "m-stransfer-arrow", "aria-hidden": "true" }, ownIcon(undefined, arrowRight, null)) : null,
        c.kind !== "remove" ? h("ins", { class: "m-stransfer-new" }, show(c.key, c.after)) : null));
  };

  const compare = (): unknown => {
    const list = changes();
    if (!imported()) return null;
    if (!list.length) return h("div", { class: "m-stransfer-diff" }, h(Empty, { size: "sm", title: () => L().same ?? t`The imported settings are the same as yours.`, action: h(Button, { size: "sm", variant: "ghost", onClick: cancel }, () => L().cancel ?? t`Cancel`) }));
    const n = (): number => chosen().length;
    const all = (): boolean => n() === list.length;
    const rows = h("ul", { class: "m-stransfer-list" }, list.map(row)) as HTMLElement;
    enter(rows);
    return h("div", { class: "m-stransfer-diff", role: "group", "aria-label": () => L().differences?.(list.length) ?? t`${formatCount(list.length, "full")} differences` },
      h("div", { class: "m-stransfer-diff-head" },
        h(Checkbox, { class: "m-stransfer-all", value: live(all), indeterminate: live(() => n() > 0 && !all()), label: () => L().selectAll ?? t`Select all`,
          onChange: (v: boolean) => picked.set(new Set(v ? list.map((c) => c.key) : [])) }),
        h("span", { class: "m-stransfer-count", "aria-live": "polite" }, () => L().selected?.(n(), list.length) ?? t`${formatCount(n(), "full")} of ${formatCount(list.length, "full")} selected`)),
      rows,
      h("div", { class: "m-stransfer-foot" },
        h(Button, { size: "sm", variant: "ghost", disabled: busy, onClick: cancel }, () => L().cancel ?? t`Cancel`),
        h(Button, { class: "m-stransfer-apply", size: "sm", variant: "primary", loading: busy, disabled: () => !n(), onClick: () => { void apply(); } },
          () => L().apply?.(n()) ?? t`Apply selected (${formatCount(n(), "full")})`)));
  };

  return h("section", { class: () => cx("m-stransfer", val(props.class)), "aria-label": () => L().region ?? t`Import and export settings` },
    props.exportable === false ? null : h("div", { class: "m-stransfer-part m-stransfer-export" },
      h("div", { class: "m-stransfer-text" },
        h("span", { class: "m-stransfer-title" }, () => L().export ?? t`Export`),
        h("span", { class: "m-stransfer-hint" }, () => L().exportHint ?? t`Download your settings as a JSON file.`)),
      h(Button, { class: "m-stransfer-export-btn", size: "sm", icon: props.exportIcon === false ? undefined : ownIcon(props.exportIcon ?? undefined, downloadIcon, "m-stransfer-icon"), onClick: exportNow },
        () => L().exportButton ?? t`Export settings`)),
    h("div", { class: "m-stransfer-part m-stransfer-import" },
      h("span", { class: "m-stransfer-title" }, () => L().import ?? t`Import`),
      h(FileUpload, { class: "m-stransfer-file", accept: ".json,application/json", preview: false, hint: false,
        label: () => L().drop ?? t`Drop a settings file here, or choose one`, onChange: (f: unknown) => { void fromFile(f); } }),
      props.paste === false ? null : h("div", { class: "m-stransfer-paste" },
        h(Textarea, { class: "m-stransfer-textarea", rows: 3, mono: true, value: pasted, "aria-label": live(() => L().paste ?? t`Or paste the settings JSON`),
          placeholder: live(() => L().pastePlaceholder ?? t`Or paste the settings JSON`) }),
        h(Button, { size: "sm", variant: "secondary", disabled: () => !pasted().trim(), onClick: () => read(untrack(pasted)) }, () => L().compare ?? t`Compare`))),
    () => {
      const ps = problems();
      if (!ps.length) return null;
      const fatal = ps.some((p) => p.kind === "json" || p.kind === "shape");
      return h(Alert, { class: "m-stransfer-alert", tone: fatal ? "danger" : "warn", role: fatal ? "alert" : "status",
        title: fatal ? null : (L().skipped?.(ps.length) ?? (ps.length === 1 ? t`1 setting was skipped` : t`${formatCount(ps.length, "full")} settings were skipped`)) },
      ps.length === 1 ? problemText(ps[0]!) : h("ul", { class: "m-stransfer-problems" }, ps.map((p) => h("li", null, problemText(p)))));
    },
    compare,
    () => (failure() ? h(Alert, { class: "m-stransfer-alert", tone: "danger", role: "alert" }, failure()) : null),
    () => { const n = done(); return n != null ? h(Alert, { class: "m-stransfer-alert", tone: "success", role: "status", dismissable: true, onDismiss: () => done.set(null) }, L().applied?.(n) ?? (n === 1 ? t`1 setting applied.` : t`${formatCount(n, "full")} settings applied.`)) : null; });
}
