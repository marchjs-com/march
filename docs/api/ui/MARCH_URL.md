`MARCH_URL` is the one address that "MarchJS" links point to. The `MadeWithMarch` badge, the console banner and anything
else in March that says "built with March" read this single constant, so the destination can be changed in one place.
At present it is the project's repository, `https://github.com/marchjs-com/march`; it will move to the product site
when that is up.

## When to use

- Linking your own "Made with March" credit to the same place as the built-in badge: `href={MARCH_URL}`.
- Putting the standard badge on a page: use **MadeWithMarch**, which already uses this address (its `href` prop
  overrides it).
- Linking to the documentation or a specific page: write that address yourself; this constant is only the project's
  front door.

## How it works

It is a plain string constant, not a function and not reactive: `export const MARCH_URL = "https://github.com/…"`. It
is not read from the environment and cannot be changed at run time. `MadeWithMarch` re-exports it from its module, so
`import { MARCH_URL } from "march/ui"` works.

## Value

A `string`: an absolute `https` URL.

## Example

```tsx
import { MARCH_URL } from "march/ui";

function Footer() {
  return <footer class="footer">
    <small>
      Built with <a href={MARCH_URL} rel="noopener" target="_blank">MarchJS</a>
    </small>
  </footer>;
}
```

## Common mistakes

- Copying the address into your own code: when March moves it, your copy stays behind. Import the constant.
- Expecting to override it globally: set the `href` prop of the one `MadeWithMarch` instead.
