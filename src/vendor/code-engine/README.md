# The code engine (vendored)

The sources of the code editor engine that `SourceEditor` (src/components/composite/source-editor) wraps. The
upstream is the standalone engine project ("march-editor": strict TypeScript, no runtime dependencies, its own unit
tests and browser examples). It is not a package and not a git repository; March holds a copy, never a reference.

| Path | What |
|---|---|
| `src/` | the engine's `src/` as synced, with March's patches applied (below) and `march-csp.ts` added |
| `types/` | its declarations, written by the sync: the only view March's code has of the engine (`#code-engine/*` in package.json `imports`) |
| `tsconfig.json` | the upstream's compiler options (plus declaration output): the engine is checked with these, not March's |
| `manifest.json` | where and when it was synced, a digest of the upstream sources and of this copy, the patches applied |

## Sync

```
node tools/code-engine/sync.mjs D:/march-editor      # or $MARCH_EDITOR
node tools/code-engine/sync.mjs --check              # the copy is still what the last sync wrote
```

Never edit `src/` or `types/` here by hand: `test/code-engine.test.js` fails when the copy's digest differs from the
manifest. Change the upstream (or a patch in `tools/code-engine/sync.mjs`) and sync again. The test also type-checks the
engine with its own tsconfig and checks that no `<style>` element, style attribute or `innerHTML` came back.

March's stricter compiler flags (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`: about 2,000 findings in
the engine) do not apply here: `tsconfig.json` at the root excludes `src/vendor`, and the wrapper imports
`#code-engine/editor`, whose types are `types/editor.d.ts`. The source-scanning guards of March's own code (motion
engine, portals, shared helpers, English identifiers) skip `src/vendor` for the same reason.

## March's patches (what the upstream needs)

March pages run with `style-src` without `'unsafe-inline'` and `require-trusted-types-for 'script'`. The sync makes
these changes; once the upstream has them, the patches find nothing and are removed:

1. **Stylesheets**: every `document.createElement('style')` (engine, completion, value editors, diff, LSP, plugin CSS,
   remote cursor colours) becomes an adopted constructable stylesheet (`liveSheet()` in `march-csp.ts`).
2. **Style attribute**: `setAttribute('style', …)` in the value editors becomes a CSSOM write.
3. **innerHTML**: clearing (`innerHTML = ''`, 7 places) becomes `replaceChildren()`; markup (9 places: completion
   labels, hex view rows, theme editor and time machine bars, remote cursor labels, AI and Markdown preview output,
   string component previews) goes through `setHtml()` (DOM calls, no HTML parser sink).

Other things the upstream should know (not patched):

- `print.ts` writes the print document with `iframe.srcdoc` (a Trusted Types sink): printing fails on a page that
  enforces Trusted Types.
- Workers are made with `new Worker(new URL('./x.ts', import.meta.url))`: a bundler that does not emit those files
  (esbuild, March's CDN build) leaves a URL to a `.ts` file that does not exist; under Trusted Types the constructor
  throws. The highlight worker falls back to the main thread; the search worker (files over `workerSearchSize`) and the
  live-values worker (a `blob:` URL) do not run on such pages.
- `document.body.append` in `export-image.ts`, `print.ts`, `values/types.ts`, `input/pointer.ts` (temporary nodes).
- The engine runs its own `requestAnimationFrame` loops; March's global motion speed and "pause all" do not reach them
  (SourceEditor maps reduced motion and its `motion` prop to the `animations` option).
- `time-machine.ts` imports `view/panels.ts` dynamically although `editor.ts` imports it statically: a bundler emits a
  133-byte chunk for it.
- Size: `Editor` alone bundles to about 650 KB minified (220 KB gzip). Vim / Emacs keys, the extra value types
  (`values/types-extra.ts`, 66 KB), the phrases of every language, the Markdown preview, the AI panel and the time
  machine could each load on first use.
- A Node test that builds an `Editor` under March's DOM shim (no layout) did not finish; a headless mode would let
  SourceEditor test the running editor without a browser.
