import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { installDom, Event } from "../src/testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { signal, h, render } = await import("../src/index.ts");
const U = await import("../src/ui/index.ts");
const T = await import("../src/theme/index.ts");

const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));

test("themes.css is generated from the presets (node tools/gen-themes.js)", () => {
  execFileSync(process.execPath, ["tools/gen-themes.js", "--check"], { cwd: new URL("..", import.meta.url) });
});

test("defineTheme validates; themeCss scopes light, dark and the default", () => {
  assert.throws(() => T.defineTheme({ ...T.hadi, id: "Bad Id" }), /kebab-case/);
  const css = T.themeCss(T.hadi, true);
  assert.match(css, /\[data-m-theme="hadi"\]/);
  assert.match(css, /:root:not\(\[data-m-theme\]\)/);
  assert.match(css, /prefers-color-scheme: dark/);
  assert.equal(T.THEMES[0].id, T.DEFAULT_THEME);
  // an always-dark theme previews its dark colors; every built-in theme is exported by name
  assert.equal(T.night.swatches[0], T.night.dark.solid);
  assert.equal(T.studio, T.THEMES.find((t) => t.id === "studio"));
});

test("setColorTheme loads the theme's stylesheet on demand, then sets data-m-theme (the default removes it)", async () => {
  U.setColorTheme("neon");
  const link = document.head.querySelector('link[data-m-theme-css="neon"]');
  assert.ok(link, "a <link rel=stylesheet> for the theme");
  assert.match(link.getAttribute("href") ?? link.href, /themes\/neon\.css$/);
  assert.equal(document.documentElement.getAttribute("data-m-theme"), null, "not applied before the CSS is in");
  link.onload(); await tick();
  assert.equal(document.documentElement.getAttribute("data-m-theme"), "neon");
  U.setColorTheme("neon");
  assert.equal(document.head.querySelectorAll('link[data-m-theme-css="neon"]').length, 1, "loaded once");
  assert.equal(U.colorTheme(), "neon");
  U.setColorTheme("hadi");
  assert.equal(document.documentElement.getAttribute("data-m-theme"), null);
  assert.ok(U.colorThemes().length >= 7);
});

test("Pagination: ellipses, current page, prev/next", async () => {
  const page = signal(5);
  const m = mount(() => h(U.Pagination, { page, pages: 20, onPage: (p) => page.set(p) }));
  const labels = () => [...m.el.querySelectorAll(".m-page-btn")].filter((b) => !b.classList.contains("m-page-nav")).map((b) => b.textContent);
  assert.deepEqual(labels(), ["1", "4", "5", "6", "20"]);
  assert.equal(m.el.querySelector('[aria-current="page"]').textContent, "5");
  m.el.querySelectorAll(".m-page-nav")[1].click();
  await tick();
  assert.equal(page(), 6);
  m.dispose();
});

test("Rating: radio group, click and arrow keys", async () => {
  const v = signal(2);
  const m = mount(() => h(U.Rating, { value: v, setValue: (x) => v.set(x) }));
  const stars = m.el.querySelectorAll('[role="radio"]');
  assert.equal(stars.length, 5);
  stars[3].click();
  assert.equal(v(), 4);
  const key = (el, k) => { el.focus(); const e = new Event("keydown", { bubbles: true, cancelable: true }); e.key = k; el.dispatchEvent(e); };
  key(stars[3], "ArrowRight"); assert.equal(v(), 5, "the value follows focus");
  key(stars[4], "ArrowRight"); assert.equal(v(), 5, "no wrap");
  key(stars[4], "Home"); assert.equal(v(), 1);
  m.el.setAttribute("dir", "rtl");
  key(stars[0], "ArrowLeft"); assert.equal(v(), 2, "RTL: left is next");
  m.dispose();
});

test("HADİ theme: the four official colors as tokens, legible semantic mapping, chart and ribbon order", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../src/css/themes/hadi.css", import.meta.url), "utf8");
  for (const [name, hex, soft] of [["brand-orange", "#F2801F", "#FEF0E3"], ["brand-blue", "#1D9AD6", "#E5F4FB"], ["brand-green", "#78BE3A", "#EEF7E5"], ["brand-purple", "#A3338C", "#F6E8F3"]]) {
    assert.match(css, new RegExp(`--m-${name}: ${hex};`));
    assert.match(css, new RegExp(`--m-${name}-soft: ${soft};`));
    assert.match(css, new RegExp(`--m-on-${name}: #`));
  }
  assert.match(css, /--m-cat-1: #F2801F; --m-cat-2: #1D9AD6; --m-cat-3: #78BE3A; --m-cat-4: #A3338C;/);
  assert.match(css, /--m-mark: linear-gradient\(135deg, #F2801F 0%, #1D9AD6 36%, #78BE3A 66%, #A3338C 100%\)/);
  const L = T.hadi.light, D = T.hadi.dark;
  // fills, lines and icons use the pure brand colors; only text uses the --m-X-text shade (AA on the surface)
  assert.equal(L.primary, "#F2801F"); assert.equal(D.primary, "#F2801F");
  assert.equal(L.info, "#1D9AD6"); assert.equal(L.success, "#78BE3A"); assert.equal(L.special, "#A3338C");
  assert.match(css, /--m-primary: #F2801F;/);
  assert.ok(T.contrast(L.muted, L.surface) >= 4.5, "muted text reads");
  for (const [scheme, block] of [["light", css.split("@media")[0]], ["dark", css.split("@media")[1]]]) {
    const surface = block.match(/--m-surface: (#[0-9A-F]{6});/i)[1];
    for (const k of ["primary", "info", "success", "danger", "warn", "special"]) {
      const text = block.match(new RegExp(`--m-${k}-text: (#[0-9A-F]{6});`, "i"))[1];
      assert.ok(T.contrast(text, surface) >= 4.5, `${scheme} --m-${k}-text ${text} reads on ${surface}`);
    }
  }
  assert.equal(T.onBrandFill("#78BE3A"), "#14181F", "white on the brand green is under 2.6:1, so dark text");
  assert.equal(T.onBrandFill("#1D9AD6"), "#FFFFFF");
});

test("restyleInstantly: a theme, mode or accent change lands with transitions off for one style pass", async () => {
  const TH = await import("../src/ui/theme.ts");
  const root = document.documentElement;
  let seen = null;
  TH.restyleInstantly(() => { seen = root.hasAttribute("data-m-restyling"); root.setAttribute("data-theme", "dark"); });
  assert.equal(seen, true, "the change runs while transitions are off");
  assert.equal(root.getAttribute("data-theme"), "dark");
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(root.hasAttribute("data-m-restyling"), false, "and they come back right after");
  const css = (await import("node:fs")).readFileSync(new URL("../src/ui/theme.css", import.meta.url), "utf8");
  assert.match(css, /\[data-m-restyling\][^{]*\{\s*transition:\s*none !important/);
  root.removeAttribute("data-theme");
});

test("a theme chosen before registerThemes (the saved one, at load) is loaded again from its registered href", async () => {
  const root = document.documentElement;
  U.setColorTheme("brand-x"); // not registered yet: the default place themes/brand-x.css
  const first = document.head.querySelector('link[data-m-theme-css="brand-x"]');
  assert.match((first.getAttribute("href") ?? first.href), /themes\/brand-x\.css$/);
  U.registerThemes([{ id: "brand-x", name: "Brand", href: "custom/brand-x.css" }]);
  const links = document.head.querySelectorAll('link[data-m-theme-css="brand-x"]');
  assert.equal(links.length, 1, "the stale link is replaced");
  assert.match((links[0].getAttribute("href") ?? links[0].href), /custom\/brand-x\.css$/);
  first.onerror?.(); links[0].onload(); await tick();
  assert.equal(root.getAttribute("data-m-theme"), "brand-x");
  U.setColorTheme("hadi");
});

test("loadTheme: a stylesheet that failed is tried again, not reused", async () => {
  const p = U.loadTheme("night");
  const bad = document.head.querySelector('link[data-m-theme-css="night"]');
  bad.onerror(); assert.equal(await p, false);
  assert.equal(bad.isConnected, false, "the failed link is removed");
  const again = U.loadTheme("night");
  const link = document.head.querySelector('link[data-m-theme-css="night"]');
  assert.ok(link && link !== bad, "a new link");
  link.onload(); assert.equal(await again, true);
});

test("LocaleSelect calls onChange after the lazy locale pack is in", async () => {
  const I = await import("../src/core/i18n.ts");
  let release; const gate = new Promise((r) => { release = r; });
  I.loadLocale("xx", async () => { await gate; return { Hello: "Hallo" }; });
  const seen = [];
  const m = mount(() => h(U.LocaleSelect, { options: ["en", "xx"], onChange: (v) => seen.push([v, I.locale()]) }));
  const sel = m.el.querySelector("select");
  sel.value = sel.querySelectorAll("option")[1].value; sel.dispatchEvent(new Event("change", { bubbles: true }));
  await tick();
  assert.deepEqual(seen, [], "not before the pack loads");
  release(); await tick(); await tick();
  assert.deepEqual(seen, [["xx", "xx"]]);
  await I.setLocale("en");
  m.dispose();
});

test("UpdateBanner: the default build id URL is under the app's root (an app in a sub-folder)", async () => {
  const { UpdateBanner } = await import("../src/ui/theme-pickers.ts");
  const { setAppBase } = await import("../src/base/index.ts");
  const loc = globalThis.location;
  if (!loc?.href) globalThis.location = { href: "http://localhost/", protocol: "http:" };
  setAppBase("/app/");
  const seen = [], keep = globalThis.fetch;
  globalThis.fetch = (u) => { seen.push(String(u)); return Promise.resolve({ ok: true, text: async () => "1" }); };
  const host = document.createElement("div"); document.body.appendChild(host);
  const dispose = render(() => h(UpdateBanner, {}), host);
  await new Promise((r) => setTimeout(r, 0));
  globalThis.fetch = keep; setAppBase(null); globalThis.location = loc; dispose();
  assert.equal(seen[0], "http://localhost/app/build.txt");
});
