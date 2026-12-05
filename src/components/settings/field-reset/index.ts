// FieldReset (march/settings): the small "reset to default" button beside one field. It shows only while the value
// differs from its default (structural equality, core/equal.ts), its tip names the default ("Reset to: Light"), a press
// puts the default back with a short spin of its icon (motion engine; replaceable or off) and can offer Undo in a toast.
// The field keeps the focus: after a reset it goes to the field beside the button (or `target`), since the button hides.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop value|defaultValue|equals|options|format|label|undo|target|reserve|labels|icon|motion
//   DERIVE differs = !equals(value, defaultValue); shown = differs OR spinning
//   COMPOSE IconButton (ICON rotate-ccw, SHOW tooltip "Reset to: <default>", ARIA label "Reset <field>")
//   ON press → WRITE value = defaultValue; EMIT onReset(default, previous); FOCUS move (field beside)
//   ANIMATE icon spin (play; RESPECT reduced-motion / motion off via still())
//   NOTIFY toast "<field> reset" with Undo → WRITE value = previous (only with `undo`)
import "./field-reset.css";
import { signal, computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { deepEqual } from "../../../core/equal.ts";
import { model, type OptionsProp } from "../../../forms/util.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { rotateCcw } from "../../../icons/glyphs/rotateCcw.ts";
import type { IconProp } from "../../../icons/types.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { toast } from "../../overlays/toast/index.ts";
import { valueText } from "../values.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Own texts. */
export interface FieldResetLabels {
  /** The tip with the default's text (default "Reset to: Light"). */
  tip?: ((value: string) => string) | undefined;
  /** The button's accessible name, given the field's label (default "Reset Theme to default" / "Reset to default"). */
  name?: ((field: string | undefined) => string) | undefined;
  /** The undo toast's message (default "Theme reset to default"). */
  done?: ((field: string | undefined) => string) | undefined;
  /** The toast's Undo button (default "Undo"). */
  undo?: string | undefined;
  /** How a true / false / empty default reads in the tip (default "On", "Off", "Empty"). */
  on?: string | undefined;
  off?: string | undefined;
  empty?: string | undefined;
}

/** The reset's icon motion: "spin" (default), "none" / false, or your own `(icon) => playback`. */
export type FieldResetMotion = "spin" | "none" | false | ((icon: Element) => Played | void);

export interface FieldResetProps {
  /** The field's current value (a value, an accessor, or `bind:value`). @tr Alanın şu anki değeri (değer, erişimci ya da `bind:value`). */
  value?: unknown;
  /** Writes the value back (set by `bind:value`). @tr Değeri geri yazar (`bind:value` bunu verir). */
  setValue?: ((v: unknown) => void) | undefined;
  /** Called with the default when it is put back (also by Undo with the old value). @tr Varsayılan geri konunca onunla çağrılır (Geri al da eski değerle çağırır). */
  onChange?: Handler<[v: unknown]> | undefined;
  /** The field's default; the button shows while the value differs from it. @tr Alanın varsayılanı; değer ondan farklıyken düğme görünür. */
  defaultValue: MaybeFn<unknown>;
  /** Called after a reset with the default and the value it replaced. @tr Sıfırlamadan sonra varsayılan ve onun yerini aldığı değerle çağrılır. */
  onReset?: Handler<[value: unknown, previous: unknown]> | undefined;
  /** The field's name, for the accessible name ("Reset Theme to default") and the toast. @tr Alanın adı; erişilebilir ad ("Temayı varsayılana sıfırla") ve bildirim için. */
  label?: MaybeFn<string | undefined>;
  /** The field's options: the tip shows the default's label ("Light", not "light"). @tr Alanın seçenekleri: ipucu varsayılanın etiketini gösterir ("light" değil "Açık"). */
  options?: OptionsProp;
  /** Your own text of the default in the tip. @tr İpucundaki varsayılan metni için kendi biçimlendirmen. */
  format?: ((value: unknown) => string) | undefined;
  /** Equality of value and default (default: structural; null, undefined and "" are equal). @tr Değer ile varsayılanın eşitliği (varsayılan: yapısal; null, undefined ve "" eşit). */
  equals?: ((a: unknown, b: unknown) => boolean) | undefined;
  /** After a reset, a toast offers Undo (default false). @tr Sıfırlamadan sonra bir bildirim Geri al sunar (varsayılan false). */
  undo?: boolean | undefined;
  /** Where focus goes after a reset (an element or its id; default: the first field beside the button). @tr Sıfırlamadan sonra odağın gideceği yer (öğe ya da id'si; varsayılan: düğmenin yanındaki ilk alan). */
  target?: MaybeFn<Element | string | null | undefined>;
  /** Keep the button's room while it is hidden, so the row does not move (default true). @tr Düğme gizliyken yerini korur, satır kaymaz (varsayılan true). */
  reserve?: boolean | undefined;
  /** Button size (default "xs"). @tr Düğme boyutu (varsayılan "xs"). */
  size?: MaybeFn<"xs" | "sm" | "md" | undefined>;
  /** Turns the button off. @tr Düğmeyi kapatır. */
  disabled?: MaybeFn<boolean | null | undefined>;
  /** The icon (default ↺). @tr İkon (varsayılan ↺). */
  icon?: IconProp;
  /** The icon's spin on reset: "spin" (default), "none" / false, or `(icon) => playback`. @tr Sıfırlarken ikonun dönüşü: "spin" (varsayılan), "none" / false ya da `(icon) => playback`. */
  motion?: MaybeFn<FieldResetMotion | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: FieldResetLabels | undefined;
  /** Extra classes on the button. @tr Düğmeye eklenen sınıflar. */
  class?: ClassProp;
}

const FIELDS = "input, select, textarea, [role=switch], [role=combobox], [role=radiogroup] [tabindex='0']";

/**
 * "Reset to default" beside one field: shown while the value differs from the default, the tip names the default, a
 * press puts it back. `<FieldReset bind:value={$theme} defaultValue="light" label="Theme" options={themes} undo />`
 */
export function FieldReset(props: FieldResetProps): Element {
  const [get, set] = model<unknown>(props, undefined);
  const def = (): unknown => val(props.defaultValue as MaybeFn<unknown>);
  const same = (a: unknown, b: unknown): boolean => (props.equals ?? deepEqual)(a, b);
  const differs = computed(() => !same(get(), def()));
  const spinning = signal(false);
  const shown = (): boolean => differs() || spinning();
  const L = (): FieldResetLabels => props.labels ?? {};
  const field = (): string | undefined => val(props.label);
  const defText = (): string => {
    const d = def();
    if (props.format) return props.format(d);
    const l = L();
    return valueText(d, { on: l.on ?? t`On`, off: l.off ?? t`Off`, empty: l.empty ?? t`Empty` }, props.options);
  };
  const name = (): string => L().name?.(field()) ?? (field() ? t`Reset ${field()} to default` : t`Reset to default`);
  let root!: HTMLElement;
  let playing: Played | void;

  // the field to focus after a reset: `target`, else the first field in the button's row
  const focusField = (): void => {
    const tg = val(props.target);
    const doc = globalThis.document;
    const el = typeof tg === "string" ? doc?.getElementById(tg) : tg ?? [...(root.parentElement?.querySelectorAll<HTMLElement>(FIELDS) ?? [])].find((x) => (x as HTMLInputElement).type !== "hidden" && !(x as HTMLInputElement).disabled);
    (el as HTMLElement | null | undefined)?.focus?.({ preventScroll: true });
  };

  const reset = (): void => {
    if (!untrack(differs) || val(props.disabled)) return;
    const prev = untrack(get), d = untrack(def);
    const hadFocus = globalThis.document?.activeElement === root;
    set(d);
    props.onReset?.(d, prev);
    // the icon spins once; the button stays until it has turned, then hides
    const m = val(props.motion) ?? "spin";
    const icon = root.querySelector("svg, .m-freset-own") ?? root;
    playing?.cancel?.();
    if (!still(m)) {
      spinning.set(true);
      playing = typeof m === "function" ? m(icon) : play(icon, [{ transform: "rotate(0deg)" }, { transform: "rotate(-360deg)" }], { duration: 520, easing: "expo", fill: "none" });
      const p = playing;
      void (p?.finished ?? Promise.resolve()).then(() => { if (p === playing) spinning.set(false); }, () => { if (p === playing) spinning.set(false); });
    }
    if (hadFocus) focusField();
    if (props.undo) {
      const msg = L().done?.(field()) ?? (field() ? t`${field()} reset to default` : t`Reset to default`);
      toast(msg, { kind: "info", action: { label: L().undo ?? t`Undo`, run: () => set(prev) } });
    }
  };

  root = h(IconButton, {
    class: () => cx("m-freset", !shown() && (props.reserve === false ? "is-gone" : "is-idle"), val(props.class)),
    size: () => val(props.size) ?? "xs", variant: "ghost",
    icon: ownIcon(props.icon ?? undefined, rotateCcw, "m-freset-own"),
    label: name, title: () => L().tip?.(defText()) ?? t`Reset to: ${defText()}`,
    hidden: () => (!shown() && props.reserve === false ? "" : null),
    "aria-hidden": () => (shown() ? null : "true"), tabindex: () => (shown() ? null : "-1"),
    disabled: () => !!val(props.disabled),
    onClick: reset,
  }) as HTMLElement;
  return root;
}
