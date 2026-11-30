`Dropdown` is a button that opens a floating panel with **any** content you choose: a small filter form, a column
picker, a date range, a colour palette, a "What's this?" explanation. It uses the same trigger as `Menu` (a `Button`
or an `IconButton`, with the same `label`, `icon`, `trigger`, `variant`, `size`, `placement` props), but the panel is
a dialog-like popover instead of a list of menu items, so it may contain inputs, buttons and text.

## When to use

- Content that is not a list of commands, shown next to a button: **Dropdown**.
- A list of commands or links: **Menu** (menu roles, arrow-key navigation, check marks, actions).
- A panel with a title bar, a close button and a footer, or one opened from any element: **Popover**, which Dropdown
  is built on.
- A short hint on hover or focus: **Tooltip** (or `m:tip`).
- Content that needs the user's full attention or a lot of room: **Dialog** / **Drawer**.

## How it works

Dropdown returns two nodes: the trigger and the panel region. It keeps one signal, "open".

- The trigger carries `aria-haspopup="dialog"`, `aria-expanded` and `aria-controls` pointing at the panel. A click
  opens; a second click closes. ↓ / ↑ on the trigger do nothing special (that is Menu's behaviour).
- The panel is a `PopoverPanel` with `role="dialog"`, named by `label`, placed by the trigger (`placement`, default
  `bottom-start`, flips when there is no room) in the floating layer. Escape closes it and returns focus to the trigger;
  a press outside closes it.
- The content is created **each time the panel opens** and removed when it closes, so fields start fresh on every
  opening and effects inside are cleaned up on close. Keep values you want to survive in signals outside the Dropdown.
- `children` may be a function with a parameter: it receives `close(refocus?)`. Call `close()` from a "Done" or
  "Apply" button; `close(true)` also moves focus back to the trigger.
- Focus is **not** moved into the panel when it opens; the panel itself is focusable (`tabindex="-1"`). If the content
  starts with a field the user should type in, focus it yourself (for example with `autofocus`).

## Props

- `children` — the panel content, or `(close) => content`.
- `label` — trigger text and the accessible name of the trigger and the panel (string or accessor).
- `icon` — draws an icon-only trigger (`IconButton`); `label` becomes its name.
- `trigger` — your own trigger content (a node, or a string used as text).
- `variant` / `size` — the trigger's Button look (default `secondary`) and size (`sm`, `md` default, `lg`).
- `disabled` — the trigger cannot be pressed (boolean or accessor).
- `placement` — where the panel opens: `"bottom-start"` (default), `"bottom-end"`, `"top-start"`… It flips when there
  is no room.
- `class` — classes on the trigger. `panelClass` — a class on the panel (added to `m-dropdown`), for its width or
  padding.

## Example

```tsx
import { For } from "march";
import { Dropdown, Button, Chip } from "march/ui";
import { filter } from "march/icons";

function StatusFilter(props: { statuses: string[]; apply: (picked: string[]) => void }) {
  let $picked: string[] = [];
  const flip = (s: string) => { $picked = $picked.includes(s) ? $picked.filter((x) => x !== s) : [...$picked, s]; };
  return <Dropdown label="Filter" trigger={<>Filter ({$picked.length})</>} panelClass="filter-panel">
    {(close: (refocus?: boolean) => void) => <div class="filter-body">
      {/* state lives outside the panel, so it survives closing */}
      <For each={props.statuses}>{(s) => <Chip selected={$picked.includes(s())} onClick={() => flip(s())}>{s()}</Chip>}</For>
      <Button variant="primary" size="sm" icon={filter} on:click={() => { props.apply($picked); close(true); }}>
        Apply
      </Button>
    </div>}
  </Dropdown>;
}
```

## Accessibility and keyboard

The trigger is a native button with `aria-haspopup="dialog"` and `aria-expanded`; Enter and Space open it. The panel
is `role="dialog"` with the label as its name. Escape closes and returns focus to the trigger; `close(true)` from your
own button does the same. Because opening does not move focus, make sure keyboard users can reach the content: focus
the first field yourself, or keep the panel's content short and reachable.

## Common mistakes

- Writing `children` as `() => content` (no parameter) and expecting `close`: only a function **with** a parameter is
  called with `close`; a parameterless function is treated as reactive content.
- Storing form state in `let $x` inside the panel function: it is recreated on every opening. Declare it outside.
- Putting a list of commands in a Dropdown: screen readers do not hear a menu. Use `Menu`.
- Forgetting `label` on an icon-only Dropdown: the trigger has no name.
