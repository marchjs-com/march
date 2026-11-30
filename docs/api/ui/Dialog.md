`Dialog` is a modal window: a panel in the middle of the screen over a dimmed scrim, used when the person must finish
or cancel one thing before going back to the page (edit a record, invite a member, read terms). You keep a boolean
signal for "is it open", pass it as `open`, and set it back to `false` in `onClose`. The component takes care of what
makes a modal correct: it moves focus inside, keeps Tab inside, closes on Escape or a click on the scrim, locks the
page scroll, labels the panel with its title and gives focus back to the button that opened it.

## When to use

- A form or a decision that belongs in a window and is part of your component tree: **Dialog** (declarative).
- A one-off window opened from a handler where you want the result as a value (`await`): **openDialog()**.
- A plain yes / no question: **confirm()**; a single text value: **prompt()**; a justification for an audited action:
  **askReason()**. They are ready-made dialogs, so you do not build one for these.
- A panel that slides in from an edge (filters, details, a mobile sheet): **Drawer** / **openDrawer()**.
- A small panel next to a button that does not block the page (a filter form, a column picker): **Popover**.
- A short, non-blocking message ("Saved"): **toast()**.

## How it works

`Dialog` runs once and returns an accessor. While `open` is falsy it renders nothing. When `open` becomes true it
builds the panel inside a `Portal` (the dialog layer, so it sits above the page and outside any `overflow: hidden`
parent); when `open` becomes false the whole panel is removed and its owner is disposed: effects and listeners created
inside it are cleaned up, the dialog leaves the Escape stack and focus returns to the element that was focused when it
opened. There is no exit animation; `Drawer` has one.

- **Children are created on every opening.** Children of a component are lazy in March; Dialog reads them each time it
  opens, so local state inside the content (a half-typed field, a scroll position) starts fresh the next time. Keep
  values that must survive in signals outside the dialog.
- **Focus.** After the panel is in the page, the first element with `data-autofocus` gets focus; otherwise the first
  focusable element of the body, then of the whole panel (the ×), then the panel itself.
- **Escape stack.** Every open dialog, drawer and ready-made dialog is pushed on one shared stack. Escape closes only the
  topmost one; a popover or menu open inside it takes Escape first.
- **Scrim click.** Clicking the scrim closes it only if the press also started on the scrim, so selecting text inside
  the panel and releasing the mouse outside does not close it.
- `title` and `size` stay live (a signal changes the heading or the width class in place); `modal` is read when it
  opens.

## Props

- `open` — `boolean` or a signal / accessor. Shown while truthy. Required.
- `onClose` — `() => void`, called when the dialog asks to close: Escape, a click on the scrim, the × button, or
  `closeAll()`. Dialog does not close itself: set your `open` signal to `false` here.
- `title` — the heading (text or a node), drawn as an `<h2>` in the head bar; it also names the dialog for screen
  readers (`aria-labelledby`). Without a title there is no head bar, and so no × either.
- `label` — accessible name (`aria-label`) when there is no visible title. Give one of `title` or `label`.
- `size` — width: `"sm"` (26rem), `"md"` (default, 36rem), `"lg"` (56rem) or `"full"` (whole screen). On screens up to
  640px wide every size except `full` becomes a sheet attached to the bottom edge.
- `footer` — the bottom bar, usually the buttons; aligned to the end and wrapped on narrow screens.
- `dismissable` — `true` by default. `false`: Escape, the scrim and × do nothing and the × is hidden, so only your own
  buttons can close it (use it while a request is saving). It follows a signal: `dismissable={!$saving}`.
- `modal` — `true` by default. `false`: no scrim, no scroll lock, no focus trap, no `aria-modal`; the page behind stays
  usable (a floating inspector panel). Escape still closes it while it is the topmost entry.
- `closeButton` — the × in the head: `true` (default), `false` (no ×; Escape and the scrim still close), or your own
  icon / node to draw instead of the ×.
- `closeLabel` — accessible name of the × (default "Close", translated).
- `motion` — entrance of the panel: `"scale"` (default), `"fade"`, `"rise"` or `"none"` (the scrim appears at once too).
- `class` — extra classes on the panel.
- `children` — the content, drawn in a scrolling body between the head and the footer.

## Events

`onClose` is the only event. Clicks of your footer buttons are ordinary `on:click` / `onClick` handlers on those
buttons.

## Example

```tsx
import { Dialog, Button, Field, TextInput, toast } from "march/ui";

function InviteMember(props: { send: (email: string) => Promise<void> }) {
  let $open = false;
  let $email = "";
  let $saving = false;
  const submit = async () => {
    $saving = true;
    try {
      await props.send($email);
      $open = false;
      toast("Invitation sent", { kind: "success" });
    } finally { $saving = false; }
  };
  return <>
    <Button variant="primary" on:click={() => { $open = true; }}>Invite member</Button>
    {/* the dialog cannot be dismissed while the request runs */}
    <Dialog open={$open} onClose={() => { $open = false; }} title="Invite a member" size="sm"
      dismissable={!$saving}
      footer={<>
        <Button on:click={() => { $open = false; }} disabled={$saving}>Cancel</Button>
        <Button variant="primary" loading={$saving} on:click={submit}>Send invite</Button>
      </>}>
      <Field label="E-mail">
        {/* the first focusable element of the body gets focus when the dialog opens */}
        <TextInput bind:value={$email} />
      </Field>
    </Dialog>
  </>;
}
```

## Accessibility and keyboard

The panel has `role="dialog"`, `aria-modal="true"` (when modal) and is named by its title. Focus moves inside on open,
Tab and Shift+Tab cycle within the panel, Escape closes the topmost dialog when it is dismissable, and focus returns to
the opener when it closes. The page behind cannot scroll while a modal dialog is open. The × is a real button with an
accessible name.

## Common mistakes

- Forgetting `onClose`: Escape and the × then do nothing visible, because only your code can set `open` to `false`.
- Writing `open={$open.peek()}`: read once, the dialog never opens or closes again. Pass `$open`.
- Expecting the content's own state to survive closing: it is rebuilt on every opening.
- Putting the confirm button inside the children and also in `footer`: keep the actions in `footer` so they stay
  visible while the body scrolls.
- Building a yes / no dialog by hand: `await confirm({ title, danger: true })` already has the right roles, focus
  (Cancel first for dangerous actions) and keyboard behaviour.
