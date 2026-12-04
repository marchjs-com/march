# March in two pages: 30 rules and 20 mistakes

The short form of [AI_INSTRUCTIONS.md](../AI_INSTRUCTIONS.md) for AI agents. Each line names the section (§) with the
details. Read this first; open the full guide or a component's page when you need more. Tests check that every §
exists and every import below is a real export (`test/ai-docs.test.js`).

## 30 rules

### Reactivity (§1, §2, §8)
1. **A component runs once.** It returns DOM and is never called again: no re-render, no hooks rules, no dependency
   arrays. (§1)
2. **Changing values are signals.** `let $n = 0` in `.tsx` (compiled to `signal(0)`); read `$n`, write `$n = 1`, derive
   with `const $double = $n * 2`. Plain JS: `const n = signal(0)`, `n()`, `n.set(1)`, `computed(() => n() * 2)`. (§1, §2)
3. **Any non-constant JSX expression is a live binding** to that one text node or attribute: `{$n}`, `title={user.name}`,
   `class:active={$on}`. (§1)
4. **Props are getters.** Read `props.title` where it is used; never destructure props at the top. (§2, §8)
5. **Replace, do not mutate,** a signal's array or object: `$items = [...$items, x]`. For deep state use `store()`
   (`march/store`), where `app.cart.items.push(x)` is fine. (§8, §12)
6. **Control flow is components:** `<If when>…<Else>`, `<For each key>` (its `item` and `index` are accessors: `item().name`),
   `<Switch>/<Match>`, `<Try loading fallback>`, `<Await>`. (§1, §2)
7. **Cleanup is automatic** for listeners, effects, queries and children; register anything manual with `onCleanup`. (§1, §8)

### Data, actions, forms (§3–§7)
8. **Reads are `query()`, writes are `mutation()` or `action()`;** give queries a `key`. Writes are never retried
   automatically. (§3)
9. **Anything a user does to data is an `action()`** (permission, confirm, reason, busy, toasts, undo), drawn with
   `<ActionButton>` and reused in table `rowActions` / `bulkActions` and `<Page actions>`. (§4)
10. **One `schema()` per record type** drives `<Form>`, `<EditForm>`, `<Table>` and `crud()`; `Infer<typeof S>` is its
    type. (§5, §11)
11. **Never call `fetch`, `WebSocket` or `EventSource` in app code:** use `net` or an `Api` class (`march/net`). (§15b)
12. **`can()` and `<Can>` only change what is shown;** the server enforces permissions. (§7)

### Routing and pages (§6, §14, §14a)
13. **File-based routes:** `src/pages/users/[id].tsx` is `/users/:id`; a page exports `default`, optional `title`, `head`,
    `guard`. (§6)
14. **The app shell lives in a `_layout.tsx`** with `<Outlet />`; layouts stay mounted while pages change. (§14)
15. **Paths start with `/` and never contain the base;** public files go through `appUrl("media/a.jpg")` (`march/base`);
    never `#/` links. (§6)
16. **Head tags go through `march/seo`** (`installSeo`, route `head`, `useHead`); never `document.title =`. (§14a)

### UI and styling (§8, §14b, §14b2, §16)
17. **Use March's components before writing your own;** look one up in the component pages (each gives its import
    line: `march/ui` or the category, while big families such as `march/landing`, `march/player` and `march/app` come
    only from their own subpath). Extend with `extend()` / `intercept()`, never with a wrapper component
    (`SmallButton`). (§2, §15a)
18. **Common props `m:` work on every element and component:** `m:tip`, `m:reveal`, `m:can`, `m:color`, `m:test`,
    `m:no-select`. (§2)
19. **Colors are theme tokens** (`color="primary|success|danger|brand-blue|…"`), never CSS colors; one app accent via
    `setAccent()`. (§8)
20. **Style with classes, `sx={{…}}` tokens and `--m-*` variables;** dynamic values only through the `style` object.
    (§2, §8)
21. **Layers go through `<Portal layer>` / `openLayer()`;** never `document.body.append`. (§14b)
22. **A single choice with few values is `<ChoicePicker>`,** not a drop-down. (§14b2)

### Motion and interaction (§15, §15a, §15a3, §17)
23. **Every animation runs on the motion engine** (`animate`, `timeline`, `keyframes`, `track` from `march/motion`):
    no private `requestAnimationFrame`, `setInterval` or raw `el.animate()`. (§15a)
24. **Animate only compositor properties** (`transform`, `opacity`, `filter`…) and honour reduced motion. (§15, §15a)
25. **Interactions come from behaviors:** `draggable`, `rovingFocus`, `dismiss`, `dropzone`, `swipeable`,
    `resizeHandle`, `use:mask` for formatted fields (`march/mask`); never your own pointer, arrow-key, outside-click or
    digit-grouping loop. (§15a3)
26. **Viewport, consent and commands come from managers** (`viewport()`, `consent`, `command()`); never `matchMedia`
    or resize listeners of your own. (§17)

### Security, performance, quality (§8, §10, §11)
27. **Never `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval`, `new Function` or string styles;** March refuses
    them (CSP and Trusted Types safe). (§8)
28. **Every page is a lazy route;** heavy parts below the fold go behind `lazy(() => import("./X.tsx"))`; import named
    exports, never `import * as`. (§8)
29. **Identifiers are English; user-visible text goes through ``t`…` ``** (`march/i18n`). (§8, §13)
30. **Write `.tsx`, check with `march check`, test with `node --import march/register --test`** and `renderTest`
    from `march/testing`. (§10, §11)

## 20 mistakes

| # | Wrong | Right | § |
|---|---|---|---|
| 1 | `const { title } = props` | `props.title` where it is read | §2 |
| 2 | `$items.push(x)` | `$items = [...$items, x]`, or a `store()` | §8 |
| 3 | `<For each={$rows}>{(r) => r.name}</For>` | `{(r) => r().name}` and a `key` | §2, §9 |
| 4 | `useState`, `useEffect`, `setX(…)` | `let $x`, `effect(() => …)`, `$x = …` | §1 |
| 5 | `{cond && <A />}` for a branch with state | `<If when={$cond}><A /></If>` | §1 |
| 6 | `const v = $x` at the top, expecting updates | read `$x` inside JSX or a function | §8, §9 |
| 7 | `bind:value={user.name}` | `bind:value={$name}` (a `$` signal) | §9 |
| 8 | `fetch("/api/users")` | `users.list.query()` on an `Api` class, or `query()` | §3, §15b |
| 9 | `el.innerHTML = html` | JSX, or `march/dom/safe` | §8 |
| 10 | `style="color: red"` | `color="danger"` or `style={{ … }}` | §8 |
| 11 | `requestAnimationFrame(loop)` | `onFrame(fn)` / `animate()` from `march/motion` | §15a |
| 12 | `document.addEventListener("pointerdown", close)` | `dismiss(panel, { onDismiss })` | §15a3 |
| 13 | `window.matchMedia("(max-width: 600px)")` | `viewport().mobile()` | §17 |
| 14 | `document.body.append(menu)` | `<Portal layer="menu">` | §14b |
| 15 | `import Page from "./pages/x.tsx"` in the routes | `() => import("./pages/x.tsx")` | §8 |
| 16 | `import * as ui from "march/ui"` | `import { Button } from "march/ui"` | §8 |
| 17 | `document.title = "Users"` | `export const head = { title: "Users" }` or `useHead` | §14a |
| 18 | `<a href="#/users">` or `href="/app/users"` | `<Link href="/users">` (base added for you) | §6 |
| 19 | a `SmallButton` wrapper component | `intercept(Button, { props: … })` or `extend()` | §2 |
| 20 | `{a \| b}` in a template string for a pipe | pipes only in JSX `{…}`; in JS `applyPipe("date", x)` | §9 |

## Where to look next

- A component: its page (`components/<name>.md`), with props, examples and accessibility.
- A module's API: `api/<module>.md` (every export, its signature and summary).
- A whole task (sign-in page, …): `recipes/<name>.md`, its code and the test that checks it.
- Anything else: the full guide (`instructions.md`, the same text as AI_INSTRUCTIONS.md).
