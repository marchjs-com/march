`Button` draws the thing a person presses to make something happen: save a form, open a dialog, go to the next step.
It renders a real `<button>` (or an `<a>` when you give it `href`), styled with the theme's colours, sizes and focus
ring, and it already knows the states a button goes through in an app: busy while a request runs, disabled, pressed
(for an on/off toggle) and "looks like a link". You write the label as its children and attach a click handler; the
component handles the rest.

## When to use

- An action the person starts with a click or a key press: **Button**.
- A button that shows only an icon (a toolbar, a close "×"): use **IconButton**, which requires an accessible label.
- An `action()` you defined once (with its permission check, confirmation, toasts and undo): use **ActionButton**, so
  the same action object behaves the same in a table row, a menu and the command palette.
- Moving to another page with nothing else happening: a plain **Link** (from the router) reads better to screen
  readers; give a Button `href` only when the destination must look like a button ("Get started").
- Several buttons that belong together (Day / Week / Month): put them in a **ButtonGroup**.
- A small removable tag or a filter you switch on and off inside a list: **Chip**.

## How it works

`Button` runs once and returns its element; nothing re-renders. Every prop that can change (`variant`, `size`,
`loading`, `disabled`, `pressed`, `shape`, `weight`, `href`) accepts a plain value **or** an accessor / signal
(`loading={$saving}`), and only the matching class or attribute updates when it changes.

- `loading` true: the leading icon is replaced by a spinner, the button gets `aria-busy="true"` and becomes disabled
  so a second click cannot send the request twice. When it turns false the icon comes back.
- `disabled` and `loading` both end up in the native `disabled` attribute: a disabled button does not fire clicks and
  is skipped by Tab.
- `pressed` turns it into a toggle: `aria-pressed="true"` / `"false"` plus the pressed look (`is-pressed`: tinted on
  `secondary` / `ghost`, pressed in on filled variants, bolder on `link`). Leave it unset (`undefined`) for an ordinary
  button: then no `aria-pressed` is written at all.
- `href` changes the element: inside the app it renders the router's `Link` (client-side navigation, no page reload);
  an address with a scheme (`https://…`, `mailto:…`) or `//…`, or an app without a router, renders a plain `<a>`.
- Any prop the Button does not know (`onClick`, `on:click`, `title`, `aria-*`, `data-*`, `id`, `style`) is passed to
  the `<button>` / `<a>` unchanged.
- The spinner is a real `Spinner` part, so `m:parts={{ Spinner: { … } }}` on a parent reaches it.

## Props

- `children` — the label, rendered inside `.m-btn-label`. Text, or any node.
- `variant` — the look. `"secondary"` (default): neutral outlined button for most actions. `"primary"`: the theme's
  filled main action; use one per area. `"ghost"`: no border or fill until hovered, for toolbars and low-priority
  actions. `"danger"`: destructive actions (delete, revoke). `"dark"`: filled with the text colour (ink), for strong
  contrast on light surfaces. `"link"`: no padding, fill or border; it inherits the surrounding font and flows inside a
  sentence like a link while still being a button. Accepts a signal.
- `size` — `"sm"`, `"md"` (default) or `"lg"`. Height, padding and font size change; the icons follow.
- `weight` — the label's font weight in the theme font: `"light"`, `"regular"`, `"medium"` (default), `"strong"`. It is
  written into the inline style, so it costs no CSS; your own `style` is kept.
- `icon` / `iconEnd` — an icon before / after the label: an icon object from `march/icons`, an icon name, or any node.
- `loading` — `true` while work is in progress: spinner, `aria-busy`, disabled. Pass the signal of your request
  (`loading={$saving}` or `loading={save.pending}`).
- `spinner` — what shows while loading. `true` (default) the built-in Spinner in place of the icon; `false` keeps the
  icon (the button is still disabled and busy); a node or icon draws your own mark (an icon is rotated).
- `disabled` — not clickable, dimmed, out of the Tab order. Accepts a signal (`disabled={!$valid}`).
- `pressed` — `true` / `false` makes it a toggle button (see above); unset is a plain button.
- `shape` — `"pill"` gives fully rounded ends (badges like "12 new posts", floating actions).
- `block` — `true` stretches it to the full width of its container (mobile forms, dialogs). Not reactive.
- `href` — a route of the app (`"/settings"`) or an external address. Renders a link instead of a button.
- `type` — `"button"` (default), `"submit"` or `"reset"`. The default is `"button"` on purpose: inside a `<form>` an
  untyped HTML button would submit it.
- `class` — extra classes on the element (a string, array or object, like everywhere in March).

## Events

Pass `onClick={fn}` or `on:click={fn}`; the handler receives the native `MouseEvent`. Every other DOM event works the
same way (`onFocus`, `onKeyDown`…). Buttons fire `click` on Enter and Space too, so one handler covers mouse and
keyboard.

## Example

```tsx
import { Button } from "march/ui";
import { plus, arrowRight } from "march/icons";

function ProjectBar(props: { create: () => Promise<void>; showAll: () => void }) {
  let $busy = false;
  let $wrap = false;
  const create = async () => {
    $busy = true;
    try { await props.create(); } finally { $busy = false; }
  };
  return <div class="toolbar">
    {/* main action: shows a spinner and blocks double clicks while the request runs */}
    <Button variant="primary" icon={plus} loading={$busy} on:click={create}>New project</Button>
    {/* a toggle: aria-pressed follows the signal */}
    <Button variant="ghost" pressed={$wrap} on:click={() => { $wrap = !$wrap; }}>Wrap lines</Button>
    {/* looks like a button, navigates like a link */}
    <Button href="/docs" iconEnd={arrowRight}>Read the docs</Button>
    <p>3 comments. <Button variant="link" on:click={props.showAll}>View all</Button></p>
  </div>;
}
```

## Accessibility and keyboard

It is a native `<button>`, so it is focusable, activates with Enter and Space, and screen readers announce it as a
button with its label. A focus ring shows on keyboard focus only. `aria-busy` is set while loading and `aria-pressed`
when `pressed` is given. With `href` it is a link (announced as a link, activated with Enter). If the label is only an
icon, use IconButton or add `aria-label`.

## Common mistakes

- Reading the signal once: `loading={$busy}` stays live; `loading={$busy.peek()}` is read once and never updates.
- Expecting `disabled` or `loading` to stop a button that has `href`: a link has no disabled state; they are ignored
  there. Remove the `href` (or render a plain Button) while it must not be used.
- Writing `type="submit"` and also calling `form.submit()` in `onClick`: the form is submitted twice. Pick one.
- Using several `primary` buttons side by side: the main action no longer stands out. Use `secondary` / `ghost` for the
  others.
- Wrapping Button in your own `SmallButton` component to change defaults: use `intercept(Button, …)` or `extend`
  (see the core docs) instead.
