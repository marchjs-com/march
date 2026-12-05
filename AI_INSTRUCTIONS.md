# MarchJS — instructions for AI assistants

Read this before writing code with March. It is the contract; when in doubt, prefer the patterns here.
The two-page short form (30 rules, 20 mistakes) is [docs/ai-rules.md](docs/ai-rules.md); every release publishes both,
with one Markdown page per component and per module, at `https://cdn.marchjs.com/<version>/ai/llms.txt`.

## 1. Mental model (6 concepts)

1. **Components run once.** A component is a function that returns DOM. It is never called again. There is no
   re-render, no hooks rules, no dependency arrays.
2. **Signals hold changing values.** `let $x = 0` (compiled) or `const x = signal(0)` (plain JS). Read `$x` / `x()`,
   write `$x = 1` / `x.set(1)`. Derived: `const $y = $x * 2` / `computed(() => x() * 2)`.
3. **Bindings are automatic.** Any non-constant expression in JSX (`{$x}`, `title={user.name}`, `class:on={$x}`)
   becomes a live binding to exactly that text node / attribute.
4. **Ownership cleans up.** Listeners, effects, timers registered with `onCleanup`, queries and child components are
   disposed when their branch disappears (`<If>`, `<For>` row removed, route change).
5. **Control flow is components:** `If/Else`, `For` (keyed), `Switch/Match`, `Try` (errors + async loading), `Await`.
   Components may be `async` or generators (`function*` streams pieces in, `async function*` replaces with each value).
6. **Modules are separate:** core, router, seo, data (+access), net, errors, schema, ui (+forms), table, charts, channel, testing.

## 2. Syntax cheat sheet (March JSX, `.jsx` files)

```jsx
let $open = false                       // signal
let $items = []                          // signal holding an array: replace it, don't mutate it
const $count = $items.length             // computed (reads a $ variable)
$items = [...$items, item]               // write
$open = !$open
$items.peek()                            // read without tracking (explicit API on $ vars: .set .update .peek)

<button on:click={() => $open = !$open} class:active={$open} disabled={$count === 0}>Toggle</button>
<input bind:value={$name} />            // bind:value | bind:checked | bind:group | bind:this
<p>{$price | money("EUR")} · {$when | relative}</p>
<Row {user} {onSave} />                 // = user={user} onSave={onSave}
<div sx={{ p: 2, gap: 1, cols: 3 }} />  // token classes; a literal resolves at build time, anything else via sxValue()
<Toolbar m:no-select />               // m: common props work on EVERY element and component (see below)
```

- Event props: `onClick={fn}` or `on:click|prevent|stop={fn}`. Handlers are never wrapped; pass functions.
- Props reaching a component from JSX are **getters**: read `props.title` inside JSX or functions to stay live. Never
  destructure props at the top of a component (`const { title } = props` freezes the value).
- `bind:x={$sig}` on a component gives it `props.x` (getter) and `props.setX(v)`.
- Children of components are lazy: `props.children` creates them when read; read it once where you render it.
- `<For each={$list} key="id">{(item, index) => …}</For>`: `item` and `index` are **accessors** — call them: `item().name`.
- `<If when={$user}>{(u) => …}<Else>…</Else></If>`: the function child receives the truthy value.
- Common props (`m:`) work on every native element and every component; the component never sees them (they are
  applied to its root elements). `m:no-select`: the element and its whole subtree cannot be selected; the text typed
  into inputs and editors stays selectable (`={false}` inside a blocked subtree makes that part selectable again; the nearest one wins; `null` = not
  set). Use it for interface chrome (toolbars, drag surfaces, tabs), NEVER on content people may copy (codes,
  addresses, errors): keyboard selection and select-to-speak stop working too. Do not write `user-select` CSS or a
  `selectstart` handler for this. `m:color="brand-blue"` (colour scope), `m:theme="night"` (subtree in another colour
  theme), `m:dir="rtl"` / `m:lang="ar"`, `m:tip="Copy link"` (hint without a Tooltip wrapper), `m:reveal` (`true` /
  delay ms / options: entrance once in view), `m:can={allowed}` (hidden when false; `{ allow, else: "disable" }`
  disables), `m:test="id"` (data-testid): use these instead of writing the same thing per component (no own
  `data-m-color` line, no Tooltip wrapper for a plain hint, no reveal action for a plain entrance).
  By hand: `mProps(h(Card, props), { "no-select": true })` from `march/props`;
  a new member: `registerMProp(name, (el, value) => …)`. `m:parts={{ Avatar: { size: "lg" }, LikeButton: { color: "brand-blue" } }}`
  gives props to the components drawn INSIDE (keys: component names in scope; they win over what the parent gave;
  the nearest scope wins; by hand `withParts(new Map([[Avatar, {…}]]), () => h(PostCard, props))`). Never add a
  `parts` / `avatarProps` prop to a composite for this; inside a library component draw parts with `h(Comp, …)`,
  never by calling the component function, or `m:parts` cannot reach them. Content in a portal (dialog, menu) is outside the root: put
  the prop on that content.
- Extensions (docs/core.md): to give components a new prop or change their behaviour, NEVER write a wrapper
  component (`TrackedButton`, `SmallButton`). `extend([Button, Link], ext)` / `extend("*", ext)` adds props + `setup`
  (`defineExtension({ name, props: { track: { type: "string" } }, setup({ props, roots, onCleanup }) {…} })`);
  `intercept(Button, { name, props: (p) => ({ size: p.size ?? "sm" }), on: { onClick: (next, e, p) => … }, render:
  (next, p) => … })` changes props (live), callbacks (`next` calls the original) and output (wrap or replace) of named
  components. Only inside a part of the page: `<Extensions use={[ext, [Button, ext2]]}>`; one instance opts out with
  `m:extend={false}` (or `={["name"]}`). Only where it stands: `inside(Card, Badge)` (any depth), `partOf(Button,
  Spinner)` (Button's own part), as the target. extend() / intercept() return a remover; a throwing extension is skipped, not fatal. Types:
  `declare module "march" { interface ExtensionProps extends ExtensionPropsOf<typeof ext> {} }`. Debug:
  `extensions.list()`, `extensions.of(el)`.
- Async component: `async function Page() { const data = await api(); return <View data={data} /> }` — wrap in
  `<Try loading={…} fallback={(e, retry) => …}>` (or rely on the default spinner / error box).
- Generator component: `function* List(p) { for (const r of p.rows) yield <Row r={r} /> }` — each yield is ADDED,
  drawn a frame at a time (`List.chunk = 50` parts per frame). `async function* Clock() { while (true) { yield <T/>; await sleep(1000) } }`
  — each yield REPLACES the last; `<Try loading/fallback>` as for async components. `Comp.yields = "append"` for a
  stream (`for await (const m of s) { yield <Msg m={m} /> }`, body in braces). Removal runs the generator's `finally`.
  A live value (clock text, counter) is a signal, not a generator; generators are for flowing / progressive content.
  Capitalised `function*` declarations only (an expression: `generator(fn, { chunk, yields })`).

## 3. Data

```jsx
const users = query(({ signal }) => api.list({ page: $page }, { signal }), { key: () => ["users", $page], retry: 2 })
users()            // data (undefined while first loading)
users.loading()    users.error()    users.refreshing()    users.refetch()    users.mutate(next)
const save = mutation((u) => api.save(u), { invalidates: ["users"] })
await save(user)   save.pending()   save.error()
```

- With `key`, the key function is what is tracked; results are cached and shared by key; concurrent requests are
  de-duplicated. Without `key`, signals read **before the first `await`** in the function are tracked; no cache.
- Errors with `transient === true`, network `TypeError`, or HTTP 408/429/5xx are retried with backoff; others are not.
- Writes go through `mutation` or `action` — never retry writes automatically.

## 4. Actions (buttons, menus, bulk operations, command palette)

```jsx
const archive = action("Archive", (row, reason) => api.archive(row.id, reason), {
  danger: true, reason: 10, can: "items.archive", undo: (res, row) => api.restore(row.id), success: "Archived",
})
<ActionButton action={archive} args={[row]} />
```
`action` handles: permission (hidden when `can` fails), confirm (`confirm` text or `danger`), reason prompt (`reason: min`),
busy state, error toast, success toast, undo toast. Use the same action object in tables (`rowActions`, `bulkActions`)
and in `<Page actions>`.

## 5. Schema → forms → tables

```jsx
const Product = schema({
  title: { type: "text", required: true, max: 80 },
  price: { type: "money", currency: "EUR", min: 0 },
  status: { type: "pick", options: ["draft", "live"], default: "draft" },
  note: { type: "textarea", when: (v) => v.status === "live" },
})
<Form schema={Product} initial={p} onSubmit={(v) => save(v)} />
<EditForm schema={Settings} load={() => api.get()} save={(v, { reason, changed }) => api.set(v, reason)} reason={10} />
<Table schema={Product} rows={$products} rowActions={[archive]} urlKey="p" />
crud(source, { schema: Product, title: "Products" })   // list + search + sort + paging + create/edit/delete
```
Field types: text, textarea, password, email, url, phone, number, int, money, percent, bool, date, datetime, time, pick,
multi, list, records, json, color, file, hidden. Validation messages are translatable (t``).

## 6. Routing

File based: `src/pages/index.jsx` → `/`, `src/pages/users/[id].jsx` → `/users/:id`. A page module exports `default`
(component), optional `title`, `meta`, `guard(to)` (true | false | "/redirect" | Promise).
`navigate("/x")`, `params().id`, `query().tab`, `setQuery({ tab: "x" })`, `<Link href="/x">`. Same-origin paths only.

Addresses are normal paths under the app's base (`createRouter({ routes })` = `mode: "history", base: "auto"`): the
base comes from `<base href>`, the base `march build` writes, or the entry script's folder. Route paths start with "/"
and mean "under the base"; never write the base yourself, never a `#/` link, never a root-absolute file path. Public
files (`public/media/a.jpg`): `appUrl("media/a.jpg")` from `march/base` (a bare relative path resolves against
the route's address). Where the address cannot change (`file://`, a sandboxed iframe) the router uses `#/x` by
itself. A router that is not the page's (a preview, a test, a widget): `createRouter({ routes, history: memoryHistory() })`. `march build` with `seo: { prerender: true }` writes `<route>/index.html` per page and `404.html` for routes
with params, so the same `dist/` works on Cloudflare Pages, Netlify, GitHub Pages, S3, in a sub-folder and from files.
Per host: `docs/hosting.md`.

## 7. Access control

`setAccess({ user, roles, perms, methods })` after sign-in. `can("perm")`, `hasRole("admin")`, `<Can perm>`,
`<Gate method="phone" fallback={(why) => …}>` (why: "auth" | "method" | "role" | "perm"). These only control what is
shown; the server must enforce permissions.

## 8. Do / Don't

**Do**
- Keep components small; compute with `const $x = …`; pass functions/accessors down, not snapshots.
- Use `action()` for anything that changes data; `query()` for reads; `schema()` once per record type.
- Use `t`…`` for user-visible text in libraries and multi-language apps.
- Use classes, `sx`, design tokens (`--m-*`). For dynamic geometry use SVG attributes or the `style` **object** prop.
- Clean up manual subscriptions with `onCleanup`.
- Test with `node --test` + `march/testing` (`renderTest`, `installDom`).

**Identifiers in English, user-facing text via i18n**
- Names in code are English: `$pending`, `CATEGORY_ICONS`, `id: "members"`, `href: "/members"`, `.sc-card`, `--m-brand-orange`.
- Text the user reads may be any language, through `t`…`` (`t("Night Blue")` for data such as theme names).
- `node tools/lint-identifiers.mjs` lists violations; the test suite runs it.

**Accent**: one app-wide accent: `setAccent("brand-green")` (remembered) or `<AccentPicker />` in the top bar. It remaps the
primary family, so every component without its own `color` (and `color="primary"`) follows it. Do not add per-page color
pickers; give a component an explicit `color` only when it must differ from the accent.

**Colors**: controls take `color` with a theme token, never a CSS color: `primary` (default), `info`, `success`,
`warning`, `danger`, `neutral`, `brand-orange|blue|green|purple|gold|pink`, `cat-1..8`. Put it on `<Form>`, `<Field>` or a
group to color everything inside; a control's own `color` wins. Errors stay `danger`. In CSS read
`var(--m-accent, var(--m-primary))`; fills/lines/icons use `--m-X`, text uses `--m-X-text`, text on a fill `--m-on-X-fill`.

**Selection controls**: `<Checkbox>`, `<CheckboxGroup>`, `<RadioGroup>` take `variant` (`classic` default, `soft`, `chip` for
compact pickers such as weekdays, `card` for plans/options with `hint` and `icon`, `toggle`; radios also `segmented`),
`size`, `shape`, `icon` and `colors="brand"` (one HADİ color per option). Never restyle the native input.

**Sidebars**: big apps use `<NavSidebar>`; add `resizable` (+ `minWidth`, `maxWidth`, `collapseBelow`) when users
should set its width. Never size it with inline styles. A menu with sections: a rail (`<ActivityBar showLabels>`)
picks the section, `visibleGroups` lists its categories; `itemSize="lg"` for roomy rows, `subOverflow="marquee"` for
descriptions that flow; on phones the rail lies down as the bottom bar and opens the menu as a bottom sheet
(`sheetSide="bottom" menuButton={false} open onOpenChange`). Breadcrumbs: give each crumb `siblings` (`href`, `current`).

**Overlays**: decorative layers go in the container as `<Overlay>` (image, `src` video with `poster`, `svg`, `draw` canvas,
`effect="glass|gradient|mesh|noise|vignette|spotlight|grid|dots"`), never as absolutely positioned divs with inline styles.
Overlays never take input; put content after them. `front` only for foreground effects; `interactive` almost never.

**Performance, always** (page speed comes first)
- Every route is a lazy chunk: `routes: { "/x": () => import("./pages/x.tsx") }`. Never import a page statically.
- Heavy components (charts, tables, DatePicker, editors, maps, fx/landing) go behind `lazy(() => import("./X.tsx"))`
  when they are not on the first screen: `lazy(load, { when: "visible", placeholder: "table", height: "30rem" })`
  (`pick: "Name"` for a named export). Always reserve a size for below-the-fold parts. Keep the entry under 15 KB gzip: run `march build` and read the report. If
  the entry is over budget, move the listed modules behind `import()`/`lazy()`.
- Import named exports (`import { Card } from "march/ui"`), never `import * as` from a March module. Use
  `march/icons/catalog` for icon galleries. In an icon prop a name is enough: `<Button icon="lucide:heart">`,
  `icon="chevron-down"` (March's); the compiler makes it an import of that icon (same cost as importing it). The same
  in an object's icon key (`{ icon: "lucide:heart" }`) and in `icon("lucide:heart")` (march/icons/packs, any other
  prop). Type your own icon props as `IconType` (march/icons).
- Leave `<Link>` prefetch on (default hover). Do not prefetch everything by hand.
- Credit is optional and never required (the licence stays MIT): `<MadeWithMarch />` (`variant` text / badge / small, link constant `MARCH_URL`) or `credit: true` in `march.config.js` (adds `<!-- Built with MarchJS -->` to the built `index.html` and prints the one-line console banner in production too, from a separate tiny `credit.js`; off by default). `march dev` prints the banner once per page; `banner: false` turns it off. Production never prints it otherwise and the app bundle never contains it (size effect 0). The link comes from one constant, `MARCH_URL` in `src/brand.js`. Add it to a footer when the user wants it; never add it unasked.
- Set `budget` in `march.config.js` for production apps (`{ entry, route, part, routes: { "/x": bytes }, parts: { "src/x.ts": { limit, why } }, fail: true }`); `parts` gives one lazy part (by its import source) its own limit with a written reason, e.g. a third-party library loaded on demand. A lazy part counts what it adds on top of the page that opens it (the page's own files are already there). Turn on `sw: true` when offline use matters (with `cdn`, the site's `sw.js` is two lines: its settings and `importScripts` of the CDN version's `sw.js`, the service worker every March site runs; March's CDN files are cached on first use and served from the cache).
- `chunks: { minSize: 10240, allow: { "chunks/x.js": "reason" } }` (default 10 KB before gzip): no JS/CSS file under it. Small shared code
  folds into a chunk loaded with it (else the cheapest partner); a small lazy module becomes a static import of its lazy
  parent, or joins a group chunk with the entry's other small lazy modules that share the most code (second build pass).
  A file still under the limit fails the build (`fail: false`: listed, the build passes); `allow` needs a reason.
  `maxBuilds` / `maxSeconds` cap the packing passes. `chunks: false` turns it off. The packer packs to the default
  budgets (`route`, `part`); `budget.routes` / `budget.parts` (`{ limit, why }`, a layout too) only let a row that is big
  by its own content pass the report. A release build starts from the plan the last one settled on
  (`node_modules/.cache/march/plan.json`): unchanged code packs in one build instead of several. When nothing it is
  built from changed (sources, `march.config.js`, `index.html`, `public/`, March's version), `march build --release`
  keeps the last output and says so; `--force` builds anyway.
- `cdn: "https://cdn.marchjs.com/<version>"` in `march.config.js`: March is loaded from the CDN, never bundled (the app's
  own code is). Each `march/*` import goes to the smallest CDN entry that exports the name (`import { Button } from
  "march/ui"` loads `march/components/actions/button`, not all of march/ui), and that entry's stylesheet is linked and
  awaited with it; `march/css/*` imports are links to the CDN; themes load from it (`<meta name="march-themes">`). Use a
  version's folder, not `latest/` (one release per page; a version's files are cached for a year). CSP: allow the CDN in
  `script-src`, `style-src`, `font-src`, `img-src` and `connect-src` (theme transitions read stylesheets). The prerender still renders with the installed package. The compiler reads the version's `names.json` (each entry's names, the smallest entry per name), not March's sources.

**Don't (security)**
- Never use `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`, string `style`.
  March throws on `innerHTML`/string styles and refuses `<script>`/`<iframe>`.
- Never build URLs from user input for `href`/`src` without a fixed origin; March blocks `javascript:` but your logic must
  not open redirects either (`navigate` refuses external URLs).
- Never trust `can()` for security; it is UI only.
- Never store tokens in `localStorage`; prefer memory/sessionStorage or IndexedDB with non-extractable keys.

**Don't (reactivity)**
- Don't destructure props or read signals once at the top expecting updates (`const v = $x` is a snapshot inside
  functions — that's fine when you want a snapshot).
- Don't mutate arrays/objects inside a plain signal (`$items.push(x)` won't notify) — assign a new value, or use `store()`.
- Don't write signals inside `computed` (dev warning); use `effect` or event handlers.
- Don't mix `$` signals with plain variables in one `let` statement (compile error).

## 9. Common mistakes and fixes

| Symptom | Fix |
|---|---|
| Text never updates | You passed a snapshot: use `{$x}` / `{() => x()}` / `props.x`, not a value computed once. |
| `bind:value needs a $variable` | Bind to a `$` signal, not an expression. |
| Row shows old data in `<For>` | Use `item()` (accessor), give a stable `key`. |
| Listener runs after the view closed | Register with `on:`/`onClick` or call `onCleanup`. |
| Query refetches too often | Give it a `key` with only the inputs that matter; set `staleTime`. |
| `{a | b}` inside a template literal does bitwise OR | Pipes work only directly in JSX `{…}` containers; in JS use `applyPipe("date", x)`. |
| Unknown sx value | sx accepts token ranges only (see `src/core/sx.js`); use classes for anything else. |

## 10. Testing pattern

```js
import { installDom, renderTest } from "march/testing";
installDom();
const s = renderTest(() => h(App, {}), { mock: { "GET /api/users": [{ id: 1, name: "Ada" }] } });
await s.wait(() => s.sees("Ada"));
await s.click("Delete"); await s.confirm();
assert.ok(!s.sees("Ada"));
```

Run tests with `node --import march/register --test` (needed for .jsx/.tsx, and for any `march` import when
March is installed under node_modules, where node will not strip types itself; node >= 22.18).

Module references: `docs/core.md`, `docs/ui.md`, `docs/forms.md`, `docs/table.md`, `docs/charts.md`.

## 11. TypeScript

March is written in strict TypeScript; write apps in `.tsx`/`.ts` too.
```tsx
interface User { id: number; name: string }
let $users: User[] = [];                 // → signal<User[]>([])
const $count: number = $users.length;    // → computed<number>
function UserRow(props: { user: User; onOpen: (id: number) => void }) { … }   // props are checked at every use
const Product = schema({ title: { type: "text", required: true }, price: "money" });
type Product = Infer<typeof Product>;    // { title: string; price: number | null }
```
- `tsc` understands the TSX-compatible subset (namespaced `on:`/`class:`/`use:`/`bind:`/`transition:`, `$` variables).
  `on:click|prevent`, `{x | pipe}` and `<Row {user} />` are March-only syntax: `march check` type-checks them by compiling
  first. In `.tsx` meant for plain `tsc`, write `on:click={(e) => { e.preventDefault(); … }}`, `applyPipe("date", x)`,
  `user={user}`.
- Every March error has a stable code: `March M2003: string styles are not supported (CSP). Fix: … → marchjs.com/e/M2003`
  (runtime, `err.code`), `M1020: expected </b> … Fix: …` (compiler), `M4301` (`march check`). `march why M2003` prints
  what, why, the fix and a bad / good example; `march check --json` lists findings with codes; `march fix [--dry-run]`
  applies the fixable ones (missing import, misspelt prop, string style → object). Production builds keep only the code.
- A `$` variable whose type is wider than its first value: `let $open = null as Project | null` (with
  `let $open: Project | null = null` TypeScript narrows `$open` to `null` where it is read in the same function).
- In `.tsx`, generic arrows need a comma: `<T,>(x: T) => x` (or use `function f<T>()`).
- Register routes for typed hrefs (generated `pages.d.ts` does it): `navigate("/users/42")` ok, `navigate("/nope")` error.
- Typed i18n catalog: `const tt = typed<typeof en>(); tt("cart.items", { n })` — missing variables are errors.
- Restrict permission names by augmenting `AccessRegister`.

## 12. Store (march/store)

```ts
const app = store({ user: { name: "Ada" }, cart: { items: [] as Item[] } });
app.cart.items.push(item);                    // plain writes; only read paths re-render
on(app, "cart.items", (e) => …);               // typed path; e = { path, op: "push", value, old }
on(app, "users.*.name", fn); subscribe(app.cart, fn);
batch(() => { … });                           // one { op: "batch", changes } event
persist(app.prefs, "prefs"); const h = history(app.form); h.undo();
readonly(app); snapshot(app); derive(() => app.cart.items.length);
```
Do not keep references to plain objects you put into a store and mutate them — mutate through the store.

## 12b. Channels (march/channel)

```ts
// channels.ts — every channel of the app, once: a wrong name or payload is a compile error
export const ch = defineChannels({
  "cart.changed": of<{ count: number }>({ sticky: true }),       // a late (lazy) listener gets the last one at once
  "chart.select": of<{ month: string } | null>({ sticky: true }),
  "toast.shown": of<string>({ replay: 5 }),                     // the last 5
  "theme.set": of<string>({ crossTab: true }),                  // other tabs too (BroadcastChannel)
  "editor.changed": of<number>({ scoped: true }),               // per <ChannelScope>
});
ch["cart.changed"].emit({ count: 3 });
ch["cart.changed"].on((p) => …);           // inside a component: removed with it; { priority, async, replay: false }
ch.on("cart.*", (m) => m.name === "cart.changed" && m.payload.count);
const $sel = ch["chart.select"].toSignal(); ch["cart.changed"].last(); await ch["x"].once();
const editor = useChannel(ch["editor.changed"]); // in setup; use `editor.emit` in handlers (they have no scope)
```

| Need | Use |
|---|---|
| Parent gives data to a child it renders | **props** (getters stay live) |
| A value many parts read and change (cart items, user, filters) | **store** / signal (state: always has a current value) |
| "Something happened" for parts that do not know each other (added to cart, row opened, saved) | **channel** (event) |
| A late part must see the latest event (lazy chart, tab opened later) | channel with `sticky` / `replay`, or keep it in a store |
| The same event in other tabs | channel `crossTab: true` (payload: structured-cloneable data, no functions/DOM nodes/class instances) |
| Two copies of a widget must not hear each other | `scoped: true` channel + `<ChannelScope>` around each copy |

- Never put state only in a channel; if a value must be read later, it belongs in a store (a sticky channel is a catch-up, not storage).
- A listener's error never stops the others; it goes to `setChannelErrorHandler` (the errors module) or the listener's `<Try>`.
- Dev: `channelDevtools.traffic()` / `.watch(fn)` / `.channels()` show the message flow. Details: `docs/channel.md`.

## 13. i18n (march/i18n)

ICU messages: `"{n, plural, =0 {No items} one {# item} other {# items}}"`, `"{g, select, female {…} other {…}}"`,
`"{d, date, short}"`, `"{x, number, percent}"`. `loadLocale("de", () => import("./de.js"))` + `await setLocale("de")`
(lazy). `dir()` gives "rtl" for Arabic/Hebrew/Persian…; `<html lang dir>` follow the locale. Apostrophes are literal.

## 14. Routing extras

`_layout.tsx` wraps every page in its folder and renders `<Outlet />` where the page goes (`children` still works; may
export `guard`). Layouts are mounted ONCE and stay alive while routes change below them: never re-create the app shell
per page, put it in a layout (route `layouts: [shell]`) so its scroll, open menus, inputs and signals survive. Each level
has its own error boundary (message + retry); the levels above stay interactive while a page loads. Named outlets:
`createRouter({ outlets: { aside: { "/user/:id": () => import(…) } } })` + `<Outlet name="aside" />`, opened with
`openOutlet("aside", "/user/7")` or `<Link outlet="aside">` (URL `?~aside=/user/7`). Modal routes: `<Link modal>` /
`navigate(to, { modal: true })` opens the page over the current one in `<Outlet name="modal">{(page, close) => <Dialog open onClose={close}>{page()}</Dialog>}</Outlet>`;
back closes it, a direct visit or reload shows the full page. Page transitions animate only the outlet that changed. `createRouter({ redirects })`,
`<Link preload="hover|visible|none">`, `beforeLeave(() => !dirty() || confirm(…))` (links, navigate, back/forward, tab close),
`setMeta({ title, description })` (for full head control use `march/seo`, §14a), `queryParam("tab")` signal. `navigate()` is async.
Instant navigation: the path (active links, breadcrumb) changes on the click; a page not here in 100 ms is replaced by
its skeleton (route `skeleton`, else `<Router skeleton>`, else `loading`); after 150 ms a thin top bar (`.m-nav-bar`)
and a spinner on the clicked link show. A newer click aborts the older navigation: pass `navigationSignal()` to fetches
a page starts. Give every app a `<Router skeleton>` shaped like its pages (no layout jump).

## 14a. SEO (march/seo)

Head tags go through the SEO module, never through `document.title =` or hand-made `<meta>` elements:
```tsx
installSeo({ site: "https://shop.example", titleTemplate: "%s · Shop", defaults: { og: { siteName: "Shop" } } }) // once
createRouter({ routes: { "/about": { load, head: { title: "About", description: "…" } } } })  // or `export const head = (to) => ({…})`
useHead(() => ({ title: $product.name, og: { image: $product.photo }, jsonLd: ld.product({ name: $product.name, price: $product.price }) }))
```
Order: defaults → route head → `useHead` (later wins; a component's head leaves with it). `march.config.js`
`seo: { site, prerender: true, sitemap: true, robots: true }` writes each param-less route's HTML at build time plus
`sitemap.xml` / `robots.txt`; then mount with `hydrate(() => <Router />, el)` from `march/seo/hydrate` instead of
`render`. `exclude: [paths] | (path) => bool` leaves routes out (no HTML, no sitemap line; 404.html opens them). Hash routing prerenders only the start page and gets no automatic canonical. Check pages with
`march seo check` (title, description, canonical, img alt). Every `<img>` needs `alt` (`alt=""` when decorative).
Under a Trusted Types CSP use `installSeo({ jsonLd: false })` (run-time script text is blocked) and ship JSON-LD at build time.
Full reference: `docs/seo.md`.

## 14b. Layers and portals

Layers and teleporting ALWAYS go through `Portal` (never `document.body.append…`; a test fails on it). Overlays use
the one layer stack: `<Portal layer="dialog|drawer|popover|menu|tooltip|palette|lightbox|toast|fx">` or
`openLayer(kind, node)` — the last opened is on top, a modal layer (dialog, drawer, palette, lightbox) makes the page and
the layers under it `inert`, toasts and effects stay above. Shell places: `<PortalTarget name="toolbar" />` in the shell,
`<Portal to="toolbar" order={10}>…</Portal>` in a page — sorted by `order`, removed when the page goes, waits (and moves
in) when the target is a lazy part not loaded yet. Context, theme, i18n and cleanup stay with the source component.

## 14b2. Option panels (Playground rule)

Single choices with few values never use a drop-down: `<ChoicePicker bind:value={$x} options={…} />` picks the look —
2–6 short labels → Segmented, 7–9 → chips, options with `preview: () => node` → preview cards (`kind="grid"`: square
tiles), 10+ → Combobox. An option panel shows an option only while it has an effect (`visibleWhen`) and sits beside
the stage (below it on a phone), so options appearing or going never move the stage (showcase: `Playground`).

Every prop of a component's props interface carries one JSDoc with its English text and its Turkish in a `@tr` tag:
`/** Full width of its container. @tr Kapsayıcısının tam genişliği. */ block?: boolean;` (technical names and values
stay as written). The API reference and the playground's Properties (in the page's language) read them;
`test/api-docs.test.js` lists the props without one.

## 14c. Widget points (march/widget, re-exported by ui)

A widget point is a named place other code fills: `widgetPoint<Input>(id, { defaults })`, `point.provide({ id, slot,
order, when, render(input, ctx) })` (returns remove; removed with the owner), `<Widget sources={[point]} input={…} />`.
One "main" provider draws (highest `order`, the latest wins a tie); "action" providers are controls the main provider
places with `ctx.actions()`. Every Code tab is `<Widget sources={[codeView]} input={{ source, lang, files?, apply?,
reset?, readOnly? }} />`; defaults: `CodeViewer` (read-only, coloured via `tokenize`), Copy and Fullscreen. A live
editor is added with `codeView.provide({ id: "editor", render })` and replaces the viewer everywhere. Never build a
second code block: use the point.

## 15. Motion and fx

```tsx
import "march/motion/install";            // registers blur/fly transitions and <For animate> FLIP
const $x = spring(() => $target, { stiffness: 200, damping: 20 });
<div style={{ transform: `translateX(${$x}px)` }} use:drag={{ axis: "x" }} transition:blur />
<For each={$items} key="id" animate>{(it) => <li use:reveal>{it().name}</li>}</For>
timeline({ root }).add(".card", fadeUp, { stagger: 60 }).play();
pageTransitions({ type: "slide" });           // View Transitions with an engine fallback; back reverses, RTL mirrors
// per route: { path: "/photos/:id", meta: { transition: "scale" } } ("fade" | "slide" | "scale" | "none" | { type, duration });
// shared element: the same data-m-shared="photo-3" on the old and the new page moves between them. Named and modal outlets too.
```
Rules: animate only `transform`/`opacity` (WAAPI or the `style` object); everything honors `prefers-reduced-motion`
(`reducedMotion()`); never use string styles. fx (`Particles`, `Aurora`, `confetti`) is decorative — keep it off admin
screens.

### 15a. Animation ALWAYS goes through motion (one engine)

Every animation — DOM, CSS variables, canvas, WebGL, plain values — runs on the one motion engine (`march/motion`,
src/motion/engine). Never write a private `requestAnimationFrame` loop, `setInterval` animation or raw `el.animate()`:
the engine's clock is what global speed, "Stop all", reduced motion, slow motion and off-screen pausing act on.

```ts
import { animate, timeline, keyframes, stagger, track, canvas2d, webgl, onFrame, motion } from "march/motion";
keyframes("cardIn", { opacity: [0, 1], transform: ["translateY(12px)", "translateY(0px)"] }, { duration: 320, easing: "expo" });
animate(el, "cardIn");                                        // WAAPI (compositor) where it can, the clock otherwise
const tl = timeline().add(".card", "cardIn", { stagger: stagger(40, { from: "center" }) })
  .add(canvas2d(c, draw, { phase: 0 }), { phase: [0, 6.28] }, { at: "<" }).play();   // DOM + canvas, one time
tl.pause(); tl.seek(200); tl.reverse(); tl.playbackRate = 2; await tl.finished;
const $x = track(() => $target, { spring: { stiffness: 200, damping: 20 } });         // a value that follows a signal
onFrame((t, dt) => sim.step(dt), { phase: "update" });                               // per-frame work: the shared clock
motion.config({ speed: 0.5, reduce: "system", character: "calm" }); motion.pauseAll(); // global, saved
```
Rules:
- DOM: animate only compositor properties (`transform`, `translate`, `scale`, `rotate`, `opacity`, `filter`); the dev
  build warns about others. CSS variables animate natively once registered (`cssVars(el, { "--hue": "<number>" })`).
- Easing by name or token (`"out"`, `"--m-ease-expo"`, `"spring"`, `"bounce"`, `"steps(4)"`); springs and bounces become
  CSS `linear()` and stay on WAAPI. Add names with `defineEasing` / `defineMotion({ easings, keyframes, presets, characters })`.
- Colors interpolate in OKLab (give hex / rgb() / oklch()). Vectors (`Float32Array`) are written in place — no per-frame
  allocation for JS targets.
- Reads and writes: measure in `measure(fn)`, write in `mutate(fn)` (batched per frame, no layout thrashing).
- Plain CSS animations are fine (`.m-anim-<name>` from `keyframesCss()` / `tools/gen-motion-css.js`); the engine
  controls them too (`cssAnimations(root).pause()`, global speed / pause reach them).
- Reduced motion: non-`essential` animations jump to their end, endless ones stay still; never bypass it.
- New targets (Three.js, SVG paths…): `defineDriver(name, { supports, apply, read?, flush? })`, not a custom loop.
- Check: `test/motion-engine.test.js` (200-item stagger timing); the site checks its pages in a headless browser.
Reference: docs/motion.md. The showcase page "Animasyon motoru" (/animation) shows every piece.

### 15a2. Text animations (march/motion/text)

56 text animations, one export each (tree-shaken): `import { rise, wave, typewriter, counter } from "march/motion/text"`.
Call `name(el, { by, duration, stagger, easing, delay, from, out, iterations })`; it returns `{ playback, finished,
replay(), stop() }`. Never split text by hand or animate letters with your own loop: `splitText(el, "char" | "word" |
"line")` keeps an accessible copy, grapheme clusters (Turkish letters, emoji), RTL and joining scripts safe.
- Entrances put the plain text back when done; `out: true` plays any of them as an exit. Loops run until `stop()`.
- Content effects (typewriter, scramble, counter, wordCycle…) change what is shown; readers keep the real text.
- `typeLoop`, `wordCycle`, `morph` take `words` (or the text split at `|`); `counter` reads the number in the text.
- Catalog: `TEXT_ANIMATIONS` in `march/motion/text/meta`. Reference: src/motion/text/docs.md. Showcase: Hareket ›
  Metin animasyonları (/text-motion).
- As components (march/text): `<KineticText text effect="typewriter|scramble|words|letters|lines"|anim>` (plays in view,
  loops, `play` replays), `<TextOnPath shape="arc|wave|circle|line|d">`, `<HandMark kind="underline|circle|box|marker…">`
  (drawn with drawPath). The endless ticker is `Marquee` (march/typography). Never hand-roll these.

### 15a3. Behaviors (march/behaviors/*)
One interaction, written once, attached to any element; each behavior is its own subpath (docs/behaviors.md).
- **drag** — `draggable(el, { handle, scroll, onMove, onEnd })` or `pointerDrag(downEvent, opts)`: threshold (click stays
  a click), pointer capture, Escape cancels, edge auto-scroll on the motion clock, `p.di` along the writing direction
  (RTL mirrored). As an action: `<div use:draggable={[draggable, opts]}>`. NEVER write your own pointermove /
  pointerup / setPointerCapture loop in a component.
- **roving-focus** — `rovingFocus(container, { orientation, wrap, selector, onMove })`: one Tab stop, arrows / Home / End
  inside (RTL swaps left and right); the FocusManager's focus.roving() is this. Never hand-roll arrow-key focus moves.
- **resize-handle** — `resizeHandle(grip, { value, set(v, done), min, max, step, scale, axis, reset })`: separator ARIA,
  drag (RTL mirrored, Escape restores), arrows / Shift / Home / End / Enter, double click reset. Splitter, NavSidebar,
  Table and DataGrid columns use it; never write your own resize grip.
- **drag › track** — `track(area, { onMove, rtl, … })` + `arrowStep(e, rtl)`: 0–1 positions inside an area for editor
  controls (color area, curve handles, crop frame, timeline head).
- **list-nav** — `moveCursor({ key, index, count, columns, rtl })` (pure next index) and `listNav({ count, active, onPick })`
  (aria-activedescendant keys for a field with options). Never write your own ArrowUp / ArrowDown option loop.
- **dropzone** — `dropzone(zone, { onFiles, onOver, accept, paste })`: counted enter / leave, files only, paste;
  `accepts(file, accept)`. Never write dragenter / dragover / drop handlers for files yourself.
- **swipe** — `swipeable(el, { axis, accept, onMove, onEnd, onTap, holdMs, onHold })` + `rubberBand`, `fling`, `nearest`:
  axis lock, veto, release velocity, tap / hold, click after a swipe swallowed (Drawer, PullToRefresh, ChatBubble,
  StoryViewer). Never write your own follow-the-finger pointer loop.
- **mask** — `<input use:mask={"(999) 999 99 99"} />` / TextInput `mask={…}` (march/mask): formatted fields (phone,
  card, IBAN, date, money, codes) with caret mapping, paste, beforeinput, IME and own undo; presets in
  `march/mask/presets`, validators in `march/mask/validators`, `formatMask` / `unmask` for tables and the server. NEVER
  write your own mask or digit-grouping onInput handler.
- **dismiss** — `dismiss(panel, { inside, onDismiss(why), on, escape })`: outside press + Escape (capture phase) for
  popovers, menus and pickers. Never add document pointerdown / click / Escape listeners for that yourself.
- **haptic** — `haptic(kind)` ("selection", "light", "medium", "heavy", "success", "warning", "error") or
  `use:haptic={"light"}`: a short vibration for a touch moment (a full swipe that commits, a long press that opens a
  menu, a new snap point, a pull past its threshold); `setHapticDriver(fn)` for a native shell, `setHaptics(false)` is
  the user's saved switch; silent where the browser has no vibration. Components take a `haptic` prop (true / false /
  kind). Never call navigator.vibrate yourself.
- **sortable** — `sortable(container, { onDrop, group, axis: "y|x|grid", accepts, handle })` + `reorder`, `applyDrop`,
  `applyTreeDrop`: drag and drop of items in lists, rows, grids, between containers of one group and nested ones;
  keyboard lift / move / drop announced; ghost, drop line and a FLIP glide after the drop. The app changes its data in
  `onDrop`. NEVER write your own HTML5 draggable / dragover reorder code or a second sortable.
- **lasso** — `lasso(container, { selected, onChange })`: marquee multi-select (Shift adds, Ctrl / ⌘ toggles, Escape
  restores, Ctrl / ⌘ + A, click on empty space clears); pair it with `BulkActionBar` (march/workspace).

### 15a4. Selection and data work (march/workspace)
Outside the ui barrel: import from `march/workspace` (or `march/components/workspace/<name>`).
- Selection: `<BulkActionBar count total actions onSelectAll onClear>` for any selection (checkboxes, lasso, long press).
- Lists and search: `<FilterChipBar options bind:value removable overflow="scroll|wrap|menu">`, `<IndexRail available
  onPick>` (+ `indexLetter`, `alphabetOf`), `<GroupedList items groupBy index selection sortable>`, `<SearchResults
  bind:query results vocabulary saved>` (+ `highlight`, `didYouMean`), `<SpeedDial actions direction="up|start|radial">`.
- Structure: `<OrgChart data>`, `<MindMap bind:value>`, `<DependencyTree data>`, `<FamilyTree data>` on one tidy-tree
  layout (`tidyTree`, `mindLayout`, `elbowPath`, `curvePath`, `nearestBox`).
- Data: `<ImportWizard schema onImport>` (CSV, TSV, paste, .xlsx; column mapping, fix in place on BulkEditTable),
  `<ExportDialog columns rows onExport>` (CSV, TSV, JSON, .xlsx), `<BentoGrid tiles editable>`.
Never hand-roll chip filters, an A–Z rail, sticky group headers, search-hit marking, a FAB menu, tree layouts, a CSV
import mapper or an export dialog.

### 15a5. Files, device, animation (march/files, march/device, march/animation)
Outside the ui barrel: import from `march/files`, `march/device`, `march/animation`.
- Files: `<FileExplorer items bind:folder onOpen onRename onMove onFiles>` (grid / list, flat items with parent ids,
  F2 rename, drag onto a folder or a crumb), `<FilePreview file>` (any kind: Media, CodeView, JsonView, CSV table, zip,
  font samples, hex; `previewers` for your own), `<ZipViewer src>` (`zipEntries` / `zipEntryBytes`: one zip reader, also
  ImportWizard's), `<DropZone onFiles onText onUrl page paste>`, `<PrintPreview paper orientation margins header footer>`
  (prints exactly its sheets), `<ShareSheet bind:open data targets>` (`share()` = the system sheet first).
- Device: `<DeviceStatus>` (battery + connection), `<SpiritLevel source="device|demo">` and `<DeviceCompass
  source="device|demo" bearing>` (motion sensors through deviceTilt with a readable fallback where the page's
  Permissions-Policy does not allow them; the demo is driven by drag and keys), `<WakeLockToggle>`, `<FullscreenButton
  target>`, `<PipButton video>`, `<InstallPrompt>` (call `installPrompt()` at start-up). Every one feature-detects and
  disables or hides itself where the browser cannot.
- Animation: `<MorphIcon name>` (MORPH_ICONS), `<VectorPlayer src>` (own JSON format "march.vector/v1": layers with
  keyed x / y / scale / rotate / opacity / draw / d, theme colours, markers), `<PathDraw paths>`, `<ShapeMorph shapes>`,
  `<SpriteAnimation src frameWidth frameHeight frames>`, `<CursorTrail>`, `<EmojiBurst>` / `emojiBurst(el)`,
  `<ThemeSwitch>` (light / dark with the circular wave from the switch). `<WorldClock zones>` is in march/time,
  `<ImageHotspots spots>` in march/photo; 360° photos are Video360 with a still `src`.
Never hand-roll a file grid, a zip reader, a drop overlay, a print stylesheet, a share menu, sensor permission
handling, a wake lock, fullscreen / PiP toggles, an install banner, icon swaps, a sprite loop or a cursor follower.

## 15a. Websites (march/landing)

Blocks for product pages, home pages, portfolios and talks. Each is a folder in src/components/landing/ built from
existing components, animated on the motion engine, themed, RTL and i18n ready. Import only from `march/landing`
(it is not in the ui barrel, so other pages never download it); load a marketing page as its own lazy route.

- Frame: `SiteNav` (solid | transparent | floating, shrink, hide, Drawer menu; `#id` links scroll to sections),
  `SiteSection` (eyebrow / title / lead, tone plain | muted | inverse | brand, width), `SiteFooter` (+ `Newsletter`).
- Story: `Hero` (centered | split | video | mesh | aurora | product | parallax; `highlight` = gradient words),
  `FeatureGrid` (cards | plain | list | bento), `LogoCloud` (grid | marquee), `StatsBand` + `Counter`, `ScrollStory`
  (pinned media, colour per step), `HorizontalScroll`, `Roadmap` (fills with the scroll), `CtaBand`.
- Sell: `Pricing` (monthly / yearly, prices roll), `Testimonials` (grid | marquee | wall | slider), `Faq` (search).
- Portfolio: `ProjectGrid` (filters, FLIP) + `ProjectDetail`; `sharedTransition("project-" + id, cover, update)`
  (march/motion) grows the card cover into the detail cover and back.
- Talks: `Presentation` + `Slide` + `Appear` (fragments); `bind:index` to a query parameter; `presenterUrl` opens the
  speaker window (same deck name stays in step across windows); print = one slide per page.
- Effects: `Reveal` / `use:revealOnScroll` (fade, up, start, end, scale, blur, flip; stagger; `scrub`), `Parallax`
  (layers by speed, pointer depth), `ScrollProgress`, `VideoBackground` (poster first, quiet on save-data).
- Scroll-linked code goes through the motion scroll core (march/motion: `scrollTimeline`, `onScrollProgress`,
  `parallaxLayers`, `scrollIndicator`, `stickyReveal`); the blocks are built on it. Never add your own scroll listener or
  rAF loop. Numbers that roll use `rollDigits` (motion/digits.ts), shared by Counter and CountRoll.

Recipes:
- "Write a product landing page": `SiteNav mode="floating"` → `Hero variant="product" media={screenshot}` →
  `LogoCloud variant="marquee"` → `SiteSection` + `FeatureGrid variant="bento"` → `ScrollStory` → `StatsBand` →
  `Pricing` → `Testimonials variant="wall"` → `Faq layout="split" search` → `CtaBand` → `SiteFooter newsletter`.
  Images: give width / height (no layout shift); the hero image loads eagerly, everything else lazily.
- "Make a portfolio": `SiteNav mode="transparent"` → `Hero variant="split"` → `ProjectGrid onOpen` (state `$open`,
  `sharedTransition`) ⇄ `ProjectDetail onBack next` → about (`StatsBand variant="plain"`) → skills
  (`FeatureGrid variant="list"`) → `Roadmap` (work history, `badges={false}`) → contact `<Form schema>` → `SiteFooter`.
- "Prepare a presentation": one `<Presentation bind:index={$slide} presenterUrl="…?presenter=1">` with a `<Slide>` per
  slide (`layout`, `tone`, `notes`, `background={<Overlay …/>}`), lists in `<Appear>`; render the same deck with
  `presenter` on the speaker URL.
Full samples: showcase › Web tasarım araçları › Örnek uygulamalar › Açılış sayfaları (`/sites/product|portfolio|slides|redesign|honest|live|story`).
### 15c. Ready-made animations (all on the engine, each its own export)

```ts
import { drawPath, morphPath, followPath, clipReveal, filterBlur, displace, goo } from "march/motion";
drawPath(svg.querySelectorAll("path"), { stagger: 80 });       // stroke draws in (pathLength=1, no measuring)
morphPath(pathEl, starD, { easing: "spring" });                // any two paths: different point counts are resampled
followPath(dot, roadD, { rotate: true, trail: roadEl });       // along a path, the trail drawn in the same frame
clipReveal(card, { shape: "circle", origin: { x: 20, y: 80 } }); // circle | wipe (RTL mirrored) | diamond | curtain | blinds | inset
filterBlur(title, { from: 16, axis: "x" }); displace(card, { from: 60 }); const off = goo(container);
```
Pure path tools (no DOM): `parsePath`, `flatten`, `pathSampler`, `resample`, `interpolatePath`, `toD`.
```ts
morph(button, dialog); await morphBack(dialog, button).finished;   // container transform (clip + move, no stretching)
morph(thumb, big, { mode: "scale", hideSource: false });            // shared element FLIP
morphIcon(pathEl, playing ? "pause" : "play");                      // MORPH_ICONS: play pause menu close plus check minus arrowLeft arrowRight chevronDown chevronUp stop; <MorphIcon> (march/animation)
shapeMorph(el, "star");                                             // circle square triangle diamond hexagon star blob flower
usePageTransitions(circle, cube, wipe);                             // then meta: { transition: "cube" } per route
// variants: circle wipe stack cube flipPage zoomThrough curtain blinds pixelDissolve morphPage (PAGE_VARIANTS = all)
```
```tsx
<button use:ripple use:press={{ scale: 0.92, easing: "spring-wobbly" }}>…</button>   // magnet, tilt: gestures
<div use:hoverParallax={{ depth: 16, tilt: 8 }}><img data-depth="0.4" /></div>
<div use:hoverParallax={{ depth: -26, layerTilt: 6, hold: true, glare: true }}>…</div>   // glass cards: the pose stays when the pointer leaves
stateMorph(btn, "loading"); stateMorph(btn, ok ? "success" : "error", { confetti: true }); stateMorph(btn, "idle");
scrollTimeline(card, fadeUp, { range: [0, 0.4] }); parallaxLayers(hero); stickyReveal(section); scrollIndicator(bar);
const off = animateList(ul, { enter: "pop", exit: "scale" });  // any renderer: enter, exit ghost, FLIP moves
staggerIn(".tile", { preset: "rise", from: "center", grid: [4, 3] });
installThemeWave();                                            // setTheme / setColorTheme / setAccent spread from the pressed point
const stop = spotlight(document, { selector: ".card" });       // one pointer light over every card near the pointer
```

## 15b. Network and errors (march/net, march/errors)

**Never call `fetch()`, `new WebSocket()` or `new EventSource()` in app code. All traffic goes through `net` or an
`Api` class** (one place for priority, retry, auth, cache, mock, logging and error handling).

```ts
import { net, Api, api, auth, cache, acceptLanguage, idempotencyKey, normalizeErrors, socket } from "march/net";
net.use(auth({ token: () => session.token, refresh: renew }), acceptLanguage(), idempotencyKey(), cache(), normalizeErrors());

class UsersApi extends Api {
  base = "/api/users";
  list = this.get<User[]>("/", { cache: "5m" });                       // category "users" (from base)
  byId = this.get<User, { id: string }>("/:id");                       // users.byId({ id })
  search = this.get<User[], { q: string }>("/", { category: "search", policy: "latest" });
  update = this.patch<User, Partial<User> & { id: string }>("/:id", { invalidates: ["users"] });
  live = this.stream<UserEvent>("ws:/api/users/events#users");
}
const users = api(UsersApi);
const list = users.list.query();          // march/data query, key ["users", "/", null]
const save = users.update.mutation();     // after success: net cache + data queries of "users" refetch
```
- Policies: `dedupe` (default for GET: same key in flight → one shared request), `latest` (search: the older request of
  the category is aborted), `queue` (one after another per category), `parallel` (default for writes).
- Priority: `route` > `data` > `prefetch`; prefetch waits while a page loads. Page and `lazy()` chunk loads already go
  through net once `march/net` is imported.
- Retry (backoff + jitter, Retry-After) only for idempotent requests; writes are retried only with `idempotencyKey()`.
  `timeout` per attempt; offline requests wait in the offline queue (`offline: "fail"` to fail fast).
- Middleware is `(ctx, next)`: code before `await next()` sees `ctx.req`, after it `ctx.res` or the thrown AppError.
- `net.pending("users")` is a reactive count; `net.on("net:error", …)` for events.
- Global load listener: every network load March makes (route and `lazy()` chunks, net HTTP requests, `fetchJson`,
  march/ai, theme files) announces a `start` and an `end` event. `onLoad((e) => …)` (march/lazy or march/net) hears them
  all, and the same event is dispatched on window as `"march:load"`. `e.active` is the count of running loads, without
  `background` ones (a version poll, a prefetch). Use it for a busy indicator. Announce your own load with
  `trackLoad(promise, { kind, key })` or `const end = beginLoad({ kind, key }); … end(ok)`.
- WebSocket: `socket(url, opts)` (reconnect, heartbeat, `subscribe(topic)`, `request(msg)` by correlation id, offline
  send queue, `shared: true` for one connection across tabs). SSE: `this.stream("sse:/path")`.
- Mock: `import "march/net/mock"; net.mock({ ...crud("/api/users", seed), "GET /api/me": me }, { delay, errorRate })`,
  `net.mock(openapiDoc)`, `net.mock(false)`. `march dev --mock` → `mockRequested()` is true. Tests use the same mock.
- `march gen api openapi.json --classes` writes Api classes + interfaces.

Errors: `errors.install()` once at start. Everything (window errors, unhandled rejections, `<Try>`/`<Outlet>`
boundaries, net and WebSocket failures) becomes an `AppError` (`type`, `code`, `status`, `severity`, `source`,
`retryable`, `cause`, `context`), de-duplicated, shown by rule:
```ts
errors.rule({ type: "auth" }, "page");          // <ErrorPage> where the page content goes
users.update(v, { meta: { target: "profile" } }) // 422 → <ErrorInline target="profile" />
errors.report((e) => logger.send(e));           // opt-in; nothing is reported by default
```
Throw `new AppError(msg, { type, code })` for domain errors; never show `e.message` of unknown errors to users — use
`errors.message(e)` (translated). Don't toast an error yourself when a rule already shows it.

## 16. Names to remember

- `<Switch>/<Match>` is control flow; the on/off input is `<Toggle>`.
- Project components are auto-imported by file name (named or default export).
- Components created outside `render()` (e.g. in an event handler) get their own root — prefer `openDialog()` for UI
  created on demand so it is disposed when closed.

## 16b. Flows (march/flow) and ContextMenu (march/context-menu)

Node-based flows have their own entry (pages that do not show a flow never load it):
```tsx
import { createFlow, FlowCanvas, FlowPalette, FlowControls, FlowTimeline, createFlowRunner, emit } from "march/flow";
const flow = createFlow({ types: [{ type: "check", label: "Check", inputs: [{ id: "in" }], outputs: [{ id: "yes" }, { id: "no" }],
  fields: [{ key: "limit", label: "Limit", kind: "number", default: 400 }], run: ({ input, data }) => (input.total >= data.limit ? emit({ yes: input }) : emit({ no: input })) }], doc })
const runner = createFlowRunner(flow)
<FlowControls runner={runner} flow={flow} /> <FlowPalette flow={flow} /> <FlowCanvas flow={flow} snap={16} /> <FlowTimeline runner={runner} flow={flow} />
flow.toJSON()          // { schema: "march.flow/v1", nodes, edges: [{ id, from: "node.port", to: "node.port" }], groups }
flow.load(doc, "Import")  // validateFlow(doc, types) first; one undo step (UndoManager)
```
Changes go through `flow.change(label, fn)` (one undo step); copy / paste use ClipboardManager. A node's `run` returns a
value (all outputs), `emit({ port: value })` (chosen outputs) or throws (fails; what follows is skipped).
`<ContextMenu items={(target) => [...MenuItem]}>` opens Menu items at the pointer (Shift+F10 / Menu key too).
`<Field label="…">{control}</Field>` (march/forms, src/forms/field.ts) labels a control without the form engine.
A heavy feature like this marks `entry` in its meta.ts: it stays out of the ui barrel and its page imports its demo.

## 16c. Agents inside your app (march/ai/agent, march/ai/tools)

An agent acts only through the app's own commands and forms: the same permission, availability and danger flags the
UI uses. The user's own key comes from march/vault (`aiKeys(vault).get(provider)`); never put an app's key in the browser.
The conversation UI is AiChat (march/app) and the yes before a dangerous action is ActionApproval: never a second copy.
```tsx
import { command } from "march/managers/command";
import { agentRespond, createAgent } from "march/ai/agent";
import { commandTools, formTool } from "march/ai/tools";
import { auditLog } from "march/ai/audit";
import { screenContext } from "march/ai/context";
import { AiChat, approvalCard } from "march/app";
command({ id: "task.add", title: "Add a task", group: "Tasks", input: { title: { type: "text", required: true } }, run: (_, v) => add(v.title) })
command({ id: "task.clear", title: "Delete all tasks", group: "Tasks", danger: true, can: "tasks.edit", run: clear })   // asks the user first
const audit = auditLog()
const tools = () => [...commandTools({ group: "Tasks" }), formTool(form, { name: "fill_profile" })]
<AiChat respond={agentRespond({ provider, key, model, tools, audit, card: approvalCard, context: () => screenContext(main) })} />
// without AiChat: const agent = createAgent({ provider, key, model, tools, audit }); await agent.run("…");
// agent.pending() → <ActionApproval request={agent.pending()} onDecide={(d) => agent.answer(d)} />
```
- A tool the user may not use (`can`) is not offered and a call to it is blocked; `when` false → not offered this step.
- `danger: true` (or `(input) => boolean`) waits for approval; with no approval UI it is declined, never run unasked.
  "Always allow" (`{ always: true }`) skips the card for that tool for the rest of the conversation.
- Every call goes to the audit log (`allowed` · `approved` · `denied` · `blocked` · `failed`), input masked
  (march/ai/mask). `formTool` fills the form on screen; the user sends it (`submit: true` sends, and asks first).
- `screenContext(el)` is what the user sees as short lines (names, values, focus, selection), masked; a password's
  value is never read, `data-ai="off"` leaves a part out, `data-ai="private"` keeps a control but not its value.
- One request: `chat({ …, tools })` → `toolCalls`; `chat({ …, output: toJsonSchema(MySchema) })` → `data`; `retry: 2`.
  A tool is `{ name, title?, description?, inputSchema? }`: the MCP tool definition's shape.
- `command:` input schemas use the March schema vocabulary (§5); a command with `agent: false` is never a tool.
- Tool names are 1–64 letters, digits, _ or - and unique per step (M3061, M3062): `toolName("doc.save")` → `doc_save`.

## 16d. Coming from React, Vue or Svelte (march convert, march/island)
- `march convert src/components --out march-src` converts React (.jsx/.tsx), Vue (.vue) and Svelte (.svelte)
  components to March by rule; what it converted with doubt is listed at the top of each file (rule id, original line):
  read those notes, then `march check`. `march convert --table [react|vue|svelte]` prints the whole mapping.
- The mapping in short: `useState` / `ref()` / `$state` / Svelte 4 `let` → `let $x`; `useMemo` / `computed` / `$:` /
  `$derived` → `const $y = …` (derived only when it reads a `$` variable); `useEffect` / `watch` / `$effect` →
  `effect` + `onCleanup`; `{cond && …}` / `v-if` / `{#if}` → `<If>`; `.map` / `v-for` / `{#each}` → `<For>` (item and
  index are accessors); props are never destructured (`props.x`); emits / dispatch → `props.onX?.(v)`.
- Moving one piece at a time: `mountIsland(Comp, el, props)` (march/island) mounts a March component into one element
  of a page another framework owns; `update(props)` sets live props, `unmount()` disposes. In React / Next.js:
  `const Chart = reactIsland(React, MarchChart)` at module level, then `<Chart data={rows} />` (a `"use client"` file in
  Next.js; on the server it renders the empty host). Any framework can also use a custom element: `define("m-chart", Chart)`.

## 17. Managers (march/managers/*)

One instance each, started on first use, `configureX()` for global options, `disposeX()` to shut down. Import each
from its own path. Full reference: `docs/managers.md`.

**ViewportManager** — never call `matchMedia` or add resize / online / visibility listeners yourself:
```tsx
import { viewport } from "march/managers/viewport";
const vp = viewport();  vp.mobile()  vp.up("lg")  vp.dark()  vp.reducedMotion()  vp.online()  vp.visible()  vp.safeArea()
<aside when:desktop>…</aside>   <video when:reducedData={false} />   vp.container(el).name()   // container size class
```

**ConsentManager** — analytics, log shipping and third-party code run only behind consent:
```tsx
import { consent, configureConsent } from "march/managers/consent";
configureConsent({ version: "2026-11", policyHref: "/privacy" });
const track = consent.gate("analytics", send);   consent.whenGranted("thirdParty", () => loadMap());
// lazy UI: <ConsentBanner text={…app's legal text…} />, openConsentPreferences(), <ConsentGate category="thirdParty">
```

**CommandManager** — register a user command once; palette, menus, toolbars and buttons read the registry:
```tsx
import { command } from "march/managers/command";
import { commandItems, CommandButton } from "march/managers/command/ui";
command({ id: "doc.save", title: () => t`Save`, shortcut: "mod+s", group: "File", can: "docs.edit", when: () => $dirty,
  run: async ({ signal }, doc) => api.save(doc, { signal }) });
<button command:doc.save>Save</button>   <Menu items={commandItems({ group: "File" })} />   <CommandButton command="doc.save" />
```
`can` hides, `when` disables, `busy()` follows a running call, `cancel()` aborts it. Do not duplicate a command as a
separate button handler. Manager events are on channels: `onManager("command:*", fn)` (topic `<manager>:<type>`).

## 17b. Video and audio effects (march/vfx, march/afx, march/media-out, march/studio)

A chain is plain JSON `[{ type, params, id?, on?, mix? }]` for both engines; each filter or effect is its own module
that registers itself on import (`march/vfx/filters/<name>`, `march/vfx/transitions/<name>`, `march/afx/effects/<name>`),
so a page loads only what it uses. Video: `videoFx(canvas, { source, filters })` draws on WebGL2 on the motion clock.
Audio: `effectChain(ctx, { input, output, effects })` between two Web Audio nodes (for a media element, between the
ends of march/audio's `mediaChain(el)`). The UI is march/studio: `EffectChain` edits a chain, `EffectPanel` one step,
`VideoFx` shows a filtered video with the photosensitivity guard. Exports: march/media-out (WAV, GIF, WebM,
offline render).
```tsx
import { vhs } from "march/vfx/filters/vhs";
import { EffectChain, VideoFx } from "march/studio";
let $filters = [vhs()];
<VideoFx src="/clip.webm" filters={$filters} compare />
<EffectChain kind="video" bind:value={$filters} />
```
Flashing filters (`flashes: true`) give a `soften(params, strength)`: never remove the guard (VideoFx `guard`) without
the viewer's choice. A new filter or effect: `defineVideoFilter({ type, label, group, defaults, params, glsl })` /
`defineAudioEffect({ type, label, group, defaults, params, create })`, never a second renderer or audio graph.

## 17c. Editing timelines, mixer and music tools (march/studio)

A project is plain JSON (tracks, clips, markers, buses, master); every edit is a pure function of it (`split`, `trim`,
`roll`, `slip`, `slide`, `move`, `cutRange`…). `studio(project)` holds one with undo / redo, selection, playhead,
versions and an operation log (`s.do(op, …args)`; `s.onOp` / `s.apply` for co-editing); `transport()` is the play
clock (`march/studio/core` holds them without the components: import it where no component is needed). Engine
entries: march/studio/audio (`audioEngine(s, { effects: afxEffects })`: the mixing graph, playback,
`renderOffline`), /render (frame at t, `exportVideo`), /view (timeline maths), /clock (`musicClock`: sample-accurate
scheduling), /synth (synth, sampler, drum kit, `midiInput`), /sounds (synthesized one-shots, ambiences, granular),
/ui-sounds (the optional UI sound kit), /vfx (`vfxEffects()`: march/vfx filters on clips, tracks and adjustment
layers). Reuse, never a copy: note maths and pitch detection are march/av/pitch, WAV files
march/media-out/wav, silences and tempo march/afx (`silenceSpans`, `detectBpm`), inserts march/afx effects, video
effects march/vfx filters.
```tsx
import { studio, transport, emptyProject, MediaTimeline, Mixer } from "march/studio";
import { audioEngine, afxEffects } from "march/studio/audio";
const s = studio(emptyProject()), engine = audioEngine(s, { effects: afxEffects });
const tp = transport({ duration: s.duration, clock: engine.clock });
<MediaTimeline studio={s} transport={tp} />   <Mixer studio={s} engine={engine} />
```
Components change the project only through studio operations (one undo step per gesture). Music tools (Synth,
Sampler, StepSequencer, PianoKeys, Metronome, Tuner, SoundPad, AmbientMixer, GranularPad) take an injected engine or
voice and work without Web Audio (silent, no crash).

## 17d. Photo editor (march/photo-editor, march/image/doc)

`<PhotoEditor />` (its own entry, `march/photo-editor`) is a complete layered editor; `march/image/doc` is its headless
document core (layers, masks, selections, history, tools, the brush engine, text, vectors, export), usable in scripts and
workers; `march/image/doc/transform` holds the geometry (free transform, warp, puppet, liquify, canvas size, crop) and
`march/image/psd` reads and writes PSD/PSB. Adjustments and filters are march/image ops (one engine): a new one is a
`defineOp`, never a filter of the editor's own. Every document change goes through `doc.change(label, fn)` (one undo
step).
```tsx
import { PhotoEditor, type Editor } from "march/photo-editor";
let editor: Editor | null = null;
<PhotoEditor documents={[file]} workspace="photography" api={(ed) => (editor = ed)} onExport={(blob, name) => upload(blob, name)} />
editor?.run("image.autoTone");   // every menu entry is a command id
```

## 17e. Working together, sheets, diffs (march/collab, march/sheet, march/diff, march/office)

**One collaboration core: `march/collab`.** Every editor that several people use at once (Spreadsheet, BlockNotes, the
video editor's review, your own whiteboard or form builder) runs on it; never write a second sync engine, op log or
presence model.
- The document is plain JSON. `collab.apply({ path, value })` / `{ path, del: true }` writes one field; arrays of
  `{ id }` objects are addressed by id (`["blocks", "b7", "text"]`). Each write is an op with a Lamport clock and the
  actor id; per path the newest wins, so replicas that received the same ops in any order hold the same document. A
  newer write on a parent (replace / delete) hides older writes below it.
- Order in a list is data: `order: orderKey(prev?.order, next?.order)`, read with `ordered(list)`;
  `listChanges(path, before, after)` turns an edited list into field-level changes.
- `collab.doc()` and `collab.peers()` are reactive. Presence: `setPresence({ cursor: { x, y }, selection: [...] })`;
  pass `presence: presence()` (march/managers/presence) to report peers app-wide; `cursorsOf(peers)` gives LiveCursors'
  shape. Colours: `peer.color` or `peerColor(peer.actor)` (ui/format), the same everywhere.
- Undo: `collab.undo()` takes back only this person's steps (a field someone else wrote since is kept); hand
  `collab.history` to UndoRedo. Long edits can take a lock (`acquire({ kind, id })`, `locksFor` decides what it guards).
- Transport is yours (`{ send, onMessage }`): `broadcastTransport(room)` (tabs), `memoryRoom()` (one page: demos,
  tests, two editors side by side), `socketTransport(ws)` (a relay that forwards to the room). Messages are validated.
- Same field edited at once: the later write wins. Character-level merging inside one text is the code editor's job
  (SourceEditor's OT collab), not this core's.

**One diff engine: `march/diff`** (Myers in linear space, cancelable; `diffLines`, `diffWords`, `diffAsync`, `hunks`,
`fold`, `diffJson`, patches, `merge3`). march/git's diff and merge run on it. Views: `DiffViewer`, `MergeResolver`.

**One spreadsheet engine: `march/sheet`** (A1 refs, parser, dependency graph with incremental recalculation, #CYCLE!,
locale-aware `display` / `parseInput`, TSV). The view is `Spreadsheet` (on DataGrid through its `api`).

```tsx
import { createCollab, memoryRoom, broadcastTransport } from "march/collab";
import { Spreadsheet, BlockNotes, DiffViewer, MergeResolver } from "march/office";
const sheet = createCollab({ base: { cells: {} }, transport: broadcastTransport("budget"), name: "Ada" });
<Spreadsheet collab={sheet} />                                  // or bind:cells={$cells} alone
<BlockNotes collab={createCollab({ base: { blocks: {} }, transport })} />
<DiffViewer before={a} after={b} lang="ts" review onReview={(d, text) => save(text)} />
<MergeResolver base={o} ours={x} theirs={y} bind:value={$merged} />
```

## 18. Speed (rules for changing March itself)

March must stay faster and smaller than the other libraries in the site's comparison (marchjs.com › Hız). When you change
`src/core`, `src/dom` or the compiler:

1. **Measure, before and after, honestly.** Put the numbers in the PR: script time from the site's own benchmark code
   (median of several runs), the bundled size (`bench/size.js`), the CDN runtime (`sizes.json` › `runtime`). Optimize
   March itself; never code that recognises a benchmark.
2. **Least DOM work.** These rules are checked exactly by `test/perf-guard.test.js` (counts from `bench/work.js`):
   - **Insert once:** a node is inserted once, straight into its place (no staging fragment).
   - **Write once:** a text node is created with its first value.
   - **Write only on change:** a class, a text or an attribute is written only when it changes.
   - **Move only what moved:** keyed rows are reused; reorders take the fewest moves; a swap moves two rows.
   - **Clear in one step:** clearing a list removes its rows at once.
3. **No work per binding that the compiler can do once.** The compiler knows each prop's kind, so a template wires it
   with the smallest helper: `_cls` (class), `_on` (plain event), `_attr` (attribute), `_c` (component). It falls back
   to `_prop` (every kind) only when it has to. Avoid regex and string parsing, and avoid closures or Maps per row on
   hot paths.
4. **Size is speed.**
   - **Small runtime:** the code every page loads stays in small modules (`dom/insert`, `dom/events`, `dom/tpl`, `core/reactive`).
   - **No `h()` from flow or list code:** `For`, `If`, `Switch`, `Await` and `Try` must not import `h()`.
   - **Rare features stay separate:** they live in modules of their own (a CDN page loads a module only when it uses it).
   - **Development code is guarded:** warnings, argument checks and long messages go behind
     `globalThis.__MARCH_DEV__ !== false`, which production builds drop (`test/dev-build.test.js`).
   - **Budgets measure production builds:** `bench/size.js` and `cdn/budget.json`. A budget grows only with a written reason and the measured size.
5. **A shared helper must pay.** On the CDN a tiny shared helper can cost bytes instead of saving them: measure
   (`node docs/internal/semantic-pulls.mjs`, `node tools/build-cdn.js` › `sizes.json`) before you extract one.

## Component catalogue (folders in src/components)

<!-- components:begin (generated by tools/gen-registry.js) -->
### Layout — `march/layout`

| Component | Status | What | Composed of |
|---|---|---|---|
| Accordion | stable | Stacked sections that open one at a time or several together: animated height, ↑ ↓ Home End between headers, separated or contained look. | ListRow, Chevron |
| AppShell | stable | The application frame: a sidebar column and the main area with optional banner and sticky header; a skip link; full width on narrow screens. | Layout |
| BottomRightControls | stable | One fixed page corner (bottom, end side; mirrors in RTL) that page-wide controls put themselves into, in order, instead of overlapping. | — |
| DevicePicker | experimental | Choose a device to preview on: dozens of phones, tablets and desktop screens with their silhouette, size and pixel ratio; search, groups, portrait / landscape and your own devices. | SearchBox, Segmented, ListRow, SectionLabel, Empty, Field, TextInput, NumberInput, Toggle, Button, IconButton |
| DevicePreview | experimental | Content as on a real device: phone / tablet body or desktop window, ~35 devices, real size, turning; the mouse as 1–3 fingers (real touch events, pinch, rotate, gestures); a control rail for shake, tilt, offline, battery, background and keyboard. | OverlayScope, IconButton, Button, Menu, Popover, Slider, Toggle |
| Disclosure | stable | A collapsible section on native details / summary: keyboard and screen reader support built in, animated open and close. | Chevron |
| ExplodedView | experimental | Takes its content apart like an exploded drawing and puts it back: the same elements tilt and rise as plates with name tags (chosen parts), or one element opens into its shadow, surface, content and focus ring. | — |
| Grid | stable | Responsive grid that never overflows: fixed or automatic columns, fill or balance the last row, equal row heights; pure CSS. | — |
| Joined | experimental | Parts drawn as one piece: whatever goes in loses its own border, corners, margin and shadow; one frame and radius for the whole, lines between, vertical or horizontal. | — |
| Layout | stable | The frame all pages of an app share: content plus the page corner (BottomRightControls) with its back-to-top button; Page builds on it. | Button, Badge, Progress, ScrollToTop |
| OverlayScope | stable | A box that keeps the layers opened inside it (drawers, dialogs, menus, toasts) inside it: previews, device frames, panels, demos. | — |
| PanelHeader | experimental | The bar on top of (or under) a panel: lead, icon, title, subtitle, count, actions and a close button; sizes, divider, sticky, muted tone; usable as a drag handle. | IconButton |
| ResizeHandle | experimental | The ready element of the resize-handle behavior: a strip on an edge or corner with one look (line, grip, colour); full separator with value + set, or a bare grip for an own gesture. | — |
| Spacer | stable | A flexible gap in a row that pushes the following items to the end. | — |
| Splitter | stable | Two resizable panes: drag the handle or use the arrow keys (mirrored in RTL), Home / End, Enter resets. | ResizeHandle |
| Stack | stable | Layout primitives: Stack (a row or column with token gaps and alignment), Toolbar (a labelled bar of controls), Divider (a rule, labelled or vertical). | — |
| StatusBar | experimental | Bottom strip of an editor or app: start / end items, text or buttons (actions or command ids), tones with a breathing busy dot, live announcements, low-priority items to a … menu when narrow. | ListRow, Menu, Tooltip, StatusDot |
| Window | stable | A movable, resizable window inside its area: dock to an edge, minimize, fill, close; Windows, Mac or HADİ look. | PanelHeader, IconButton, ResizeHandle |

### Typography — `march/typography`

| Component | Status | What | Composed of |
|---|---|---|---|
| ClampText | experimental | Text folded to N lines with a "more" / "less" switch shown only when it does not fit; controlled or not, own texts, fold only. | Button |
| CodeView | stable | Read-only code block: line numbers, syntax colours (js/ts/jsx/tsx, css, html, json, sh), wrap toggle and a copy button. | CopyButton, Button, IconButton, PanelHeader |
| Kbd | stable | Keyboard key: text, or a shortcut string (mod+k) written for the platform (Ctrl+K, ⌘K). | — |
| OverflowText | stable | Text that scrolls only when it does not fit: hover, focus, always or while visible; bounce, loop or once; RTL-aware fade; Marquee is the endless ticker. | — |
| Secret | stable | A value with hidden parts (API key, card number): index-based hidden regions, an eye button to show it, an optional copy button; hidden characters are never in the DOM. | IconButton, CopyButton |
| SectionLabel | experimental | The small heading of a group inside a panel (menu, palette, sidebar, property grid): uppercase and faint, with an icon, a count and an actions slot. | — |

### Actions — `march/actions`

| Component | Status | What | Composed of |
|---|---|---|---|
| Button | stable | Button in six variants (one a link-like text button) and three sizes with icons, loading (locks and spins), a pressed toggle state, pill shape, router links (href) and block width; ActionButton draws an action() or a plain { label, run } with its guard, confirm and toasts. | Spinner |
| ButtonGroup | stable | Groups related buttons (role=group with a label), spaced or attached into one segmented strip; RTL keeps the rounded ends outside. | — |
| Chevron | experimental | The arrow that turns when something opens: four directions, mirrored in RTL, follows the nearest aria-expanded ancestor or an `open` prop; own icon, smooth / spring / no motion. | — |
| Chip | stable | Label pill: static, toggle (filter, aria-pressed) or removable; long labels scroll with OverflowText. | OverflowText, IconButton |
| CopyButton | stable | Copies text to the clipboard: a text or icon-only button that confirms (Copied) for a moment and reports failure with a toast. | Button, IconButton |
| IconButton | stable | Icon-only button: the label is required and becomes its accessible name and title; four sizes, danger / solid / raised variants, round shape, a pressed toggle state, an inverse look for dark media, and href to draw a link. | — |
| MadeWithMarch | stable | Optional credit line "Developed with MarchJS and 💗": text, badge or small; the link is one constant (MARCH_URL). | — |
| Menu | stable | Trigger button with a floating menu of items, links and action()s (separators, shortcuts, danger, permissions) and the full menu keyboard model; Dropdown floats any content. | Button, IconButton, Popover, ListRow, CheckMark, Kbd, Divider |
| MenuBar | experimental | Application menu bar (File, Edit, View…): Menu entries with nested submenus, one Tab stop, arrow keys across menus and into submenus (RTL mirrored), Alt + first letter, hover switching while open. | Button, Popover, ListRow, Chevron, Menu |
| OverflowToolbar | experimental | Toolbar whose items that do not fit go to a More menu (lowest priority first); command ids from the Command manager, toggles, separators, roving focus. | Button, IconButton, Divider, Menu, Tooltip |
| ScrollToTop | stable | Back-to-top button: shows after the page is scrolled down, scrolls back on the motion engine; puts itself into BottomRightControls. | IconButton, BottomRightControls |
| UndoRedo | experimental | The undo / redo button pair of an editor (IconButtons): fed by an undo stack or four props; the tooltip names the step and the shortcut. | IconButton |

### Forms — `march/forms`

| Component | Status | What | Composed of |
|---|---|---|---|
| Calendar | stable | Month grid with full keyboard support, min / max, disabled days and range highlight. | PeriodNav |
| Checkbox | stable | One drawn checkbox with its label: classic, soft, chip, card or toggle look, indeterminate state. | — |
| CheckboxGroup | stable | Several checkboxes as one value (an array); any Checkbox look, per-option HADİ colors. | — |
| ChoicePicker | stable | Single choice that picks its own look: segmented, chips, preview cards or a combobox, never a drop-down for a few values. | Segmented, RadioGroup, Combobox |
| CodeInput | stable | One-time code / PIN boxes: typing advances, paste fills, HADİ colors and display font in the HADİ theme. | — |
| ColorInput | stable | Native color swatch plus a #RRGGBB text field, kept in sync. | Swatch, TextInput |
| Combobox | stable | Typeahead over static options or an async search (debounced, keyboard, aria-activedescendant). | Chip, OptionList |
| DatePicker | stable | Typed date in the locale's order with a Calendar popover; ISO value, never an invalid date. | Calendar, IconButton, Popover |
| DateRangePicker | stable | Date range { from, to } with presets (Segmented) and a custom pair of DatePickers. | Segmented, DatePicker |
| DateTimeInput | stable | A DatePicker and a TimeInput editing one ISO timestamp in local time. | DatePicker, TimeInput |
| FileUpload | stable | Drop zone or click; accept / size checks, image and audio previews, upload progress and cancel. | Progress, ListRow, IconButton, Button, Badge |
| IconPicker | experimental | Choose an icon: a button with the chosen icon and its name opens a panel with a search (English and Turkish synonyms, typo tolerant), recently picked icons, filter chips and a grid of every icon; more icon sets (packs) as chips, several at once, load when chosen, the grid a page at a time. | Dropdown, SearchBox, Chip, IconButton, Spinner, Empty, SectionLabel |
| KeyValueEditor | stable | Edit key → value rows as an object; order kept, duplicate keys flagged, numbers on request. | TextInput, RowTools, Button |
| Knob | experimental | Rotary control (role slider): drag up or around, wheel, keys, double click resets; bipolar arc from the centre, ticks, a cap that glides on the motion engine. | — |
| ListEditor | stable | Edit a list of strings: add, edit, reorder, remove; pasted lines become items. | TextInput, RowTools, Button |
| MultiSelect | stable | Several values as removable chips: a Combobox with multiple (static options or async search). | Combobox |
| NumberInput | stable | Locale-aware number (never NaN) with IntInput, MoneyInput (currency side and decimals) and PercentInput. | — |
| OptionList | experimental | A list of choices inside a panel: radio group, listbox (one or many) or command menu; rows with lead, label, hint, trailing part and tick; arrow keys, or driven by a field (aria-activedescendant). | ListRow, SectionLabel |
| PasswordInput | stable | Password field with a show / hide button (aria-pressed). | Button, IconButton |
| PhoneInput | stable | Phone number kept as "+" and digits; the country code is a prefix. | TextInput |
| RadioGroup | stable | Radio buttons for one value; classic, soft, chip, card or segmented look. | — |
| Rating | stable | Star rating as a radio group: arrow keys (RTL mirrored), hover preview, half stars when read-only, any colour token. | — |
| RowTools | experimental | The tools of a row in an editable list: move up, move down, remove (IconButtons); off at the ends, any subset, own names and icons. | IconButton |
| SearchBox | stable | Search field: icon, debounced input, clear button, shortcut hint; sm size, plain look, combobox ARIA for driving a list of options. | IconButton, Kbd |
| Segmented | stable | Compact single choice of joined buttons; arrow keys move and select (roving focus). | — |
| Select | stable | The native drop-down; option values keep their type (numbers, objects). | — |
| Slider | stable | Range slider with its value shown in an <output>; custom value format. | — |
| Swatch | experimental | A sample of a colour, gradient or theme token: a button with a selected state, or a picture; sizes, shapes, a selected mark, and the shared checkerboard (CHECKER) under transparent colours. | — |
| TextInput | stable | Single-line text with prefix / suffix; EmailInput and UrlInput set the keyboard, autocomplete and trimming. | — |
| Textarea | stable | Multi-line text that grows with its content. | — |
| TimeInput | stable | Time field ("HH:MM", seconds with step), with min / max; picker="clock" adds a clock dial: the hour on a clock face, then the minutes. | IconButton, Popover |
| Toggle | stable | On / off switch (role="switch") whose thumb slides toward the inline end and mirrors in RTL. | — |

### Data display — `march/data`

| Component | Status | What | Composed of |
|---|---|---|---|
| Altimeter | experimental | An aircraft altimeter: hundreds, thousands and ten-thousands hands on one 0–9 dial, a pressure (Kollsman) window in hPa or inHg whose digits roll, spring-moving hands that spin through big climbs. Built on Gauge. | Gauge, CountRoll |
| AnalogClock | experimental | A 12-hour clock dial with hour, minute and second hands: ticking (spring) or sweeping second hand, a time zone or your own time source, arabic / roman / quarter numerals, a caption and a date window. Built on Gauge. | Gauge |
| AttitudeIndicator | experimental | An artificial horizon: sky and ground with a pitch ladder that tilt with the bank and move with the pitch, a roll scale with a sky pointer, a fixed aircraft symbol; gyro-like spring motion. Built on Gauge. | Gauge |
| Badge | stable | Small status label in a tone, a dot badge, or a count badge (hidden at 0, 120 → 99+) with an accessible label; a pulsing dot, a mini size and a clickable (button) form. | StatusDot |
| BarChart | experimental | Bar chart: grouped or stacked series, vertical or horizontal, bars that glide to new values, keyboard bars, tooltip, legend and a data table for screen readers. | — |
| BarList | experimental | Ranked horizontal bars with labels for top-N lists (pages, countries, products): sorted, limited, formatted; rows become buttons with onSelect. | OverflowText |
| BatteryGauge | experimental | A battery: a case with a cap, a fill or segments that spring to the level, low / critical colours, a bolt while charging, a rolling percentage inside or beside; horizontal or vertical. | CountRoll |
| BoxPlot | experimental | Box and violin plot: quartiles, whiskers (1.5 IQR or min / max), outliers and the mean per category, kernel density violins, jittered raw points, vertical or horizontal, keyboard categories and boxes that grow from the median, morph and collapse away. | — |
| BulletChart | experimental | Bullet chart: a measure as a bar against its target tick, qualitative ranges and last period, in rows or columns, compact for tables; bars fill, targets slide, ranges resize. | — |
| CandlestickChart | experimental | Price chart: candles, OHLC bars or a close line over time, volume pane, moving averages, price marks, a live window that slides, range navigator, drag to zoom, a shared crosshair, keyboard candles, OHLC tooltip and a data table for screen readers. | — |
| Card | stable | Surface with an optional header (title, subtitle, actions), a body and a footer; action() objects in the header render as buttons. | PanelHeader |
| ChordChart | experimental | Chord diagram: groups as arcs on a ring, ribbons through the middle for the flows between them (directed with arrows or undirected), hover a group to keep only its ribbons; arcs and ribbons open from zero, turn to new angles and collapse when they go; keyboard, tooltip and a data table. | — |
| ChoroplethMap | experimental | Choropleth map: Turkey's 81 provinces (lazy, Natural Earth) or your own shapes / GeoJSON coloured by value, continuous or in classes, with a colour legend, focus and zoom, keyboard regions, tooltip and a data table for screen readers. | — |
| Compass | experimental | A compass: the rose turns under a lubber line (or a two-tone needle turns on a fixed rose), cardinal letters in the page's language, 4 or 8 points, a bearing marker and a rolling "045° NE" readout; damped spring motion. Built on Gauge. | Gauge, CountRoll |
| DataGrid | experimental | Spreadsheet-like grid for 100k+ rows: virtual rows and columns, sort, filter, group with aggregates, pinned / resizable / draggable columns, cell editing, keyboard cursor, CSV. | SearchBox, Button, Chip, Menu, Checkbox, Chevron, Badge, ResizeHandle, Empty, LiveStatus, FilterControl, CellEditor |
| DotMatrix | experimental | An LED dot-matrix display: text and numbers in a 5×7 font (Turkish letters, your own glyphs), lit and unlit dots, a window that scrolls long text, a wipe or dissolve on change, round or square dots in any theme colour. | — |
| FlipClock | experimental | A flip clock: hours, minutes and seconds on split number cards (Odometer flip), blinking separators, a 12-hour AM / PM flap (SplitFlap), a time zone or your own time source. | Odometer, SplitFlap |
| FunnelChart | experimental | Funnel chart: stages of a flow as smooth trapezoids, centered bars or a pyramid, with values, share of the first stage, step conversion and drop-off; stages pour in, morph and collapse. | — |
| Gantt | experimental | Project timeline: bars with progress, finish-to-start dependency arrows, drag to move / resize / set progress with cascading successors, today line, day / week / month scales. | ListRow, ResizeHandle, Badge, LiveStatus |
| Gauge | experimental | A dial with a needle: arc track, coloured zones, redline, ticks with labels, spring needle, peak mark and a rolling readout; speedometer, tachometer, half and VU looks, a number or an audio source; several needles, full circles that wrap, a turning scale and an inlay make it the dial of the clock, compass and aircraft instruments. | CountRoll, Odometer |
| Heatmap | experimental | Heatmap: a grid of intensities (day × hour) or a calendar heatmap (a year of weeks with month and weekday labels, a less → more legend), in tones of the theme accent; animated, keyboard cells, tooltip and a data table for screen readers. | — |
| Histogram | experimental | Histogram: raw values binned on nice thresholds or a bin width, counts, densities or running totals, groups overlaid, a normal or kernel density curve, mean / median marks, keyboard bins and bars that grow, morph on a re-bin and shrink away. | — |
| IconTile | stable | An icon in a tinted rounded square: a tone or any theme colour token; soft, outline or solid; square or round. | — |
| JsonView | stable | Collapsible read-only JSON tree: typed colours, item / key counts when closed, circular references marked. | Chevron |
| Kanban | stable | Board of columns with toned headers, counts and cards you move by drag and drop or Alt+← / Alt+→. | PanelHeader, StatusDot, Badge |
| KeyValue | stable | Definition list for detail views: label / value rows in 1–4 columns, hints, hidden rows and a placeholder for empty values. | StatTile |
| LevelMeter | experimental | A studio LED segment meter: a value or a live sound (march/audio), mono or stereo, green / amber / red zones, a peak light that holds then falls, a latched clip light, a dB scale. | IconButton, StatusDot |
| LineChart | experimental | Line and area charts (AreaChart in the same folder): time, number or category x axis, several series, drag to zoom, keyboard points, tooltip, legend and a data table for screen readers. | — |
| ListRow | experimental | The row lists are made of: lead (icon, avatar, dot, thumbnail) + title + sub text + trail and actions; a link, a button or a plain element that takes any role, ARIA and tabindex; active, selected, disabled; long text scrolls, is cut or wraps. | OverflowText |
| NetworkGraph | experimental | Network graph: nodes and links in a force layout simulated on the motion clock (or a circle / grid), node size by value, color by group with legend toggles, drag to move and pin, zoom and pan, neighbour highlight, keyboard by direction, tooltip and a data table for screen readers. | — |
| Odometer | experimental | A counter on number drums (a mileage counter, a meter, a flip clock): fixed digits with leading zeros, red fraction drums, a unit; mechanical, digital or flip look. Rolls through CountRoll. | CountRoll |
| PieChart | experimental | Pie or donut chart: shares of a whole, the total in the donut hole, slices that turn to new angles, keyboard slices, tooltip, legend and a data table for screen readers. | — |
| ProgressRing | experimental | A score ring 0–100 (or 0–max) with the number in the middle: low / mid / high levels from thresholds, one theme color or several (gradient, segments, flowing). | — |
| QrCode | experimental | QR code as SVG from march/qr: square, rounded or dotted modules, finder eyes in their own shape and colour, a logo in a cleared centre (error correction H), a caption; dark on a light card so it scans in dark mode; a new value reveals in a wave from the centre. | Picture |
| RadarChart | experimental | Radar (spider) chart: one spoke per row, series as filled polygons with dots, polygon or circle grid, shared or per-axis scale, smooth shapes; shapes grow from the center and morph, keyboard spokes, tooltip, legend toggles and a data table for screen readers. | — |
| RadialBarChart | experimental | Radial bar chart: concentric rings of round-capped bars on tracks, full circle or gauge arc, a max per chart or per row, the active ring's value in the middle; rings sweep in, morph and unwind, keyboard rings, tooltip and a data table for screen readers. | — |
| SankeyChart | experimental | Sankey diagram: flows between nodes in columns, ribbons as wide as their value (gradient or source colored), hover lights a whole flow; ribbons draw in from their source and morph on change; keyboard nodes and links, tooltip and a data table. | — |
| ScatterChart | experimental | Scatter and bubble chart: numeric or time axes, area-scaled bubbles, series with shapes and legend toggles, least-squares trend lines with r², reference marks, nearest-point hover, keyboard points and points that grow in, glide and shrink out. | — |
| Scheduler | experimental | Month / week / day calendar: drag events to move, drag edges to resize, drag empty slots to create; Intl dates, first day of week from the locale, keyboard moves. | PanelHeader, PeriodNav, Button, Segmented, ResizeHandle, LiveStatus |
| Sparkline | experimental | A tiny trend line, column chart or win / loss strip without axes, for table cells, list rows and KPI boxes: optional area and last-point dot, animated changes; screen readers hear a summary of the values. | — |
| SplitFlap | experimental | A split-flap departure board: each cell turns its reel of letters, digits and signs forward flap by flap to the new text, with a stagger; Turkish capitals, your own reel, any theme colour; the text is read once. | — |
| Stat | experimental | KPI box: label, formatted value, the change against the previous period with an arrow (green or red, inverted for costs) and an optional sparkline. | StatTile, Sparkline |
| StatTile | experimental | A value with its label and an optional hint: plain, soft tile or card; a button with onClick, a link with href, dt / dd inside a dl; the value may be a node (a rolling Counter). | — |
| Stopwatch | experimental | A chronograph: a sweeping seconds hand, a 30-minute sub-dial, a digital readout, Start / Stop, Lap and Reset, a lap list with the best and worst lap; spring fly-back on reset. Built on Gauge and Button. | Gauge, Button |
| StreamGraph | experimental | Stream graph: categories over time as flowing layers around a moving centre line (wiggle, silhouette or 100 %), smooth curves, layers that swell and sink when data changes, keyboard points, tooltip, legend and a data table. | — |
| SunburstChart | experimental | Sunburst chart: a hierarchy as rings colored by top branch, drill-in zoom (click / Enter in, center / Escape out) with a breadcrumb path, labels on wide arcs; arcs open, tween on zoom and data changes and collapse when they leave; keyboard rings, tooltip, legend and a data table. | Breadcrumbs |
| Thermometer | experimental | A glass thermometer: a liquid column that springs to the value, a scale in °C or °F (or both), coloured zones that also colour the liquid, a rolling readout. | CountRoll |
| TimeRuler | experimental | The ruler above a timeline: ticks, time labels and a playhead; read-only, or draggable with a slider playhead (onSeek). Own tick distances, labels, head and colour. | — |
| Timeline | stable | Ordered list of events with toned dots, optional icons, formatted times (Date / epoch / ISO) or plain text, titles and bodies. | StatusDot |
| Tree | stable | Expandable tree (role=tree) with icons, trailing meta, selection and the full keyboard model; long labels scroll with OverflowText. | ListRow, Chevron, OverflowText |
| TreeView | experimental | Virtual tree for large hierarchies: lazy children, single / multiple selection, drag and drop (before / after / inside), search with highlighted hits, full keyboard model. | ListRow, Chevron, Spinner, Button, Badge, Empty |
| Treemap | experimental | Treemap: a hierarchy as squarified rectangles; groups with headers, drill-in with a breadcrumb row, color by branch or by a value through a color scale, tiles that grow, glide and shrink on change, keyboard tiles, tooltip and a data table. | Breadcrumbs |
| VirtualList | experimental | Long list with rows of any height: only the rows near the viewport are in the DOM, measured rows, scroll anchoring, own or parent scroll, onEndReached. | — |
| WaterfallChart | experimental | Waterfall chart: a start value, positive and negative steps, subtotals and a total with connectors and +/− labels; bars build one after another, morph on change and shrink away. | — |

### Feedback — `march/feedback`

| Component | Status | What | Composed of |
|---|---|---|---|
| Alert | stable | A message in one of five tones (info, success, warn, danger, neutral) with an optional title, icon and dismiss button; Notice is an alias. | IconButton |
| CheckMark | experimental | The yes / no / partly mark (✓ ✕ –) with its accessible text: plain, soft or solid disc, own glyphs and texts, colour from the value or a token, and a transition when the value changes (flip, fade, pop, draw or your own). | — |
| Empty | stable | Empty state: an icon, a title, a line of text and the next step (actions), so an empty screen says what to do. | IconTile |
| ErrorBox | stable | What went wrong, in words (an Error, a message or any value), with an optional title and a retry button. | Alert, Button |
| LiveStatus | experimental | A polite live region that says what changed (a count, a range, a move): shown as text or only read, with an optional hint line before it. | — |
| Loader | stable | A full-area loading state (a large spinner and a line of text), inline or over its container; bootLoader hides the static boot screen. | Spinner |
| Progress | stable | A progress bar: a value or indeterminate, tones, three sizes, a label with the percentage; brand colours as a gradient, segments or a flowing cycle; a thin line driven from outside, and equal parts with a timed fill. | — |
| PullToRefresh | experimental | Pull a scroll area down (touch or mouse) past a threshold to run an async refresh; spinner, arrow, dots, blob or ring indicator, haptic at the threshold, keyboard button, live status. | Button |
| Skeleton | stable | Placeholder lines or a block in the shape of the content on its way, so nothing jumps when it arrives; brand or single-colour shimmer. | — |
| Spinner | stable | A turning ring while something loads: three sizes, one colour or the theme's several (brand), an accessible label. | — |
| StatusDot | experimental | A small dot in a tone or theme colour, still or pulsing (ring / blink); an image with a label, decoration without one. | — |
| TransferRow | experimental | One upload or download: thumbnail or kind icon, name, progress bar, bytes · speed · time left, state badge, pause / resume / cancel / retry / remove, and a check that pops when it is done. | Progress, IconButton, Badge, CheckMark, OverflowText |

### Overlays — `march/overlays`

| Component | Status | What | Composed of |
|---|---|---|---|
| ContextMenu | experimental | Right-click / long-press / Shift+F10 menu anchored to the pointer: the same items, actions and keyboard as Menu, chosen per target; a hold lifts the item over a dimmed page with a haptic. | Menu |
| Dialog | stable | Modal dialog: declarative <Dialog open> or openDialog() / openDrawer() returning a promise, plus confirm, prompt and askReason; focus trap, Escape, stacking. | Portal, PanelHeader, IconButton, Button, Field, TextInput, Textarea, Select, Drawer |
| Drawer | experimental | Sheet from start / end / top / bottom (RTL-aware): drag to close, snap points, peek, scrim that follows the drag, keyboard snap stepping, modal or non-modal; motion-engine animation. | Portal, Dialog |
| Popover | experimental | A trigger and a floating panel: placed beside the trigger, closed by an outside press or Escape, focus in and back; own or controlled open state, title bar, footer, entrance choices. | PanelHeader, Button |
| Toast | stable | Short, non-blocking messages: toast(message, { kind, action, timeout }) returns an id; undo actions, up to five stacked, a host mounts itself. | Portal, Alert, Button |
| Tooltip | stable | Short hint on hover (after a delay) and on keyboard focus, positioned by the popover engine and linked with aria-describedby; Esc hides it. | — |

### Navigation — `march/navigation`

| Component | Status | What | Composed of |
|---|---|---|---|
| ActivityBar | experimental | Editor icon bar that switches the side view: a tablist with a gliding indicator, count badges, end items, collapse by choosing the active view again; vertical or horizontal, RTL aware. | Tabs, Badge, Tooltip |
| Breadcrumbs | experimental | Path bar: links, buttons or sibling menus per crumb; the middle collapses into a … menu when narrow; separators mirrored in RTL. | Button, Chevron, Menu, OverflowText |
| LanguagePicker | experimental | The language switch of a site or app on March's i18n: lists the languages the app has (or yours) in their own names, applies a choice (lazy pack, <html lang dir>), remembers it and starts a first visit in the browser's language; a top-bar menu, a select, a footer row or a searchable list with the visitor's languages and recent picks on top. | Menu, Select, Button, Popover, SearchBox, OptionList |
| LinkCard | stable | A card that is one link: icon tile (or own lead), title, description, a small text at the end and an arrow on hover. | IconTile, OverflowText, Link |
| NavMenu | stable | Sidebar navigation for apps: collapsible groups, pinned and recent items, a filter box, the active item from the router; a drawer on narrow screens. | ListRow, IconButton, SearchBox, Badge, Chevron, SectionLabel, Empty, Drawer |
| PageDots | experimental | One dot per page, the current one longer and coloured: buttons with arrow keys when it has onChange, a position sign otherwise; own names, colour, size and dot content. | — |
| Pagination | stable | Numbered pages with ellipses and Previous / Next (the current page marked for screen readers), or a simple Previous / Next pager that also works without a page count. | Button, IconButton, Select |
| PeriodNav | experimental | Previous · today · next for a calendar period, with the period's name between the arrows on request; arrows swap in right-to-left, own texts, icons, today button and colour. | ButtonGroup, IconButton, Button |
| SectionTimeline | experimental | A dot per section of a long page, vertical or horizontal: the one being read in colour, a press scrolls there; magnifies like a dock near the pointer; can write the section into the address. | — |
| Stepper | experimental | Steps with motion: a liquid highlight stretches from step to step, panels morph (blur + slide by direction, RTL mirrored) while the frame's height follows; Back / Next. | Steps, Button |
| Steps | stable | Progress through stages: done, current and upcoming steps with titles and descriptions; clickable when onSelect is given; horizontal or vertical. | CheckMark |
| Tabs | stable | Tabbed panels: roving focus (← → Home End, mirrored in RTL), icons, badges, closable and changed tabs, an actions slot, a line or pill look, the active tab optionally kept in the URL. | Badge, StatusDot |
| ThreadNav | experimental | An app's navigation as a thread: sections are beads that magnify like a dock, a bead opens a capsule of categories, a category's pages hang on a second thread, a drop marks where you are. | SearchBox |

### Media — `march/media`

| Component | Status | What | Composed of |
|---|---|---|---|
| AudioReactive | experimental | A wrapper that moves with a sound: writes --m-level, --m-bass, --m-mid, --m-treble and --m-peak (0–1) on itself from a source, with ready pulse / glow / ring / bounce effects. | — |
| Carousel | stable | Scroll-snap carousel: one to four slides per view, previous / next buttons and dots, swipe on touch, one slide on phones. | IconButton, PageDots |
| CornerMark | experimental | A small round mark in a corner of a picture, card or avatar (video sign, open arrow, add badge): corner, icon, colour, size, look, shown always or on hover. | — |
| LedBoard | experimental | A fun LED sign: scrolling text in any direction (typewriter, blink, wave, rainbow, inline pixel emoji) and scenes one after another (emoji, eyes and mouth, pixel art, clock, countdown, a score whose digits roll, ticker, audio bars) with wipe, dissolve, pixel rain or iris transitions; reduced motion pages instead of scrolling. | LedMatrix, PixelFont, PixelSprite, LedEyes |
| LedEyes | experimental | A pair of LED eyes that feel alive: blink, look left / right / up / down, surprised, sleepy, happy, angry, sad, in love; random blinks and glances, optional pointer following, and a mouth (smile, grin, talk…) on a tall enough screen. | LedMatrix |
| LedMatrix | experimental | A dot-matrix screen of LEDs on a canvas: shows a picture (an LED frame or pixel art as text) and repaints only the LEDs that changed; round LEDs, square pixels or glow tubes, gap, roundness, bloom halo, ghost of unlit LEDs, scanlines; one color or full RGB on the theme's accent. | — |
| LoudnessGraph | experimental | A loudness meter's history: momentary / short-term / integrated LUFS (K-weighted, march/audio loudness()) on LineChart with −14 / −23 target lines, the stereo correlation graph and bar, tweening readouts. | LineChart |
| Media | stable | An image, video or audio element that fits its container (kind from the extension), a text fallback when loading fails; openMedia() shows it in a dialog. | Dialog |
| Oscilloscope | experimental | The shape of a sound, live: a triggered waveform trace with glow and phosphor afterglow over a graticule, or left against right (X/Y Lissajous); a modern panel or a retro CRT look; reads any march/audio source. | — |
| Overlay | stable | A decorative layer inside its container: an image, a muted looping video, an SVG, a canvas drawing or a CSS effect (glass, mesh, noise …); never takes input. | — |
| Picture | experimental | An image from a picture object ({ src, alt, width, height, srcset, sizes }) or a ready node passed through: lazy by default, eager for the first screen, fit and a fallback. | — |
| PixelFont | experimental | Text in March's own pixel fonts (5×7 with every Turkish letter, and a bolder 8×8) on a small LED screen, with `:heart:` pixel emoji inline; layoutText / wrapText lay LED text out for any LED part. | LedMatrix |
| PixelSprite | experimental | A pixel drawing on an LED screen, still or animated frame by frame: a built-in emoji or icon by name (heart, fire, rocket…) or your own `.led.json` sprite; frames run on the motion engine's clock. | LedMatrix |
| Spectrum | experimental | The frequencies of a sound, live: log-frequency bars with falling peak caps, mirrored, around a circle or as a line; one theme color, the four HADİ colors or your own tokens; reads any march/audio source. | — |
| StereoVu | experimental | A stereo VU-meter pair on one panel: two needle VU meters (Gauge vu) for left and right from a march/audio source or two numbers, peak lights that hold or latch, a 0 VU reference, metal / dark / wood panels. | Gauge, IconButton, StatusDot |
| Waveform | experimental | The bars of a sound (voice message, podcast): from peaks, an audio file (decoded lazily) or a live march/audio source; playhead with played bars, chapter regions, seek by pointer and keyboard; decorative recording bars. | — |

### Photo — `march/photo`

| Component | Status | What | Composed of |
|---|---|---|---|
| AdjustSlider | experimental | Photo adjustment slider: fill from the neutral point, painted tracks (temperature, tint, hue, saturation, light, own stops), signed live value, reset by double-click / Delete / button, onChange on every move and onCommit when the move ends. | Slider, IconButton |
| CropBox | experimental | A crop frame over any content: 0–1 rect plus angle, 8 handles keeping the aspect, draw a new frame, aspect presets, circle shape, thirds / golden / diagonal guides, auto-straighten (detectHorizon), spring into place on release, keyboard. | Segmented, Button, IconButton |
| CurveEditor | experimental | Tone curves for march/image's curves op (RGB and each channel): add, drag and remove points, keyboard editing, the op's own spline drawn, histogram behind, glides back on reset. | Segmented, IconButton |
| FilterStrip | experimental | Look picker: live thumbnails of your photo through each march/image look (drawn lazily when visible), hover / focus preview, roving-focus listbox, a gliding selection ring, strength slider. | AdjustSlider |
| ImageEditor | experimental | A photo editor from the photo parts: the quick variant crops, applies a look at a strength and adjusts light and colour, one step at a time, with undo / redo, hold to compare and the predicted file size; Done hands back the encoded file and the edit. | ImageView, CropBox, FilterStrip, AdjustSlider, ToolRail, UndoRedo, Button, Chip |
| ImageHistogram | experimental | Photo histogram on a canvas: RGB blended, luminance line, per-channel rows; clipping warnings as toggle buttons (onClip); bins morph on the motion engine; spoken tone summary. | IconButton |
| ImageHotspots | experimental | A picture with tappable spots: shop-the-look product tags, machine parts, places on a map, people in a photo; pins sit at a share of the picture's size (they stay on their thing at any width), pulse on the motion engine or show as small tags with title and price; a press opens a Popover card with a picture, title, price, a line and a link; Show tags reveals every label; arrows walk the pins. | Popover, Picture, Button |
| ImageView | experimental | Shows an image through a march/image edit list: CPU prefix cached, colour ops as one LUT on the GPU (Canvas 2D fallback, CSS preview while busy), preview resolution while dragging, crossfades, hold or split to compare with the original, optional zoom and pan (ZoomPan). | BeforeAfter, Badge, ZoomPan |
| PhotoEditor | experimental | A complete photo editor on march/image/doc: layers with 27 blend modes, masks and styles, selections, 60+ tools with a pressure brush engine, transforms, type, adjustment layers from march/image, menus, dockable panels, history, PSD and export; shortcuts, touch, collaboration and plugins. | MenuBar, Tabs, DockLayout, StatusBar, Window, IconButton, Button, Segmented, NumberInput, Slider, Select, Toggle, Checkbox, ColorInput, TextInput, Textarea, SearchBox, Swatch, ListRow, Kbd, Popover, Menu, ContextMenu, Disclosure, SectionLabel, Empty, Spinner, Progress, Dialog, FileUpload, ColorPicker, GradientEditor, FontPicker, AdjustSlider, CurveEditor, ImageHistogram |
| ToolRail | experimental | Editor tool picker: a toolbar of pressed tools with roving focus, global shortcuts (not while typing), a pill that glides to the active tool, names shown, in tooltips or flying out on hover; vertical or horizontal, RTL mirrored. | IconButton, Tooltip, Badge |
| ZoomPan | experimental | Zoom and pan view for a photo or canvas: wheel / pinch zoom at the cursor, drag, space + drag and middle-button pan, double-click fit ↔ 100 %, keys + − 0 1 and arrows, spring glides on the motion engine, pixel grid from 8×, a zoom bar. | Toolbar, IconButton, Button |

### Player — `march/player`

| Component | Status | What | Composed of |
|---|---|---|---|
| AudioPlayer | experimental | Audio player in twelve looks: full, compact, mini (docked, keeps playing across routes, opens now-playing), voice message (ducks the music), vinyl (a JogWheel record with a tonearm), cassette (two reels trading tape), now-playing (blurred cover, breathing art, lyrics), island (springs open), stack (swipe to the next track), widget s/m/l, story (segments, tap the sides, hold to pause) and audiobook (chapters, bookmarks with notes, sleep timer with a rewind, speed per book). Colours from the cover; keys, Media Session, resume, gapless / crossfade by props; every region a slot. | PlayButton, Seekbar, TimeDisplay, VolumeControl, SpeedControl, JogWheel, Playlist, LyricsView, IconButton, Button, Menu, Popover, Drawer, Picture, Overlay, OverflowText, ListRow, Chip, Badge, Avatar, TextInput, StoryProgress |
| CaptionEditor | experimental | A lyrics / caption editor: a zoomable timeline under the media with cue blocks you drag to move and whose edges you drag to retime (snapping to neighbours, the playhead and a beat grid; Alt frees it), word handles for karaoke, a waveform slot or peaks, an editable list (start, end, text, speaker, reading-speed meter, inline validation with one-click fixes), tap-to-sync with Space (lines or words), split / merge / insert / delete, batch shift / scale / 25 ↔ 23.976 fps, find and replace, undo, export to any march/captions format, copy, drop / paste / open files with charset detection, and a speech-to-text hook. | PlayButton, TimeDisplay, SpeedControl, Seekbar, TimeRuler, Media, Button, IconButton, CopyButton, Menu, Badge, Segmented, TextInput, Textarea, NumberInput, Toolbar |
| CaptionOverlay | experimental | Captions over a video or anywhere: several language tracks with dual captions, WebVTT / ASS positions, SDH speaker chips and sound cues, word buttons with a gloss popover or inline glosses from a dictionary hook, pronunciation (system voice by default, spoken word highlighted), smart position off burned-in text, live captions (partial and final), and the viewer's saved look (march/captions/style, edited by CaptionSettings) as --m-cap-* variables. | SpeakerLabel, Popover, IconButton |
| CaptionSettings | experimental | The viewer's caption look (font, size, text and box color, box opacity, edge, position) with a live preview; saved per key (march/captions/style) and shared at once with every CaptionOverlay and VideoPlayer of the page. | ChoicePicker, Segmented, Slider, Swatch, Button |
| FollowChip | experimental | The "back to now" chip of a view that follows a playing time (lyrics, a transcript): shows after the reader scrolls away, points up or down to now, brings the view back; scrollFollower() is the follow logic (engine glide, paused by the reader's scroll). | Chip |
| JogWheel | experimental | DJ-style scrub wheel (role slider over the time): drag around to scrub, a flick coasts on the motion engine, detent ticks, spins with playback like a record; seeks a MediaPlayer. | — |
| KaraokeScore | experimental | Sing-along scoring: a pitch lane scrolls the melody's notes past a playhead while your voice is traced live on a canvas (motion engine); hits glow, misses dim. Rolling score, streak flame, a rating per lyric line, LyricsView underneath, a summary card. Voice from any PitchSource (march/audio's audioSource("mic") via a start button, demoSinger, your own); YIN pitch detection from march/av/pitch, replaceable. Reduced motion: a static page of bars per line. | CountRoll, LyricsView, Button, Card |
| ListenTogether | experimental | Listen in sync with others (march/av/sync): who is listening, "In sync" or how many ms off, an invite link, the host's "only I control" switch and reactions that burst up for everyone; across tabs by default, a WebSocket across devices. | AvatarGroup, ReactionPicker, MomentShare, Badge, Toggle, Button |
| LyricCard | experimental | A shareable lyric or quote card in the cover's colors: square, story or wide, title and artist with the cover, a big quote mark, gradient and grain; the same card drawn on a canvas as an image (toImage), with Download and Share. | Button, Picture |
| LyricsView | experimental | Synced lyrics: the sung line glides to the middle on an engine spring, karaoke fills each word (or syllable), four looks (stage, scroll, single, strip) and named, replaceable animations (fill, ball, glow, grow, blur, rise, 3D drum, typewriter, scramble, wave); duets, background vocals, translation and romanization lines, instrumental breaks, beat accent, back-to-now chip, roving focus, live region, RTL. Reads a MediaPlayer or a time accessor; lyrics as a CueTrack, URL or raw text. | FollowChip |
| MomentShare | experimental | Share "this moment" of a track or video: the time in big digits, "Start at 1:23", a time field, the #t= link with Copy, the system share sheet and a QR slot; seekToMoment() opens a shared link at its moment. | Button, CopyButton, Popover, Toggle, TextInput |
| PlayButton | experimental | Play / pause button of a player: the icon morphs between the triangle and the two bars on the motion engine, a ring turns while it waits for data; solid / soft / ghost / glass, four sizes, own icons and labels. Drives a MediaPlayer or works alone (bind:playing). | IconButton, Spinner |
| Playlist | experimental | The queue of a music or podcast player: cover, title, artist and length per row; equalizer bars and a progress line with A-B markers on the playing row; drag, Alt+arrows or swipe to reorder and remove (with Undo); shuffle, repeat off / all / one, A-B loop, spaced repeat, sleep timer, crossfade and gapless in the header; Up next and Played sections; virtualized when long. Over a Queue (march/av) or a plain list. | ListRow, Avatar, RowTools, IconButton, Badge, Menu, Empty, Disclosure, SectionLabel, VirtualList, Toast |
| PodcastApp | experimental | A whole podcast app over your feeds (RSS / Atom / Podcasting 2.0 through march/av/podcast): a library of shows with new-episode counts, a show page with sort, filter and search over episodes marked new / played / in progress, an episode page with safe show notes whose timestamps seek, chapters with images, the transcript, people, support links and highlights, an up-next queue and a mini player; resume positions, played marks and the speed of each show remembered; a download slot per episode. | AudioPlayer, Playlist, PlayButton, TranscriptView, Picture, Button, IconButton, Chip, Badge, ListRow, Avatar, Tabs, SearchBox, Segmented, TextInput, Progress, Spinner, Empty |
| Seekbar | experimental | The timeline of a player: played and buffered fill, chapter segments with gaps, highlighted ranges, marks and avatar comments, the A-B loop, a most-played heat line, a waveform slot, and a hover bubble with the time, the chapter and a video thumbnail. Drag scrubs; full keyboard; RTL mirrored. | TimeDisplay, Avatar |
| SpeakerLabel | experimental | Who is speaking, the same way in captions, transcripts and lyrics: a colored name chip, an SDH "[NAME]" label or a colored name; the color comes from the name (stable across views) or a theme color. | — |
| SpeedControl | experimental | Playback speed 0.25×–4×: presets (ChoicePicker), fine −/+ and slider steps, preserve pitch and smart speed toggles; inline or a compact "1.25×" button with a popover; keys < >; drives a MediaPlayer. | Button, IconButton, ChoicePicker, Slider, Toggle, Popover |
| TimeDisplay | experimental | The clock of a player: elapsed, remaining, both or "elapsed / total", a tap switches the mode; hours when needed, tabular numerals, a LIVE badge for live streams, own format. Reads a MediaPlayer or time / duration values. | Button, Badge |
| TimedComments | experimental | Comments pinned to moments of a track above its waveform: avatars at their times, a bubble on hover or focus, the comment at the current time pops up while playing, a press seeks, close ones gather with a count, arrow keys between pins, add one at the current moment. | Seekbar, Avatar, IconButton, Badge, TextInput, Button |
| TranscriptView | experimental | The whole transcript of a recording: paragraphs by speaker with avatars, colored names and timestamps that seek, click a word to seek, the spoken word highlighted by a pill that glides word to word, follows the time with a back-to-now chip, search with match count and next / previous (Turkish-aware), copy and SRT / WebVTT / text / JSON export, virtualized when long, keyboard navigation; for learners inline word glosses from a dictionary hook and read-aloud with the spoken word marked. | SearchBox, IconButton, Button, CopyButton, Menu, Avatar, VirtualList, FollowChip, SpeakerLabel |
| VideoPlayer | experimental | A video with the March controls: a chrome that fades away while it plays, Seekbar with chapters, ranges, marks and sprite thumbnails, captions (CaptionOverlay, language menu, caption style), quality and loop settings, picture-in-picture and full screen on the root; double tap ±10 s with a ripple, swipe to scrub, hold for 2×, the player keys; every region a slot and the handle in context (usePlayer). | PlayButton, Seekbar, TimeDisplay, VolumeControl, SpeedControl, CaptionOverlay, CaptionSettings, IconButton, Menu, Spinner, Button |
| VolumeControl | experimental | Mute toggle with a speaker that shows 0–3 waves and a volume slider (horizontal, vertical or in a hover popover); wheel, boost above 100 %, mono and balance; drives a MediaPlayer. | IconButton, Slider, Popover, Toggle, Knob |

### Video — `march/video`

| Component | Status | What | Composed of |
|---|---|---|---|
| AgeBadge | experimental | Age rating badge (7+, 13+, 18+, G, PG-13…) coloured by the rating through theme tones, with content descriptors after a divider and a parental-lock sign; outline, solid or glass. | Badge |
| Billboard | experimental | The browse hero: cover with a Ken Burns zoom, title logo or display name, three-line synopsis, Play and glass More info; the muted trailer starts once visible, the synopsis fades while it plays, the cover cross-fades back at the end with a replay button; age rating on a soft bar. | Picture, Overlay, Button, IconButton, AgeBadge, ClampText |
| BufferingVeil | experimental | Full-cover buffering indicator: shows only after the player has waited longer than a delay, dims the picture and draws liquid HADİ-colour blobs that orbit and merge (or a ring / pulse), every loop on the motion engine; still under reduced motion. | Spinner |
| CastButton | experimental | Cast / AirPlay button drawn only where the browser can send the video to another screen (Remote Playback API or Safari AirPlay); pressed while connected, dimmed while connecting. | IconButton |
| CompareVideo | experimental | Two videos in step to compare a before and an after: a BeforeAfter divider over them, side by side or A/B; the second follows the first (play, pause, rate, seek, drift corrected) and one bar plays and scrubs both. | BeforeAfter, Slider, IconButton, Button, Segmented, Badge |
| CoursePlayer | experimental | The lesson player of an online course: VideoPlayer with a side column of Lessons (EpisodeList in lessons mode with completed ticks), Notes pinned to the moment you started typing (a press seeks there, kept locally, also marks on the Seekbar) and the Transcript (TranscriptView following the video); a lesson completes at 90 %, a course bar fills, the next lesson starts at the end. | VideoPlayer, EpisodeList, Segmented, TranscriptView, TextInput, Button, IconButton, ListRow, Progress, SectionLabel |
| EpisodeList | experimental | Seasons and episodes of a series (or the lessons of a course): a season picker, rows with a 16:9 thumbnail, number, title, run time, synopsis, a watched line and a completed tick; the playing item has an equalizer. Rows stagger in and a season switch slides on the motion engine. | ChoicePicker, ListRow, Picture, Progress, CheckMark |
| LivePlayer | experimental | The player of a live stream: VideoPlayer with a LIVE badge pulsing at the live edge, a Go live button once you fell behind, the viewer count rolling (CountRoll) and the live chat beside it (ChatThread + ChatComposer, under it on a narrow box) that a bar button shows and hides; behind / live again is announced. | VideoPlayer, Badge, CountRoll, Button, IconButton, ChatThread, ChatComposer, LiveStatus |
| MediaBins | experimental | Project / bins panel of a video editor: bins tree with smart collections, typo-tolerant search, grid cards with hover scrub or list rows, color labels, inline rename and metadata, drag to move or to a timeline, OS file drop. | TreeView, Toolbar, SearchBox, Segmented, IconButton, Button, Menu, Swatch, Badge, OverflowText, VirtualList, TextInput, ChoicePicker, Empty, Dialog |
| ProVideoEditor | experimental | The professional video editor: VideoEditor's program monitor, multi-track timeline, media, text, inspector, effects and export, plus bins with smart collections, a source monitor with three-point insert / overwrite, speed ramps and freeze frames, a primary color grade and a trim monitor for ripple and roll; every edit one undoable studio operation. | VideoEditor, MediaBins, VideoMonitor, TimeRemapEditor, TrimMonitor, AdjustSlider, Badge, Button, Empty |
| ProfilePicker | experimental | The "Who's watching?" screen: rounded-square avatars in each profile's colour pop in with a stagger, a kids profile wears a multi-colour HADİ ring and a tag, a locked profile asks for its PIN (a wrong code shakes and is announced), manage mode edits; arrows move, Enter picks. | Avatar, Button, Badge, Dialog, CodeInput, LiveStatus |
| QualityMenu | experimental | The quality picker of a video player: a gear button opens a menu of the sources (HD / 4K tags) and "Auto (720p)" that follows the network (pickQuality: fits ~80 % of the downlink, lowest on Save-Data / 2g); with a player a choice keeps the time and play state. | Menu, IconButton, Badge |
| ReelsFeed | experimental | Vertical short-video feed: one reel per screen on scroll-snap, only the one in view plays, tap to pause with a glyph flash, double tap to like with a heart burst, one unmute for the whole feed, side actions, author row, clamped caption and a thin progress line. | LikeButton, IconButton, Button, Avatar, VerifiedMark, FollowButton, ClampText, Progress |
| ResumePrompt | experimental | The "Resume from 12:34" / "Start over" choice before playback: a glass panel over the poster with the title, a watched bar and the two choices; focus on Resume; rises in on the motion engine. | Picture, Progress, Button |
| SkipButton | experimental | The "Skip intro / recap / credits" pill of a streaming player: shown while the time is inside a range from the data, a fill for the time left, a press seeks to the range's end; slides in on the motion engine. | Button |
| StillWatching | experimental | The "Are you still watching …?" prompt that covers the player: pauses it, a blurred still behind, focus on Continue, Continue / Exit; fades in on the motion engine. | Picture, Button |
| StreamPlayer | experimental | The streaming-service player of a series or a film: VideoPlayer with a cinematic top bar (back, series, episode, age rating), Skip intro / recap, Up next in the credits while the picture shrinks aside, "Are you still watching?" after a run of autoplayed episodes, Resume from, a liquid buffering veil, episodes and audio / subtitles panels, quality and cast; the sound fades in at each start; every part, text and motion yours. | VideoPlayer, SkipButton, UpNext, StillWatching, ResumePrompt, BufferingVeil, EpisodeList, TrackPanel, QualityMenu, CastButton, AgeBadge, IconButton, LiveStatus |
| TheaterPlayer | experimental | The watch page of a video site: VideoPlayer beside a side column with the chapters (the one playing marked, a press seeks) and the queue with an Autoplay switch, timestamped comments under it whose avatars also sit on the Seekbar, a theater mode (button or T) that widens the player to the whole row, and UpNext counting down to the next video at the end. | VideoPlayer, TimedComments, UpNext, IconButton, ListRow, Picture, Toggle, SectionLabel |
| TimeRemapEditor | experimental | Speed and time-remap panel of a clip: a speed graph (drag a segment for its speed, a key sideways, double-click to add) or the source-time graph, constant speed, reverse, freeze frame, ramp presets, frame blending and linear or smooth curves; the math is march/video/pro/remap. | Segmented, NumberInput, Toggle, Chip, Button |
| TitleCard | experimental | A streaming title card: cover (16:9 or a 2:3 poster), watched bar, top-10 numeral; on hover intent or keyboard focus it grows inward on the motion engine, plays the silent preview and reveals Play / Add / Like / More info with rating, run time, quality, match and genres. | Picture, Overlay, Progress, IconButton, LikeButton, AgeBadge |
| TitleDetail | experimental | The detail dialog of a streaming title that grows out of its card and shrinks back into it (container transform): a cover or muted trailer header with Play / My List / Like, match, year, AgeBadge, length, synopsis, a cast / genres / moods column, then episodes, more like this, cast and about. | Dialog, Picture, Overlay, Button, IconButton, LikeButton, AgeBadge, EpisodeList, TitleCard, Avatar, Chip |
| TitleRow | experimental | A titled browse row of TitleCards: cards per view from the width, a peek of the next, previous / next paging by a full view (scroll-snap), page dashes at the top end, Explore all, skeletons while loading, staggered entrance, roving arrows. | TitleCard, IconButton, PageDots, Button, Skeleton |
| TitleSearch | experimental | Search for a streaming catalogue: a SearchBox, "Top searches" chips while empty, genre chips, a live grid of TitleCards that animate in, out and into place (FLIP), fuzzy ranking with Turkish folding or a debounced remote search that aborts the older request, an Empty state and a polite result count. | SearchBox, Chip, TitleCard, Empty, LiveStatus, Skeleton |
| TrackPanel | experimental | The audio and subtitles panel of a streaming player: audio languages (AD, original, commentary tags) and subtitles (Off, SDH, forced) in two columns, a caption style section (size, text colour, background) with a live sample; remembered and written as CSS variables for the caption overlay. | OptionList, Segmented, Swatch, SectionLabel, Badge |
| TrimMonitor | experimental | Trim-mode view of a pro editor: the outgoing and incoming frames side by side, timecode and signed offset under each, ripple / roll trim buttons and keys, the active edge highlighted. | IconButton, Toolbar, Chip |
| UpNext | experimental | The next-episode card during the credits: glass card with a thumbnail and play glyph, title, Play now / Cancel and a countdown bar on the motion engine that plays the next item at 0; hover or focus holds it, Esc cancels. | Card, Picture, Progress, Button, LiveStatus |
| Video360 | experimental | 360° equirectangular video or still on WebGL (the motion engine's webgl target): drag to look, wheel / pinch zoom, arrows and + / −, auto-rotation until the first touch, a compass, device motion only after a tap; the poster and a note without WebGL. | IconButton, Spinner, Picture |
| VideoMonitor | experimental | Source / program monitor of a pro editor: letterboxed picture (video or your renderer), SMPTE timecode with go-to, mark bar with in / out and markers, J-K-L transport, shuttle, safe-area guides. | TimeRuler, Toolbar, IconButton, Slider, TextInput, Chip, Badge |

### Capture — `march/capture`

| Component | Status | What | Composed of |
|---|---|---|---|
| BroadcastStudio | experimental | A live production desk: cameras, a shared screen and WebRTC guests arranged by scenes (solo, picture-in-picture, grid, a keyed virtual set), Preview and Program monitors with live scene thumbnails, Take with a cut, a fade or any march/vfx transition, a lower third that slides in, logo and ticker, per-source meters and mutes, a teleprompter, recording, a replay buffer and Go live to several destinations through your own streaming hook. Use demo draws every source. | Tabs, Button, IconButton, Segmented, Toggle, TextInput, LevelMeter, Badge, StatusDot, Teleprompter |
| Camera | experimental | A phone-style camera: photo, video, portrait, burst, timer, QR and document modes on a ModeDial; glass controls for flash, timer, grid, level and mirror; looks, zoom (pinch or pills), tap to focus and expose, a gallery thumbnail the shot flies into, a fanned burst stack and a 3D flip. Starts only on a press; Use demo when the camera is blocked; portrait, code and document AI as hooks. | IconButton, Button, Chip, CaptureButton, CountdownOverlay, ViewfinderGrid, LevelIndicator, FocusReticle, ZoomControl, ModeDial |
| CaptureButton | experimental | The camera's shutter: photo, video toggle, tap-or-hold and burst modes, a progress ring, a disc that morphs to a square while recording, Space / Enter and hold from the keyboard. | — |
| CountdownOverlay | experimental | Big animated countdown numbers over a viewfinder (self-timer, photo booth, starting soon): pop / fade / flip or your own text animation, a draining tick ring, a flash at 0; countdown() helper. | — |
| FocusReticle | experimental | Tap-to-focus square that lands, settles and fades (or stays locked with an AE/AF LOCK tag), with an optional exposure slider and sun; tapPoint() helper. | — |
| LevelIndicator | experimental | A horizon line over a viewfinder that turns with the roll, snaps and glows in the accent within a tolerance, an optional pitch dot; source="device" reads the motion sensors itself. | Button |
| ModeDial | experimental | The camera mode picker: uppercase labels in a row that slides the active one to the middle, a gliding accent dot, tap / swipe / arrow keys (radio group, RTL mirrored). | — |
| PhotoBooth | experimental | Event photo booth: one press takes 1–6 photos with a countdown, ring, flash and pose prompts; each flies into a strip / grid / polaroid print with a frame theme, caption and filter that develops like an instant photo, then Retake, Download, Share. | CaptureButton, CountdownOverlay, Button, ChoicePicker |
| ScreenRecorder | experimental | Record the screen with your camera in a bubble and your voice: pick screen, screen + camera or camera, the microphone (with a level), the bubble's corner and shape; Start asks for the screen only then, counts 3-2-1 and records the mixed picture; a glass bar with time, pause, mute, move the bubble and Stop; then play back with Download, Save, Edit and Record again. Use demo when sharing is blocked. | Segmented, Toggle, Button, IconButton, CountdownOverlay, Media, LevelMeter |
| StoryCamera | experimental | Full-screen 9:16 story camera: tap for a photo, hold for a video in clips (undo, ticks on the ring), slide up or pinch to zoom, swipe for filters that wipe in under the finger, music sheet, flip, flash, hands-free timer, review with Retake / Save / Edit. | OverlayScope, CaptureButton, CountdownOverlay, ZoomControl, ModeDial, FocusReticle, IconButton, Button, Chip, Drawer, ListRow, Picture |
| Teleprompter | experimental | A script that scrolls by itself at reading speed past a reading line: big type on dark glass, the paragraph at the line lit, scene notes as cue pills, speed, text size, mirror for beam-splitter glass, drag or wheel to place it; Space, arrows, + / − and Home. | IconButton, Slider |
| ViewfinderGrid | experimental | Composition guides over a viewfinder: thirds, golden ratio, centred square, crosshair or diagonals; 1 px SVG lines at any size that fade between kinds. | — |
| ZoomControl | experimental | Camera zoom pills (.5 · 1× · 2 · 3) that pop on a tap; press and drag opens a log-scale fine dial (also a keyboard slider); pinchZoom() for two-finger pinch on a viewfinder. | — |

### Library — `march/library`

| Component | Status | What | Composed of |
|---|---|---|---|
| CodecSupport | experimental | Codec capability matrix of this device: play, decode, encode and record per codec, hardware marked, the best codec ribbon, video / audio filter and a copyable report. | StatusDot, Badge, ChoicePicker, CopyButton, IconButton |
| DownloadQueue | experimental | The offline library: running downloads with progress, speed and time left (pause, resume, cancel, retry), saved media with poster and size (open, remove), sort, a quota bar with a persisted badge or Make persistent, an empty state. | TransferRow, Progress, Empty, Badge, Button, Segmented |
| FlashReport | experimental | Photosensitivity check (WCAG 2.3.1 / 2.3.2) for a video or a canvas animation: a risk strip that fills while the analysis sweeps, peak flashes per second, a live meter while playing, and a warning gate before a risky clip plays (play anyway / safe version: slower, lower contrast). | Alert, Badge, Button, Progress |
| MediaInspector | experimental | Live stats of a video / audio element or a MediaPlayer: codec chip, resolution, frame rate, estimated bitrate, dropped frames, buffer ahead and buffered ranges, network and ready state, stalls, audio latency; rolling numbers, live graphs, Copy as JSON; a panel, a translucent overlay toggled by Shift+I, or a Debugger section (mediaPanel). | StatTile, Sparkline, Badge, CountRoll, CopyButton, IconButton |
| MediaLibrary | experimental | The media library every editor shares: images, videos and sounds in a virtual grid, list or masonry wall; folders (drag media onto them), tags, live search, sort, a details pane that plays the media, a duplicates finder, drop / paste / button import with progress, delete with Undo; openMediaPicker() shows it in a dialog. | SearchBox, Segmented, Menu, Button, IconButton, Toolbar, TreeView, Chip, VirtualList, Badge, Media, TextInput, Empty, Progress, Spinner, OverflowText, Dialog, Toast |
| OfflineButton | experimental | Download-for-offline toggle for any media URL: a progress ring fills around the icon (press to pause or resume), a drawn check when saved; long press or right click for remove / retry; runs on the OfflineManager. | IconButton, Button, ProgressRing, CheckMark, Menu |
| QualityCompare | experimental | A / B quality check for images, videos and sounds: split slider, side by side, SSIM heat map and flicker views; PSNR / SSIM (audio: SNR, spectral distance) with a verdict and a gliding meter, SSIM per video frame, level-matched A / B listening and "same quality, 40% smaller" advice. | BeforeAfter, Segmented, Picture, Badge, Sparkline, Button, Alert, Progress |
| SafeEmbed | experimental | Privacy-friendly video embed in two steps: a poster and a notice first (nothing loads from the provider), the player on its privacy host only after a click; consent manager, CSP fallback link. | IconButton, Button, Checkbox, Picture, Spinner |
| ShareOutputs | experimental | One picture or video → every share size at once: live crop tiles (story, posts, covers, video, sending) with safe-area overlays, a draggable focal point all crops follow, cover / contain / blur-fill, one Create all with a ring per output, then download, share (Web Share files) or save to the media library. | Card, Button, IconButton, ChoicePicker, ProgressRing, Badge, Media |
| SizeTarget | experimental | Compress a photo, video or sound to a size: target presets or your own size, a gauge of the file against the target, live progress, before / after for images, download and save to library. | FileUpload, ChoicePicker, NumberInput, Button, ProgressRing, BeforeAfter, Picture, Card, Badge |
| UploadQueue | experimental | The upload queue on screen: a summary (3 of 5 · 42 MB/s · 0:12 left) with pause / resume / cancel all and clear finished, a TransferRow per file; a list, a compact list or a floating tray that folds into a progress ring. Follows the upload manager or any task list. | TransferRow, IconButton, Progress, ProgressRing |

### Office — `march/office`

| Component | Status | What | Composed of |
|---|---|---|---|
| BlockNotes | experimental | A block-based notes editor: text, three headings, bulleted and numbered lists, to-dos, quotes, callouts, toggles, code (SourceEditor), dividers, images and your own block types. "/" commands, Markdown shortcuts while typing, a formatting bar over selected text, a hover gutter to add and drag blocks, block selection with Shift and arrows, Markdown in and out, undo. With march/collab several people write one page and see who is in which block. Blocks rise in, collapse out, glide when reordered. | IconButton, Button, Chevron, Checkbox, OptionList, TextInput, Alert, Popover, Picture, Kbd, FormatToolbar, SourceEditor |
| DiffViewer | experimental | What changed between two texts or two JSON values, side by side or in one column: march/diff's line diff with word or character highlights inside changed lines, syntax colours, folded unchanged runs, a change navigator (n / p), a mini-map, ignore whitespace / case, line wrap, and a review mode that accepts or rejects each change and hands back the text. Big inputs are compared in slices; rows glide and unfold on the motion engine. | Segmented, Toggle, Button, IconButton, Spinner |
| MergeResolver | experimental | Settle the conflicts of a three-way merge: march/diff's diff3 folds what merged by itself, every conflict is a card with ours and theirs side by side (changed words marked, the base on request) and one press takes ours, theirs, both in either order or your own text. Progress, n / p and the mini-map walk the conflicts, o / t / b decide; the merged text comes back as you go. | Button, Progress, Textarea |
| Spreadsheet | experimental | A spreadsheet on DataGrid and march/sheet: formulas with a dependency graph (incremental recalculation, #CYCLE!), Turkish numbers, dates, percent and currency, a formula bar with a name box, range selection by keys and drag, a fill handle that repeats or continues a series, TSV copy / paste that moves formulas, bold / italic / strikethrough, number formats and decimals, row / column insert and delete, sum / average / count of the selection, undo; changed values tick, the frame glides, the references of a formula light up. With march/collab several people edit one sheet and see each other's cursors. | DataGrid, TextInput, IconButton, Menu, UndoRedo, ContextMenu |

### Studio — `march/studio`

| Component | Status | What | Composed of |
|---|---|---|---|
| AmbientMixer | experimental | A calm soundscape mixer: rain, forest, café, waves, fire, night, white / pink / brown noise and binaural beats, all synthesized; animated tiles, presets, master volume and a fading sleep timer. | Button, IconButton, Slider, ChoicePicker, ProgressRing |
| EffectChain | experimental | An ordered rack of audio effects (march/afx) or video filters (march/vfx): drag or arrow rows to reorder, bypass, dry / wet, an EffectPanel under the open row, an add menu grouped by family, presets (built-in, saved on the device, copied as JSON), A / B compare and gain-reduction meters. The value is the chain itself: plain JSON for effectChain() or videoFx(). | EffectPanel, RowTools, Toggle, Slider, Segmented, Menu, Button, CopyButton |
| EffectPanel | experimental | The controls of one audio effect or video filter, built from its definition: a slider per number with its unit, a ChoicePicker per choice, a Toggle per switch, a ColorInput per colour, two sliders per point. Double click resets a control with a glide; any param can get your own control or be hidden. | Slider, ChoicePicker, Toggle, ColorInput, TextInput, Button |
| GranularPad | experimental | Granular synthesis on an XY pad over the sound's waveform (position × density), freeze, grain size / pitch / spread / scatter knobs and a particle view of the grains; a synthesized pad tone by default. | Waveform, Knob, Toggle, IconButton |
| MediaTimeline | experimental | Multi-track editing timeline on march/studio: track headers, clips per kind (waveforms, filmstrips, text), select / blade / roll / slip / slide / hand tools, magnetic snapping with a guide, markers and chapters, a playhead that follows the transport, virtualized lanes, keyboard editing with a live region. | TimeRuler, Toolbar, Segmented, IconButton, Waveform, Picture, Popover, TextInput |
| Metronome | experimental | A metronome: tempo knob, nudge and tap tempo, 2/4 … 9/8 with groupings (aksak 2+2+2+3), accents, subdivisions, sound on / off, speed trainer, count-in; a swinging pendulum and beat dots synced to the audio clock (dots only under reduced motion). `countIn()` for recorders. | Knob, IconButton, Button, Segmented |
| Mixer | experimental | The mixing console of a studio: a strip per sound track (order and colours), bus strips and a sticky master with a limiter; changes go through studio operations, one undo step per drag; live meters with an audio engine. | MixerStrip |
| MixerStrip | experimental | One channel of a mixing console: LED meter, dB fader with unity mark, pan knob, mute / solo / record-arm, sends, insert slots, peak-hold readout. Controlled, or bound to a studio track / bus / master. | LevelMeter, Slider, Knob, IconButton, Button |
| PianoKeys | experimental | A playable piano keyboard: real key geometry, velocity from the press position, glissando, multi-touch, computer keys with octave shift and sustain, highlighted and controlled notes; never mirrored. | — |
| Sampler | experimental | 4×4 pad sampler over march/studio: a built-in kit rendered at runtime (no files), drop or load your own sounds, trim on a Waveform, gain, pitch, one-shot / gate / loop, choke groups, computer keys and a chromatic keys mode. | Waveform, Knob, Segmented, ChoicePicker, Button, PianoKeys |
| SoundPad | experimental | A sound-design board for procedural one-shots (whoosh, pop, click, success, error…): pads to audition, knobs to shape, a waveform preview, WAV download and the global UI sounds switch. | Button, Knob, ChoicePicker, Toggle, Waveform |
| StepSequencer | experimental | A drum machine: instrument rows (mute, solo, volume), 8–32 steps with velocity, chance and ratchets, patterns A–D with chaining, swing and tap tempo, presets (Four on the Floor, Halay, Çiftetelli, Aksak 9/8…); sample-accurate on march/studio/clock through your voice callback; bind:pattern JSON. | IconButton, Button, Menu, NumberInput, Slider, Segmented, Knob |
| Synth | experimental | Instrument panel over the march/studio synth: presets, oscillators, filter, envelope curves with draggable handles, LFO, master and a playable keyboard; bind:patch JSON, injectable engine, opt-in MIDI. | Knob, Segmented, ChoicePicker, Button, IconButton, PianoKeys |
| Tuner | experimental | A chromatic and instrument tuner: pitch from the microphone or any march/audio source (YIN, march/av/pitch), note, octave and cents on a Gauge needle with a ±5 cent green zone and a strobe band; guitar, bass, ukulele, violin, bağlama presets, reference A4 430–450 Hz, Do Re Mi names. | Gauge, Segmented, NumberInput, Button |
| VideoEditor | experimental | A friendly, quick video editor: a program monitor over a multi-track timeline in a resizable split, a media bin (drop, import, library, drag onto a lane), text presets, a clip inspector and effects, aspect switch, versions, the project file and export with progress; a bottom sheet on phones. | VideoViewer, MediaTimeline, Splitter, Tabs, Drawer, Dialog, Toolbar, TextInput, IconButton, Button, Segmented, Menu, Slider, NumberInput, Toggle, Textarea, ColorInput, Progress, Picture, Empty |
| VideoFx | experimental | A video, camera or any frame source with a live GPU filter chain (march/vfx): before / after split, a photosensitivity guard that warns and softens flashing filters (WCAG 2.3.1), quality that follows the device, off-screen stop, frame rate badge. Composes with VideoPlayer through its video element. | BeforeAfter, Alert, IconButton |
| VideoViewer | experimental | The program monitor of an editor: a studio project drawn at the playhead on a letterboxed cinematic stage, with guides, timecode, glass transport controls (frame step, J/K/L shuttle, loop), proxy / full quality, zoom and fullscreen; an overlay slot for tracking boxes and hotspots. | IconButton |

### App — `march/app`

| Component | Status | What | Composed of |
|---|---|---|---|
| AccessibilityPanel | experimental | The user's accessibility panel: text size, line height, letter spacing, an easy-to-read font, contrast, colour-vision filters, a reading ruler, a big pointer, highlighted links, focus ring, stop animations and read aloud, with a live preview; popover, drawer or inline. | IconButton, Button, Toggle, Slider, ChoicePicker, Popover, Drawer, SectionLabel |
| ActionApproval | experimental | The "the assistant wants to do X" card: title, tool, risk tone, why, a preview of what will change (list, line diff, JSON), editable parameters, Deny / Always allow / Approve, optional auto-deny countdown; folds into a receipt with Undo; takes an agent's approval request as it is. | Card, Badge, IconTile, JsonView, Button, Disclosure, CheckMark, Alert, TextInput, NumberInput, Toggle |
| AiChat | experimental | AI assistant conversation on a respond() hook: streaming Markdown with fading words and a soft caret, CodeView code blocks, citation chips with a sources row, tool-call cards, folded reasoning, copy / regenerate / edit / branch switcher, like / dislike, starter prompts, Send / Stop with AbortSignal. | Textarea, IconButton, Button, CopyButton, Chip, Disclosure, JsonView, CodeView, Spinner, CheckMark, Empty, Alert, Avatar |
| ErrorPage | experimental | Full-page error states (404, 500, maintenance, offline, forbidden): a drawn illustration per kind that moves a little, code, title, text, next steps, a search box, a maintenance countdown and error details with a request id to copy. | Empty, Button, SearchBox, Disclosure, CodeView, CopyButton |
| GhostText | experimental | A faint completion after the caret of a text field from your suggest hook: Tab or → takes it, Ctrl+→ one word, Escape drops it; a behaviour for any input / textarea and a ghost prop for TextInput and Textarea. | LiveStatus |
| OfflineBand | experimental | A slim band that slides in when the connection drops and turns into a short "back online" before it leaves: queued changes, retry, top / bottom / inline, tones, own texts and motion, a polite live region. | Button, StatusDot, LiveStatus, Portal |
| PromptEditor | experimental | Prompt template editor on a run() hook: system and user sections whose {{variable}} placeholders become chips, a variables panel typed by each default, saved templates (pick, save, rename), a character and token count, and side-by-side output columns streamed per variant with Stop, Copy and a word diff. | Textarea, TextInput, NumberInput, Toggle, Button, IconButton, Chip, CopyButton, SectionLabel, Spinner, LiveStatus |
| UnitPicker | experimental | Pick a unit of measure (length, mass, temperature, volume, speed, area, data) by symbol or name, metric and imperial with the locale's own first, each row converted to the other system and an amount converted on the button; CurrencyPicker picks a currency the same way (Intl names and symbols, recent picks on top). | Button, Popover, SearchBox, OptionList, Segmented |
| UpdatePrompt | experimental | "A new version is ready" over march/sw: a floating card or an edge band with Reload and Later (snooze), the version, a what's-new list and progress while it installs; drivable without a service worker, never reloads on its own. | Button, Progress, Disclosure, LiveStatus, Portal |
| UsageMeter | experimental | Quota meter: one or several resources as bars, rings or a stacked bar of parts; used / limit in bytes or counts, warn / danger tones past thresholds, what is left, a resets line and an upgrade button; values glide on the motion engine. | Progress, ProgressRing, Badge, Button, StatusDot, PanelHeader |

### Motion — `march/motion`

| Component | Status | What | Composed of |
|---|---|---|---|
| EasingCurveEditor | experimental | Cubic-bezier easing editor: draggable handles, the engine's named curves as presets, live preview on the motion engine clock, registers the curve by name (defineEasing). | Card, Button, NumberInput |

### Social — `march/social`

| Component | Status | What | Composed of |
|---|---|---|---|
| Avatar | stable | A person's picture, or initials on a colour taken from the name when there is no image; own text, icon, colour, shape and accessible name. | — |
| AvatarGroup | stable | Overlapping avatars with a "+N" bubble for the people that do not fit; own bubble, spacing, colour and shape. | Avatar |
| ChatBubble | experimental | Chat message: Aktivite gradient (mine) or card (theirs), run corners with a tail, sender color, reply quote, emoji-only size, time and ticks, reaction chips, drag to reply. | Button, IconButton, ReplyQuote |
| Comment | experimental | One comment: avatar in the author's colour, name with verified mark and role, relative time, body with @mentions, edited mark, reaction chips with rolling counts and a reaction picker, Reply and a ⋯ menu; pending, failed (Retry) and a one-time highlight. | Avatar, VerifiedMark, CountRoll, ReactionPicker, Chip, Button, IconButton, Menu, Popover, Badge |
| CommentThread | experimental | A discussion from Comment: nested replies on a guide line, pinned first, resolved threads folded, long reply lists folded, oldest / newest / top sort, a rolling count and a composer with @mention chips; optimistic sends, reactions, pins and resolves with rollback; new comments slide in and flash. | Comment, Avatar, CountRoll, Button, Chip, Badge, Textarea, Segmented, Empty |
| CountRoll | experimental | Odometer number: only the changed digits roll (up when it grows, down when it shrinks), compact in the active locale. | — |
| FollowButton | experimental | Follow → Following / Requested with a morph: the pill's width springs, fill turns into outline, + turns into a tick, a four-color burst on follow; red hover before unfollow. | Button |
| LikeButton | experimental | Heart toggle: spring pop, ring and a four-color HADİ particle burst on the motion engine; rolling count; heartBurst() for any element. | CountRoll, Button |
| LiveCursors | experimental | Other people's cursors over any container: an arrow or a text caret in each person's colour with a name tag, selections, click ripples and cursor chat; positions from any channel glide on one spring (transform only), idle cursors fade; trackCursor() sends yours. | — |
| MediaGrid | experimental | Post photos: 1 at its own shape, 2 side by side, 3 big + stacked, 4 as 2×2, more with +N; Skeleton until loaded; tap opens, double tap likes. | Skeleton, CornerMark, Picture |
| NotificationCenter | experimental | In-app notification center: a bell that swings with a rolling unread badge opens a popover (a bottom sheet on phones) or sits inline; filter tabs, day groups, threads stacked under their newest item, unread tint and dot, hover tools and swipe (read, archive, mute, snooze), inline actions, infinite loading, an empty state and a preferences pane per kind and channel with quiet hours; optimistic with rollback; NotificationManager source. | IconButton, Button, Badge, CountRoll, Avatar, AvatarGroup, Popover, Drawer, Tabs, Skeleton, Empty, Toggle, TimeInput |
| PollCard | experimental | A poll in a Card: choices before the vote (one tap, or pick several then Vote), result bars that grow to their share with rolling percents after it, your choice and the leader marked, voter avatars, change vote, an end time or closed state, quiz mode with the right answer; optimistic votes with rollback, live votes glide. | Card, Progress, CountRoll, Avatar, AvatarGroup, Button, Badge |
| PresenceStack | experimental | Who is here: overlapping avatars in each person's colour with an online / idle / away ring and dot, a typing bubble and a viewing / editing tag; +N opens everyone grouped by state with Follow; joins pop in, leaves shrink out, state rings cross-fade; from props or a PresenceManager. | Avatar, StatusDot, TypingIndicator, Popover, Button |
| ReactionPicker | experimental | Emoji row (reactions) or grid (emoji panel): pop-in with staggered emoji, picked one on a soft circle, arrow keys (RTL mirrored), optional +. | IconButton |
| ReplyQuote | experimental | The quoted message of a reply: name + a cut of the text behind a coloured bar; a quote inside a bubble or the "replying to" preview above a message field with a cancel button. | ClampText, IconButton |
| StoryProgress | experimental | Segmented story bars (a line Progress): done, current filling over its duration on the motion engine (pause holds it), onDone when full; RTL fills from the right. | Progress |
| StoryRing | experimental | Avatar in a story ring: new (four HADİ colors), seen, close friends, none; + badge, turning ring while loading, label for story trays. | Avatar, CornerMark |
| TypingIndicator | experimental | Three dots lifting in turn (motion engine) and an optional "… is typing" line; a polite status for screen readers. | StatusDot |
| VerifiedMark | experimental | The verified-account badge beside a name: an image with an accessible name; own icon, text, colour and size. | — |

### Composite — `march/composite`

| Component | Status | What | Composed of |
|---|---|---|---|
| AppUI | experimental | march-app-ui, the core of March IDE: a top bar (title, your tools, the Layout menu with presets, saved layouts and the panel list) over a DockLayout; plugins add file types (the code editor opens code files), panels, commands and services. | DockLayout, Menu, SourceEditor, ThemeMenu, Joined, Debugger, IconButton, Button, PasswordInput, Textarea, Select, Alert, StatusDot, CodeView, TextInput, Popover, DevicePicker, DevicePreview, NetworkThrottle, Segmented, ActionApproval |
| BottomNav | experimental | Mobile tab bar: sliding colored bubble, count / dot badges, raised Create button with a turning four-color HADİ ring. | Badge, OverflowText, ListRow, Drawer |
| ChatComposer | experimental | Message field: attach Menu (+ turns 45°), growing Textarea, emoji panel (ReactionPicker grid), mic ↔ send morph, recording with timer and live waveform, reply preview. | Menu, Textarea, ReactionPicker, IconButton, StatusDot, ReplyQuote, Waveform |
| ChatThread | experimental | Conversation: ChatBubble runs per sender, day separators, TypingIndicator, ReactionPicker under a message, send / arrive motion, stick to bottom with a "N new" jump. | ChatBubble, TypingIndicator, ReactionPicker, Avatar, Button, Picture |
| ColorPicker | experimental | Advanced color picker: saturation / brightness area, hue and alpha sliders, eyedropper, HADİ / theme / recent palettes, hex · rgb · hsl input, WCAG contrast. | IconButton, Segmented, Badge, SectionLabel, Slider, Swatch, TextInput |
| CommandPalette | stable | Ctrl/⌘+K search over commands, pages and actions with typo-tolerant ranking and an optional intent hook; the dialog loads on first open. | Dialog, SearchBox, ListRow, SectionLabel, Empty, Kbd, OverflowText |
| ConsentBanner | stable | Consent UI of the consent manager: bottom banner, preferences panel (Dialog, bottom sheet on mobile) and ConsentGate placeholders for third-party content. | Button, Card, Dialog, Toggle, Stack, Empty |
| Debugger | experimental | Debugger panel over a recording of instrumented code: Continue, Step over / into / out, Step back and a timeline (time travel); breakpoints with conditions and logpoints, debugger; statements, pause on exceptions; watches, scopes (local / closure / module) and the call stack at every stop. | IconButton, Slider, Disclosure, JsonView, TextInput, Checkbox, Toggle, Badge, StatusDot, Splitter, CopyButton |
| DockLayout | experimental | IDE workspace (the dock of march-app-ui): tab groups in rows and columns; drag tabs to a side, centre, between tabs or the outer edge; closing collapses a group to a strip and keeps its size; maximize, presets, saved layouts, focus mode, narrow mode. | Tabs, IconButton, Button, ResizeHandle, Menu, OverflowText |
| EditorFrame | experimental | The frame of an editor: border and focus ring around a head bar (toolbar, search, tabs), the editing area and a foot bar (counts, hints); each bar optional, colour and states yours. | PanelHeader |
| Feed | experimental | Social feed: PostCards in a VirtualList inside PullToRefresh; skeleton first page and next page, infinite scroll, "N new posts" pill, end mark. | PullToRefresh, VirtualList, PostCard, Skeleton, Button, Empty, StatusDot |
| FlowCanvas | experimental | Node editor: endless canvas (pan, zoom, snap), ports and bezier edges with flowing dots, selection, copy/paste, undo, minimap, auto layout, groups, context menu, JSON schema. | ContextMenu, IconButton, Toolbar, OverflowText, IconTile, StatusDot, CheckMark, Alert, Field, TextInput, NumberInput, Select, Toggle, FlowControls |
| FlowControls | experimental | Run / pause / step / reset a flow with speed and state; runner (createFlowRunner) drives glow, shake and edge counters; FlowTimeline records the run. | Button, IconButton, Segmented, Chip, Card, TimeRuler, ListRow, Badge, Empty |
| FlowPalette | experimental | Node types of a flow by category with search; drag onto a FlowCanvas (snapped where dropped) or press Enter to add. | SearchBox, OverflowText, ListRow, IconTile, SectionLabel, Empty |
| FontPicker | experimental | Font picker: device fonts and the Google Fonts catalog in one searchable list, each name in its own type, a specimen with your sample text, category / subset / order filters, favourites and recent picks; popover, dialog or inline. | Popover, Dialog, SearchBox, Segmented, Select, VirtualList, ListRow, SectionLabel, IconButton, Button, Textarea, Slider, Toggle, CopyButton, Alert, Empty |
| FormatToolbar | experimental | The formatting bar of a text editor: tools in your order (bold, italic, headings, lists, link, undo…), toggle state, shortcut hints, own names and icons; one Tab stop. | Toolbar, IconButton, Divider |
| GradientEditor | experimental | CSS gradient builder: linear / radial / conic, angle dial, draggable color stops, ColorPicker for the selected stop, HADİ presets, CSS to copy. | ColorPicker, Card, Stack, Segmented, IconButton, Swatch, NumberInput, CopyButton |
| ImageCropper | experimental | Image cropper: centered resizable frame, pan, zoom (wheel, slider, keys), 90° and fine rotation, mirror, aspect ratios; the image always covers the frame; canvas / Blob output. | Card, Segmented, Slider, IconButton |
| Inbox | experimental | A messaging inbox for mail, DMs or support: a virtualized list of threads (sender, subject, snippet or live typing, unread weight and dot, star, pin, label chips, attachment and mention marks), search, views and labels with rolling counts as a sidebar or chips, multi-select with a bulk bar, swipe actions, rows dragged onto a label, and a thread pane (ChatThread + ChatComposer, quick replies, optimistic sends) beside the list or sliding over it; keyboard shortcuts. | ListRow, VirtualList, Avatar, AvatarGroup, TypingIndicator, CountRoll, Chip, IconButton, Menu, Checkbox, SearchBox, StatusDot, Empty, Skeleton, ChatThread, ChatComposer |
| JsonEditor | experimental | JSON as text (parse errors with line / column, Format) or as a tree (TreeEditor, loaded on first use); one schema checks both views. | TreeEditor, Textarea, Button, Tabs |
| KeyframeTimeline | experimental | Keyframe timeline on the motion engine: transport, scrub ruler and playhead, colored lanes with value curves, draggable keyframes, EasingCurveEditor per keyframe. | EasingCurveEditor, Card, TimeRuler, ListRow, StatusDot, IconButton, Segmented, NumberInput |
| MarkdownEditor | experimental | Markdown source with live preview: write / preview / resizable split with synced scrolling / rich view, toolbar, list continuation, HTML paste → Markdown. | EditorFrame, FormatToolbar, Splitter, Tabs, RichTextEditor |
| NavSidebar | stable | Side menu: categories, typo-tolerant search, recent and featured items, icon rail, resizable width, remembered state. | ListRow, SearchBox, PanelHeader, SectionLabel, IconButton, Button, Badge, Chevron, Empty, ResizeHandle, Drawer |
| NetworkThrottle | experimental | Network speed panel as in the developer tools: offline, slow / fast 3G, 4G, Wi-Fi or your own bandwidths and latency, for the page or only a scope of code; a speed gauge and the slowed requests as a live waterfall. | Chip, Slider, SectionLabel, IconButton, Empty |
| PostCard | experimental | Feed post: author header with ⋯ menu, MediaGrid, double-tap like with a large heart burst, LikeButton and rolling counts, caption folded to three lines. | Card, Avatar, Menu, MediaGrid, LikeButton, CountRoll, Button, ClampText, ListRow, VerifiedMark |
| ProfileHeader | experimental | Profile top: cover (photo or four-color art) with a dim, StoryRing avatar, name / verified / handle / bio, stats with rolling counts, FollowButton, Message and ⋯ Menu. | Card, StoryRing, FollowButton, CountRoll, Button, Menu, Picture, StatTile, VerifiedMark |
| PropertyGrid | experimental | Inspector: grouped, searchable property rows edited with the form controls of their type; changes are undo steps (Undo) and unsaved ones are tracked (DirtyState); per-row reset, revert, save. | Disclosure, SearchBox, PanelHeader, UndoRedo, IconButton, Button, Badge, Chip, StatusDot, Tooltip, SectionLabel, Empty, TextInput, NumberInput, Slider, Toggle, Select, Segmented, ColorInput, Textarea |
| RichTextEditor | experimental | Contenteditable rich text with Markdown in / out: toolbar, links, lists, headings, quotes, @mentions, :emoji, clean paste, own undo history. | EditorFrame, FormatToolbar, IconButton, Avatar, Popover, OptionList, Field, TextInput |
| SourceControl | experimental | The git panel of an IDE on march/git: changes with hunk staging, commit / amend, conflict resolver, history graph, branches, tags, stashes, sync and GitHub (repo creation, pull requests). | Button, IconButton, Menu, Textarea, TextInput, PasswordInput, Checkbox, Badge, Empty, Spinner, Tabs |
| SourceEditor | experimental | The full code editor engine as a component: syntax trees, folding, completion, value editors, find and replace, minimap, multi-cursor, Vim / Emacs keys and a language server client; themed by March, loaded as its own chunk when it comes into view. | EditorFrame, Skeleton, StatusDot, Button, Chip, Dropdown, Kbd, CopyButton |
| StoryViewer | experimental | Full-screen stories: StoryProgress bars, tap back / forward (RTL mirrored), hold to pause, swipe for the next person, drag down to close, reply field and LikeButton; video stories run for their own length and pause with the viewer. | Dialog, Avatar, StoryProgress, LikeButton, IconButton, ListRow, Picture, TextInput |
| Terminal | experimental | Extensible command line: typed commands, sub-commands and async handlers (Ctrl+C), ANSI colors, tables, JSON, progress; history, completion, themable colors. | JsonView, Window, Progress, Spinner |
| ThemeEditor | experimental | Theme builder: color tokens for light and dark with a WCAG audit, type, shape and motion, a live scoped preview, code / CSS / JSON out. | ColorPicker, EasingCurveEditor, Tabs, Segmented, Slider, Select, FontPicker, TextInput, Textarea, Toggle, Field, Button, UndoRedo, CopyButton, Badge, PanelHeader, SectionLabel, ListRow, Swatch, Stack, ThemeSwatch, CodeView, Alert, Card, Checkbox, Chip, Progress, Avatar |
| ThemeMenu | stable | One top-bar menu for the whole look: light / dark / system, the color theme with live swatches and the accent color. | Dropdown, ThemeSwatch, OverflowText, SectionLabel |
| TreeEditor | experimental | JSON value as an editable tree: HADİ-colored type badges (click to convert), inline key / value editing, add / duplicate / delete, search, schema checks, own undo history. | Badge, IconButton, Toggle, TextInput, SearchBox, OptionList, UndoRedo, Empty, EditorFrame, Popover |
| UiDesigner | experimental | Drag-and-drop page designer for a .tsx file: palette of every component, the real page as the canvas (devices, zoom), layers, a props inspector; every action is a clean edit of the file, hand edits update the design. | PropertyGrid, SearchBox, Segmented, SectionLabel, OverflowText, Empty, Badge, IconButton, Textarea, Button, Select, TextInput |
| Wizard | stable | One form split into steps: each step validates its own fields before Next, values survive Back, a later step opens once the ones before it pass. | Steps, Progress, Button, Alert |

### Landing — `march/landing`

| Component | Status | What | Composed of |
|---|---|---|---|
| BeforeAfter | experimental | Before / after comparison: two layers and a divider you drag, press, follow with the pointer or move with the keyboard; vertical or horizontal, RTL mirrored. | Badge |
| BranchingStory | experimental | Choose-your-own-path story: passages with choices, a trail that rewinds, endings found counter, 3D page turns, keys 1–9. | Badge, Breadcrumbs, Button, Kbd, ListRow |
| Counter | experimental | Animated number: counts up when visible, glides to new values, or rolls each digit like an odometer; Intl formatted. | CountRoll |
| CtaBand | experimental | Call-to-action panel: title, lead, actions over gradient, mesh, glass, plain or video; pointer light; scales in. | SiteSection, Reveal, VideoBackground, SectionHead |
| Faq | experimental | Questions in an Accordion, centered or split with a sticky heading; optional SearchBox with fuzzy, accent-insensitive ranking. | Accordion, SearchBox, Empty, SectionHead |
| FeatureGrid | experimental | Product features as cards (pointer light), plain, a two-column list or a bento grid of mixed tile sizes; staggered entrance. | Grid, Card, ListRow, IconTile, Reveal |
| Hero | experimental | First screen in seven looks (centered, split, video, mesh, aurora, product, parallax): eyebrow, gradient-highlight title, lead, actions. | Reveal, Overlay, Badge, VideoBackground, Parallax, Picture, SectionHead |
| HonestCompare | experimental | Comparison table that also shows where the product is behind: scored rows, ahead / even / behind summary, a filter for the losing rows and visible notes. | Badge, Button, CheckMark |
| HorizontalScroll | experimental | Pinned section whose panels slide sideways while the page scrolls down; progress line; native snap scroller on touch. | Progress |
| LiveCounter | experimental | A number that grows while you watch: fed by a signal or simulated with a rate per minute on the motion clock (only while visible); odometer digits and a live dot. | Counter, Badge, StatusDot |
| LiveFeed | experimental | Living wall: new activity slides in, the oldest leaves; pulls from next() on the motion clock while visible, pauses on hover, focus or the Pause button. | Avatar, Button, ListRow, StatusDot |
| LogoCloud | experimental | Trusted-by logos as an equal grid or an endless Marquee ticker; one muted tone, full colour on hover. | Marquee, Grid, Picture, Reveal |
| Newsletter | experimental | Email sign-up, inline or stacked: validation, busy button, success check that pops in, error shake and announcement. | TextInput, Button, CheckMark, SectionHead |
| NotForYou | experimental | Anti-landing block: who the product is not for (and who it is for); the visitor can mark the lines that apply and gets an honest verdict. | CheckMark, ListRow |
| Parallax | experimental | Layered depth: every layer (image or node) moves at its own scroll speed and, optionally, with the mouse; transform only. | Overlay |
| Presentation | experimental | Slides: keys, wheel, swipe, step-by-step fragments, slide / fade / zoom, full screen, URL index, speaker window (cross-tab), print. | IconButton, Pagination, Progress, Toolbar |
| Pricing | experimental | Plans with a monthly / yearly switch: prices roll like an odometer, the switch thumb slides, the featured plan glows. | Card, Badge, Segmented, Counter, CheckMark, Reveal |
| ProjectDetail | experimental | One project: title, facts (KeyValue, service Chips), shared-element cover, story, Lightbox gallery, next project. | Button, KeyValue, Chip, openMedia, Reveal, Picture, SectionHead |
| ProjectGrid | experimental | Portfolio covers with filter Chips: FLIP re-layout on filter, open into ProjectDetail (shared element) or the Lightbox. | Card, Chip, openMedia, CornerMark, Picture, Reveal |
| Reveal | experimental | Scroll entrance for any block: fade, rise, slide (RTL mirrored), scale, blur, flip; stagger; scrub follows the scroll. | — |
| Roadmap | experimental | Timeline whose line fills with the scroll: done / now / next statuses, passed dots light up; roadmaps, stories, work history. | Timeline, Badge, Progress, Reveal |
| ScrollProgress | experimental | Reading progress bar for the page or one article: fixed or inline, brand gradient or accent, RTL aware, a progressbar. | Progress |
| ScrollStory | experimental | Scrollytelling: pinned media column, steps scroll past, the active step's media cross-fades and the section takes its colour. | PageDots |
| SectionHead | experimental | The heading group of a page section: eyebrow, title, lead, actions and a note; alignment, title level and scale, optional entrance on scroll. | Button, Reveal |
| SiteFooter | experimental | Website footer: brand and about line, link columns, social links, optional Newsletter, legal row, back-to-top, big wordmark. | Brand, Newsletter, IconButton |
| SiteNav | experimental | Website top bar: sticky, transparent-to-glass or floating pill, shrinks and hides on scroll, sliding link pill, Drawer menu on phones. | Brand, IconButton, openDrawer |
| SiteSection | experimental | Frame of every website block: width, rhythm, tone (plain, muted, inverse, brand) and an eyebrow / title / lead heading that reveals. | SectionHead |
| StatsBand | experimental | Row of big numbers that count up (or roll) when visible, with labels and notes; plain, divided or cards. | Counter, Reveal, StatTile |
| Testimonials | experimental | Customer quotes as a grid, two drifting Marquee rows, a masonry wall with Show more, or a Carousel; Avatar and Rating. | Card, Avatar, Rating, Marquee, Carousel, Button, ListRow, Reveal |
| VideoBackground | experimental | Muted looping video behind content: poster first (and on save-data / reduced motion), plays only while visible, readable tint, pause button. | Overlay, IconButton |

### Location — `march/location`

| Component | Status | What | Composed of |
|---|---|---|---|
| AddressAutocomplete | experimental | Address search on a Combobox with your service as a hook: debounced, stale requests aborted, matched text highlighted, recent picks first. | Combobox, Spinner |
| MapView | experimental | Slippy map on Web Mercator: tiles from your URL template or your own canvas drawing (a calm grid without them), markers as buttons with roving focus, clusters that split and merge, heat, routes that draw themselves, shapes and draw tools; drag with inertia, pinch, wheel and keys; flyTo / fitBounds on the motion engine. | IconButton |
| SeatPicker | experimental | Seat and table picker for halls, concerts, theatres and restaurants: price zones, live availability, max / together / no-gap rules, zoom, pan, pinch, minimap, tooltip, legend and a summary with the total. | IconButton, Toolbar, Chip |
| TrRegionPicker | experimental | Chained, Turkish-aware İl → İlçe → Mahalle picker: 81 provinces with plate codes, all 973 districts loaded on first use, neighbourhoods from a hook. | Combobox, Field |

### Time — `march/time`

| Component | Status | What | Composed of |
|---|---|---|---|
| AvailabilityGrid | experimental | Days × time slots: paint your free times by dragging (keyboard too), see a group's heat map with who is free and the best slots glowing, or book a slot with capacity; Intl dates, time-zone aware. | AvatarGroup, LiveStatus |
| Countdown | experimental | Counts down to a moment in days, hours, minutes and seconds as split-flap cards, rolling digits, rings or text, then shows a replaceable end state. | CountRoll, ProgressRing |
| FreeSlotFinder | experimental | When can everyone meet: attendees' busy times and working hours (in their own time zones) on one timeline, a meeting length switch, ranked common free times as chips and the picked one as a band over every row. | Segmented, AvatarGroup, Avatar, TimeRuler, Chip, LiveStatus |
| MonthPicker | experimental | Pick a month ("YYYY-MM") or, with view="year", a year: a field opens a year header and a 3 × 4 grid of the locale's month names (a decade of years), the year in the header jumps to the years; arrow keys across the year's edge, PageUp / PageDown change the year, min / max, a slide on the motion engine; inline too. | PeriodNav, Button, Popover |
| Pomodoro | experimental | Focus / short break / long break cycle around a large ring that runs down, morphs its colour on a phase change and breathes in breaks: phase chips, start / pause / skip / reset, session dots, auto start, a task field, the day's focus total, Space / S keys and an onAlert hook for your sound. | ProgressRing, Segmented, Button, IconButton, TextInput, StatusDot, LiveStatus |
| RecurrenceEditor | experimental | Repeat rule editor (RRULE): presets, every N days / weeks / months / years, weekday chips, n-th weekday, end after N times or on a date, a sentence in the locale and the next dates; pure parse / format / expand / describe. | RadioGroup, Segmented, CheckboxGroup, NumberInput, DatePicker |
| RelativeTime | experimental | "3 min ago" / "in 2 hours" in a <time datetime> that keeps itself true: one shared clock for every instance (every second under a minute, every minute under an hour…), paused while the tab is hidden; Intl numeric auto / always, long / short / narrow; an absolute date past a threshold, the full date as a title or Tooltip, a rolling number, an injectable now. | CountRoll, Tooltip |
| StageTimer | experimental | A presenter's timer: counts a duration down (or up with laps), turns warning and danger colors at set limits, counts overtime up and pulses; start / pause / reset / +1 min, keys Space / R / L. | Button |
| TimeTracker | experimental | Track time on tasks and projects: start / stop with a live elapsed time, the week as seven growing bars, entries grouped by day with totals, description, start and end edited in place, manual entries, delete with undo; plain JSON entries through bind:entries. | TextInput, TimeInput, ChoicePicker, Button, IconButton, StatusDot, LiveStatus, Empty, Toast |
| TimeZoneConverter | experimental | Time zones on one 24-hour ruler: a cursor across every row (drag or keys), local times, offsets, the difference and +1 day to the home zone, night shading, a working-hours band; add by city search, remove, reorder; summer time from Intl. | Combobox, RowTools, Badge, PeriodNav |
| TimeZonePicker | experimental | Choose an IANA time zone: a Combobox of every Intl zone grouped by region, each row with city, country flag, current UTC offset and local time; search by city, country, abbreviation (CET, PST) or offset ("+3", "GMT+3"); a Detect button for the device's zone and recent picks on top. Zone arithmetic shared with TimeZoneConverter. | Combobox, IconButton |
| WeekPicker | experimental | Pick a whole week ("2026-W24", ISO 8601 with a Monday start): a field showing "Week 24 · 8–14 Jun" opens a Calendar whose rows light up and are picked as weeks, with a week-number column; first day from the locale or a prop, min / max weeks, the current week marked; inline too. | Calendar, Popover |
| WorldClock | experimental | The time in several cities at once: analog dials (AnalogClock), flip cards (FlipClock) or big digits, each with its city, a sun or a moon for day and night, the date and the difference from your own zone (+3 h, tomorrow); a grid or a list; editable adds cities with TimeZonePicker and removes them; one second beat for the digits, cities pop in. | AnalogClock, FlipClock, TimeZonePicker, IconButton |

### Entry — `march/entry`

| Component | Status | What | Composed of |
|---|---|---|---|
| AutosaveIndicator | experimental | The small status of an autosaving document: unsaved changes, saving (spinner), "Saved · 2 minutes ago" (live, injectable clock), error with Retry, offline (queued); driven by a status prop or by the autosave() helper (debounced through managers/rate, retry, flush on page hide); states cross-fade. | Spinner, Button, LiveStatus |
| BulkEditTable | experimental | Spreadsheet-like editor for many records of one schema: paste from Excel / Sheets with typed reading, range selection, fill down and fill handle, add / duplicate / delete rows, schema validation with an error summary, undo / redo, changed-cell marks. | DataGrid, Button, IconButton, LiveStatus |
| CalcInput | experimental | A number field that is also a calculator: typed arithmetic (+ - * / ^ %, parentheses, locale decimals) with a live result; Enter keeps it, Escape drops it. | TextInput |
| Cascader | experimental | Pick a path through a tree (country → city → district) in a Popover of columns: hover, focus or → opens the next column, Enter picks; the value is the key path and the field shows the joined labels; a search over every path with the matched text marked, lazy children through load(node) with a spinner and retry, any level with changeOnSelect, a clear button; new columns slide in. | Popover, OptionList, SearchBox, Button, IconButton, Spinner |
| CharCounter | experimental | The counter of a TextInput or Textarea (a value accessor, or wrapping the field): "120 / 280" or a filling ring, warning near the limit and danger over it, "-12" over; counts graphemes (emoji and Turkish letters once), words or bytes; announced only at thresholds. | ProgressRing, LiveStatus |
| EmojiPicker | experimental | The full emoji keyboard: search in English and Turkish, categories that follow the scroll, skin tones, recently used, arrow-key grid; the Unicode dataset loads lazily, categories draw as they near the view. | SearchBox, IconButton, Spinner, Empty, SectionLabel |
| FieldRepeater | experimental | Repeatable field groups (add another phone, address, guest): bind:value array of records, a render function per row (value, setter, index), add from a template, remove, duplicate, reorder by drag or the move buttons, min / max with hints, rows rise in and glide, focus moves to the new row, an empty state. | RowTools, IconButton, Button, Empty, LiveStatus |
| InlineEdit | experimental | A value shown as text that becomes an editor in place: click, Enter or F2 starts, Enter saves, Escape cancels, blur saves or cancels; TextInput, Textarea or your own editor; onSave promise with busy and error states, validate, placeholder, a pencil hint, no width jump. | TextInput, Textarea, IconButton, Spinner |
| MentionInput | experimental | Textarea with @ / # (any) triggers: suggestions at the caret (static or async), tokens kept in a structured value, highlighted, removed whole. | Textarea, OptionList |
| PaletteBuilder | experimental | Build a colour palette from a base colour: harmonies in OKLCH, lock and shuffle, edit a colour, WCAG contrast matrix, export as CSS, JSON or March theme tokens; changed swatches cross-fade. | Swatch, ChoicePicker, Segmented, Button, IconButton, CopyButton, Badge, Spinner, SectionLabel, ColorInput, ColorPicker |
| ShortcutRecorder | experimental | A field that records a key combination: shown as Kbd keys (⌘⌥⇧ on a Mac, Ctrl+Alt+Shift elsewhere), Escape cancels, Backspace or the clear button clears, plain letters need a modifier, conflicts with registered hotkeys and commands are reported; the value is the managers' normalized combo. | Kbd, IconButton, LiveStatus |
| TagInput | experimental | Free tags in one field: suggestions and async search (Combobox), delimiters and paste split, colour per tag, max, duplicates, validate, drag and keyboard reorder, animated. | Combobox, Chip, TextInput |
| TransferList | experimental | Two lists, available and chosen, side by side: titles with counts, a search and a select-all box per list, checkbox rows, move checked / all buttons, Enter or a double click moves one, drag between the lists and reorder the chosen one (Alt + arrows too), disabled items, max, own row drawing, empty states; moved items glide, and the lists stack on a narrow screen. | OptionList, Checkbox, SearchBox, IconButton, Empty |
| TreeSelect | experimental | Pick from a hierarchy in a field that opens a Popover with a TreeView: one node, or several with tri-state checkboxes (a parent checks its children, mixed when partly checked); the topmost fully checked nodes show as removable Chips with +N; a filter keeps the path to every hit; the tree opens expanded to the chosen nodes; chips pop in. | Popover, TreeView, SearchBox, Checkbox, Chip, Badge, Button, IconButton |

### Touch — `march/touch`

| Component | Status | What | Composed of |
|---|---|---|---|
| GestureHint | experimental | An animated finger (own drawing) showing a gesture on a target: tap, double tap, long press, swipe, drag, pinch, scroll; ripple, trail, caption, closes on first interaction, "don't show again". | Button |
| OneHanded | experimental | One-handed mode for phone layouts: the app slides down into the thumb's reach (edge swipe, double tap, button, bind:active), optional thumb-side narrowing and a thumb-zone heat guide. | IconButton |
| SwipeActions | experimental | A row that slides aside to show leading / trailing actions (RTL mirrored): full swipe runs the outermost with a stretch and a haptic, snap on the motion engine, one open per group, the same actions in a keyboard menu. | Button, Menu |

### Workspace — `march/workspace`

| Component | Status | What | Composed of |
|---|---|---|---|
| BentoGrid | experimental | A grid of tiles of different sizes (1×1, 2×1, 2×2 … any span) packed densely, as many columns as fit; tiles with media, icon, title and body rise in one after another and lift or tilt under the pointer; edit mode reorders them by drag or keyboard and resizes them by the corner handle or Shift + arrows. | Card, IconButton |
| BulkActionBar | experimental | The bar of a selection: how many are selected (rolling count, announced), select all N, clear (Escape too) and the actions, which collapse into a More menu when they do not fit; slides in with the first selection, floating or inline. | OverflowToolbar, Button, IconButton, CountRoll |
| DependencyTree | experimental | What a package or task depends on as an indented tree with guide lines: name, version, note and status per row, repeats marked deduped (a jump to the first), cycles flagged, a summary of counts, a filter that keeps the path to hits, the chosen row's path from the root, expand / collapse all. | TreeView, SearchBox, StatusDot, Badge, Button, Breadcrumbs |
| ExportDialog | experimental | The export window of a table: CSV, TSV, JSON or Excel .xlsx; which columns in which order (drag or keyboard), all / filtered / selected rows, file name, header row, separator and decimal mark, and a live preview of the file's first rows. | Dialog, ChoicePicker, Checkbox, TextInput, Toggle, Button, CodeView |
| FamilyTree | experimental | Generations top-down in a zoomable view: a person and their partners side by side, children below the couple, photo or initials with the years; choosing someone lights up their ancestors and descendants, branches fold with gliding cards, a person can be brought into view. | ZoomPan, Avatar, Badge |
| FilterChipBar | experimental | A row of filter chips with icons and counts: one or many on (bind:value), clear all, removable applied filters that can move to the front, scroll with faded edges and buttons, wrap or a "+N" menu; chips pop in and glide (FLIP), one Tab stop with arrow keys. | Chip, Button, IconButton, Menu |
| GroupedList | experimental | A long list in groups with sticky headers: grouped by a key (first letter by default) or given groups, headers fold their group with a count, an A–Z IndexRail that jumps and follows the scroll, ListRow rows or your own, single or multiple selection, drag to reorder within and between groups. | ListRow, Badge, Empty, IndexRail |
| ImportWizard | experimental | Import rows from CSV, TSV, Excel .xlsx or pasted cells into records of a schema in four steps: upload (separator and header row found), match columns (auto-matched by name, required fields checked), review and fix the bad cells in place, import with progress and a summary of what was skipped. | Steps, FileUpload, Textarea, Toggle, Select, BulkEditTable, Alert, Progress, Button |
| IndexRail | experimental | The A–Z rail beside a long list on a phone: press or slide a finger to jump, a bubble shows the letter, a haptic tick per letter; the locale's alphabet (Turkish under tr), letters without entries dimmed and skipped, folds into dots when short; one slider for the keyboard and screen readers. | — |
| MindMap | experimental | A central topic with coloured branches on both sides and curved connectors in a zoomable view; edits like an outliner (Enter sibling, Tab child, F2 rename, Delete, Space fold, Ctrl+Z), arrows move by direction, every change glides; bind:value, readonly. | ZoomPan, Badge, TextInput |
| OrgChart | experimental | A people tree (photo, name, title, team, report count) top-down or left to right in a zoomable view: subtrees collapse and expand with gliding nodes, search brings people into view, the selected person's chain of managers lights up, drag a photo (or Ctrl+X, Enter) to change someone's manager. | ZoomPan, Avatar, Badge, Button, SearchBox |
| SearchResults | experimental | A search page's results: field, type tabs with counts, saved searches, count line, "Did you mean" (given or from a vocabulary), the query's words marked in titles and snippets (accents and Turkish i folded), loading skeleton, empty state with tips, groups and load more; arrow keys walk the results. | SearchBox, ListRow, Chip, Button, Skeleton, Empty, FilterChipBar |
| SpeedDial | experimental | A floating action button that fans out its actions with labels — up, down, start, end or on an arc — one after another on the motion engine, the + turning into ×; optional scrim, hover open, corner placement; a menu button with arrow keys, Escape and outside press to close. | IconButton |

### Text — `march/text`

| Component | Status | What | Composed of |
|---|---|---|---|
| CodeWalkthrough | experimental | A step-by-step code tour: the code stays in view while the notes scroll; each note's lines light up and the rest dims, the code scrolls to them; prev / next, bind:step, split or stacked layout. | CodeView, IconButton |
| ConsentEmbed | experimental | Any third-party frame (map, post, form, deck, sandbox) that loads nothing from the other site until a click: a placeholder card with the provider and a notice, optional remembered choice in the consent manager, sandboxed frame, link when the page's CSP refuses it. | Button, Checkbox, Spinner, Picture |
| Footnote | experimental | A numbered note on a word: a sidenote beside the paragraph on wide screens (opens in place on narrow ones), a floating panel, or an inline note; counts itself in reading order, lights up its note on hover. | Popover |
| GlossaryTerm | experimental | A word with its meaning in a tip on hover and keyboard focus; definitions given inline or from one app-wide glossary (setGlossary, aliases), optionally a link to the glossary page. | Tooltip |
| HandMark | experimental | A hand-drawn mark that draws itself on text when it comes into view: underline, wavy underline, circle, box, marker highlight, strike-through, cross-out or brackets; wrapped lines get their own strokes. | — |
| KineticText | experimental | Text that moves in: typed, scrambled, word by word, letter by letter, line by line or with any march/motion/text animation; plays in view, at mount, on hover or on demand, loops; readable all along. | — |
| LinkPreview | experimental | A link unfurled into a card (site, title, description, image): data given or from your unfurl hook, nothing fetched by default; skeleton while loading, http(s) only, card / row / compact, optional remove button. | Picture, Skeleton, IconButton |
| Spoiler | experimental | Text or a block hidden until the reader asks: blurred, a solid bar or grainy noise; click, Enter or Space reveals it with a short unblur, out of reach for screen readers until then; bind:revealed, hide again. | — |
| TerminalDemo | experimental | A terminal that types its own commands and prints their output (ANSI colours, [ok] tags): starts in view, loops, pause / replay, copies the commands; engine timing, the whole session as text for screen readers. | IconButton, CopyButton |
| TextOnPath | experimental | Text set along a curve (arc, wave, circle, line or your own SVG path): slides into place, flows along the path like a ticker or spins around a circle badge; real SVG text with one accessible name. | — |
| TranslatedText | experimental | Text in the reader's language with a Show original switch: the translation given or from your hook (nothing sent anywhere by default), loading skeleton, failure with retry, each version with its own lang and direction, crossfade. | Button, Skeleton |

### Confirm — `march/confirm`

| Component | Status | What | Composed of |
|---|---|---|---|
| HoldButton | experimental | Press and hold to confirm: a fill sweeps across the button (or a ring fills around an icon button) while held and springs back when let go early, the label says "Keep holding…", then a haptic, a check and onConfirm (busy, error from its promise); Space / Enter hold from the keyboard; the progress shows under reduced motion too. | Button, IconButton, CheckMark, Spinner |
| Popconfirm | experimental | A small confirm popover beside the button it guards: a question, an optional line, Cancel / Confirm (Delete in the danger tone, Cancel focused first), async onConfirm that stays open and busy, then closes or shows the error; Escape and an outside press cancel, focus moves in and back, any placement. | Popover, Button |
| SlideToConfirm | experimental | Drag a thumb along a track to confirm: the label fades as it slides, it springs back below the threshold, then a haptic, a check and onConfirm (busy, error from its promise); RTL mirrored, a slider for the keyboard (arrows, Home / End, Enter at the end) and a one-step button for screen readers; reset. | Button, CheckMark, Spinner |

### Settings — `march/settings`

| Component | Status | What | Composed of |
|---|---|---|---|
| FieldReset | experimental | The small reset-to-default button beside one field: shown only while the value differs from its default, its tip names the default ("Reset to: Light"), a press puts it back with a short spin of the icon and can offer Undo in a toast. | IconButton, Toast |
| SettingsPage | experimental | A searchable settings screen from data: sections in a side nav (tabs or a select when narrow) that follows the scroll, rows with a built-in control (toggle, choice, text, number, select) or your own, search across sections with the words marked, deep links that scroll to a setting and flash it, per-row reset to default and changed marks; bind:value holds all settings. | SearchBox, Tabs, Select, Toggle, Segmented, TextInput, NumberInput, FieldReset, StatusDot, Empty, Button |
| SettingsTransfer | experimental | Settings import / export: Export downloads pretty JSON; Import reads a file (drop or choose) or pasted text, checks it (JSON, unknown keys, wrong types) and shows each differing key (added / changed / removed, old → new) with a checkbox; Apply selected goes to your hook. diffSettings(a, b) is a pure helper on march/diff. | FileUpload, Textarea, Checkbox, Badge, Button, Alert, Empty |
| UnsavedChangesBar | experimental | The sticky "You have 3 unsaved changes" bar with Discard and Save (async: busy, error, saved): slides up with the first change, registers with the dirty-state manager while dirty (tab close and router leave warnings), shakes when a leave is refused, Ctrl / ⌘ + S saves. | Button |

### Account — `march/account`

| Component | Status | What | Composed of |
|---|---|---|---|
| AccountSwitcher | experimental | The account and workspace switcher: a trigger (Avatar, name, workspace; Avatar only on a rail) opens every signed-in account with its workspaces (plan, unread count, current one checked), search when there are many, arrows and type-ahead; switching, adding, creating and signing out are hooks with a busy state. | Popover, Button, IconButton, Avatar, Badge, ListRow, SearchBox, Spinner, Alert, Empty, CheckMark |
| AgeGate | experimental | An age check before content: date of birth in three locale-ordered fields, a DatePicker or a yes / no question; minAge, the age computed with an injected clock (leap-day safe), the pass remembered through the storage manager, a blocked state with an exit hook; the date of birth is never stored unless asked. | Button, TextInput, Field, DatePicker, LiveStatus |
| DataExportRequest | experimental | Download my data (KVKK / GDPR): pick the categories (with sizes, all by default) and the format (JSON, CSV, HTML archive), request, then follow it: requested, preparing (progress or the usual time), ready (download until a date, with a countdown), expired or failed (request again); earlier requests and a legal note. UI only: every action is a hook. | Button, Checkbox, ChoicePicker, Progress, Alert, LiveStatus, Badge, Countdown |
| DeleteAccount | experimental | The danger zone of an account page: what will be deleted, what stays by law, an optional reason and feedback, "download your data first", type-to-confirm (the e-mail or a word) and a danger button with a confirm dialog; then the grace period ("deleted on 4 Jan", days left) with Cancel deletion. UI only: every action is a hook. | Button, TextInput, Textarea, Field, ChoicePicker, Progress, Alert, LiveStatus, Dialog |
| ForgotPasswordForm | experimental | Forgot password in two steps (UI only, every action a hook): the e-mail, then "check your inbox" with the address, resend with a cooldown countdown (injectable clock), another address and the way back to sign in; busy while the hook runs, its error in an Alert. | Card, Alert, Button, EmailInput |
| InviteMembers | experimental | Invite teammates: e-mail tokens typed or pasted (invalid ones marked), a role with its description, an optional message, seats left (over the limit disables Send and says why), Send with a result per address, pending invitations with Resend / Revoke and how long ago, and an invite link to copy with its expiry; every action a hook. | TagInput, ChoicePicker, Textarea, TextInput, Button, CopyButton, Badge, Avatar, ListRow, PanelHeader, Progress, Empty |
| MagicLinkWait | experimental | The "we sent a link to …" waiting screen of a password-less sign-in (UI only, every action a hook): a drawn envelope that floats on the motion engine, open-your-mail-app buttons from data, resend with a cooldown (injectable clock), use a password instead, an optional check() hook polled every few seconds that turns into a success state. | Card, Alert, Button, CheckMark, Spinner |
| ProfileCompletion | experimental | Profile completion meter: the percent as a ring or a bar that glides on change, the missing steps with their weights and an action each (hooks with a busy state), done ones ticked, the next best step highlighted; at 100% the list folds away under a short, quiet celebration and onComplete is called once. | ProgressRing, Progress, CheckMark, Button, Badge |
| SignInForm | experimental | The sign-in screen (UI only, every action a hook): e-mail and password with the right autocomplete, remember me, forgot password, a Caps Lock warning, provider buttons from data, an e-mail link instead, the sign-up link; busy while the hook runs, its error in an Alert with the field focused. | Card, Alert, Divider, Button, EmailInput, PasswordInput, Checkbox |
| SignUpForm | experimental | The create-an-account screen (UI only, every action a hook): name, e-mail, a new password with a strength meter and a rules checklist that ticks while typing (own rules too), optional confirm, the terms consent with its links, provider buttons; busy while the hook runs, its error in an Alert. | Card, Alert, Divider, Button, TextInput, EmailInput, PasswordInput, Checkbox, Progress, CheckMark |
| TermsAccept | experimental | Scroll-to-accept terms: the text in a focusable scroll box (children or sections), a reading line, a "Scroll to the end" button, Accept (or a checkbox) unlocked once the end was seen (IntersectionObserver sentinel and scroll position, so keyboard scrolling counts), version and date, print / download hooks; accepting is announced and calls onAccept(version). | Button, IconButton, Checkbox, Progress, Alert, LiveStatus |
| VerifyEmail | experimental | Verify an e-mail with a one-time code (UI only, every action a hook): CodeInput boxes that paste and submit themselves when full, a wrong code shakes and clears them, resend with a cooldown (injectable clock), change e-mail, a CheckMark on success and then onVerified. | Card, Alert, Button, CodeInput, CheckMark |

### Guide — `march/guide`

| Component | Status | What | Composed of |
|---|---|---|---|
| FeatureBeacon | experimental | A pulsing dot on a corner of something new (it wraps the child or hangs on a selector / element) that opens a Popover tip: media, a New badge, title, text, Got it and an optional Learn more hook; the dot goes once seen, remembered per id by the storage manager or yours with seen / onSeen; the pulse loops on the motion engine and stays still under reduced motion. | Popover, IconButton, Button, Badge, StatusDot, Portal |
| IdleWarning | experimental | The idle-timeout warning: after `timeout` of inactivity (IdleManager) a Dialog asks "Are you still there?" with a ProgressRing counting the last minute down; Stay signed in and Sign out now are hooks (promises, busy), onTimeout runs when the count ends; activity inside the dialog never closes it silently; announced once, then every 15 s. | Dialog, Button, ProgressRing, LiveStatus |
| OnboardingChecklist | experimental | The "Get started" card: a progress ring with "3 of 5", steps with a description, an action hook (busy, error) and an optional Skip, checks drawn as steps finish, the first open step opened for you; folds into a floating pill with the progress, dismiss, and at 100% a quiet burst and a final message; bind:done. | ProgressRing, ListRow, CheckMark, Button, IconButton |
| RateLimitNotice | experimental | "Too many attempts. Try again in 0:42": counts down from retryAfter (seconds or a Date) or a rate quota on an injected clock, with a ring or a bar that runs down; the guarded action inside is disabled and described by it until then; clears itself with onReady and a polite announcement; inline or banner, tones. | Alert, Progress, ProgressRing, LiveStatus |
| SessionExpired | experimental | The "your session has expired" screen: a small drawn illustration that moves on the motion engine, the reason (expired, signed in elsewhere, revoked), who was signed in, a note that unsaved work is kept and a Sign in again hook (promise, busy, error); full page, overlay Dialog or inline card; can appear by itself when the session manager says the session expired. | Empty, Button, Alert, Card, Dialog |
| ShortcutSheet | experimental | The keyboard shortcut cheat sheet: "?" (or Ctrl+/, configurable, never while typing) opens a Dialog listing the shortcuts in groups from the HotkeyManager, the command registry or your own list, each with Kbd caps in the platform's notation (⌘ on a Mac); a search filters by action or key, the groups flow into the columns that fit; an inline look without a dialog. | Dialog, Kbd, SearchBox, Empty |

### Files — `march/files`

| Component | Status | What | Composed of |
|---|---|---|---|
| DropZone | experimental | One place that takes whatever people bring: files dropped or picked with Browse, files and screenshots pasted with Ctrl / ⌘ + V, text and links dropped or pasted (their own hooks); `page` turns the whole window into the target with a veil while files are dragged over it; wrong types and too-big files are refused with a reason, what was taken is said in words with a pop, a refusal shakes. | Button, Portal |
| FileExplorer | experimental | Folders and files as tiles or rows: a breadcrumb path back up, folders first and sorted in the page's language, click / Ctrl / Shift selection, arrow keys over the measured grid, Enter opens, F2 or a slow second click renames in place, drag (one or a selection) onto a folder or a crumb to move, files dropped from the system land in the open folder; items pop in and glide on the motion engine. The data stays the app's: every change is a hook. | Breadcrumbs, Segmented, InlineEdit, Picture, Empty |
| FilePreview | experimental | A look inside any file: pictures, video and sound (Media), text and code with colours and line numbers (CodeView), JSON as a tree (JsonView), CSV / TSV as a table of the first rows, a .zip as its contents (ZipViewer, a lazy part), a font as type samples, a PDF as a card that opens it, anything else as its first bytes in hex; a head with the name, size, type and Download; your own previewers come first. | Media, CodeView, JsonView, Button, Spinner, Empty |
| PrintPreview | experimental | Your content on paper before it is printed: A4, A5, Letter or Legal sheets at their real size, portrait or landscape, four margin presets, cut into pages with your header and footer (page numbers) in the margins, zoomed to fit; Print prints exactly these sheets through an @page rule from a constructed stylesheet (no inline style, CSP safe); sheets slide in on the motion engine. | Segmented, Button |
| ShareSheet | experimental | Share done well everywhere: the system share sheet first where it exists (files too), and where it does not or fails, a bottom sheet of our own with a preview card, the link with Copy, e-mail, text message, a QR code to scan with another device and your own targets; share() is the same without the sheet. No third-party scripts or brand buttons: targets are links you choose. | Drawer, CopyButton, QrCode, Button |
| ZipViewer | experimental | What is inside a .zip without unpacking it: the central directory read in the browser, folders as a FileExplorer list (name, size, date, a path back up), a summary of files, unpacked size and how much the archive saves; opening a file inflates only that entry (DecompressionStream) into a FilePreview with its own download. | FileExplorer, FilePreview, Button, Spinner, Empty |

### Device — `march/device`

| Component | Status | What | Composed of |
|---|---|---|---|
| DeviceCompass | experimental | The Compass dial driven by where the device points: the motion sensors' compass heading (a readable fallback where the page or browser does not allow them), or a stand-in you turn by dragging around the dial or with the arrow keys; with a bearing it guides you ("Turn 40° right", then "On course" with a short buzz). | Compass, Button |
| DeviceStatus | experimental | The battery and the connection at a glance, like a phone's status bar: signal bars with the connection's name (Wi-Fi, wired, 4G … offline with a slash) and a data-saver mark beside a BatteryGauge that springs to the level and shows charging; values from the device manager or your props, "unknown" where the browser does not tell; a detail view lists speed and latency. | BatteryGauge |
| FullscreenButton | experimental | One button for full screen and back, for any element (a player, a map, a deck, a board) or the whole page: it follows the real state (Escape, F11, the system's controls), uses the prefixed API where only that exists and a video's own full screen on iPhone, and is disabled or hidden where full screen is not available. | IconButton |
| InstallPrompt | experimental | "Install this app" at the right moment: the browser's install event is caught and held back, and a card, a band or a single button offers it with the app's icon, name, a line and its benefits; Install opens the browser's dialog; Safari on iPhone and iPad gets the two steps (Share, Add to Home Screen) instead; nothing once installed; "Not now" is remembered for some days; it rises in on the motion engine. | Button, IconButton, Picture |
| PipButton | experimental | Picture in picture for a video: it keeps playing in a small floating window while people use other tabs or apps; the button follows the real state (the window's own close, another video taking over), uses Safari's presentation mode where only that exists, and is disabled or hidden where the browser, the page or the video does not allow it. | IconButton |
| SpiritLevel | experimental | A bubble level: a round bullseye for a phone lying flat or a tube for one on its edge; the glassy bubble runs to the high side and glides there, snaps to the centre within the tolerance, takes the accent, glows once and buzzes; angles from the device's motion sensors (a readable fallback where the page or browser does not allow them), from a stand-in you tilt with the pointer or the arrow keys, or from your own values. | Button |
| WakeLockToggle | experimental | "Keep the screen on" for a recipe, a map, a talk or a timer: a switch (Toggle) or a pressed icon button that holds a screen wake lock, asks again when the tab comes back (the browser drops it while hidden), says when the browser cannot or will not, and lets go when it is turned off or leaves the page. | Toggle, IconButton |

### Animation — `march/animation`

| Component | Status | What | Composed of |
|---|---|---|---|
| CursorTrail | experimental | A playful trail that follows the pointer over an area or the whole page: dots in the HADİ colours, a ribbon line or emoji; the head chases the pointer and each piece the one before it on one motion-clock loop (transforms only) that sleeps when settled; never for touch, off under reduced motion; decoration that never takes the pointer. | Portal |
| EmojiBurst | experimental | Emoji or stickers bursting out of something (a like, a sent message, a level up): it wraps its child and bursts when it is pressed or each time a value changes, or emojiBurst(el) from code; each piece flies its own arc with spread, distance, gravity and spin in the fx layer and cleans up; a light buzz; skipped under reduced motion. | — |
| MorphIcon | experimental | An icon that turns into another instead of swapping: menu ↔ close, play ↔ pause, plus ↔ check, minus, arrows, chevrons, stop, or your own shapes with the same commands; the outline tweens point by point on the motion engine (spring, interruptible), at once under reduced motion; put it in an IconButton or a Button, or give it a label alone. | — |
| PathDraw | experimental | Line art that draws itself: a signature, a route, a logo, a hand-drawn underline; strokes draw in one after another on the motion engine (drawPath: normalized length, no measuring), a fill fades in after them; it draws once in view, on mount, on hover or on a signal, or loops (draw, hold, erase); paths given as data or your own <svg>; drawn at once under reduced motion. | — |
| ShapeMorph | experimental | A picture, an avatar or a colour field whose outline flows from one shape into the next (circle, square, triangle, diamond, hexagon, star, blob, flower): the clip-path morphs on the motion engine and an interrupted morph goes on from the outline on screen; it cycles through a list while on screen, follows a shape you set, or takes a shape on hover. | — |
| SpriteAnimation | experimental | Frame-by-frame animation from a sprite sheet (frames in a grid): the sheet moves under a frame-sized window with a transform on the motion clock (global speed and Stop all apply); loop, ping-pong or once, at any frame rate; plays while on screen, on hover, always or when you say; bind:frame scrubs it; pixel-art scaling stays crisp. | — |
| ThemeSwitch | experimental | The light / dark switch with the circular reveal: the new look grows as a circle from the switch itself (themeWave; or drip, spray, sweep, splat); as a switch a day sky turns to a starry night and the sun becomes a moon, as an icon button the rays draw away and a shadow makes a crescent; it sets the page theme or one of your own. | Toggle, IconButton |
| VectorPlayer | experimental | Plays vector animations in March's own JSON format (march.vector/v1): layers of paths and shapes with keyframed position, scale, rotation, opacity, stroke drawing and path morphing, theme colours; the SVG is built once and each frame of the motion clock writes only what changed; plays while on screen, loops, named markers (play "intro", loop "idle"), speed, bind:time / bind:playing, optional play / pause and scrub bar; reduced motion shows the poster frame. | IconButton, MorphIcon, Slider |

### Calculators — `march/calc`

| Component | Status | What | Composed of |
|---|---|---|---|
| BillSplitter | experimental | Split a shared bill (UI only: it divides a number): the bill, a tip, people with avatars and names, equally or by shares; parts that always add up to the cent and glide to their new values, an optional round-up with the extra shown. | MoneyInput, Segmented, Avatar, TextInput, NumberInput, IconButton, Button, Toggle |
| BudgetPlanner | experimental | Monthly budget (UI only: it adds up what people type): income and rows of spending edited in place, a donut of shares with what is left as its own slice, a spent bar that warns near the end and turns red past it, figures that glide to their new values. | MoneyInput, TextInput, IconButton, Button, PieChart, Progress, StatTile |
| FunctionPlot | experimental | Graphing calculator: formulas of x (sin(x), x^2 − 2, a·cos(b x)) drawn together on one LineChart, each in its own colour; a wrong formula says where while the others keep drawing; letters other than x become parameter sliders that can play, and the curves morph as they move; zoom buttons and drag to zoom, bind:domain. | LineChart, TextInput, Slider, IconButton, Button |
| LoanCalculator | experimental | Loan cost sketch (UI only, no money moves, no advice): amount, yearly rate, term slider and equal-payment or equal-principal method give the monthly payment, the total repaid and the interest, figures that glide to new values, and a stacked bar chart of principal and interest per year. | MoneyInput, PercentInput, Slider, Segmented, StatTile, BarChart |
| PeriodicTable | experimental | The periodic table: 118 elements on their grid with the f-block rows, coloured by category, block or state; category chips and a search dim the rest, highlight marks a lesson's elements; a chosen cell opens its card (symbol, name, facts); arrow keys move by position; the cells wave in. | SearchBox, Chip, KeyValue, IconButton |
| UnitConverter | experimental | Unit converter: an amount and its unit, the result in another unit (UnitPicker on both sides, exact factors, temperatures by formula), the dimension as chips, a swap button that turns, a result that glides to its new value, and the amount in every unit of the dimension below. | NumberInput, UnitPicker, IconButton, ChoicePicker, ListRow |

### Everyday — `march/life`

| Component | Status | What | Composed of |
|---|---|---|---|
| BoardingPass | experimental | A ticket for the gate: a coloured band with the carrier, number and status (boarding pulses), the big codes joined by a dashed arc the plane, train or bus flies along to its progress, the facts (gate, boarding, seat, zone), a perforated stub with a QR code; it flips to its back for details; add-to-wallet is a hook. | QrCode, Badge, Button, IconButton, KeyValue |
| CvBuilder | experimental | Write a CV and see it as paper: an editor (you, summary, experience and education entries, skills and languages as tags) beside the CV in a classic, modern or compact template and an accent colour, on A4 or Letter sheets in PrintPreview for print and PDF; one side at a time on a narrow screen. | PrintPreview, TextInput, Textarea, TagInput, Button, IconButton, Segmented, Swatch, Disclosure |
| Itinerary | experimental | A trip day by day: each day a Disclosure with its date and stop count, the stops on a Timeline with kind icons (flight, train, stay, food, sight), place buttons for a map, notes and the way to the next stop; with now, past stops go quiet, the current one pulses and today opens; stops wave in. | Disclosure, Timeline, Button, Badge |
| NutritionLabel | experimental | What a portion holds, in three looks: the boxed facts panel with the share of the daily reference, front-of-pack traffic lights (low / medium / high in words and colour) or Progress bars that fill; per serving or per 100 g; EU reference intakes or US daily values. | Progress, Segmented |
| RecipeCard | experimental | A recipe to cook from: photo, time and tags; a serving scaler that rescales every amount as kitchen fractions (1½, ¾), units as written, metric or imperial; ingredients to tick off; steps with the current one lit and a Countdown ring timer each; a keep-the-screen-on button (WakeLockToggle). | Picture, IconButton, Button, Segmented, Checkbox, Badge, Countdown, WakeLockToggle |

### Smart home — `march/home`

| Component | Status | What | Composed of |
|---|---|---|---|
| Dimmer | experimental | A light's control as a tall pill: the fill rises with the brightness (drag up or down, arrow keys), a press turns it on and off and remembers the level, the pill glows in the light's warmth (an optional warm-to-cool Slider); onCommit when a change is finished. | Slider |
| SceneTiles | experimental | One-press scenes as tiles: each a toggle with its icon (IconTile) in its colour, a name and a line; pressing runs onActivate (Spinner while busy, a shake on failure) and the tile fills with its colour from the press point; one scene at a time or several; arrow keys move between tiles. | IconTile, Spinner |
| SmartLock | experimental | A door lock: locked, a big padlock and a hold-to-unlock button (HoldButton) so a pocket press does not open it; unlocked, the shackle springs open, Lock closes it and auto-lock counts down; lock and unlock are promise hooks with busy and jammed states; battery and the last event below. | HoldButton, Button, Badge |
| ThermostatDial | experimental | A thermostat on the Gauge dial: the needle is the target (drag around, arrow keys, − / +), a short needle the room now, the arc between them orange while heating and blue while cooling; the target big in the middle, a status line and a heat / cool / auto / off switch. | Gauge, IconButton, Segmented |

### Sports — `march/sports`

| Component | Status | What | Composed of |
|---|---|---|---|
| LeagueTable | experimental | League standings from results: points (3 / 1 / 0 or your own), goal difference, the last five as W D L marks, rank-change arrows, coloured zones with a legend, a marked team; rows glide to their new places when results change; detail columns fold away on a narrow screen. | Avatar, Badge |
| LineupPitch | experimental | A lineup on the pitch: the formation (4-3-3) places the goalkeeper and every line; each player a shirt with the number (Avatar in the team colour), the name under it, a captain mark; another formation (ChoicePicker) makes the players glide to their new places; editable swaps two pressed players. | Avatar, ChoicePicker |
| MatchTimeline | experimental | A match minute by minute: a strip with every goal and card over the 90 minutes, events on a centre line (home on one side, away on the other) with goals and the running score, cards drawn as cards, substitutions and VAR checks; filter goals or cards, newest or oldest first; a new live event slides in. | Segmented, Avatar |
| Scoreboard | experimental | A live score as a broadcast shows it: crests and names, score digits that roll on a goal (CountRoll) with a flash on the scoring side, the minute with added time or a running clock, a pulsing Live, scorers under each side and stat bars that grow from the middle; size sm is a one-line ticker. | CountRoll, Avatar, Badge, Progress |
| TournamentBracket | experimental | A knockout bracket: rounds as columns, match cards with crests, names and scores (winner bold, loser faded, live marked), lines joining each pair to the next match; pointing at a team lights its road; bracketFrom(teams) seeds an empty single elimination with byes; a newly decided slot pops in. | Avatar, Badge |

### Events — `march/events`

| Component | Status | What | Composed of |
|---|---|---|---|
| BadgeDesigner | experimental | Name badges and labels for an event: people typed or pasted one per line, a size (card, lanyard, sticker label) in real millimetres, a layout, an accent band, the event's name and a QR code per person; every badge on PrintPreview sheets with cut lines, ready to print or save as PDF. | PrintPreview, QrCode, Segmented, Swatch, Toggle, TextInput, Textarea |
| CertificateMaker | experimental | Participation certificates for a list of names: one design (classic double frame, modern band or minimal; accent; a turning seal), the words and up to three signers; one landscape page per name in PrintPreview, printed or saved as PDF at once; an optional verification QR code per name. | PrintPreview, QrCode, Segmented, Swatch, TextInput, Textarea |

### Company — `march/company`

| Component | Status | What | Composed of |
|---|---|---|---|
| ApplicationBoard | experimental | The hiring pipeline on a Kanban: stages as columns with counts, candidate cards (Avatar, name, position, a read-only Rating, days in the stage, tags); drag or Alt + arrows moves a card, writing bind:candidates and calling onMove; a search and a position filter narrow the board. | Kanban, Avatar, Rating, Badge, SearchBox, ChoicePicker |
| ContactForm | experimental | Get in touch with the office beside it: name, e-mail, optional phone, a topic, the message and privacy consent, checked on send (errors under fields, the first wrong one focused and shaken); onSubmit as a promise with busy, failure and a thank-you with a drawn check; a MapView with the office marker (your tiles), address, hours and links. | Field, TextInput, Textarea, ChoicePicker, Checkbox, Button, Alert, CheckMark, MapView |
| JobBoard | experimental | Open positions with filters: a search, team, work type and remote filter chips with live counts (FilterChipBar), the number found, job cards (title, team, place, badges, a New mark, pay, tags, Apply and Details) that glide as filters change, and an empty state that offers to clear them. | SearchBox, FilterChipBar, Badge, Button, Empty |
| PressKit | experimental | A press kit page: logos on their backgrounds with a download per format, brand colours with copyable codes, typefaces drawn in themselves, the boilerplate in a short and a long version with a copy button, key facts, photos with credits, the press contact and one download-everything button; sections rise in as they come into view. | Button, CopyButton, Swatch, KeyValue, Picture, Segmented, Avatar |
| TeamGrid | experimental | The people of a company: team chips with counts and a search, a grid of cards (Avatar, name, role, team, city); a pressed card opens across its row with the bio, skills and links, Escape closes it; the cards glide as the filter changes. | Avatar, Chip, SearchBox, Button, Badge |

### Configurators — `march/configure`

| Component | Status | What | Composed of |
|---|---|---|---|
| ProductConfigurator | experimental | Build a product step by step: a Stepper of choices (cards with price hints), colours (Swatch) and extras (Toggle); a preview stage that turns when dragged or spins, tinted with the chosen colour and stacking option pictures (or your own 3D view); a summary with every price and a total that glides; onDone hands over the configuration. | Stepper, ChoicePicker, Swatch, Toggle, Picture, Button |
| TranslationEditor | experimental | Translate an app's texts key by key: rows of key, source and an in-place translation; a progress bar per language; all / missing / plural filters and a search; plural messages list the categories the target language needs (Intl.PluralRules) and the ones missing; a preview formats the text for sample numbers, right to left where the language is. | ChoicePicker, Segmented, SearchBox, Textarea, Progress, Badge |
<!-- components:end -->
