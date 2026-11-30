`key()` registers a keyboard shortcut for the whole page: `key("mod+k", openPalette)` runs `openPalette` when the person
presses Ctrl+K (⌘K on a Mac), no matter which element has the focus. It is the one place March keeps shortcuts, so the
command palette, menus and help dialogs can list and show the same ones.

## When to use

- A page-wide shortcut: open a search, save, close a panel, jump somewhere.
- A shortcut that exists only while a component is on screen: call `key()` inside the component and it is removed with it.
- A shortcut that belongs to one element only (an editor reacting while it has the focus): a normal `on:keydown` on that
  element is simpler.
- An **action()** you also show in menus: give the action `key: "mod+backspace"`; the menu and palette register and
  label it for you.

## How it works

The first call installs one `keydown` listener on `document`; every shortcut is an entry in a shared list.

- On a key press the list is walked **newest first**; the first entry that matches (modifiers and key, see `parseKey`),
  passes its checks, and runs wins. Only one shortcut runs per key press, so a later registration overrides an earlier
  one for the same combination.
- Presses already handled (`defaultPrevented`) or during text composition (IME) are ignored.
- While the focus is in an `<input>`, `<textarea>`, `<select>` or an editable element, shortcuts do **not** run unless
  you passed `inInputs: true`.
- `when(e)` is a last check; return false and the entry is skipped (the next older match may run).
- By default the browser's own action is prevented before `fn` runs (`preventDefault: false` leaves it alone).
- With an owner (inside a component), the shortcut is removed when the component is disposed. Outside one, call the
  returned function yourself.

## Parameters

- `combo` — `"mod+k"`, `"shift+?"`, `"/"`, `"alt+arrowup"`. `mod` is ⌘ on Apple devices, Ctrl elsewhere. One chord only; sequences like `"g u"` are
  not supported.
- `fn(e)` — called with the `KeyboardEvent`.
- `opts.when` — extra condition on the event.
- `opts.description` — a string or a function returning one (so it can be translated). A shortcut with a description is
  listed by `shortcuts()`; without one it stays out of help lists.
- `opts.group` — a heading for `shortcuts()` (for example "Editor").
- `opts.inInputs` — also run while typing in a field (default false).
- `opts.preventDefault` — default true.

## Returns

A function that removes the shortcut.

## Example

```tsx
import { key, shortcuts } from "march/ui";

function Notes(props: { save: () => void }) {
  let $helpOpen = false;
  // removed automatically when Notes is removed from the page
  key("mod+s", props.save, { description: "Save", group: "Notes", inInputs: true });
  key("?", () => { $helpOpen = !$helpOpen; }, { description: "Show shortcuts" });
  return <div>
    <textarea />
    <If when={$helpOpen}>
      <ul>
        <For each={shortcuts()}>{(s) => <li>{s().label}: {s().description}</li>}</For>
      </ul>
    </If>
  </div>;
}
```

## Common mistakes

- Registering the same combination in two places and being surprised that only the newest runs.
- Forgetting `inInputs: true` for a "save" shortcut that should also work while typing in a form field.
- Calling `key()` in an event handler or a timer: there is no owner then, so it is never removed unless you keep the
  returned function and call it.
- Expecting sequences or key-up handling: it handles single chords on key down.
