// Wizard (composite: Steps, Progress): one form split into steps. Each step validates its own fields (and an optional validate fn) before Next.
import "./wizard.css";
import { signal, computed, untrack, provide, effect } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { schema as makeSchema, type Schema, type SchemaSpec, type Values } from "../../../schema/index.ts";
import { scoped, cx, uid, type ClassProp } from "../../../forms/util.ts";
import { useForm, renderFields, FormContext, type FormController, type FieldName, type ValidateOn } from "../../../forms/form.ts";
import { type ColorToken } from "../../../theme/colors.ts";
import { Progress } from "../../../ui/progress.ts";
import { Steps } from "../../../ui/steps.ts";
import { Button } from "../../actions/button/index.ts";
import { Alert } from "../../feedback/alert/index.ts";
import type { Handler } from "../../../core/util.ts";

const specOf = (s: Schema): SchemaSpec => Object.fromEntries(s.fields.map((f) => [f.name, f]));

/** One step of a <Wizard>. */
export interface WizardStep<V = Values> {
  title?: string | undefined;
  description?: unknown;
  /** Field names shown and validated in this step (default: the step schema's fields). */
  fields?: readonly FieldName<V>[] | undefined;
  /** A schema for this step (merged into the wizard's schema when `schema` is not given). */
  schema?: Schema | undefined;
  /** Extra check: errors by field name, a message, or null. */
  validate?: ((values: V) => Partial<Record<FieldName<V>, string>> | string | null | undefined) | undefined;
  /** Custom body instead of the auto-rendered fields. */
  render?: ((form: FormController<V>) => unknown) | undefined;
}

/** Navigation handed to onReady. */
export interface WizardApi { index: () => number; next: () => void; back: () => void; go: (i: number) => void }

/** Props of <Wizard>. */
export interface WizardProps<V = Values> {
  /** The steps: `title`, `description`, `fields` or `schema`, `validate(values)`, `render(form)`. Live: a new list rebuilds from the first step, keeping the values. @tr Adımlar: `title`, `description`, `fields` ya da `schema`, `validate(values)`, `render(form)`. Canlı: yeni bir liste değerleri koruyarak ilk adımdan yeniden kurar. */
  steps: readonly WizardStep<V>[];
  /** Optional when every step has its own schema. @tr Her adımın kendi şeması varsa isteğe bağlıdır. */
  schema?: Schema<V> | undefined;
  /** Starting values (an object or a function). @tr Başlangıç değerleri (bir nesne ya da işlev). */
  initial?: Partial<V> | (() => Partial<V>) | undefined;
  /** Runs after the last step validates, with the values and the form. @tr Son adım doğrulandıktan sonra değerler ve formla çalışır. */
  onSubmit?: Handler<[values: V, form: FormController<V>]> | undefined;
  /** Label of the last step's button (default "Finish"). @tr Son adımın düğmesinin etiketi (varsayılan "Finish"). */
  submitLabel?: unknown;
  /** How a step's fields are laid out: "stack" (default) or "grid". @tr Bir adımın alanlarının yerleşimi: "stack" (varsayılan) ya da "grid". */
  layout?: "stack" | "grid" | undefined;
  /** Number of columns in the "grid" layout. @tr "grid" yerleşiminde sütun sayısı. */
  cols?: number | undefined;
  /** When a field shows its error: "blur" (default), "change" or "submit". @tr Bir alanın hatasını ne zaman gösterdiği: "blur" (varsayılan), "change" ya da "submit". */
  validateOn?: ValidateOn | undefined;
  /** Called with the new step index (0-based) when the step changes. @tr Adım değişince yeni adımın sırasıyla (0'dan başlar) çağrılır. */
  onStep?: Handler<[index: number]> | undefined;
  /** Called once with the form and the navigation `{ index, next, back, go }`. @tr Form ve gezinme `{ index, next, back, go }` ile bir kez çağrılır. */
  onReady?: Handler<[form: FormController<V>, api: WizardApi]> | undefined;
  /** An existing useForm() controller. @tr Var olan bir useForm() denetleyicisi. */
  form?: FormController<V> | undefined;
  /** The stage list on top (Steps): default true. @tr Üstteki aşama listesi (Steps): varsayılan true. */
  stepper?: boolean | undefined;
  /** The progress bar under the stage list: default true. @tr Aşama listesinin altındaki ilerleme çubuğu: varsayılan true. */
  progress?: boolean | undefined;
  /** The "Step 2 of 3" text beside the buttons: default true. @tr Düğmelerin yanındaki "Step 2 of 3" metni: varsayılan true. */
  count?: boolean | undefined;
  /** The Back button: default true. @tr Back düğmesi: varsayılan true. */
  backButton?: boolean | undefined;
  /** Own texts: the buttons, the title of a step without one, and the "Step 2 of 3" text (index is 0-based). @tr Kendi metinlerin: düğmeler, başlıksız bir adımın başlığı ve "Step 2 of 3" metni (index 0'dan başlar). */
  labels?: {
    back?: unknown; next?: unknown;
    step?: ((index: number) => string) | undefined;
    count?: ((index: number, total: number) => string) | undefined;
  } | undefined;
  /** Extra classes on the form (`m-wizard`). @tr Forma (`m-wizard`) eklenen ek sınıflar. */
  class?: ClassProp;
}

/**
 * One form split into steps: a stage list, a progress bar and Back / Next buttons. Next validates only the current step's fields (and its
 * `validate`); the last step submits the whole form. The values stay when people go back.
 * `<Wizard steps={[{ title: "Account", schema: account }, { title: "Profile", schema: profile }]} onSubmit={save} />`
 */
export function Wizard<V = Values>(props: WizardProps<V>): unknown;
export function Wizard(props: WizardProps): unknown {
  // `steps` is live: a new list builds the wizard again (the schema comes from it), carrying over what was typed
  let carried: Values | undefined;
  return () => {
    const steps = props.steps;
    return untrack(() => build(props, steps, carried, (v) => (carried = v)));
  };
}

function build(props: WizardProps, steps: readonly WizardStep[], carried: Values | undefined, carry: (v: Values) => void): unknown {
  return scoped(() => {
    const sch = props.schema ?? makeSchema(Object.assign({}, ...steps.map((s) => (s.schema ? specOf(s.schema) : {}))) as SchemaSpec);
    const initial = carried ? { ...(typeof props.initial === "function" ? props.initial() : props.initial), ...carried } : props.initial;
    const form = props.form ?? useForm(sch, initial, { onSubmit: props.onSubmit, validateOn: props.validateOn ?? "blur" });
    effect(() => carry({ ...form.values }));
    provide(FormContext, form);
    const index = signal(0);
    const stepError = signal<string | null>(null);
    const id = uid("m-wiz");
    const namesOf = (s: WizardStep) => s.fields ?? s.schema?.names() ?? [];
    const last = () => index() === steps.length - 1;
    /** Validate one step; returns true when it may be left. */
    const check = (i: number) => {
      const s = steps[i]!;
      const vals = untrack(() => form.values);
      const errs: Record<string, string> = {};
      for (const n of namesOf(s)) { const m = untrack(() => form.schema.validateField(n, vals[n], vals)); if (m) errs[n] = m; }
      const extra = untrack(() => s.validate?.(vals));
      let msg: string | null = null;
      if (typeof extra === "string") msg = extra;
      else if (extra) Object.assign(errs, extra);
      for (const n of namesOf(s)) { form.touched[n] = true; if (!errs[n] && form.errors[n]) delete form.errors[n]; }
      stepError.set(msg);
      if (Object.keys(errs).length) { form.setErrors(errs); return false; }
      return !msg;
    };
    const go = (i: number) => { index.set(i); stepError.set(null); props.onStep?.(i); globalThis.document?.getElementById(`${id}-title`)?.focus?.(); };
    const next = () => { if (check(index.peek())) { if (index.peek() < steps.length - 1) go(index.peek() + 1); else form.submit(); } };
    const back = () => { if (index.peek() > 0) go(index.peek() - 1); };
    const api: WizardApi = { index: () => index(), next, back, go: (i) => { if (!Number.isInteger(i) || i < 0 || i >= steps.length) return; if (i < index.peek() || [...Array(i).keys()].every(check)) go(i); } };
    props.onReady?.(form, api);
    const current = computed(() => index());
    const titleOf = (s: WizardStep, i: number): string => s.title ?? props.labels?.step?.(i) ?? t`Step ${i + 1}`;
    const countText = (): string => props.labels?.count?.(index(), steps.length) ?? t`Step ${index() + 1} of ${steps.length}`;
    return h("form", { class: cx("m-wizard", props.class), novalidate: true, "aria-busy": () => (form.submitting() ? "true" : null),
      onSubmit: (e: Event) => { e.preventDefault(); next(); },
    },
    // the stage list is the Steps component: a later step is reachable once every step before it validates
    props.stepper === false ? null : h(Steps, { class: "m-wizard-steps", steps: steps.map((s, i) => ({ title: titleOf(s, i) })), current: () => index(), onSelect: (i: number) => api.go(i) }),
    // the Progress component (its own CSS travels with it; the old .m-progress markup was only styled by file.css)
    props.progress === false ? null : h(Progress, { class: "m-wizard-progress", value: () => index() + 1, max: steps.length, size: "sm", label: countText }),
    // layout and cols are live too: the step's fields are laid out again (values stay in the form)
    () => {
      const i = current();
      const s = steps[i]!;
      const layout = props.layout, cols = props.cols;
      return untrack(() => h("section", { class: "m-wizard-step", "aria-labelledby": `${id}-title` },
        h("h3", { class: "m-wizard-title", id: `${id}-title`, tabindex: "-1" }, titleOf(s, i)),
        s.description ? h("p", { class: "m-section-desc" }, s.description) : null,
        s.render ? s.render(form) : renderFields(form, namesOf(s), { layout, cols })));
    },
    () => (stepError() ? h(Alert, { tone: "danger", class: "m-form-error" }, stepError()) : null),
    () => (form.submitError() ? h(Alert, { tone: "danger", class: "m-form-error" }, form.submitError()) : null),
    h("div", { class: "m-form-buttons m-wizard-nav" },
      props.count === false ? null : h("span", { class: "m-wizard-count" }, countText),
      props.backButton === false ? null : h(Button, { class: "m-wizard-back", disabled: () => index() === 0 || form.submitting(), onClick: back }, () => props.labels?.back ?? t`Back`),
      h(Button, { type: "submit", variant: "primary", class: "m-wizard-next", loading: () => form.submitting() }, () => (last() ? props.submitLabel ?? t`Finish` : props.labels?.next ?? t`Next`))));
  });
}
