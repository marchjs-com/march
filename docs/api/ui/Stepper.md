`Stepper` walks a person through a task in stages, such as checkout (Cart › Address › Payment) or a setup flow, and
shows the content of the current stage underneath. It draws a **Steps** bar on top, a panel for the current step, and
Back / Next buttons with a "2 / 4" counter. What sets it apart is the motion: a soft highlight stretches from the old
step to the new one and settles there, and the old panel blurs and slides away while the new one arrives from the
direction you are going, with the frame's height easing to the new content.

## When to use

- A multi-stage flow where each stage has its own content and people move forward and back: **Stepper**.
- Only the progress bar, with the content managed elsewhere: **Steps**.
- A form split into steps with validation before Next: **Wizard** (built on Steps), or a Stepper whose `onSelect`
  checks your form.
- Independent sections people switch freely between, in no order: **Tabs**.

## How it works

Stepper runs once. The current step lives in your signal: it reads `current` (0-based) and calls `onSelect(i)` when a
step is clicked or Back / Next is pressed, with `i` clamped to the valid range. You set the signal; the highlight and
the panel follow it.

- **Steps bar.** The `steps` array is passed to an inner `Steps` (with `doneIcon`, `renderDot`, `connector` and
  `vertical`). Steps before the current one show a check, the current one is marked. With `onSelect`, each step is a
  button. The array is read once: the number of steps is fixed for the component's life.
- **Panels.** `panels` is either an array (one entry per step) or a function `(i) => content`; the entry for step `i`
  is read every time that step becomes current and placed in a new pane. Keep what the person typed in signals
  outside the panels (or in a form object), so going Back shows it again.
- **Motion.** On a change the highlight stretches over both dots and settles on the new one (560 ms); the old panel
  leaves toward the past and the new one enters from the future (mirrored in right-to-left text); the frame's height
  animates. `morph={false}` or reduced motion switches at once.
- **Navigation.** Back / Next appear by default when you give both `panels` and `onSelect` (or force them with `nav`).
  Back is disabled on the first step. On the last step Next turns into `finishLabel` ("Finish") and calls `onFinish`.
- **Vertical.** `vertical` (live) puts the steps in a column beside the panel; in a narrow container they stack again.

## Props

- `steps` — `{ title, description?, icon? }[]`. Required.
- `current` — the current step, 0-based (number or accessor). Required.
- `onSelect` — `(i) => void`: a step click or Back / Next.
- `panels` — `unknown[]` or `(i) => unknown`, the content per step.
- `nav` — show Back / Next. Default: when `panels` and `onSelect` are both given.
- `finishLabel` — text of the last step's button. Default "Finish".
- `onFinish` — called by that button.
- `vertical` — steps in a column beside the panel (boolean or accessor). Default `false`.
- `morph` — `false` switches without motion. Default `true`.
- `highlight` — `false` removes the liquid highlight. Default `true`.
- `counter` — the "2 / 4" text between the buttons: `true` (default), `false`, or `(i, n) => content`.
- `labels` — `{ back?, next?, step?(i, n) }`: button texts and the panel's accessible name (default "Step n of m").
- `doneIcon`, `renderDot`, `connector` — passed to the inner Steps (see Steps).
- `class` — extra class on the root. The accent comes from `m:color`.

## Example

```tsx
import { Stepper } from "march/ui";

function Checkout(props: { submit: () => Promise<void> }) {
  let $step = 0;
  return <Stepper
    steps={[{ title: "Cart" }, { title: "Address", description: "Where to ship" }, { title: "Payment" }]}
    current={$step}
    onSelect={(i) => { if (i <= $step + 1) $step = i; }}   // no skipping ahead of the next step
    // read each time the step becomes current; form values live in the parent
    panels={(i) => (i === 0 ? <CartReview /> : i === 1 ? <AddressForm /> : <PaymentForm />)}
    finishLabel="Place order"
    onFinish={props.submit}
    labels={{ back: "Back", next: "Continue" }}
  />;
}
```

## Accessibility and keyboard

The steps are an ordered list; the current one has `aria-current="step"`, and with `onSelect` each step is a native
button. The panel frame is a `region` and a polite live region named "Step n of m" (or `labels.step`), so a screen
reader hears the change; the leaving panel is `aria-hidden` while it fades. Back and Next are buttons with
`aria-controls` pointing at the panel; the counter is `aria-hidden` because the region's name already says it. All
controls work with Tab, Enter and Space.

## Common mistakes

- Treating `current` as 1-based: the first step is `0`.
- Changing the `steps` array later and expecting the bar to follow: it is read once; render a new Stepper instead.
- Not handling the last step: without `onFinish`, the Finish button does nothing.
- Passing `panels` but no `onSelect`: the Back / Next buttons are not shown, because nothing could change the step.
- Keeping typed values only inside a panel's inputs: the panel is drawn again when its step returns. Hold the
  values in signals or a form object owned by the parent.
