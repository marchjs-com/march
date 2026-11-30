`resolveFeatures(def, own)` turns two `features` props into the concrete list of features to run. `def` is the
layout's default (a variant's `features`), `own` is what the use site passed. It is the rule behind every `features`
prop in the Layout system, exported so that components built on Layout (like `Page`) apply the same rule. App code
normally just passes `features` to a Layout or Page and never calls it.

## How it works

Each side can be one of three forms, and the result depends on the form of `own`:

- **Nothing** (`own` is `undefined`): the defaults, resolved.
- **A function** `(defaults) => list`: called with the resolved defaults; its list is the result.
- **A list** of features: replaces the defaults entirely.
- **A config object** `{ name: true | false | options | fn }`:
  - over a config default, both objects merge by name (`own` wins), then each entry is built: `true` gives the
    registered feature with `{}`, an object gives the registered feature with those options, a function is used as it
    is under that name, `false` / `undefined` leave it out;
  - over a list or function default, the default features whose name appears in `own` are dropped and `own`'s
    entries are added (so `{ scrollToTop: false }` removes it and `{ scrollToTop: { threshold: 900 } }` replaces it).

Names with no registered feature are skipped silently. A function given in a config gets that name as its
`featureName` (the function object itself is stamped).

## Parameters

- `def` — the default `FeaturesProp`, or `undefined`.
- `own` — the overriding `FeaturesProp`, or `undefined`.

## Returns

`LayoutFeature[]`: functions `(api) => cleanup?`, each usually carrying a `featureName`.

## Example

```ts
import { resolveFeatures, scrollToTopFeature } from "march/ui";

const defaults = { scrollToTop: true, routeFocus: true };

resolveFeatures(defaults, { readingProgress: true }); // scrollToTop, routeFocus, readingProgress
resolveFeatures(defaults, { routeFocus: false }); // scrollToTop
resolveFeatures(defaults, [scrollToTopFeature({ threshold: 900 })]); // only that one
resolveFeatures(defaults, (list) => list.filter((f) => f.featureName !== "routeFocus")); // scrollToTop
```

## Common mistakes

- Passing a list to add one feature: lists replace. Use a config object to add or toggle.
- Spelling a name wrong (`{ readingprogress: true }`): unknown names are ignored without an error.
