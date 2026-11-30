`Wizard` splits one long form into steps: sign-up in three screens, a checkout, an onboarding. It shows one step at a
time with a stage list and progress bar on top and Back / Next buttons below. Pressing Next validates only the fields of
the current step; the last step's button submits the whole form. What was typed stays when people go back. It is one
form with one set of values, not several forms glued together.

## When to use

- A form that is too long or too varied for one screen, where later questions depend on earlier ones: **Wizard**.
- A short form, or one where people want to see and edit everything at once: **Form** with a schema.
- Steps that are only navigation (a tour, a checklist of independent pages): **Steps** with your own content.
- A flow where each step saves on its own to the server: separate routes, not one Wizard.

## How it works

A step is `{ title, description?, fields? | schema?, validate?, render? }`. The wizard builds **one** form (a `useForm`
controller) for all steps:

- **Schema.** If you pass `schema`, it describes every field. Otherwise the wizard merges the `schema` of each step into
  one, so every step can bring its own fields. `initial` gives starting values (an object or a function).
- **What a step shows.** By default the fields of the step: its `fields` (a list of names) or else the names in its
  `schema`, drawn with the form's field renderer (`layout` `"stack"` or `"grid"`, `cols` for grid). `render(form)` replaces
  that with your own body, which can use any component bound to the form.
- **Validation on Next.** The step's fields are checked against the schema, then your `validate(values)` runs. It returns
  an object of messages by field name, or one string for a step-level message (shown in an alert above the buttons), or
  `null`. If anything fails the wizard stays on the step and shows the errors; otherwise it moves on. Field errors also
  appear while typing according to `validateOn` (`"blur"` by default, `"change"` or `"submit"`).
- **Navigation.** Next on the last step calls `form.submit()`, which runs the schema's final validation and then
  `onSubmit(values, form)`; the button shows a busy state while `onSubmit` runs, and a thrown error appears as a
  form-level alert. Back is always allowed. The stage list lets people jump back freely and jump forward only when every
  step before the target passes. Enter in a field acts as Next. After each change the step's title takes focus, and
  `onStep(index)` is called with the new 0-based index.
- **Control from outside.** `onReady(form, api)` is called once with the form and `{ index(), next(), back(), go(i) }`.
  Pass your own `form` to share a controller built elsewhere.
- **Live steps.** `steps` is read live: a new list rebuilds the wizard from the first step but keeps the values typed so far.

## Props

- `steps` — required, the list above. `schema`, `initial`, `form`.
- `onSubmit`, `onStep`, `onReady` — callbacks.
- `submitLabel` — the last step's button (default "Finish").
- `layout`, `cols`, `validateOn`.
- `stepper`, `progress`, `count`, `backButton` — parts to show (all default true): the stage list, the bar, the "Step 2 of 3"
  text and the Back button.
- `labels` — `back`, `next` (text or nodes), `step(index)` (the title of a step without one, default "Step N") and
  `count(index, total)`; indexes are 0-based.
- `class` — on the `<form>` (`m-wizard`); `m:color` tints it.

## Example

```tsx
import { Wizard } from "march/ui";
import { schema } from "march/schema";

const account = schema({
  email: { type: "email", required: true },
  password: { type: "password", required: true, min: 8 },
});
const profile = schema({
  name: { type: "text", required: true },
  plan: { type: "pick", options: ["free", "pro"], default: "free" },
});

function Signup(props: { create: (v: Record<string, unknown>) => Promise<void> }) {
  return <Wizard
    submitLabel="Create account"
    onSubmit={(values) => props.create(values)}
    steps={[
      { title: "Account", description: "How you sign in.", schema: account },
      { title: "Profile", schema: profile,
        // a step-level rule: a message instead of a field error
        validate: (v) => (v.name === "admin" ? "Pick another name" : null) },
    ]}
  />;
}
```

## Accessibility and keyboard

The wizard is a `<form novalidate>` marked `aria-busy` while submitting. Each step is a section labelled by its title, and the
title (a heading with tabindex -1) receives focus when the step changes, so screen readers announce where you are. The
progress bar has the "Step 2 of 3" text as its label. Errors are tied to their fields; step-level and submit errors appear in
danger alerts. All controls are native buttons and fields.

## Common mistakes

- Putting a field in `fields` that no schema defines: there is nothing to validate it with.
- Writing `validate` to read values from your own signals instead of its `values` argument.
- Producing a new `steps` list while people are filling the form (a getter that returns fresh objects when its signals
  change): the wizard restarts at the first step, keeping the values.
