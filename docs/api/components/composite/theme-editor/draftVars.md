`draftVars(draft, mode)` returns the CSS custom properties a draft sets in one mode as a plain object
(`{ "--m-bg": "#f6f7f9", … }`), so you can write them on any element with `setStyle` and see the theme there without a
stylesheet. `ThemeEditor` uses it for its preview scope, and `registerDraft` / `applyDraft` use it for the page.

## When to use

- Preview a theme inside one element (a card, a device frame): **draftVars** and `setStyle(el, vars)`, with
  `data-m-theme="<id>"` on the element.
- The whole app: **applyDraft**.
- A file to ship: `draftCss` or `themeCss(draftToTheme(d))`.

## How it works

It builds the stylesheet with `themeCss(draftToTheme(draft, true))` (all tokens) and reads the variables back from the
rule blocks: the first block holds the light mode, and for `"dark"` the last block's values are laid over it. The
result has `--m-…` names and `color-scheme`. Generating and parsing CSS costs a little work, so compute it in an
effect that depends on the draft and not on every pointer move.

## Parameters

- `draft` — a `ThemeDraft`.
- `mode` — `"light"` or `"dark"`.

## Returns

`Record<string, string>` of custom property names to values.

## Example

```ts
import { effect } from "march";
import { setStyle } from "march/core";
import { draftVars } from "march/components/composite/theme-editor";
import type { ThemeDraft } from "march/components/composite/theme-editor";

declare const draft: () => ThemeDraft; // a signal or accessor holding the draft
const frame = document.querySelector<HTMLElement>("#device")!;
effect(() => setStyle(frame, draftVars(draft(), "dark"))); // follows every edit
```

## Common mistakes

- Removing the theme by passing `{}`: variables written earlier stay; set the old keys to `null` (as the editor does).
- Forgetting `data-m-theme`: selectors and component rules that depend on the theme id need it on the element.
