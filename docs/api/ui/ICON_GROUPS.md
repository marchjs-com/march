`ICON_GROUPS` is the list of filter chips that `IconPicker` shows above its grid by default: Arrows, Files, Media,
Messages, People, Layout and Filled. Each entry is an `IconGroup` — `{ id, label, match }` — where `match` decides
whether an icon belongs to the group. It is exported so you can build your own filter list from it: keep some of the
built-in groups, reorder them, or add a group of your own next to them.

## What it contains

| `id` | Label (translated) | `match` keeps icons whose name… |
|---|---|---|
| `arrows` | Arrows | contains arrow, chevron, corner, undo, redo, refresh, rotate |
| `files` | Files | contains file, folder, archive, save, download, upload, clipboard, copy, book |
| `media` | Media | contains play, pause, step, music, video, image, camera, mic, volume, film, monitor |
| `messages` | Messages | contains mail, message, phone, bell, send, chat, inbox, share, at |
| `people` | People | contains user, heart, smile, thumb, award, star |
| `layout` | Layout | contains layout, panel, column, grid, sidebar, list, table, layers, maximize, minimize |
| `filled` | Filled | is drawn filled (the icon definition has `fill`) |

A RegExp `match` is tested against the icon's export name (case-insensitive); a function `match` gets
`(name, iconDef)`. Labels are functions that call `t`, so they follow the app's language.

## How IconPicker uses it

`IconPicker` reads `groups` once: `undefined` means `ICON_GROUPS`, `false` means no chips, and an array is used as
given. The person can turn on several chips; an icon is shown when it matches **any** chosen group (and the search).
With no chip on, every icon is shown. Matching is by name, so an icon set with other names (a Lucide pack) is filtered
by the same words.

## Example

```tsx
import { IconPicker, ICON_GROUPS, type IconGroup } from "march/ui";

// keep three built-in filters and add one for commerce icons
const groups: IconGroup[] = [
  ...ICON_GROUPS.filter((g) => ["arrows", "files", "messages"].includes(g.id)),
  { id: "shop", label: "Shop", match: /cart|bag|tag|credit|wallet|receipt/i },
];

function MenuItemEditor() {
  let $icon: string | null = "file";
  return <IconPicker value={$icon} onChange={(name) => { $icon = name; }} groups={groups} />;
}
```

## Common mistakes

- Mutating the array (`ICON_GROUPS.push(…)`): it is a shared, read-only list; build a new array as above.
- Reusing an `id` for your own group: the chips are tracked by `id`, so two groups with one id switch together.
- Writing a RegExp with the `g` flag: `test` then remembers its last position and skips icons; leave `g` off.
