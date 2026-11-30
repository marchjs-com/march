`Dynamic` renders a component (or an HTML tag) that you **choose at runtime**. You give it the thing to render in
`component`, plus any props you want passed to it, and it draws it. When `component` changes, the old one is thrown
away and the new one is drawn.

## When to use

- The component to show depends on data: a form field of type `"text" | "select" | "date"`, a block from a CMS, a tab
  whose content is a component stored in a list.
- The tag name depends on a prop: `<Dynamic component={$level > 1 ? "h3" : "h2"}>`.
- You know the component at write time: just write `<Chart />`. Several known alternatives with conditions: `If` or
  `Switch`. Loading a component's code on demand: `lazy` from `march/lazy`.

## How it works

`Dynamic` returns a function, so March treats it as a live region. Inside, it reads `props.component` (tracked) and
draws:

- a **string**: that HTML tag, created with `h(tag, rest)` (`"h3"`, `"section"`);
- a **component function**: `h(Component, rest)`; the component runs once, like any component;
- **`null`, `undefined` or `false`**: nothing.

`component` may be a plain value, a signal or a function (`MaybeFn`). Whenever it changes, the previous output is removed
and its owner disposed (effects, listeners and `onCleanup` run) and the new one is created.

`rest` is every prop except `component`, including `children`. It is copied with an object spread, which **reads each
prop once, at the moment the component is drawn**, and that read happens inside the live region: a signal that a
forwarded prop reads makes `Dynamic` draw the component again. Keep forwarded props steady (constants, or values that rarely change). When you need finer updates, render the component directly.

The component body itself runs `untrack`ed: signals it reads while building do not make `Dynamic` redraw.

## Props

- `component` — what to render: tag name, component, or `null` / `undefined` / `false` for nothing. Value, signal or
  function. Required.
- any other prop — forwarded to the rendered tag or component unchanged.

## Example

```tsx
import { Dynamic } from "march";

function TextInput(props: { label: string }) { return <label>{props.label} <input type="text" /></label>; }
function DateInput(props: { label: string }) { return <label>{props.label} <input type="date" /></label>; }
const fields = { text: TextInput, date: DateInput };

function FormField(props: { type: keyof typeof fields; label: string }) {
  // a different component per type; it is swapped when `type` changes
  return <Dynamic component={fields[props.type]} label={props.label} />;
}

function Heading(props: { level: number; children?: unknown }) {
  // a tag chosen at runtime
  return <Dynamic component={`h${props.level}`}>{props.children}</Dynamic>;
}
```

## Common mistakes

- Passing a component **call** (`component={Chart()}`) instead of the component (`component={Chart}`).
- Putting a long `If`/`else if` chain here when the choices are known: `Switch` is easier to read.
- Expecting a state of the old component to survive a change of `component`: it is a new instance.
- Forwarding a fast-changing signal as a prop: the component is drawn again each time (see How it works).
