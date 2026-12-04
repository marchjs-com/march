// The frameworks the benchmark compares. Every one is built the same way: esbuild, one bundle, production mode,
// minified, from the versions installed in this repository (package.json devDependencies, pinned). The answer is ONE
// file (App.tsx / App.vue / App.svelte) whose default export is the App component; the adapter adds only the few
// lines that mount it into #app, exactly as each framework's own docs show.
import { build } from "esbuild";
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(join(ROOT, "package.json"));
// node_modules as Node finds it (a worktree under .claude/worktrees uses the main checkout's, by walking up)
export const NODE_MODULES = resolve(dirname(require.resolve("esbuild/package.json")), "..");
const versionOf = (pkg) => { try { return JSON.parse(readFileSync(join(NODE_MODULES, pkg, "package.json"), "utf8")).version; } catch { return "?"; } };

// esbuild plugin: Vue single-file components through vue/compiler-sfc (script setup, template inlined, styles)
function vuePlugin() {
  return {
    name: "vue-sfc",
    setup(b) {
      b.onLoad({ filter: /\.vue$/ }, async (a) => {
        const sfc = await import(pathToFileURL(require.resolve("vue/compiler-sfc")).href);
        const source = readFileSync(a.path, "utf8");
        const { descriptor, errors } = sfc.parse(source, { filename: a.path });
        if (errors.length) return { errors: errors.map((e) => ({ text: String(e.message ?? e) })) };
        const id = "app";
        const scoped = descriptor.styles.some((s) => s.scoped);
        let code = "";
        let lang = "js";
        if (descriptor.script || descriptor.scriptSetup) {
          const s = sfc.compileScript(descriptor, { id, inlineTemplate: true, templateOptions: { compilerOptions: { scopeId: scoped ? `data-v-${id}` : undefined } } });
          lang = (descriptor.scriptSetup ?? descriptor.script).lang ?? "js";
          code = sfc.rewriteDefault(s.content, "_sfc_main", lang === "ts" ? ["typescript"] : []);
          if (!descriptor.scriptSetup && descriptor.template) {
            const tpl = sfc.compileTemplate({ source: descriptor.template.content, filename: a.path, id, scoped, compilerOptions: { scopeId: scoped ? `data-v-${id}` : undefined } });
            if (tpl.errors.length) return { errors: tpl.errors.map((e) => ({ text: String(e.message ?? e) })) };
            code += `\n${tpl.code.replace("export function render", "function _sfc_render")}\n_sfc_main.render = _sfc_render;`;
          }
        } else if (descriptor.template) {
          const tpl = sfc.compileTemplate({ source: descriptor.template.content, filename: a.path, id, scoped });
          if (tpl.errors.length) return { errors: tpl.errors.map((e) => ({ text: String(e.message ?? e) })) };
          code = `${tpl.code.replace("export function render", "function _sfc_render")}\nconst _sfc_main = { render: _sfc_render };`;
        }
        if (scoped) code += `\n_sfc_main.__scopeId = "data-v-${id}";`;
        const css = descriptor.styles.map((st) => sfc.compileStyle({ source: st.content, filename: a.path, id: `data-v-${id}`, scoped: st.scoped }).code).join("\n");
        if (css.trim()) code += `\nimport ${JSON.stringify(`${a.path}.css`)};`;
        code += "\nexport default _sfc_main;";
        cssFiles.set(`${a.path}.css`, css);
        return { contents: code, loader: lang === "ts" ? "ts" : "js", resolveDir: dirname(a.path) };
      });
      const cssFiles = new Map();
      b.onResolve({ filter: /\.vue\.css$/ }, (a) => ({ path: a.path, namespace: "vue-css" }));
      b.onLoad({ filter: /.*/, namespace: "vue-css" }, (a) => ({ contents: cssFiles.get(a.path) ?? "", loader: "css" }));
    },
  };
}

// esbuild plugin: Svelte components through svelte/compiler (client output, CSS as a separate file)
function sveltePlugin() {
  return {
    name: "svelte",
    setup(b) {
      const cssFiles = new Map();
      b.onLoad({ filter: /\.svelte$/ }, async (a) => {
        const sv = await import(pathToFileURL(require.resolve("svelte/compiler")).href);
        const compile = sv.compile ?? sv.default?.compile;
        try {
          const out = compile(readFileSync(a.path, "utf8"), { filename: a.path, generate: "client", css: "external", dev: false });
          let code = out.js.code;
          if (out.css?.code) { cssFiles.set(`${a.path}.css`, out.css.code); code += `\nimport ${JSON.stringify(`${a.path}.css`)};`; }
          return { contents: code, loader: "js", resolveDir: dirname(a.path), warnings: out.warnings.slice(0, 5).map((w) => ({ text: w.message })) };
        } catch (e) {
          return { errors: [{ text: String(e.message ?? e).split("\n")[0] }] };
        }
      });
      b.onResolve({ filter: /\.svelte\.css$/ }, (a) => ({ path: a.path, namespace: "svelte-css" }));
      b.onLoad({ filter: /.*/, namespace: "svelte-css" }, (a) => ({ contents: cssFiles.get(a.path) ?? "", loader: "css" }));
    },
  };
}

let marchPlugin;

export const FRAMEWORKS = {
  march: {
    id: "march", name: "March", pkg: "march", file: "App.tsx", fence: ["tsx", "jsx"],
    deliver: "Write the component in March (MarchJS) JSX in a file App.tsx. Its default export is the App component (a function that returns JSX). Import what you need from \"march\" and its modules (\"march/ui\", …).",
    main: `import { h, render } from "march";\nimport App from "./App.tsx";\nrender(() => h(App, {}), document.getElementById("app"));\n`,
    // one plugin for every build: its setup reads every March module once for the auto-import table (slow, cached)
    plugins: async () => { marchPlugin ??= import("../../compiler/esbuild.js").then(({ march }) => march({ dev: false, cssSplit: false })); return [await marchPlugin]; },
    version: () => JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version,
  },
  react: {
    id: "react", name: "React", pkg: "react", file: "App.tsx", fence: ["tsx", "jsx"],
    deliver: "Write the component in React in a file App.tsx. Its default export is the App component. Use only react and react-dom (no other libraries).",
    main: `import { createRoot } from "react-dom/client";\nimport App from "./App.tsx";\ncreateRoot(document.getElementById("app")).render(<App />);\n`,
    jsx: "automatic",
    version: () => versionOf("react"),
  },
  vue: {
    id: "vue", name: "Vue", pkg: "vue", file: "App.vue", fence: ["vue", "html"],
    deliver: "Write the component as a Vue single-file component App.vue (Vue 3). Use only vue (no other libraries).",
    main: `import { createApp } from "vue";\nimport App from "./App.vue";\ncreateApp(App).mount("#app");\n`,
    plugins: async () => [vuePlugin()],
    define: { __VUE_OPTIONS_API__: "true", __VUE_PROD_DEVTOOLS__: "false", __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false" },
    version: () => versionOf("vue"),
  },
  svelte: {
    id: "svelte", name: "Svelte", pkg: "svelte", file: "App.svelte", fence: ["svelte", "html"],
    deliver: "Write the component as a Svelte 5 component App.svelte (runes). Use only svelte (no other libraries).",
    main: `import { mount } from "svelte";\nimport App from "./App.svelte";\nmount(App, { target: document.getElementById("app") });\n`,
    plugins: async () => [sveltePlugin()],
    conditions: ["svelte", "browser"],
    version: () => versionOf("svelte"),
  },
};

/** The page that runs one sample: the helpers + the task's setup first, then the app. */
export const pageHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>eval</title><link rel="stylesheet" href="/app.css"></head><body><div id="app"></div><script src="/setup.js"></script><script type="module" src="/app.js"></script></body></html>`;

/**
 * Builds an answer. → { ok, js, css, errors: [text], warnings, bytes: { js, css, gzip } }.
 * `minify` defaults to true (the size is the shipped size); the bundle includes the framework's runtime.
 */
export async function buildAnswer(fw, source, { minify = true } = {}) {
  const f = FRAMEWORKS[fw];
  const dir = mkdtempSync(join(tmpdir(), `march-eval-${fw}-`));
  try {
    writeFileSync(join(dir, f.file), source);
    writeFileSync(join(dir, "main.tsx"), f.main);
    const r = await build({
      entryPoints: [join(dir, "main.tsx")], bundle: true, write: false, outdir: join(dir, "out"), format: "esm", platform: "browser",
      minify, target: "es2022", logLevel: "silent", absWorkingDir: ROOT, nodePaths: [NODE_MODULES],
      jsx: f.jsx ?? undefined, define: { "process.env.NODE_ENV": '"production"', ...(f.define ?? {}) },
      conditions: f.conditions, plugins: f.plugins ? await f.plugins() : [], loader: { ".svg": "text" },
    }).catch((e) => ({ errors: e.errors ?? [{ text: String(e.message ?? e) }], warnings: e.warnings ?? [] }));
    if (r.errors?.length) return { ok: false, errors: r.errors.map((e) => fmt(e, dir)), warnings: [] };
    const js = r.outputFiles.filter((o) => o.path.endsWith(".js")).map((o) => o.text).join("\n");
    const css = r.outputFiles.filter((o) => o.path.endsWith(".css")).map((o) => o.text).join("\n");
    const { gzipSync } = await import("node:zlib");
    const gz = (s) => (s ? gzipSync(s, { level: 9 }).length : 0);
    return { ok: true, js, css, errors: [], warnings: (r.warnings ?? []).map((w) => fmt(w, dir)), bytes: { js: Buffer.byteLength(js), css: Buffer.byteLength(css), gzip: gz(js) + gz(css) } };
  } finally {
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* windows may hold it a moment */ }
  }
}

const fmt = (m, dir) => {
  const loc = m.location ? `${(m.location.file ?? "").replace(/\\/g, "/").replace(dir.replace(/\\/g, "/"), "").replace(/^\//, "")}:${m.location.line}:${m.location.column}: ` : "";
  return `${loc}${m.text}`.slice(0, 400);
};
