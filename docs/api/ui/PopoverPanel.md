`PopoverPanel` is the floating panel of `Popover` without the trigger and without the wrapper element: it places a
panel by an `anchor` you already have and leaves nothing in the page beside it. It is the building block that `Menu`,
`Dropdown` and `ContextMenu` open their panels with, and it is the right tool when the element that opens the panel
already exists and must not be wrapped: a text field that shows suggestions, an editor that opens a panel at the caret,
a canvas that opens a panel at a point.

## When to use

- The anchor is an element you render yourself and the open state is yours: **PopoverPanel**.
- A button that opens a panel: **Popover** (it wires the trigger's click and ARIA for you).
- A list of commands at a pointer position: **ContextMenu**; under a button: **Menu**.

## How it works

`PopoverPanel` takes the props of `Popover` except `trigger` and `class`, and returns an accessor: render it anywhere
in your JSX; it produces nothing while closed and the panel (in a Portal layer) while open. Because there is no
trigger, nobody toggles it for you: in practice you control it with `open` (a signal, or `bind:open`) and close it
from `onOpenChange` / `setOpen`. A press outside the panel and the anchor, or Escape, asks to close with the reason
`"outside"` / `"escape"`. There is no trigger to return focus to, so `close(true)` and Escape do not move focus:
do it yourself in `onOpenChange` if needed.

## Props

The Popover props without `trigger` and `class`. The ones that matter most here: `anchor` (element or accessor; the
panel is placed by it), `open` / `bind:open` / `setOpen`, `onOpenChange(open, why)`, `placement` (default
`"bottom-start"`), `role` (default `"dialog"`), `autoFocus` (default `true`; pass `false` when the anchor is a field
that keeps typing), `flush`, `width`, `title`, `footer`, `panelClass`, `panelProps`, `children`.

## Returns

An accessor (`() => unknown`) to place in JSX.

## Example

```tsx
import { PopoverPanel, TextInput, OptionList } from "march/ui";

function CitySearch(props: { search: (q: string) => string[]; pick: (city: string) => void }) {
  let $q = "";
  let $open = false;
  let input: HTMLElement | undefined;
  const $hits = props.search($q);
  return <div class="city-search">
    <TextInput ref={(el) => { input = el; }} bind:value={$q} onChange={(v) => { $open = v.length > 1; }} />
    {/* the panel hangs on the input; typing continues because autoFocus is off */}
    <PopoverPanel anchor={() => input} bind:open={$open} role="listbox" flush autoFocus={false} motion="none">
      <OptionList keysFrom={() => input} options={$hits.map((c) => ({ value: c, label: c }))} onPick={(c) => { props.pick(c); $open = false; }} />
    </PopoverPanel>
  </div>;
}
```

## Common mistakes

- Leaving out `anchor`: there is no trigger and no wrapper to fall back on, so the panel has nothing to be placed by.
- Leaving out `open` and relying on its own state: without a trigger nothing can open it again (`defaultOpen` only
  opens it once). Control it with `open` / `bind:open`.
