`HYDRATING_ATTR` is the name of an attribute, `"data-m-hydrating"`, that `hydrate()` sets on `<html>` while it builds the
app off-screen. It tells the rest of the page: "what is being rendered is already on screen as prerendered HTML".

## When to use

- You write an entrance animation, a reveal or a counter that should not play on first paint of a prerendered page:
  skip it while `document.documentElement.hasAttribute("data-m-hydrating")`. March's own motion reveal does this.
- In a stylesheet: `html[data-m-hydrating] .fade-in { animation: none }`.
- You do not set it yourself; `hydrate()` does.

## How it works

`hydrate()` sets the attribute just before rendering the app into an off-screen box and removes it at the swap, when the
live nodes replace the prerendered ones. Because the old HTML was visible all along, an animation that starts "from
hidden" in the new nodes would run on content the person has already seen; skipping it makes the swap invisible.

It is a plain DOM attribute, not a function or a signal, on purpose: the motion code can read it without importing the
`march/seo/hydrate` chunk, so apps that do not prerender pay nothing for it. The constant exists so code that does
import this module does not repeat the string.

## Example

```ts
import { HYDRATING_ATTR } from "march/seo/hydrate";

// Run an entrance effect only when the content is not already on screen
function reveal(el: HTMLElement) {
  if (document.documentElement.hasAttribute(HYDRATING_ATTR)) return;
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
}
```

## Common mistakes

- Importing `HYDRATING_ATTR` into code that is loaded on every page just for the string: use the literal
  `"data-m-hydrating"` there, so the hydrate chunk is not pulled in.
- Setting or removing the attribute by hand: `hydrate()` owns it, and removes it at the swap.
