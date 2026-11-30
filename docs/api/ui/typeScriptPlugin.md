`typeScriptPlugin(options)` is the plugin that gives an `AppUI` **real TypeScript intelligence**: the TypeScript language
service runs in a Web Worker and answers errors, suggestions, hover text, definitions, rename, formatting and more for
every code file the editor opens. It provides the `"typescript"` service that `codeEditorPlugin` and `debuggerPlugin`
use.

## When to use

- You want red and amber underlines, the full JavaScript / TypeScript / DOM suggestion list, hover documentation, F12,
  F2, format-on-save and import sorting in an IDE built with `AppUI`.
- You use `debuggerPlugin`: it needs this plugin to instrument the code (write the debugger's calls into it).
- You only need colouring and basic editing: skip it, `codeEditorPlugin` alone is lighter (the TypeScript compiler is a
  few megabytes).

## How it works

The plugin has the id `march.typescript`. On `activate` it starts a `Worker` from `worker`, which loads `typescript.js`
and the `lib*.d.ts` files from `lib`, then answers requests. All of these URLs are **your** files: the app must serve
them (they are not bundled in March). Under a CSP with Trusted Types, the worker URL is created through a
`march-worker` policy that accepts only same-origin `.js` addresses, so the CSP must list `trusted-types march-worker`.

- Each file the editor opens is **tracked**: its text goes to the worker after `delay` ms of quiet typing, and the
  worker returns its problems (`CodeProblem`: range, message, TypeScript's code, error or warning).
- Requests are promises: `complete`, `hover`, `definition`, `rename`, `format`, `details`, `signature`, `fixes`,
  `organize`, `references`, `symbols`, `outline`, `inlay` and `instrument`. `version()` is the TypeScript version once it
  runs. They are the `TypeScriptService` you can fetch with `ctx.service("typescript")` from another plugin.
- `env` lets you load declaration files before the first answer. Without them every `march` import is `any`; with the
  real `.d.ts` text (`declare module "march/icons" { ... }`) you get real types and errors.
- `view` lets the host give the service a different text than the file's (for instance code wrapped before it runs). It
  returns the text and the places where text was inserted, and positions are mapped back to the file.
- TypeScript's own messages follow the page language (`locale`); when it changes, problems are asked for again.
- If the worker fails to start, the error is logged and the service stays quiet: other features keep working.

## Options

- `worker` (required): URL of `ts-worker.js` (the file in March's `src/components/composite/app-ui/`).
- `typescript` (required): URL of `typescript.js` (from the `typescript` package's `lib/`).
- `lib` (required): URL of the folder that holds the lib `.d.ts` files, ending with `/`.
- `delay` (default `300`): milliseconds to wait after typing before asking for problems.
- `view`: `(path, text) => ({ text, inserts })` as described above.
- `env`: `() => Record<string, string>` (or a promise): declaration files by path.

## Example

```tsx
import { AppUI, codeEditorPlugin, typeScriptPlugin, definePlugin } from "march/ui";

// The TypeScript plugin first, the editor second: the editor looks up the "typescript" service when a file opens.
const ts = typeScriptPlugin({
  worker: "/assets/ts-worker.js",
  typescript: "/assets/typescript.js",
  lib: "/assets/ts-lib/",
  delay: 400,
  env: () => fetch("/assets/march.d.ts").then((r) => r.text()).then((text) => ({ "march.d.ts": text })),
});

// Another plugin that uses the service.
const stats = definePlugin({
  id: "my.stats", requires: ["march.typescript"],
  activate(ctx) {
    ctx.on("typescript:ready", (version) => console.log("TypeScript", version));
  },
});

<AppUI panels={panels} plugins={[ts, codeEditorPlugin(), stats]} />
```

## Common mistakes

- Wrong URLs: a 404 for `typescript.js` or the lib folder leaves the service silent. Check the console for
  "TypeScript did not start".
- A CSP without `trusted-types march-worker`: the worker is blocked.
- Putting the worker or `typescript.js` on another origin: the policy accepts same-origin `.js` only.
- Forgetting the trailing `/` on `lib`.
- Adding it twice: the plugin id is fixed, so a second instance is ignored.
