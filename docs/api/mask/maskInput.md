`maskInput(el, spec, options?)` runs a mask on a real `<input>` element. It is the engine under `TextInput mask` and
`use:mask`: you give it the input and a mask, and every typing, deleting, pasting, drop, cut, autofill and undo goes
through the mask while the caret stays where the person expects it. It returns a controller to read the state and
set a value from outside.

## When to use

- A mask on any plain `<input>` you control, or in your own component: **maskInput**.
- In ordinary forms: `<TextInput mask="…" />` or `<input use:mask="…" />`; they call this for you, clean up on
  disposal and add the refused-character shake.
- Only formatting values (no input): `formatMask`, `unmask`, `maskInfo`.

## Parameters

- `el` — an `HTMLInputElement`.
- `spec` — any `MaskSpec` (see `compile`).
- `options.placeholder` — `"lazy"` (default: separators appear as you type), `"eager"` (the whole template is in the
  field while it is focused or has a value: `(___) ___`), `"ghost"` (like lazy; the caller draws the rest faded), `"none"`.
- `options.value` — what `onChange` gets: `"raw"` (default), `"masked"` (display text) or `"parsed"` (a number, an ISO date).
- `options.onChange(value, state)` — the value changed. `onComplete(state)` — every required slot has just been
  filled. `onReject(text, state)` — typed or pasted characters were refused. `onUpdate(prev, next, cause)` — after every
  change; `cause` is `"type"`, `"delete"`, `"paste"`, `"set"`, `"undo"` or `"blur"` (for animations).
- `options.history` — the input's own undo/redo (Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z); default `true`, since rewriting the value
  breaks the browser's native one.

## Returns: the controller

- `state()` — a reactive getter: `{ text, raw, complete, pos, rest, error, value, name }`. Read it in an effect or in JSX.
- `set(value)` — set the value from code (raw, masked or parsed, as `value` says); it does not call `onChange`.
- `setMask(spec)` — switch to another mask; the raw value is placed into it.
- `undo()`, `redo()` — return `false` when there is nothing to do. `mask()` — the compiled mask. `destroy()` — remove listeners.

## How it works

Every edit arrives from `beforeinput`, is applied to the raw value by the mask and written back with the right caret;
IME composition is left alone until it ends. Attributes the mask suggests (`inputmode`, `autocomplete`, `dir`) are set when
the element has none of its own. On blur the mask tidies the value (`commit`: pad decimals, clamp a number) and the
error is shown for any value. A value already in the field is parsed when the controller starts. Inside a component it cleans up
with the owner; outside call `destroy()`.

## Example

```tsx
import { onCleanup } from "march";
import { maskInput } from "march/mask";
import { cardNumber } from "march/mask/presets";

function CardField() {
  let $type = "";
  let $ok = false;
  return <label>Card
    <input
      ref={(el) => {
        // $type shows "amex" / "visa" once the first digits are known
        const m = maskInput(el, cardNumber(), {
          placeholder: "eager",
          onUpdate: (_, next) => { $type = next.name ?? ""; $ok = next.complete && !next.error; },
        });
        onCleanup(() => m.destroy());
      }}
    />
    <span>{$type}</span>
  </label>;
}
```

## Common mistakes

- Writing `el.value = …` yourself: use `set()`; direct writes bypass the state (they are parsed again, but the history
  and callbacks are out of step).
- Forgetting `destroy()` outside a component: the listeners stay on the element.
- Calling it with a new inline spec on every render: build the mask once (see `compile`).
