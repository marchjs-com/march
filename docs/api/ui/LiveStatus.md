`LiveStatus` is a line of text that tells screen-reader users what just changed: "3 selected", "21–40 of 120",
"Moved to 14 November". Sighted users see a change happen (a row turns blue, an event jumps to another day); people who
use a screen reader do not, unless the page says it. LiveStatus is a polite live region (`role="status"`), so whenever
its text changes the reader speaks the new text without moving focus. It can be visible (a counter useful to
everyone) or only read (`visible={false}`), and it can carry a hint line ("Drag an event to move it") that a widget
points at with `aria-describedby`.

## When to use

- A count or a position that changes while the person works (selection, page range, filter result): **LiveStatus**,
  visible.
- A change sighted users already see (a drag, a reorder, a resize): LiveStatus with `visible={false}`.
- A one-off message with no place on screen ("Copied", "Saved"): call `announce()` from `march/managers` instead; it
  needs no element.
- A message the person must notice and maybe act on: **Alert** or **toast**.
- A whole area loading: **Loader** (it is already a status).

## How it works

`LiveStatus` runs once. It creates the status element (a `<span>` by default) with `role="status"` and `aria-live`,
and puts `text` (or the children) inside it. `text` is read once, when LiveStatus is created: in JSX pass a
function (``text={() => `${$n} selected`}``; with `h()` a signal works too) and the element's content updates in place
whenever it changes; that change is what the screen reader announces. A plain value, even `text={$n}` or a template
string built from a signal, stays as it was first read.

- A live region must already be on the page before its text changes; a region that appears together with its text is
  often not read. So render LiveStatus once, always, and change only its text.
- `visible={false}` adds `m-sr-only`: the element is clipped to nothing but stays in the accessibility tree (not
  `display: none`), so it is still read. `visible` may be toggled through a getter.
- With `help`, a `<p class="m-live-status-help">` is rendered first and LiveStatus returns both elements
  (`[hint, status]`). Give it `helpId` and put `aria-describedby={helpId}` on the widget: the hint is read once when
  focus enters the widget, while the status is read on every change.
- Other attributes (`id`, `data-*`) go to the status element. The status takes the text style of where it sits; only
  the hint has its own small muted style.
- `as`, `politeness` and `help` are read once, when it is created (a `help` accessor still updates its words).

## Props

- `text` — what is said: a string, a node, or an accessor (a function) for text that changes. The children are used
  when `text` is not given.
- `visible` — `true` (default) shows the text; `false` hides it visually but keeps it read.
- `politeness` — `"polite"` (default): spoken after what the reader is saying. `"assertive"`: interrupts; keep it for
  errors that must be heard now.
- `as` — the element: `"span"` (default), `"div"` or `"p"`.
- `help` — a hint line before the status: text, a node or an accessor. `false` or unset: none.
- `helpId` — the id of the hint line, for `aria-describedby` on the widget.
- `helpClass` — an extra class on the hint line.
- `class` — extra classes on the status element.

## Example

```tsx
import { LiveStatus } from "march/ui";
import { Checkbox } from "march/forms";

function FileList(props: { files: { id: string; name: string }[] }) {
  let $selected: string[] = [];
  const toggle = (id: string) => {
    $selected = $selected.includes(id) ? $selected.filter((x) => x !== id) : [...$selected, id];
  };
  return <section aria-describedby="files-help">
    <ul>
      <For each={props.files} key="id">{(f) =>
        <li><Checkbox label={f().name} value={$selected.includes(f().id)} onChange={() => toggle(f().id)} /></li>}
      </For>
    </ul>
    {/* rendered once; text is an accessor, so only its words change and every change is announced */}
    <LiveStatus as="p" text={() => `${$selected.length} of ${props.files.length} selected`}
      help="Tab moves between files; Space selects one." helpId="files-help" />
  </section>;
}
```

## Accessibility and keyboard

`role="status"` with `aria-live`: polite by default, assertive on request. The element is not focusable and has no
keyboard behaviour; it only speaks. A hidden status is clipped with `m-sr-only`, never removed. Keep the text short and
complete ("3 of 12 selected", not "3"), because it is read without the surrounding layout. The hint line is a plain
paragraph, read through `aria-describedby` when the widget gets focus.

## Common mistakes

- Rendering the LiveStatus only when there is something to say (`<If when={$msg}>`): the region appears with its
  text and is often not announced. Keep it on the page and set the text.
- Using `assertive` for counters: every selection interrupts the reader. Use the default `polite`.
- Hiding it with `display: none` or `hidden`: then it is never read. Use `visible={false}`.
- Writing ``text={`${$n} selected`}``: the prop is read once, so the text never changes and nothing is announced.
  Pass a function: ``text={() => `${$n} selected`}``. The same holds for `text={$moved}`.
