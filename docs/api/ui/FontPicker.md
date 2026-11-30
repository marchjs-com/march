`FontPicker` lets a person choose a typeface. It shows the fonts of the device and a web font catalog (the roughly 1,900
families of Google Fonts, by default) in one searchable list where every name is drawn in its own type, so people choose
by looking instead of guessing. Under the list, a specimen shows their own sample text in the chosen font with size,
weight and italic controls and the CSS line to copy. It opens as a popover next to a button, as a dialog, or sits inline
in the page. The value is the family name; `onPick` gives you everything needed to use the font.

## When to use

- A theme editor, a document or poster editor, a brand settings page: anywhere a person picks a font.
- You only need a few fixed choices (three fonts): a **Select** or **Segmented** with your own options is lighter.
- You pick colours, not fonts: **ColorInput**; you pick an icon: **IconPicker**.
- You want to build your own list: use the building blocks `googleFonts()`, `filterFonts()`, `fontStack()` and
  `loadFont()`; FontPicker is made of them.

## How it works

`FontPicker` runs once and returns its element; the state lives in signals. `value` follows the usual March form model:
`bind:value={$font}`, a signal, or `value` plus `onChange`. It holds the family name (`"Inter"`) and empty means nothing
chosen.

- The list has groups in this order: Favourites, Recent, System (the device fonts), then the web catalog ("Google Fonts"
  by default). Searching hides Favourites and Recent and shows matches only. The count next to the search says how many
  families match.
- The catalog is loaded lazily: the first time the list is shown (opening the popover, or at once for `view="inline"`).
  While it loads there is a status line; if it fails, a "try again" button.
- Rows are virtual (only those in view exist). A row's name is drawn in its font: system fonts at once, web fonts after
  the row has stayed in view for a moment, and only the letters of the name are requested (a tiny file), so scrolling the
  whole catalog does not download whole fonts.
- Picking a row sets the value, adds the family to Recent (the last `recent` picks, default 5), calls `onPick` and, for
  a web font, first loads the real font into the page (waiting up to 2.5 seconds) so that what you apply right after is
  already drawn correctly. Set `load={false}` to do the loading yourself with `choice.url`.
- Weight and italic in the specimen re-run the pick for the current family (the weight snaps to the closest one the family
  has), so `onPick` is called again with the new style.
- Favourites, recent picks and the consent answer are saved in `localStorage` under the `storageKey` (default `"fonts"`,
  so `fonts.favorites` and so on). `storageKey={false}` keeps them only while the page is open.
- With `askConsent`, nothing is requested from the font source until the visitor agrees to a notice (Google sees the IP
  address); system fonts keep working. Use `source` to point at your own `/css2` server, or `false` to never load.

## Props

- `value`, `bind:value`, `onChange` - the family name.
- `view` - `"popover"` (default), `"dialog"` or `"inline"` (the panel itself, no button). Read once.
- `open`, `onOpenChange` - control the popover or dialog from outside (`open={$show}`); without `open` it manages itself.
- `trigger` - your own button (a node or `(api) => node` with `api.toggle()`, `api.font()`); `size`, `placement`
  (default `"bottom-start"`) and `motion` (`"scale"`, `"fade"`, `"rise"`, `"none"`) style the default one and the panel.
- `system` - `true` (default: SYSTEM_FONTS), `false`, or your own families with `source: "system"` and a `stack`.
- `catalog` - the web fonts: default is the built-in Google catalog; `false` none; an array of `FontFamily`; or
  `() => Promise<FontFamily[]>` to fetch your own.
- `source` - where web fonts load from: `"google"` (default), your server's address, a function, or `false`.
- `askConsent`, `load`, `storageKey`, `deviceFonts` - see above; `deviceFonts` (default true) shows a button that lists the
  fonts installed on the device where the browser supports it (it asks the visitor).
- `weight` (default 400), `italic`, `sample`, `onSample`, `preview` (`"name"` or `"sample"`), `category`, `sort`
  (`"popular"`, `"name"`, `"newest"`), `subset` - the starting state; each follows its prop if it changes.
- `search`, `categories`, `sorts`, `subsets`, `favorites`, `recent`, `specimen`, `sizeControl`, `styleControls`, `css`,
  `meta`, `count`, `closeOnPick` - switch parts on or off (all on by default except `closeOnPick`); `categories`, `sorts`
  and `subsets` also accept an array of what to offer.
- `renderRow(font, { selected, favorite })`, `empty`, `labels`, `panelClass`, `class` - customize rows, the empty
  state, every text (a `labels` object; both languages come built in) and classes.
- `onPick(choice)` - receives `{ family, stack, category, source, weight, italic, url, font }`; `onFavorite(family, on)` runs
  when a star is pressed.
- `disabled`, `readonly` - the picker cannot be opened or changed.

## Example

```tsx
import { FontPicker } from "march/ui";

export function ThemeFont() {
  let $font = "Inter";
  let $css = '"Inter", sans-serif';

  return (
    <div>
      <FontPicker
        bind:value={$font}
        categories={["sans-serif", "serif", "monospace"]}
        askConsent
        // choice.stack is ready for CSS; the picker has already loaded the font into the page
        onPick={(choice) => ($css = choice.stack)}
      />
      <p style={{ fontFamily: $css }}>The quick brown fox jumps over the lazy dog.</p>
    </div>
  );
}
```

## Accessibility and keyboard

The default button shows the chosen family (or "Choose a font") as its text, and the popover or dialog is labelled "Font picker" / "Choose a font".
The search field is focused when the panel opens; ArrowDown and ArrowUp move through the options without leaving it and
Enter picks the highlighted one (a new search highlights the first match). The list is a `listbox` of `option` rows with
the position announced; stars are labelled buttons ("Add Inter to favorites"); the match count is a polite live region;
category and order are labelled segmented controls; loading and failure messages are announced as status and alert.
Escape closes the popover or dialog.

## Common mistakes

- Reading `value` as CSS: it is the plain family name. Use `choice.stack` from `onPick` (or `fontStack()`).
- Using web fonts and also a strict CSP or privacy rules without setting `source` or `askConsent`: the browser contacts
  the font servers of Google (`fonts.googleapis.com`) as soon as a font is previewed.
- Passing `value` for a font that is not in the lists: the button shows the name but cannot draw it in that type.
- Expecting `view` to be reactive: it is read once.
