`ThemePreview` draws a small picture of a colour theme as if it were a tiny page: the theme's background, two raised
surfaces, an accent bar and the letters "Aa" in the theme's text colour. It is the picture on the theme cards of the
picker's gallery view, and it lets people judge a theme before they switch to it.

## When to use

- A theme gallery or a card per theme (a settings page, an onboarding step, the theme editor): **ThemePreview**.
- A very small colour dot or strip beside a menu row: `ThemeSwatch`.
- Showing the live app in a theme: switch the real theme with `setColorTheme`; the preview is only a picture.
- The ready gallery: `themeList("cards")`, which already puts a ThemePreview and the theme's name on every card.

## How it works

It renders a `<span class="m-swatch m-theme-preview">` with three children: the text "Aa" and two bars. The root carries
`data-m-theme="<id>"`, and the theme's CSS scopes its variables to that attribute, so the colours (page, surfaces,
accent, text, corner radius) are **those of the theme you name**, whatever theme is active on the page. No inline
styles are used; everything comes from the stylesheet, so the theme's CSS must be loaded (the gallery loads them; for
your own cards call `loadTheme(id)`).

`mode` selects the light or dark side of the theme by writing `data-theme` on the root; leave it unset to follow the
page. Because the data attributes are plain (not reactive), a preview that must change theme is redrawn with a new `id`.
The element is `aria-hidden`: it is a picture, the theme's name must be shown as text next to it.

## Props

- `id` — the theme id to draw (required).
- `mode` — `"light"`, `"dark"`, or `null` / `undefined` for the page's own mode. A value, signal or function.
- `class` — extra classes on the root, for example to set its size (`.m-theme-preview` has a default).

## Example

```tsx
import { ThemePreview, colorThemes, setColorTheme, loadTheme } from "march/ui";

export function ThemeGallery() {
  return <ul class="gallery" role="list">
    <For each={() => colorThemes()}>
      {(th) => {
        void loadTheme(th().id);
        return <li>
          <button class="gallery-card" on:click={() => setColorTheme(th().id)}>
            <ThemePreview id={th().id} />
            <span>{th().name}</span>
          </button>
        </li>;
      }}
    </For>
  </ul>;
}
```

## Accessibility and keyboard

Not focusable, hidden from assistive technology. The interactive element is the button or link you wrap it in, and
its text (the theme name) is its accessible name.

## Common mistakes

- Wrapping it in a button without a text name: the button would have no accessible name because the picture is hidden.
- Forgetting to load the theme's CSS: the preview shows the page's own colours.
- Using it for a live view of your app in a theme: it shows only a sample.
