`hotkeys` is where keyboard shortcuts of the app live. You bind a key combination to a function (`mod+k` opens search,
`g h` goes home), group bindings into scopes that are active only in certain parts of the app (an editor, a map), and read
a reactive list of every described shortcut for a help screen. It watches keys on the whole document, so you do not
attach listeners to elements.

## When to use

- App-wide shortcuts and the ones that belong to one screen: `hotkeys.bind(...)`.
- A shortcut that should also show in menus and the command palette, with a permission check or an undo: define a
  `command` with a `shortcut` instead; it uses this manager.
- A key that acts on a focused widget only (arrow keys in a list): handle `on:keydown` on that element, or use
  `focus.roving`.

## How it works

`hotkeys` is a thin object that forwards to one instance (created on first use) with a single `keydown` listener on
`document`.

- **Combos.** `"mod+s"`, `"shift+?"`, `"alt+enter"`: modifiers joined with `+`; `mod` is ⌘ on Apple devices and Ctrl
  elsewhere. A **sequence** is chords separated by spaces: `"g h"`. The next key must come within `sequenceTimeout`
  (default 1000 ms) or the sequence is dropped; `pending()` shows what was typed so far.
- **Which binding runs.** The newest binding for the same keys wins. If `"g"` and `"g h"` both exist, `g` waits: if
  nothing follows within the timeout, the short one runs.
- **Typing and modals.** While focus is in an input, textarea, select or editable element, bindings are skipped unless
  `inInputs: true`. While a modal layer (dialog, drawer, palette) is open, only bindings with `modal: true` run. IME
  composition and already-`defaultPrevented` events are ignored.
- **Scopes.** A binding with `scope: "editor"` runs only while `hotkeys.enter("editor")` is active; bindings without a
  scope are global. `enter(name, { exclusive: true })` pauses the global ones while it is the top scope.
- **Cleanup.** `bind` and `enter` return the function that undoes them, and inside a component that happens
  automatically when the component goes away.

## API

- `bind(combo, fn, opts?)` → `unbind`. Options: `description`, `group` (a string or a function, for translated text),
  `scope`, `inInputs`, `modal`, `when(e)`, `preventDefault` (default true).
- `enter(scope, { exclusive? })` → `leave`. `scopes()` lists the entered ones.
- `list()` — bindings that have a `description`, as `{ combo, label, description, group, scope, active }`; `active` says
  whether it would run now.
- `pending()`, `pause()`, `resume()`, `paused()`, `trigger(combo)` (run a binding as if pressed; returns whether one ran).

## Example

```tsx
import { hotkeys } from "march/managers";
import { navigate } from "march/router";

export function Notes() {
  // bound while this component is mounted, removed when it unmounts
  hotkeys.bind("mod+s", saveNote, { description: "Save note", group: "Notes", inInputs: true });
  hotkeys.bind("g n", () => navigate("/notes"), { description: "Go to notes", group: "Navigation" });

  // "n" works only while the "notes" scope is entered (left automatically with the component)
  hotkeys.enter("notes");
  hotkeys.bind("n", newNote, { scope: "notes", description: "New note" });

  return <NoteList />;
}

// a help list
export const shortcutList = () => hotkeys.list().map((h) => `${h.label}: ${h.description}`);
```

## Common mistakes

- Binding a plain letter without checking for typing: by default it is skipped inside inputs, which is usually right; add
  `inInputs: true` only for chords like `mod+s`.
- Two bindings with the same keys in different components: the newest wins, silently. Use scopes.
- Expecting shortcuts to work under an open dialog: set `modal: true` for the ones that should.
