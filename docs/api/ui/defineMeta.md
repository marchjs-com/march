`defineMeta(meta)` declares the catalogue record of a component: its name, stability, category, one-line summary and
which other components it is built from. Every component folder in March (`src/components/<category>/<name>/`) has a
`meta.ts` whose default export is `defineMeta({ … })`. The function itself does nothing at run time (it returns its
argument); it exists so TypeScript checks the record against `ComponentMeta` and so every `meta.ts` looks the same.

This is a building block for **component authors** (March itself and component libraries built with `march`), not for
app code: an application never needs to call it, and the record is not used when a component renders.

## Who reads it

- `tools/gen-registry.js` imports every `meta.ts` to generate the barrels (`march/ui`, `march/<category>`), the
  catalogue `docs/components.md` and the component list in `AI_INSTRUCTIONS.md`. It fails when `category` does not
  match the folder or a name in `composedOf` is not a registered component.
- `march check component <name>` checks the folder: `status` is valid, `category` matches, and each component named
  in `composedOf` is really imported and used (reuse, not a copy).
- `tools/cdn-data.mjs` publishes the record in `data/components.json`, which the website's component pages read.

## Parameters

`meta` — a `ComponentMeta` object:

- `name` (required) — the exported component name, `"ClampText"`.
- `status` (required) — `"stable"`, `"experimental"` or `"deprecated"`.
- `since` (required) — the version it appeared in, `"0.1.0"`.
- `summary` (required) — one line for catalogues: what it is and what it is for.
- `category` (required) — one of the ids in `src/components/categories.ts` (`"typography"`, `"forms"`, `"motion"` …);
  it must equal the folder the component lives in.
- `composedOf` (required) — March components it is built from, `["Button"]`, or `[]`. A component in the `composite`
  category must name at least one.
- `behaviors` — behaviors and shared engines it uses (`"ResizeObserver"`, `"drag"`, `"positioning"`), informational.
- `hubs` — shared engine tags; informational, not read by the build tools.
- `frozen` — the date its code was frozen (`docs/freeze.md`): its files are recorded in `docs/freeze.json` and may
  change only after the freeze is lifted.
- `entry` — its own package entry (`"march/flow"`) for a heavy feature: it stays out of the `march/ui` barrel.
- `barrel` — `false` keeps a large component out of the barrels; it is imported from `march/components/<folder>`.
- `root` — the root element's class when it is not the first class the folder's stylesheet styles.
- `replacedBy` — for a deprecated component: what to use instead.

## Returns

The same object, typed as `ComponentMeta`.

## Example

```ts
// src/components/typography/clamp-text/meta.ts
import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ClampText",
  status: "experimental",
  since: "0.1.0",
  summary: "Text folded to N lines with a \"more\" / \"less\" switch shown only when it does not fit.",
  category: "typography",
  composedOf: ["Button"],
  behaviors: ["ResizeObserver"],
  hubs: [],
});
```

Inside March's own source, import it relatively from `src/components/meta.ts` as above; a library outside the
repository imports it from `march/ui`.

## Common mistakes

- Listing a component in `composedOf` that you copied instead of importing: `march check component` fails, on purpose.
  Draw the part with `h(Button, …)`.
- Writing a long description in `summary`: it is one catalogue line; the full text belongs in the folder's `docs.md`.
- Moving the folder to another category without changing `category`: the registry generation fails.
