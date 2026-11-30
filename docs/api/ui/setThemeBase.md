`setThemeBase(url)` tells March where the built-in colour theme stylesheets are hosted. Each colour theme (`cream`,
`night`, `neon`, …) is a small CSS file that is downloaded only when somebody picks it. By default March looks for
`themes/<id>.css` under the app's root; call this when the files live somewhere else, such as a CDN or a shared assets
folder.

## When to use

- Your app is deployed to a sub-path or serves its static files from another host: point March at the right folder.
- You build with `march build`: you usually do not need it. The build copies the theme files to `themes/` and writes a
  `<meta name="march-themes">` tag; an app served from the CDN finds the files through that tag by itself.
- One custom theme in a different place: give that theme an `href` in `registerThemes`; the base is for the built-in
  files.

## How it works

The function stores the base URL in a module variable and makes sure it ends with `/` (`"/assets/themes"` and
`"/assets/themes/"` are the same). When a theme needs its stylesheet, the address is built in this order:

1. the entry's own `href` from `registerThemes`, if it has one;
2. otherwise `<base><id>.css`, where the base is what `setThemeBase` set, or else the `content` of
   `<meta name="march-themes">`, or else `"themes/"`.

The result is resolved against the app's root (so it works on any route, not relative to the current page URL). The
stylesheet is added once as a `<link rel="stylesheet" data-m-theme-css="<id>">`; the app's CSP therefore needs
`style-src` to allow that host (`'self'` is enough when the files are served from your own origin).

It changes nothing that is already loaded: set the base **before** the theme is first applied, ideally at start-up. The
remembered theme from the last visit is applied as soon as `march/ui` loads, using the base that is known by then, so
for a non-default location prefer the `<meta name="march-themes">` tag over a late `setThemeBase` call.

## Parameters

- `url` — the folder that holds `<id>.css` files, absolute (`https://cdn.example.com/themes/`) or relative to the app's
  root (`"assets/themes/"`). A missing trailing `/` is added.

Returns nothing.

## Example

```ts
import { setThemeBase } from "march/ui";

// the theme stylesheets live on a static host, not under the app's own /themes/
setThemeBase("https://static.example.com/march/themes/");
```

```html
<!-- or, with no code: the folder in the page head (written by `march build`) -->
<meta name="march-themes" content="https://static.example.com/march/themes/">
```

## Common mistakes

- Calling it after the first theme was chosen: that stylesheet has already been requested from the old place.
- Pointing it at a folder without the files: choosing a theme prints `could not be loaded` in the console and the look
  stays.
- Forgetting the CSP: a blocked stylesheet looks like a missing file.
- Using it to add themes: that is `registerThemes`.
