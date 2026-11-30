`menuItems(panel)` returns the menu entries inside a menu panel that can receive focus, in document order. It looks for
elements with `role="menuitem"`, `role="menuitemcheckbox"` or `role="menuitemradio"` and drops the ones whose
`disabled` property is true. The result is the list that keyboard navigation moves through: `Menu` uses it to focus the
first or last entry when the menu opens (↓ / ↑ on the trigger) and passes it to `roving()` so ↑ ↓ Home End move
between entries; `ContextMenu` uses it to focus the first entry when it opens.

It is an internal building block exported for component authors who build their own menu-like panel. In app code,
`Menu` and `ContextMenu` already do this.

## Parameters

- `panel` — the panel element, or `undefined` (before the panel exists). Separators, headings and other elements
  without a menu item role are ignored.

## Returns

An array of `HTMLElement`s, possibly empty. With `undefined` it returns `[]`, so you can call it safely before the
panel is mounted.

## Example

A small custom menu panel that moves focus over the same entries March's menus do:

```tsx
import { For } from "march";
import { menuItems } from "march/ui";

function ColorMenu(props: { colors: string[]; pick: (c: string) => void }) {
  let panel: HTMLElement | undefined;
  // move focus to the next / previous enabled entry, wrapping at the ends
  const move = (e: KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = menuItems(panel);
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next]?.focus();
  };
  return <div role="menu" on:keydown={move}
    ref={(el: HTMLElement) => { panel = el; queueMicrotask(() => menuItems(panel)[0]?.focus()); }}>
    <For each={props.colors}>{(c) => <button role="menuitem" tabindex="-1" on:click={() => props.pick(c())}>{c()}</button>}</For>
  </div>;
}
```

## Common mistakes

- Expecting elements with `aria-disabled="true"` to be skipped: only the `disabled` property counts (a disabled
  `<button>`). A link entry marked `aria-disabled` stays in the list.
- Caching the result: entries change between openings; call it when a key is pressed.
