`audit` scans a piece of the page for common accessibility mistakes and returns them as a list. It is a quick
developer check: "which images have no alt text, which buttons have no name, which fields have no label?". It is not a
replacement for a full audit tool or for testing with a screen reader, but it catches the cheapest and most frequent
problems in a second. `a11y.audit(root)` is the same function bound to the manager.

## When to use

- During development or in a test: run it on a page or a component's root and expect an empty list.
- In a devtools panel or an "accessibility report" screen of your own.
- Not for fixing things at runtime, and not as proof of compliance: it only checks the rules below.

## Parameters and returns

`audit(root?: Element): A11yIssue[]`. With no root, `a11y.audit()` uses `document.body`; the bare `audit(undefined)`
returns `[]`. Each finding is `{ rule, message, el }`: `rule` is a stable id, `message` is English text (the UI
translates it with `t()`), `el` is the offending element. Elements inside `[hidden]` or `[inert]` are skipped. The
rules:

- `img-alt`: an `<img>` without an `alt` attribute (an empty `alt=""` is fine: that marks it decorative).
- `name`: a `button`, `a[href]` or element with role `button`, `link`, `menuitem` or `tab` with no accessible name
  (from `aria-labelledby`, `aria-label`, `title`, text, or an inner image/svg label).
- `label`: an `input`, `select` or `textarea` (except hidden, button, submit, reset, image types) with no `aria-label`,
  `aria-labelledby`, wrapping `<label>` or `label[for]`.
- `duplicate-id`: a second element with an id already seen.
- `tabindex`: a positive `tabindex`, which breaks the natural focus order.
- `heading-order`: a heading that jumps more than one level (h2 then h4).
- `hidden-focus`: focusable content inside `aria-hidden="true"`.

## Example

```ts
import { a11y } from "march/managers";

// In a dev-only effect or a test: log every problem with the element to inspect
const issues = a11y.audit(document.querySelector("#checkout") ?? undefined);
for (const i of issues) console.warn(`[${i.rule}] ${i.message}`, i.el);

// In a test
expect(a11y.audit(container)).toEqual([]);
```

## Common mistakes

- Treating an empty result as "accessible". Colour contrast, focus order, keyboard traps and meaning are not checked.
- Running it before the page has rendered: it inspects the DOM as it is now.
- Showing `message` to end users untranslated. It is English source text; pass it through `t()`.
