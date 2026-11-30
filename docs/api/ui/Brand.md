`Brand` draws the product's logo lockup: a small mark (an icon, a letter or any node) next to the product name, with an
optional second line under the name. It is the piece you put at the top of a sidebar, in a top bar, or above a sign-in
form. Give it `href` and the whole lockup becomes a link home.

## When to use

- The logo and name in an app shell, navigation rail or auth screen: **Brand**.
- A picture logo only (an `<img>` file): use an image component directly; `Brand` is for mark + text.
- Inside `AuthLayout` give it as the `brand` prop; it is drawn on the showcase side and above the form on narrow screens.
- The signed-in person (avatar, name, menu): that is `UserMenu`, not Brand.

## Props

- `mark`: the symbol before the name. An icon (from `march/icons`, for example one made with `defineIcon`), plain text
  (such as a letter; a string is always drawn as text, not looked up as an icon name) or a node. Left out, no mark is drawn.
- `name`: **required**. The product name; text, a node, or an accessor so it can change (language, white-label).
- `sub`: a small second line under the name (the product, the environment such as "Staging"). Optional.
- `href`: a route path. When set the lockup is rendered as the router's `Link` (client-side navigation); otherwise it is a
  plain `<span>`. In a navigation rail that collapses, the text part is hidden by CSS and only the mark remains.
- `size`: `"md"` (default) or `"lg"` (larger, for sign-in pages).
- `class`: extra CSS classes on the root. String, array, object or accessor.

## How it works

Brand runs once and builds its elements; `name`, `sub` and `class` are read in accessors, so passing a signal or getter
updates just that text. `mark` and the presence of `sub` are decided when the component runs, so choose them up front.
There are no inline styles: the look comes from the theme's CSS, so the mark follows your colours and accent.

## Example

```tsx
import { Brand, AuthLayout } from "march/ui";
import { defineIcon } from "march/icons";

// Your logo as an icon definition (SVG path data); a plain letter works too
const logo = defineIcon("orbit", ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z"]);

let $env = "Staging";

export const Sidebar = () => (
  <nav>
    <Brand mark={logo} name="Orbit" sub={() => $env} href="/" />
  </nav>
);

export const SignIn = () => (
  <AuthLayout brand={<Brand mark="O" name="Orbit" size="lg" />} title="Sign in">
    {/* the form */}
  </AuthLayout>
);
```

## Accessibility and keyboard

With `href` the lockup is a real link, reachable with Tab and activated with Enter, and its accessible name is the
product name (plus the sub line). Without `href` it is plain text, not focusable. The mark is decorative.

## Common mistakes

- Forgetting `name`: it is required; the mark alone is not read to screen readers.
- Passing an image URL string as `mark`: a string is drawn as text. Use an icon or put an image node there.
- Expecting `sub` to appear after the first render when it was `undefined` at start.
