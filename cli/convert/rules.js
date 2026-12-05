// The one mapping table of `march convert`: every rule the converters apply, with the source form, the March form and
// what to watch for. The converters report the rule ids they applied; `march convert --table` prints this table as
// Markdown (docs/convert.md and the site's "React → March" / "Vue → March" / "Svelte → March" pages are generated
// from it), `--table --json` as JSON.
//   id: stable, `<framework>/<topic>-<name>`    from: source form    to: March form    note: what differs (optional)
//   sure: false = the converter writes the March form and also leaves a note (the result needs a human look)

/** @typedef {{ id: string, framework: "react" | "vue" | "svelte", topic: string, from: string, to: string, note?: string, sure?: boolean }} Rule */

/** @type {Rule[]} */
export const RULES = [
  // ── React: state and derived values
  { id: "react/state-useState", framework: "react", topic: "State", from: "const [x, setX] = useState(init)", to: "let $x = init", note: "Reads become `$x`; `setX(v)` becomes `$x = v`, `setX(p => …)` becomes `$x.update(p => …)`. A setter passed on as a value becomes `$x.set` (or a small setter that also takes an updater function)." },
  { id: "react/state-typed", framework: "react", topic: "State", from: "useState<User | null>(null)", to: "let $user = null as User | null" },
  { id: "react/state-destructure", framework: "react", topic: "State", from: "const [{ a, b }, setS] = useState({ a: 1, b: 2 })", to: "let $state = { a: 1, b: 2 }  ·  $state.a, $state.b", note: "The state gets a name of its own; each destructured name becomes a member read, so it stays live. A pattern with rest elements or nesting is read once (with a note)." },
  { id: "react/state-narrowed", framework: "react", topic: "State", from: "if (user === null) return; … user.name  (a useState<User | null>)", to: "$user!.name", note: "TypeScript narrows a variable, not a `$` signal read: where the React code had proven the value present, the read gets a non-null mark." },
  { id: "react/state-lazy", framework: "react", topic: "State", from: "useState(() => load())", to: "let $x = load()", note: "The component body runs once, so a lazy initialiser is just the value." },
  { id: "react/state-useReducer", framework: "react", topic: "State", from: "const [s, dispatch] = useReducer(reducer, init)", to: "let $s = init; const dispatch = (a) => { $s = reducer($s, a) }" },
  { id: "react/derived-render", framework: "react", topic: "Derived values", from: "const total = items.length * price  (in the render body)", to: "const $total = $items.length * $price", note: "A value computed from state or props in the render body becomes derived: computed from `$` signals, or `computed(() => …)` read as `total()` when it only reads props." },
  { id: "react/derived-useMemo", framework: "react", topic: "Derived values", from: "useMemo(() => expr, [deps])", to: "const $x = expr  /  computed(() => …)", note: "No dependency array: March tracks what the expression reads." },
  { id: "react/callback-useCallback", framework: "react", topic: "Derived values", from: "useCallback(fn, [deps])", to: "fn", note: "Components run once: a function is created once anyway." },
  { id: "react/ref-useRef", framework: "react", topic: "Refs", from: "const r = useRef(null); <input ref={r} />", to: "const r = { current: null }; <input ref={(el) => (r.current = el)} />", note: "A plain object: nothing re-renders, so a ref is just a variable." },
  { id: "react/ref-callback", framework: "react", topic: "Refs", from: "<button ref={(el) => (refs[i] = el)}>", to: "<button ref={(el: HTMLButtonElement) => (refs[i] = el)}>", note: "The callback's element is typed from the tag." },
  { id: "react/ref-forwardRef", framework: "react", topic: "Refs", from: "forwardRef((props, ref) => …)", to: "(props) => …  with props.ref", sure: false, note: "March components take a `ref` prop like any other; check where the ref was attached." },
  { id: "react/context-create", framework: "react", topic: "Context", from: "createContext(def)", to: "context(def)" },
  { id: "react/context-use", framework: "react", topic: "Context", from: "useContext(Ctx)", to: "useContext(Ctx)", note: "Destructuring the value (`const { user } = useContext(Ctx)`) becomes member reads (`ctx.user`) so they stay live; an object given to `<Ctx.Provider value>` gets getters for its state." },
  { id: "react/context-provider", framework: "react", topic: "Context", from: "<Ctx.Provider value={v}>", to: "<Ctx.Provider value={v}>" },
  { id: "react/hook-custom", framework: "react", topic: "Custom hooks", from: "function useThing() { const [x] = useState(); return { x } }", to: "function useThing() { let $x; return { get x() { return $x } } }", note: "A hook becomes a plain function; state it returns is returned as a getter (objects) or an accessor `() => $x` (arrays). Destructured results become member reads." },
  // ── React: effects
  { id: "react/effect-mount", framework: "react", topic: "Effects", from: "useEffect(() => { … return cleanup }, [])", to: "effect(() => untrack(() => { …; onCleanup(cleanup) }))", note: "Runs once after the tree is built; the cleanup runs when the component is removed." },
  { id: "react/effect-deps", framework: "react", topic: "Effects", from: "useEffect(() => { … }, [a, b])", to: "effect(() => { … })", note: "March re-runs it when any signal it reads changes (not only a and b). A returned cleanup becomes `onCleanup(…)`." },
  { id: "react/effect-every-render", framework: "react", topic: "Effects", from: "useEffect(() => { … })  (no dependency array)", to: "effect(() => { … })", sure: false, note: "React ran it after every render; March runs it when what it reads changes." },
  { id: "react/effect-layout", framework: "react", topic: "Effects", from: "useLayoutEffect(fn, deps)", to: "effect(…)  (same rules as useEffect)", note: "March effects created while a component is built run after the tree is in the document, before the next paint." },
  { id: "react/hook-useId", framework: "react", topic: "Effects", from: "useId()", to: "a module counter: `m-${++uid}`" },
  { id: "react/hook-transition", framework: "react", topic: "Effects", from: "useTransition / useDeferredValue", to: "dropped (updates are fine-grained)", sure: false },
  // ── React: props
  { id: "react/props-destructure", framework: "react", topic: "Props", from: "function Card({ title, size = 'md' })", to: "function Card(props)  ·  props.title, (props.size ?? 'md')", note: "March props are getters: destructuring would freeze them, so every read stays `props.x`." },
  { id: "react/props-rest", framework: "react", topic: "Props", from: "({ a, ...rest }) → <div {...rest} />", to: "const { a: _a, ...rest } = props", sure: false, note: "The rest object is read once (fine for static attributes); a live one needs reads from props." },
  { id: "react/props-children", framework: "react", topic: "Props", from: "children", to: "props.children", note: "Read it once, where it is rendered (children are created lazily)." },
  { id: "react/props-memo", framework: "react", topic: "Props", from: "memo(Comp)", to: "Comp", note: "Nothing re-renders: memo has nothing to skip." },
  { id: "react/props-types", framework: "react", topic: "Props", from: "Comp.propTypes = { … }", to: "removed (types in TypeScript)" },
  { id: "react/props-default", framework: "react", topic: "Props", from: "Comp.defaultProps = { size: 'md' }", to: "(props.size ?? 'md') at each read", sure: false },
  // ── React: rendering
  { id: "react/render-and", framework: "react", topic: "Rendering", from: "{cond && <X />}", to: "<If when={cond}><X /></If>" },
  { id: "react/render-ternary", framework: "react", topic: "Rendering", from: "{cond ? <A /> : <B />}", to: "<If when={cond}><A /><Else><B /></Else></If>" },
  { id: "react/render-early-return", framework: "react", topic: "Rendering", from: "if (loading) return <Spinner />; return <List />", to: "return <If when={loading}><Spinner /><Else><List /></Else></If>", note: "The body runs once, so a guard that depends on state becomes a live branch." },
  { id: "react/render-map", framework: "react", topic: "Rendering", from: "{items.map((item) => <li key={item.id}>{item.name}</li>)}", to: "<For each={items} key=\"id\">{(item) => <li>{item().name}</li>}</For>", note: "`item` and `index` are accessors: `item()`, `index()`. An index key is dropped (March keys by the item)." },
  { id: "react/render-fragment", framework: "react", topic: "Rendering", from: "<React.Fragment> / <Fragment>", to: "<>…</>" },
  { id: "react/render-class-component", framework: "react", topic: "Rendering", from: "class X extends React.Component", to: "left as is", sure: false, note: "Rewrite as a function component (state → `$` variables, lifecycle → effect / onCleanup), then convert again." },
  // ── React: JSX attributes and events
  { id: "react/jsx-className", framework: "react", topic: "JSX", from: "className / htmlFor", to: "class / for" },
  { id: "react/jsx-attr-case", framework: "react", topic: "JSX", from: "tabIndex, readOnly, autoFocus, strokeWidth…", to: "tabindex, readonly, autofocus, stroke-width…" },
  { id: "react/jsx-defaultValue", framework: "react", topic: "JSX", from: "defaultValue / defaultChecked", to: "value / checked" },
  { id: "react/jsx-style-px", framework: "react", topic: "JSX", from: "style={{ fontSize: 12 }}", to: "style={{ fontSize: \"12px\" }}", note: "March sets style values as written: a bare number gets `px` where React would add it." },
  { id: "react/jsx-dangerous-html", framework: "react", topic: "JSX", from: "dangerouslySetInnerHTML={{ __html: html }}", to: "{parseHtml(html)}  (march/dom/sanitize)", sure: false, note: "March never sets innerHTML; parseHtml keeps only safe tags and attributes." },
  { id: "react/jsx-static-click", framework: "react", topic: "JSX", from: "<div onClick={close}> (a backdrop)", to: "<div onClick={close} role=\"presentation\">", sure: false, note: "March's a11y check wants a role on a clickable element the keyboard cannot reach; give the keyboard the same action (Escape, a button)." },
  { id: "react/jsx-key", framework: "react", topic: "JSX", from: "key={…} outside a list", to: "removed" },
  { id: "react/event-change", framework: "react", topic: "Events", from: "<input onChange={…}>", to: "<input onInput={…}>", note: "React's onChange fires on every keystroke, like the DOM input event; checkboxes, radios and selects keep onChange." },
  { id: "react/event-bind-value", framework: "react", topic: "Events", from: "value={x} onChange={(e) => setX(e.target.value)}", to: "bind:value={$x}" },
  { id: "react/event-bind-checked", framework: "react", topic: "Events", from: "checked={on} onChange={(e) => setOn(e.target.checked)}", to: "bind:checked={$on}" },
  { id: "react/event-target", framework: "react", topic: "Events", from: "e.target.value (in an input handler)", to: "(e.currentTarget as HTMLInputElement).value" },
  { id: "react/event-types", framework: "react", topic: "Events", from: "React.ChangeEvent<HTMLInputElement>, React.MouseEvent…", to: "Event & { currentTarget: HTMLInputElement }, MouseEvent…" },
  { id: "react/type-node", framework: "react", topic: "Types", from: "React.ReactNode / JSX.Element / React.FC<P>", to: "unknown / JSX.Element / (props: P) => …" },
  // ── React: libraries
  { id: "react/lib-clsx", framework: "react", topic: "Libraries", from: "clsx('a', { b: on }) / classnames(…)", to: "class={['a', { b: on }]}", note: "March's class takes strings, arrays and objects." },
  { id: "react/lib-router-navigate", framework: "react", topic: "Libraries", from: "const nav = useNavigate(); nav('/x')", to: "navigate('/x')  (march/router)" },
  { id: "react/lib-router-params", framework: "react", topic: "Libraries", from: "const { id } = useParams()", to: "params().id" },
  { id: "react/lib-router-search", framework: "react", topic: "Libraries", from: "const [sp, setSp] = useSearchParams()", to: "query().x / setQuery({ x })", sure: false },
  { id: "react/lib-router-link", framework: "react", topic: "Libraries", from: "<Link to=\"/x\"> / <NavLink to>", to: "<Link href=\"/x\">" },
  { id: "react/lib-router-routes", framework: "react", topic: "Libraries", from: "<Routes><Route path element /></Routes>", to: "file routes in src/pages (or createRouter({ routes }))", sure: false },
  { id: "react/lib-query", framework: "react", topic: "Libraries", from: "useQuery({ queryKey, queryFn })", to: "query(queryFn, { key: () => queryKey })  (march/data)", note: "`data` → `q()`, `isLoading` → `q.loading()`, `error` → `q.error()`, `refetch` → `q.refetch`." },
  { id: "react/lib-mutation", framework: "react", topic: "Libraries", from: "useMutation({ mutationFn })", to: "mutation(mutationFn)  (march/data)", note: "`mutate(x)` → `m(x)`, `isPending` → `m.pending()`." },
  { id: "react/lib-i18next", framework: "react", topic: "Libraries", from: "const { t } = useTranslation()", to: "t(…)  (march)", note: "Move the translation files to March's messages (march i18n)." },
  { id: "react/lib-form", framework: "react", topic: "Libraries", from: "react-hook-form / formik", to: "schema() + <Form>  (march/schema, march/forms)", sure: false },
  { id: "react/lib-styled", framework: "react", topic: "Libraries", from: "styled-components / @emotion", to: "a stylesheet with classes, sx and --m-* tokens", sure: false },
  { id: "react/lib-motion", framework: "react", topic: "Libraries", from: "framer-motion <motion.div animate>", to: "march/motion (one engine)", sure: false },
  { id: "react/lib-store", framework: "react", topic: "Libraries", from: "zustand create() / redux", to: "store() (march/store) or module-level signals", sure: false },
  { id: "react/lib-icons", framework: "react", topic: "Libraries", from: "lucide-react <Heart />", to: "icon=\"lucide:heart\" props / march/icons", sure: false },

  // ── Vue (single-file components, <script setup> and the Options API)
  { id: "vue/state-ref", framework: "vue", topic: "State", from: "const n = ref(0)", to: "let $n = 0", note: "`n.value` → `$n` in the script; templates already read `n`." },
  { id: "vue/state-reactive", framework: "vue", topic: "State", from: "const form = reactive({ … })", to: "const form = store({ … })  (march/store)", note: "Deep reactive proxy: assign properties as before." },
  { id: "vue/state-computed", framework: "vue", topic: "Derived values", from: "const total = computed(() => …)", to: "const $total = …  /  computed(() => …)" },
  { id: "vue/state-watch", framework: "vue", topic: "Effects", from: "watch(src, (v, old) => …)", to: "effect(() => { const v = src; untrack(() => …) })", sure: false, note: "`immediate: false` (the default) skips the first run in Vue; the converted effect also skips it." },
  { id: "vue/state-watchEffect", framework: "vue", topic: "Effects", from: "watchEffect(fn)", to: "effect(fn)" },
  { id: "vue/lifecycle-mounted", framework: "vue", topic: "Effects", from: "onMounted(fn) / onBeforeUnmount(fn) / onUnmounted(fn)", to: "effect(() => untrack(fn)) / onCleanup(fn)" },
  { id: "vue/props-define", framework: "vue", topic: "Props", from: "const props = defineProps<{ title: string }>()", to: "function Comp(props: { title: string })", note: "`withDefaults` / default values become `(props.x ?? default)`." },
  { id: "vue/emit-define", framework: "vue", topic: "Events", from: "const emit = defineEmits(['save']); emit('save', v)", to: "props.onSave?.(v)", note: "Parents pass `onSave` (Vue's `@save`)." },
  { id: "vue/model-define", framework: "vue", topic: "Events", from: "defineModel() / v-model on a component", to: "props.value + props.setValue(v)  (bind:value on the parent)" },
  { id: "vue/lifecycle-nextTick", framework: "vue", topic: "Effects", from: "await nextTick() / nextTick(fn)", to: "await Promise.resolve() / Promise.resolve().then(fn)", note: "March writes the DOM when the handler's batch ends, so the next microtask sees it." },
  { id: "vue/expose", framework: "vue", topic: "Refs", from: "defineExpose({ … })", to: "pass a ref callback prop", sure: false },
  { id: "vue/template-interp", framework: "vue", topic: "Template", from: "{{ expr }}", to: "{expr}" },
  { id: "vue/template-bind", framework: "vue", topic: "Template", from: ":title=\"x\"  /  v-bind=\"obj\"", to: "title={x}  /  {...obj}" },
  { id: "vue/template-on", framework: "vue", topic: "Template", from: "@click=\"save\"  /  @submit.prevent=\"go\"", to: "onClick={save}  /  on:submit|prevent={go}" },
  { id: "vue/template-if", framework: "vue", topic: "Template", from: "v-if / v-else-if / v-else", to: "<If when><Else>…" },
  { id: "vue/template-show", framework: "vue", topic: "Template", from: "v-show=\"open\"", to: "hidden={!open}" },
  { id: "vue/template-for", framework: "vue", topic: "Template", from: "v-for=\"(item, i) in items\" :key=\"item.id\"", to: "<For each={items} key=\"id\">{(item, i) => …}</For>", note: "`item()` and `i()` are accessors. A number range (`v-for=\"n in 5\"`) becomes an array." },
  { id: "vue/template-model", framework: "vue", topic: "Template", from: "v-model=\"name\"  (.number / .trim)", to: "bind:value={$name}  (bind:checked for checkboxes)", note: "Modifiers become an explicit onInput." },
  { id: "vue/template-class", framework: "vue", topic: "Template", from: ":class=\"{ on: active }\" / :style=\"{ color }\"", to: "class={{ on: active }} / style={{ color }}", note: "A static class and a bound class merge into one array." },
  { id: "vue/template-slot", framework: "vue", topic: "Template", from: "<slot /> / <slot name=\"footer\" />", to: "{props.children} / {props.footer}", note: "Named slots become props; scoped slots become function props." },
  { id: "vue/template-ref", framework: "vue", topic: "Refs", from: "ref=\"input\" + const input = ref(null)", to: "ref={(el) => (input.current = el)}" },
  { id: "vue/template-directive", framework: "vue", topic: "Template", from: "v-focus (a local vFocus = { mounted(el) {} })", to: "use:vFocusAction (an action calling its mounted / unmounted hooks)", sure: false },
  { id: "vue/template-html", framework: "vue", topic: "Template", from: "v-html=\"html\"", to: "{parseHtml(html)}  (march/dom/sanitize)", sure: false },
  { id: "vue/options-api", framework: "vue", topic: "Components", from: "export default { data(), computed, methods }", to: "a function component with $ variables", sure: false, note: "data → `$` variables, computed → derived, methods → functions, `this.x` → `$x`; mixins and other options are left as notes." },
  { id: "vue/provide-inject", framework: "vue", topic: "Context", from: "provide('theme', v) / inject('theme', def)", to: "provide(Ctx, v) / useContext(Ctx) ?? def  (Ctx = context())", sure: false, note: "The converter keeps one context per key, shared by the converted files; one context() exported from a module is the clean form. A ref provided is provided as its current value." },
  { id: "vue/lib-router", framework: "vue", topic: "Libraries", from: "useRouter().push('/x') / useRoute().params.id / <RouterLink to>", to: "navigate('/x') / params().id / <Link href>" },
  { id: "vue/lib-pinia", framework: "vue", topic: "Libraries", from: "defineStore(…) (pinia)", to: "store() (march/store)", sure: false },

  // ── Svelte (4 and 5)
  { id: "svelte/state-let", framework: "svelte", topic: "State", from: "let count = 0  (Svelte 4, assigned later)", to: "let $count = 0" },
  { id: "svelte/state-rune", framework: "svelte", topic: "State", from: "let count = $state(0)", to: "let $count = 0" },
  { id: "svelte/derived-reactive", framework: "svelte", topic: "Derived values", from: "$: double = count * 2", to: "const $double = $count * 2" },
  { id: "svelte/derived-rune", framework: "svelte", topic: "Derived values", from: "let double = $derived(count * 2)", to: "const $double = $count * 2" },
  { id: "svelte/effect-reactive", framework: "svelte", topic: "Effects", from: "$: { … } / $: console.log(x)", to: "effect(() => { … })" },
  { id: "svelte/effect-rune", framework: "svelte", topic: "Effects", from: "$effect(() => { … return cleanup })", to: "effect(() => { …; onCleanup(cleanup) })" },
  { id: "svelte/lifecycle", framework: "svelte", topic: "Effects", from: "onMount(fn) / onDestroy(fn)", to: "effect(() => untrack(fn)) / onCleanup(fn)" },
  { id: "svelte/props-export", framework: "svelte", topic: "Props", from: "export let title = 'x'", to: "props.title ?? 'x'" },
  { id: "svelte/props-rune", framework: "svelte", topic: "Props", from: "let { title, size = 'md' } = $props()", to: "props.title, (props.size ?? 'md')" },
  { id: "svelte/props-bindable", framework: "svelte", topic: "Props", from: "let { value = $bindable() } = $props()", to: "props.value + props.setValue(v)" },
  { id: "svelte/event-dispatch", framework: "svelte", topic: "Events", from: "createEventDispatcher(); dispatch('save', v)", to: "props.onSave?.(v)", note: "In Svelte 4 the listener got a CustomEvent (`e.detail`); the March callback gets the value itself." },
  { id: "svelte/template-expr", framework: "svelte", topic: "Template", from: "{expr} / attr=\"a {b}\"", to: "{expr} / attr={`a ${b}`}" },
  { id: "svelte/template-if", framework: "svelte", topic: "Template", from: "{#if a}…{:else if b}…{:else}…{/if}", to: "<If when={a}>…<Else><If when={b}>…</If></Else></If>" },
  { id: "svelte/template-each", framework: "svelte", topic: "Template", from: "{#each items as item, i (item.id)}…{:else}…{/each}", to: "<For each={items} key=\"id\">{(item, i) => …}</For>", note: "`{:else}` becomes an `<If when={!items.length}>` after the list." },
  { id: "svelte/template-await", framework: "svelte", topic: "Template", from: "{#await p}…{:then v}…{:catch e}…{/await}", to: "<Await promise={p} loading={…} catch={(e) => …}>{(v) => …}</Await>" },
  { id: "svelte/template-on", framework: "svelte", topic: "Template", from: "on:click={f} / on:click|preventDefault={f} / onclick={f}", to: "onClick={f} / on:click|prevent={f}" },
  { id: "svelte/template-bind", framework: "svelte", topic: "Template", from: "bind:value={name} / bind:checked / bind:this", to: "bind:value={$name} / bind:checked / ref" },
  { id: "svelte/template-class", framework: "svelte", topic: "Template", from: "class:active={on}", to: "class:active={on}" },
  { id: "svelte/template-html", framework: "svelte", topic: "Template", from: "{@html html}", to: "{parseHtml(html)}  (march/dom/sanitize)", sure: false },
  { id: "svelte/template-slot", framework: "svelte", topic: "Template", from: "<slot /> / {@render children()}", to: "{props.children}" },
  { id: "svelte/store", framework: "svelte", topic: "Libraries", from: "writable(0) + $count in markup", to: "signal(0) + count()  (count.set / count.update stay)", sure: false, note: "A March signal has the store's set and update; get(store) becomes store.peek(). readable / derived stores with a start function need a look." },
  { id: "svelte/tick", framework: "svelte", topic: "Effects", from: "await tick()", to: "await Promise.resolve()", note: "March writes the DOM when the handler's batch ends, so the next microtask sees it." },
  { id: "svelte/context", framework: "svelte", topic: "Libraries", from: "setContext(key, v) / getContext(key)", to: "provide(Ctx, v) / useContext(Ctx)  (Ctx = context())", sure: false },
  { id: "svelte/special-elements", framework: "svelte", topic: "Template", from: "<svelte:window on:keydown> / <svelte:document> / <svelte:head> / <svelte:component this>", to: "addEventListener + onCleanup / march/seo / <Dynamic component>", sure: false },
  { id: "svelte/transition", framework: "svelte", topic: "Template", from: "transition:fade / in:fly", to: "transition:fade (March's built-in fade / slide / scale)", sure: false },

  // ── every framework
  { id: "all/test-files", framework: "all", topic: "Files", from: "*.test.jsx, *.spec.ts, *.stories.tsx", to: "not converted", sure: false, note: "Write March tests with march/testing (renderTest)." },
  { id: "all/not-a-component", framework: "all", topic: "Files", from: "a file with no React, Vue or Svelte code", to: "copied as is" },
  { id: "all/copied", framework: "all", topic: "Files", from: "stylesheets, images, .d.ts", to: "copied as is" },
  // ── styles
  { id: "all/style-scoped", framework: "vue", topic: "Styles", from: "<style scoped>", to: "a stylesheet next to the component (Comp.css), imported by it", note: "Scoping is by a class on the root: the converter prefixes the selectors with it." },
  { id: "all/style-svelte", framework: "svelte", topic: "Styles", from: "<style> (scoped by Svelte)", to: "Comp.css, selectors prefixed with the component's root class" },
];

export const ruleById = new Map(RULES.map((r) => [r.id, r]));

/** The mapping table as Markdown, one section per framework, grouped by topic. */
export function rulesMarkdown(framework) {
  const names = { react: "React", vue: "Vue", svelte: "Svelte", all: "Any framework" };
  const fws = framework ? [framework, "all"] : ["react", "vue", "svelte", "all"];
  const cell = (s) => (s ? s.replace(/\|/g, "\\|") : "");
  const out = [];
  for (const fw of fws) {
    out.push(`## ${names[fw]} → March`, "", "| Topic | " + names[fw] + " | March | Notes |", "|---|---|---|---|");
    for (const r of RULES.filter((x) => x.framework === fw)) out.push(`| ${r.topic} | \`${cell(r.from)}\` | \`${cell(r.to)}\` | ${r.sure === false ? "⚠ needs a look. " : ""}${cell(r.note)} |`);
    out.push("");
  }
  return out.join("\n");
}
