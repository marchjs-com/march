// The parsers `march convert` needs, loaded only when a file of that kind is converted. None of them is a March
// dependency: they come from the project being converted (a React app has typescript or can add it, a Vue app has
// vue, a Svelte app has svelte), else from March's own development install. The versions below are the ones March's
// converter is tested with (pinned, each released well before it was adopted).
import { createRequire } from "node:module";
import { join, resolve, dirname } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

export const MARCH_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
/** Tested versions: `npm i -D typescript@6.0.3` etc. when a project has none. */
export const PINNED = { typescript: "6.0.3", "@vue/compiler-sfc": "3.5.45", "svelte/compiler": "5.57.3" };
const PACKAGE = { typescript: "typescript", "@vue/compiler-sfc": "vue", "svelte/compiler": "svelte" };

const cache = new Map();
/** Load a parser module from the project (cwd) or from March's own install. */
export async function loadParser(name, cwd = process.cwd()) {
  const key = `${name}\0${cwd}`;
  if (cache.has(key)) return cache.get(key);
  // a Vue app has `vue` (which re-exports its compiler as vue/compiler-sfc); @vue/compiler-sfc is found directly only
  // when it is hoisted
  const names = name === "@vue/compiler-sfc" ? ["vue/compiler-sfc", name] : [name];
  for (const base of [join(cwd, "package.json"), join(MARCH_ROOT, "package.json")]) {
    for (const n of names) {
      try {
        const req = createRequire(base);
        const m = await import(pathToFileURL(req.resolve(n)).href);
        // CommonJS builds (typescript, svelte/compiler) come as the default export
        const mod = name === "typescript" ? m.default ?? m : typeof m.parse === "function" ? m : m.default ?? m;
        cache.set(key, mod);
        return mod;
      } catch { /* next */ }
    }
  }
  const pkg = PACKAGE[name] ?? name;
  throw new Error(`march convert needs ${name} for this file: npm i -D ${pkg}@${PINNED[name] ?? "latest"}`);
}
