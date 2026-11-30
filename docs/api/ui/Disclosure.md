`Disclosure` is a section that folds away: a summary line that is always visible ("Advanced settings", "Shipping
details") and a body that opens and closes when the summary is pressed. It is built on the browser's own `<details>` and
`<summary>` elements, so the keyboard, screen readers and find-in-page (which opens a closed section when the text is
found inside) work without any script. A chevron before the title turns with the open state.

## When to use

- Hiding optional or advanced content so a form or a page stays short: one section that opens on its own.
- Several sections where opening one should close the others, or that share one frame: **Accordion**.
- Content that is a choice between views (one visible at a time, side by side headers): **Tabs**.
- A floating panel next to a button: **Popover**.

## How it works

The component runs once and returns the `<details class="m-disclosure">`. The `open` attribute is a binding: in March
JSX `open={$open}` reads your signal live, so changing `$open` opens or closes the section. A press on the summary is
handled by the browser, which flips the `open` attribute and fires the native `toggle` event; Disclosure then calls
`onToggle(isOpen)`. Your signal is not written for you: if you want it to follow the user, set it in `onToggle`. The
`title` and the children are rendered as reactive expressions inside the summary and the body. Nothing needs cleanup.

## Props

- `title` — the summary line, required. Text or any node (an icon and a label, a badge with a count).
- `open` — `true` to start open; `open={$open}` keeps it in step with your signal (one way). From plain code pass a
  signal or a `reactive()` accessor: an ordinary untagged function counts as `true`. Default `false`.
- `onToggle` — `(open: boolean) => void`, called after every open or close, whether the user or your value caused it.
- `marker` — the mark before the title. `true` (default): the turning Chevron. `false`: no mark. A node: your own mark,
  drawn as given (it does not turn).
- `class` — extra class on the root (`.m-disclosure`); parts `.m-disclosure-summary`, `.m-disclosure-marker`,
  `.m-disclosure-body`.
- `children` — the content of the body.

## Events

`onToggle(open)` reports the new state. The element fires the native `toggle` event too, so `on:toggle` on a wrapper
works as well.

## Example

```tsx
import { Disclosure, Badge, TextInput, Field } from "march/ui";

function ShippingForm() {
  let $advanced = false;
  let $note = "";
  return <form>
    {/* the signal follows the user through onToggle, and code can open it by writing $advanced */}
    <Disclosure open={$advanced} onToggle={(open) => { $advanced = open; }}
      title={<>Delivery note <Badge>{$note ? "1" : "0"}</Badge></>}>
      <Field label="Note for the courier">
        <TextInput bind:value={$note} placeholder="Ring twice" />
      </Field>
    </Disclosure>
  </form>;
}
```

## Accessibility and keyboard

The summary is focusable and announced by the browser as a button with its expanded or collapsed state. Enter and
Space open and close it. The chevron and a custom marker are hidden from assistive technology, so the title is all that
is read. Closed content is not in the Tab order.

## Common mistakes

- Passing `open={$advanced}` and expecting the signal to change when the user clicks: it is one-way. Write the signal
  in `onToggle`, as in the example, or the next change of your value may disagree with what is on screen.
- Putting a Button inside `title`: interactive content inside `<summary>` confuses keyboards and screen readers. Put
  actions in the body.
- Using Disclosure for a group of mutually exclusive sections: use Accordion, which manages which one is open.
