`ICONS` is an object that holds every built-in March icon, keyed by its export name (`ICONS.chevronDown`, `ICONS.users`).
It is the data you need for an icon gallery, an icon picker or a search box: you can list, filter and draw all icons
without importing each one. It is generated from the icon set by `tools/gen-icon-catalog.js`, so it always matches
what `march/icons` exports.

## When to use

- A gallery or picker that must show the whole set, or search icons by name: **ICONS**.
- Looking an icon up by a name that is only known at run time from the March set: also **ICONS**, or `icon("name")`
  from `march/icons/packs`, which also covers other packs.
- Showing a handful of known icons in an app: import them one by one (`import { users } from "march/icons"`).

## How it works

`ICONS` is a plain `Readonly<Record<string, IconDef>>`. The key is the camelCase export name (`chevronDown`); the icon's
own `name` inside is the kebab-case form (`"chevron-down"`), which is what `data-icon` shows and what the `icon="…"`
prop and `MarchIconName` use. Every value is an `IconDef` that `<Icon of={…}>` and every `icon` prop can draw.

The trade-off is size: importing `ICONS` pulls in every icon, and a bundler cannot drop any of them. It lives in its own
subpath (`march/icons/catalog`) so the normal `march/icons` import stays tree-shakable and small; the `march/icons/packs`
March entry loads this file lazily on first use for the same reason.

## Example

```tsx
import { ICONS } from "march/icons/catalog";
import { Icon } from "march/icons";
import { SearchBox } from "march/ui";
import { For } from "march";

// a searchable icon gallery
function IconGallery() {
  let $query = "";
  const matches = () => Object.entries(ICONS).filter(([key, def]) => def.name.includes($query.trim().toLowerCase()));
  return (
    <div>
      <SearchBox bind:value={$query} placeholder="Search icons" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(5rem, 1fr))", gap: "1rem" }}>
        <For each={matches()}>
          {(entry) => (
            <figure>
              <Icon of={entry()[1]} size="xl" label={entry()[1].name} />
              <figcaption>{entry()[0]}</figcaption>
            </figure>
          )}
        </For>
      </div>
    </div>
  );
}
```

## Common mistakes

- Importing `ICONS` in the app's main code just to read two icons: you ship all of them. Import single icons.
- Mixing up the key and the name: `ICONS.chevronDown.name` is `"chevron-down"`.
- Mutating it or its icons: they are frozen data shared by the whole app.
- Expecting other packs' icons here: it holds only the March set.
