`SearchBox` is the search field: a magnifier icon, the input, a clear button that appears once there is text, and an
optional shortcut hint ("/") at its end. It solves the small problems every search box has: it waits until the person
pauses typing before it reports the text (a debounce, 250 ms by default) so you do not query the server on every key,
Enter searches at once, Escape clears, and a keyboard shortcut can focus it from anywhere on the page. It can also be the
input of a combobox that steers a list of results below it.

## When to use

- Filtering a list or table, searching a page, a command palette input: **SearchBox**.
- Choosing a value from suggestions as part of a form: **Combobox** (it keeps the chosen value, SearchBox only text).
- A plain text field in a form: **TextInput** (`type="search"` if you want the browser's search keyboard).
- A full search experience with result groups: SearchBox with an **OptionList** using `keysFrom`.

## How it works

The component runs once and returns a `div` with `role="search"` (a landmark) around an `<input type="search">`.

- The box keeps the typed text in its own signal so it shows every keystroke immediately. `onInput(text)` gets every
  keystroke. The value you bound and `onSearch(text)` get the **debounced** text: `debounce` ms after the last
  keystroke (`0` = at once). Enter and the clear button cancel the wait and send at once; Enter also calls `onEnter`.
- `value` may be a signal (written two-way), `bind:value`, or a value / accessor to follow. When it changes from
  outside, the input shows the new text.
- Escape in a non-empty box clears it (and stops the key there); in an empty box Escape passes on, so a dialog around it
  can close.
- `shortcut` registers a key with March's key manager (`true` = "/"); pressing it focuses the box. The hint shows the
  combo unless `shortcutHint` says otherwise. The registration is removed with the component.
- **Combobox mode.** With `controls` (the id of a list) the input gets `role="combobox"`, `aria-controls`,
  `aria-expanded` (`expanded`, default `true`) and `aria-activedescendant` (`activeDescendant`). Arrow keys reach you
  through `onKeyDown`, which runs before the box's own Escape / Enter; `preventDefault()` there skips them.
- The debounce timer is cancelled when the component is removed.

## Props

- `value` / `bind:value` — the text (signal, value or accessor).
- `onSearch` — `(q) => void`, debounced; at once on Enter and on clear.
- `onInput` — `(q) => void`, every keystroke. `onEnter` — `(q) => void` on Enter.
- `debounce` — ms, default `250`; `0` writes every keystroke at once.
- `placeholder` — default "Search…". `label` — accessible name (default the placeholder, else "Search").
- `size` — `"md"` (default) or `"sm"`. `variant` — `"field"` (default) or `"plain"` (no border or ring).
- `icon` — `true` (magnifier), `false`, or your own icon / node.
- `clear` — `true`, `false`, or your own icon for the clear button; `clearLabel` — its name ("Clear search").
- `shortcut` — `true` ("/") or a combo (`"mod+k"`); `shortcutHint` — `false` hides the hint, a string shows another.
- `inputRef` — `(el) => void` with the input; `inputClass` — extra class on it; `id` — the input's id.
- `onKeyDown` — keys of the input, before the box's own handling.
- `controls`, `activeDescendant`, `expanded` — combobox wiring (see above).
- `disabled` — boolean or accessor. `class` — on the wrapper. Colour comes from `m:color`.

## Events

`onInput(q)` per keystroke, `onSearch(q)` after the pause (or at once on Enter / clear), `onEnter(q)` on Enter,
`onKeyDown(e)` for every key.

## Example

```tsx
import { SearchBox } from "march/ui";
import { For, If, Else } from "march";

function MemberDirectory(props: { find: (q: string) => Promise<{ id: string; name: string }[]> }) {
  let $q = "";
  let $results: { id: string; name: string }[] = [];
  return <section>
    {/* "/" focuses the box from anywhere; the server is asked 300 ms after typing stops */}
    <SearchBox bind:value={$q} debounce={300} shortcut placeholder="Search members"
      onSearch={async (q) => { $results = q ? await props.find(q) : []; }} />
    <If when={$results.length}>
      <ul><For each={$results} key="id">{(m) => <li>{m().name}</li>}</For></ul>
      <Else><p>{$q ? "No member matches" : "Type a name"}</p></Else>
    </If>
  </section>;
}
```

## Accessibility and keyboard

The wrapper is a `search` landmark; the input has an accessible name (`label`, else the placeholder, else "Search").
The clear button is an IconButton with its own name and puts focus back in the input. Escape clears a filled box first
and only then reaches a dialog around it. The shortcut hint is decorative (`aria-hidden`); the shortcut itself is
listed with the app's other keys. As a combobox the input carries `role="combobox"`, `aria-controls`, `aria-expanded`
and `aria-activedescendant`.

## Common mistakes

- Expecting `bind:value` to change on every keystroke: it follows the debounced text; use `debounce={0}` for live
  filtering of a local list, or `onInput`.
- Fetching in `onInput`: that runs on every key; fetch in `onSearch`.
- Giving only a placeholder in a toolbar with several boxes: set `label` so each box has a distinct name.
- Setting `shortcut` on several boxes on one page: they all listen to the same key and only one can end up
  focused; give each its own combo.
