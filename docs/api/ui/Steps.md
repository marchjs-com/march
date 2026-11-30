`Steps` is the progress bar of a multi-stage task: a row (or column) of numbered dots with titles, such as
`Account — Profile — Done`. Steps before the current one show a check mark, the current one is highlighted and marked
for screen readers, the rest wait in a neutral colour, and a line connects them. It only shows progress; it does not
hold content or a current step of its own. Give it `onSelect` and each step becomes a button, so people can go back
to an earlier stage.

## When to use

- Showing where someone is in an ordered flow (checkout, sign-up, import): **Steps**.
- The same bar plus the content of each step, Back / Next buttons and motion: **Stepper** (built on Steps).
- A form split into validated steps: **Wizard** (also built on Steps).
- Position among slides with no names: **PageDots**. Switching between unordered views: **Tabs**.

## How it works

Steps runs once and renders an `<ol>` with one `<li>` per entry of `steps`. `current` is reactive: when it changes,
each step's state (`done`, `current`, `todo`) and its dot are updated in place. The `steps` array itself is read once;
render a new Steps if the stages change.

- **Dot content.** A done step shows a check (`CheckMark`, decorative) unless `doneIcon` replaces it or is `false`;
  otherwise the dot shows the step's `icon` or its number (from 1). `renderDot(i, state, step)` replaces all of this.
- **Buttons.** With `onSelect`, each step's content is wrapped in a native `<button>` that calls `onSelect(i)`;
  without it, a `<span>`. Steps does not stop people from jumping ahead: check `i` in your handler.
- **Layout.** Horizontal by default; `vertical` stacks the steps with their descriptions. Below 640px wide a
  horizontal bar hides the descriptions and uses smaller titles. `connector={false}` removes the line.

## Props

- `steps` — `{ title, description?, icon? }[]`; title and description may be text or nodes. Required.
- `current` — the current step, 0-based (number or accessor). Required. A value past the end marks every step done.
- `onSelect` — `(i) => void`; makes each step a button.
- `vertical` — `true` for a vertical list. Default `false`.
- `doneIcon` — the mark of a done step: the check (default), your own icon or short text, or `false` to keep the
  number or the step's icon.
- `renderDot` — `(i, state, step) => node`, your own dot; `state` is `"done"`, `"current"` or `"todo"`.
- `connector` — `false` removes the line between steps. Default `true`.
- `class` — extra class on the list. The accent comes from `m:color`.

## Example

```tsx
import { Steps } from "march/ui";
import { user, mail, check } from "march/icons";

function SignupProgress(props: { step: () => number; goTo: (i: number) => void }) {
  return <Steps
    current={props.step}
    // only earlier stages can be revisited
    onSelect={(i) => { if (i < props.step()) props.goTo(i); }}
    steps={[
      { title: "Account", description: "Email and password", icon: user },
      { title: "Confirm", description: "Code from the email", icon: mail },
      { title: "Done", icon: check },
    ]}
  />;
}
```

A finished import, numbers kept and no line: `<Steps steps={stages} current={stages.length} doneIcon={false}
connector={false} />`.

## Accessibility and keyboard

An ordered list, so screen readers announce the number of steps and each position. The current step has
`aria-current="step"`. The check of a done step is decorative: the title says what the step is. With `onSelect` each
step is a native button in the Tab order, activated with Enter or Space; without it the steps are not focusable.

## Common mistakes

- Treating `current` as 1-based: the first step is `0`.
- Expecting `onSelect` to prevent skipping ahead: it is called for every step; decide in the handler.
- Putting essential instructions only in `description`: a horizontal bar hides descriptions on narrow screens.
- Wrapping Steps in buttons of your own to make it clickable: pass `onSelect` and the steps become real buttons.
