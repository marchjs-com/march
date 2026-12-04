// Scaffolding templates for `march gen` and `march create`.
const pascal = (s) => s.split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("") || "Page";

export const templates = {
  indexHtml: () => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>MarchJS app</title>
  <!--march-->
</head>
<body>
  <div id="m-boot" class="m-boot" role="status" aria-label="Loading"><span class="m-loading"></span></div>
  <div id="app"></div>
</body>
</html>
`,
  page: (name) => {
    const params = [...name.matchAll(/\[(?:\.\.\.)?(\w+)\]/g)].map((m) => m[1]);
    const C = pascal(name.replace(/\[|\]|\.\.\./g, ""));
    return `// Page: ${name}
export const title = "${C}";

export default function ${C}Page(props) {
${params.map((p) => `  const ${p} = () => props.params.${p};`).join("\n")}
  return <Page title="${C}">
    <p>${params.length ? params.map((p) => `${p}: {${p}()}`).join(" ") : "New page"}</p>
  </Page>;
}
`;
  },
  component: (name) => `export default function ${pascal(name)}(props) {
  return <div class="${name.replace(/[A-Z]/g, (m, i) => (i ? "-" : "") + m.toLowerCase())}">{props.children}</div>;
}
`,
  crud: (name) => {
    const C = pascal(name);
    return `// CRUD page for "${name}". Replace the source with your API.
const ${C} = schema({
  name: { type: "text", required: true, max: 80 },
  status: { type: "pick", options: ["draft", "live"], default: "draft" },
  updatedAt: { type: "datetime", readonly: true },
});

const source = {
  list: (params) => fetchJson(\`/api/${name}?\${new URLSearchParams({ page: params.page, size: params.size, q: params.search ?? "" })}\`),
  create: (v) => fetchJson("/api/${name}", { method: "POST", body: v }),
  update: (id, v) => fetchJson(\`/api/${name}/\${id}\`, { method: "PATCH", body: v }),
  remove: (id) => fetchJson(\`/api/${name}/\${id}\`, { method: "DELETE" }),
};

export default function ${C}Page() {
  return <Page title="${C}">{crud(source, { schema: ${C}, title: "${C}" })}</Page>;
}
`;
  },
};

/**
 * A new app for `march create`: path → text. `version`: the March release it is pinned to (its tag on GitHub);
 * `tools`: esbuild and TypeScript versions (March's own, the ones it is tested with).
 */
export function projectFiles(name, version, { esbuild = "0.28.2", typescript = "6.0.3" } = {}) {
  const pkg = {
    name: name.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "march-app",
    private: true,
    type: "module",
    scripts: {
      dev: "march dev",
      build: "march build",
      check: "march check",
      test: "node --import march/register --test \"src/**/*.test.tsx\"",
    },
    // March is not on the npm registry: the release's tag on GitHub
    dependencies: { march: `github:marchjs-com/march#v${version}` },
    devDependencies: { esbuild, typescript },
    engines: { node: ">=22.18" },
  };
  return {
    "package.json": `${JSON.stringify(pkg, null, 2)}\n`,
    "index.html": templates.indexHtml().replace("<title>MarchJS app</title>", `<title>${name}</title>`),
    "march.config.js": `// March's build settings (march dev / march build). Every option: node_modules/march/cli/march.js (header).
export default {
  // load March from its CDN instead of bundling it (one cached copy for every March site):
  // cdn: "https://cdn.marchjs.com/${version}",
  // gzip size limits; the build fails past them (march build prints the report)
  budget: { entry: 15 * 1024, route: 60 * 1024, fail: true },
};
`,
    "tsconfig.json": `${JSON.stringify({
      compilerOptions: {
        target: "ES2022", module: "ESNext", moduleResolution: "Bundler", lib: ["ES2023", "DOM", "DOM.Iterable"],
        strict: true, noEmit: true, jsx: "preserve", allowImportingTsExtensions: true, skipLibCheck: true, types: [],
      },
      include: ["src"],
    }, null, 2)}\n`,
    ".gitignore": "node_modules/\ndist/\n.march/\n",
    "src/main.tsx": `// Start: the routes come from src/pages (src/routes.gen.js is written by march dev / march build).
import "march/css/tokens.css";
import routes from "./routes.gen.js";

createRouter({ routes });
render(() => <Router />, document.getElementById("app")!);
`,
    "src/pages/_layout.tsx": `// The shell around every page: mounted once, it stays while the pages below it change.
import { Link } from "march/router";

export default function Shell() {
  return <div class="app">
    <nav class="app-nav">
      <Link href="/">Home</Link>
      <Link href="/about">About</Link>
    </nav>
    <main><Outlet /></main>
  </div>;
}
`,
    "src/pages/index.tsx": `// The start page (/).
import { Button } from "march/ui";

export const title = "Home";

export default function Home() {
  let $count = 0;
  return <section>
    <h1>${name}</h1>
    <p>Edit src/pages/index.tsx: the page reloads when you save.</p>
    <Button variant="primary" on:click={() => $count++}>Clicked {$count} times</Button>
  </section>;
}
`,
    "src/pages/about.tsx": `// /about: a second page, loaded when it is first opened.
export const title = "About";

export default function About() {
  return <section>
    <h1>About</h1>
    <p>Built with March.</p>
  </section>;
}
`,
    "src/pages/index.test.tsx": `// Run with npm test (node --test; march/register compiles .tsx).
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, renderTest } from "march/testing";

installDom();
const { default: Home } = await import("./index.tsx");

test("the button counts clicks", async () => {
  const s = renderTest(() => <Home />);
  await s.click("Clicked 0 times");
  assert.ok(s.sees("Clicked 1 times"));
  s.dispose();
});
`,
  };
}
