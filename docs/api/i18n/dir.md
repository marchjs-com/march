`dir` tells you which way the active language is written: `"ltr"` (left to right: English, Turkish, German) or `"rtl"`
(right to left: Arabic, Hebrew, Persian, Urdu…). It is a computed value that follows the `locale` signal, so it changes
the moment `setLocale()` switches language. March already writes it to `<html dir>` for you; you read `dir` yourself
when a part of the page needs the direction explicitly (an iframe, a canvas, a chart, a popup attached to `document.body`).

## When to use

- Setting `dir` on an element that lives outside the normal flow of `<html>`, or on a container whose layout you compute
  in JavaScript (a custom slider, a carousel that scrolls by pixels).
- Choosing which way an arrow or a slide animation points.
- For ordinary layout you usually need nothing: use CSS logical properties (`margin-inline-start`, `inset-inline-end`)
  and the browser flips them from `<html dir>`.
- To change the language itself, use `setLocale()`; `dir` is read-only.

## How it works

`dir` is a function (`dir()`), a computed over `locale()`. It takes the part of the locale before a `-` (`"ar-EG"`
becomes `"ar"`) and checks it against a fixed list of right-to-left languages: `ar`, `he`, `fa`, `ur`, `ps`, `yi`, `dv`,
`ku`, `sd`, `ug`. Anything else is `"ltr"`. Because it is reactive, reading it inside JSX, a `computed` or an `effect`
re-runs that code when the language changes. `setLocale()` also copies the current value into `<html dir>` (and the
language into `<html lang>`), so the page flips without any code of yours.

## Returns

`"ltr" | "rtl"`. No parameters. Outside a reactive scope it returns the current value once.

## Example

```tsx
import { dir, setLocale } from "march/i18n";

function Carousel(props: { children: unknown }) {
  // `dir()` is read in a getter, so the attribute follows the language
  return (
    <div dir={dir()} class="carousel">
      <button on:click={() => setLocale("ar")}>Arabic</button>
      <span>{dir() === "rtl" ? "←" : "→"}</span>
      {props.children}
    </div>
  );
}
```

## Common mistakes

- Reading `dir` without calling it: `dir === "rtl"` is always false because `dir` is a function. Write `dir()`.
- Hardcoding `"ltr"` in a layout: the page then ignores the language switch. Prefer logical CSS properties.
- Expecting a language that is not in the list to be right-to-left; the list is fixed.
