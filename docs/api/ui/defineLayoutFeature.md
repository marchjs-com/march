`defineLayoutFeature(name, make)` adds a page-wide behaviour of your own to the Layout system and registers it under a
name. After that, any Layout turns it on with `features={{ help: true }}` (or `{ help: { …options } }`) exactly like the
built-in ones (`scrollToTop`, `readingProgress`, …), and pages can start it with `useLayout().use("help")`. A feature
is a function that receives the layout's API when the layout starts and may return a cleanup; the layout runs that
cleanup when it goes away or the feature is turned off.

## When to use

- Something every page of an app should get, that is not a region: a help button in a corner, an "unsaved changes"
  guard, analytics on route change, a keyboard shortcut. Write it once as a feature, switch it per layout or page.
- Something only one component needs: do it in that component (a feature is for the page as a whole).
- Fixed content in a corner with no behaviour: `corners={{ "bottom-start": <Help/> }}` on the Layout is simpler.

## How it works

`make(options)` returns the feature itself, `(api) => void | cleanup`. `defineLayoutFeature` wraps it in a factory,
stamps the result with `featureName = name` and stores the factory in a registry keyed by `name`:

- `features={{ name: true }}` calls the factory with `{}`; `{ name: { … } }` calls it with that object; `false` leaves
  it out (or turns off one a parent layout turned on).
- `api.use("name", options)` looks the name up in the same registry.
- Because every built feature carries its name, `api.use` with the same name stops the running one first (a feature
  runs at most once per layout), `api.disable(name)` stops it, `api.features()` lists it, and a nested Layout does not
  start it again when an outer Layout already runs it.

The feature runs inside the layout's owner, so `onCleanup`, `effect` and `listen`/`on` calls made in it are cleaned up
with the layout. What `api` offers: `add(region, node, order)`, `set(slot, content)`, `region(name)`, `use`,
`disable`, `features()`, `titleTemplate` (see `useLayout`).

## Parameters

- `name` — the key used in `features={{ … }}`, by `use` / `disable` and shown by `features()`. Registering a name
  again replaces the earlier factory.
- `make` — `(options) => (api) => void | (() => void)`. `options` is the object given in the config (`{}` for `true`).

## Returns

The factory `(options?) => LayoutFeature`. Use it where a feature value is expected: in a `features` list
(`features={[help({ corner: "bottom-start" })]}`) or with `api.use(help())`.

## Example

```tsx
import { defineLayoutFeature, Layout, IconButton } from "march/ui";
import { onRouteChange } from "march/router";
import { helpCircle } from "march/icons";

// A help button in a corner; options choose the corner and what the button does.
export const help = defineLayoutFeature("help", (opts: { corner?: "bottom-start" | "bottom-end"; open?: () => void }) =>
  (api) => api.add(opts.corner ?? "bottom-start",
    <IconButton icon={helpCircle} label="Help" on:click={() => opts.open?.()} />, 5));

// Page views for analytics: no DOM, just a route effect that is disposed with the layout.
export const pageViews = defineLayoutFeature("pageViews", (opts: { send: (path: string) => void }) => () => {
  onRouteChange((m) => { if (m) opts.send(m.path); });
});

export const AppLayout = Layout.extend({
  features: {
    help: { open: () => window.open("/help") },
    pageViews: { send: (p: string) => navigator.sendBeacon("/pv", p) },
  },
});
```

## Common mistakes

- Defining the feature in a module the app never imports before the Layout renders: the name is not registered yet,
  so `features={{ help: true }}` silently does nothing. Import the module that calls `defineLayoutFeature` first (or
  pass the factory result in a list).
- Forgetting the cleanup for something the owner does not track (a `setInterval`, a third-party widget): return a
  function that stops it.
- Expecting `true` to mean "default options" of your choosing: `true` passes `{}`; give defaults inside `make`
  (`opts.corner ?? "bottom-start"`).
