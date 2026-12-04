// React → March. Rule-based: the file is parsed with TypeScript and rewritten in place (formatting and comments
// stay); the rules are the ones in rules.js (framework "react"). What it cannot convert with certainty it converts as
// well as it can and notes, with the rule id and the line in the original file.
import { loadParser } from "./parsers.js";
import { rewriter, declaredIn, boundNames, isReference, capitalized, uniqueName } from "./rewrite.js";
import { Notes, Imports, styleValue, ATTR_CASE, SVG_ATTR_CASE, eventType, elementType } from "./shared.js";

const HOOKS = new Set(["useState", "useReducer", "useRef", "useMemo", "useCallback", "useEffect", "useLayoutEffect", "useInsertionEffect", "useContext", "useId", "useTransition", "useDeferredValue", "useImperativeHandle", "useSyncExternalStore", "useDebugValue", "createContext", "memo", "forwardRef", "Fragment", "StrictMode", "Children", "cloneElement", "isValidElement", "createElement", "lazy", "Suspense", "startTransition", "use"]);
// elements a click handler cannot be reached on by keyboard (March's lint: M4203)
const STATIC_CLICK = new Set(["div", "span", "li", "p", "section", "article", "td", "tr", "img", "label", "header", "footer", "main", "ul", "ol"]);
const ROUTER = new Set(["react-router", "react-router-dom"]);
const QUERY = new Set(["@tanstack/react-query", "react-query"]);
const NOTE_LIBS = [
  [/^(react-hook-form|formik)$/, "react/lib-form"],
  [/^(styled-components|@emotion\/(styled|react))$/, "react/lib-styled"],
  [/^(framer-motion|motion\/react)$/, "react/lib-motion"],
  [/^(zustand|redux|react-redux|@reduxjs\/toolkit|jotai|recoil|mobx-react(-lite)?)$/, "react/lib-store"],
  [/^(lucide-react|react-icons(\/.*)?|@heroicons\/react(\/.*)?)$/, "react/lib-icons"],
];

/**
 * @param {string} code
 * @param {{ filename?: string, cwd?: string }} [opts]
 * @returns {Promise<{ code: string, notes: import("./shared.js").Note[], rules: string[] }>}
 */
export async function convertReact(code, { filename = "Component.jsx", cwd = process.cwd() } = {}) {
  const ts = await loadParser("typescript", cwd);
  const typed = /\.(tsx|ts|mts|cts)$/.test(filename);
  const sf = ts.createSourceFile(filename, code, ts.ScriptTarget.Latest, true, /\.(ts|mts|cts)$/.test(filename) ? ts.ScriptKind.TS : typed ? ts.ScriptKind.TSX : ts.ScriptKind.JSX);
  const notes = new Notes(sf, ts), imports = new Imports();
  const taken = new Set(collectNames(ts, sf));
  const presentHere = typed ? narrowedPresent(ts, sf) : () => false;

  // ── 1. imports: what each local name means
  /** local name → { lib, name } */
  const libNames = new Map();
  let reactNs = null; // `React` (default or namespace import)
  const dropImports = new Set();
  for (const s of sf.statements) {
    if (!ts.isImportDeclaration(s)) continue;
    const from = s.moduleSpecifier.text;
    const clause = s.importClause;
    const lib = from === "react" || from === "react/jsx-runtime" ? "react" : from === "react-dom" || from === "react-dom/client" ? "react-dom" : ROUTER.has(from) ? "router" : QUERY.has(from) ? "query" : from === "clsx" || from === "classnames" ? "clsx" : from === "react-i18next" ? "i18next" : from === "prop-types" ? "prop-types" : null;
    if (!lib) {
      for (const [re, id] of NOTE_LIBS) if (re.test(from)) notes.add(s, id, `"${from}" has no automatic conversion`);
      if (/\.module\.(css|scss|sass|less)$/.test(from)) notes.add(s, "react/lib-styled", "CSS modules: keep the file as a plain stylesheet with unique class names, or check your build handles .module.css");
      continue;
    }
    dropImports.add(s);
    if (clause?.name) { if (lib === "react") reactNs = clause.name.text; else libNames.set(clause.name.text, { lib, name: "default" }); }
    const nb = clause?.namedBindings;
    if (nb && ts.isNamespaceImport(nb)) { if (lib === "react") reactNs = nb.name.text; else libNames.set(nb.name.text, { lib, name: "*" }); }
    if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) libNames.set(el.name.text, { lib, name: (el.propertyName ?? el.name).text });
  }
  /** What a callee / tag means: { lib, name } for `useState`, `React.useState`, `ReactDOM.createRoot`… */
  const meaning = (expr) => {
    if (!expr) return null;
    if (ts.isIdentifier(expr)) return libNames.get(expr.text) ?? null;
    if (ts.isPropertyAccessExpression(expr) && ts.isIdentifier(expr.expression)) {
      if (expr.expression.text === reactNs) return { lib: "react", name: expr.name.text };
      const ns = libNames.get(expr.expression.text);
      if (ns && (ns.name === "*" || ns.name === "default")) return { lib: ns.lib, name: expr.name.text };
    }
    return null;
  };
  const isHook = (call, name, lib = "react") => { const m = ts.isCallExpression(call) ? meaning(call.expression) : null; return !!m && m.lib === lib && (Array.isArray(name) ? name.includes(m.name) : m.name === name); };
  const tagMeaning = (tag) => meaning(tag);

  // ── 2. components and hooks: their bindings
  /** function node → Map<name, binding> */
  const scopes = new Map();
  /** a statement (or declaration) → replacement text ("" drops it) */
  const stmtOut = new Map();
  const skip = new Set(); // nodes emitted as nothing (attributes)
  const narrowed = new Set(); // bindings a condition around the code being emitted proves present
  /** function node → { guards, finalReturn } */
  const bodies = new Map();
  /** same-file hooks returning arrays: name → indexes that are accessors */
  const arrayHooks = new Map();
  const objNames = new Map();
  const nameFor = (d, make) => { if (!objNames.has(d)) objNames.set(d, make()); return objNames.get(d); };
  const defaultProps = new Map(); // component name → Map<prop, init text>

  const fnName = (fn) => {
    if (fn.name && ts.isIdentifier(fn.name)) return fn.name.text;
    let p = fn.parent;
    while (p && ts.isCallExpression(p)) p = p.parent; // memo(…), forwardRef(…)
    if (p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) return p.name.text;
    if (p && ts.isExportAssignment(p)) return "default";
    return null;
  };
  const containsJsx = (n) => { let found = false; const v = (x) => { if (found) return; if (ts.isJsxElement(x) || ts.isJsxSelfClosingElement(x) || ts.isJsxFragment(x)) found = true; else ts.forEachChild(x, v); }; v(n); return found; };
  const usesHooks = (n) => { let found = false; const v = (x) => { if (found) return; if (ts.isCallExpression(x)) { const m = meaning(x.expression); if (m && (m.lib !== "react" || HOOKS.has(m.name)) && /^use/.test(m.name)) found = true; else if (ts.isIdentifier(x.expression) && /^use[A-Z0-9]/.test(x.expression.text)) found = true; } if (!found) ts.forEachChild(x, v); }; v(n); return found; };

  // defaultProps first (they feed prop defaults)
  for (const s of sf.statements) {
    if (ts.isExpressionStatement(s) && ts.isBinaryExpression(s.expression) && s.expression.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(s.expression.left) && ts.isIdentifier(s.expression.left.expression)) {
      const prop = s.expression.left.name.text, comp = s.expression.left.expression.text;
      if (prop === "propTypes") { stmtOut.set(s, ""); notes.rule("react/props-types"); }
      if (prop === "defaultProps" && ts.isObjectLiteralExpression(s.expression.right)) {
        const m = new Map();
        for (const p of s.expression.right.properties) if (ts.isPropertyAssignment(p)) m.set(p.name.getText(sf), p.initializer.getText(sf));
        defaultProps.set(comp, m);
        stmtOut.set(s, "");
        notes.add(s, "react/props-default", `${comp}.defaultProps became \`??\` defaults where the props are read`);
      }
    }
  }

  const functions = [];
  const findFunctions = (n) => {
    if ((ts.isFunctionDeclaration(n) || ts.isArrowFunction(n) || ts.isFunctionExpression(n)) && n.body) {
      const name = fnName(n);
      if (name && ((capitalized(name) && (containsJsx(n.body) || usesHooks(n.body))) || /^use[A-Z0-9]/.test(name) || (name === "default" && containsJsx(n.body)))) functions.push({ fn: n, name, hook: /^use[A-Z0-9]/.test(name) });
    }
    if (ts.isClassDeclaration(n) && n.heritageClauses?.some((h) => /Component|PureComponent/.test(h.getText(sf)))) notes.add(n, "react/render-class-component", `class component ${n.name?.text ?? ""}: rewrite it as a function, then convert again`);
    ts.forEachChild(n, findFunctions);
  };
  findFunctions(sf);
  const isComponentFn = new Set(functions.map((f) => f.fn));
  const hookFns = new Set(functions.filter((f) => f.hook).map((f) => f.fn));
  for (const { fn, name, hook } of functions) analyse(fn, name, hook);

  function analyse(fn, name, hook) {
    const b = new Map();
    scopes.set(fn, b);
    // props: a destructured first parameter becomes `props`
    const p0 = fn.parameters[0];
    const defaults = defaultProps.get(name);
    if (!hook && p0 && ts.isObjectBindingPattern(p0.name)) {
      for (const el of p0.name.elements) {
        if (el.dotDotDotToken) { b.set(el.name.text, { kind: "rest", exclude: p0.name.elements.filter((e) => !e.dotDotDotToken).map((e) => (e.propertyName ?? e.name).getText(sf)) }); notes.add(el, "react/props-rest", "the rest props are read once"); continue; }
        if (!ts.isIdentifier(el.name)) { notes.add(el, "react/props-destructure", "nested destructuring of a prop: read it from props where it is used"); continue; }
        const key = (el.propertyName ?? el.name).getText(sf);
        b.set(el.name.text, { kind: "prop", key, init: el.initializer ? el.initializer : null, initText: !el.initializer && defaults?.get(key) });
      }
      notes.rule("react/props-destructure");
    } else if (!hook && p0 && ts.isIdentifier(p0.name) && defaults) {
      b.set(p0.name.text, { kind: "props-object", defaults });
    }
    if (fn.parameters[1] && ts.isCallExpression(fn.parent) && isHook(fn.parent, "forwardRef")) {
      const r = fn.parameters[1];
      if (ts.isIdentifier(r.name)) b.set(r.name.text, { kind: "forwarded-ref" });
      notes.add(fn.parent, "react/ref-forwardRef", "forwardRef: the ref is now props.ref");
    }
    // functions inside taking a React event: e.target → e.currentTarget (typed by the converted event type)
    const evParams = (n) => {
      if (ts.isFunctionLike(n) && n !== fn && n.parameters) for (const p of n.parameters) if (p.type && ts.isTypeReferenceNode(p.type) && ts.isIdentifier(p.name) && /^(React\.)?(ChangeEvent|FormEvent|InputEvent)$/.test(p.type.typeName.getText(sf))) { const eb = scopes.get(n) ?? new Map(); eb.accessorScope = true; eb.set(p.name.text, { kind: "event", cast: null }); scopes.set(n, eb); }
      ts.forEachChild(n, evParams);
    };
    if (fn.body) evParams(fn.body);
    if (!ts.isBlock(fn.body)) return;
    const stmts = fn.body.statements;
    const guards = [];
    for (let i = 0; i < stmts.length; i++) {
      const s = stmts[i];
      if (ts.isVariableStatement(s)) {
        for (const d of s.declarationList.declarations) declaration(d, s, b, hook);
      } else if (ts.isExpressionStatement(s) && ts.isCallExpression(s.expression) && isHook(s.expression, ["useEffect", "useLayoutEffect", "useInsertionEffect"])) {
        b.effects ??= [];
      } else if (ts.isExpressionStatement(s) && ts.isCallExpression(s.expression) && isHook(s.expression, ["useImperativeHandle", "useDebugValue"])) {
        notes.add(s, "react/ref-forwardRef", `${meaning(s.expression.expression).name}: pass an object or callback prop instead`);
      } else if (!hook && ts.isIfStatement(s) && !s.elseStatement && returnsOnly(s.thenStatement)) {
        guards.push(s);
      }
    }
    const last = stmts[stmts.length - 1];
    if (!hook && guards.length && last && ts.isReturnStatement(last)) bodies.set(fn, { guards, last });
  }
  function returnsOnly(st) {
    if (ts.isReturnStatement(st)) return true;
    return ts.isBlock(st) && st.statements.length === 1 && ts.isReturnStatement(st.statements[0]);
  }

  /** One `const …` in a component body. */
  function declaration(d, stmt, b, hook) {
    const init = d.initializer;
    const call = init && ts.isCallExpression(init) ? init : null;
    const m = call ? meaning(call.expression) : null;
    const names = boundNames(ts, d.name);
    // useState
    if (m?.lib === "react" && m.name === "useState" && ts.isArrayBindingPattern(d.name)) {
      const first = d.name.elements[0] && !ts.isOmittedExpression(d.name.elements[0]) ? d.name.elements[0] : null;
      const set = d.name.elements[1] && !ts.isOmittedExpression(d.name.elements[1]) ? d.name.elements[1].name.getText(sf) : null;
      let v = first && ts.isIdentifier(first.name) ? first.name.text : null;
      if (first && !v) {
        // const [{ a, b }, setS] = useState(…): the state gets a name; each destructured name is a member read
        v = nameFor(d, () => uniqueName("state", taken));
        const pat = first.name;
        const simple = pat.elements.every((el) => !ts.isOmittedExpression(el) && !el.dotDotDotToken && ts.isIdentifier(el.name) && (!el.propertyName || ts.isIdentifier(el.propertyName)));
        if (simple) {
          pat.elements.forEach((el, i) => b.set(el.name.text, { kind: "state-member", of: v, path: ts.isObjectBindingPattern(pat) ? `.${(el.propertyName ?? el.name).text}` : `[${i}]`, init: el.initializer ?? null }));
          notes.rule("react/state-destructure");
        } else {
          b.readOnce ??= new Set(); b.readOnce.add(d);
          notes.add(stmt, "react/state-destructure", `the destructured state is read once here (rest or nested pattern): read $${v} where the values are used`);
        }
        b.stateNames ??= new Map(); b.stateNames.set(d, v);
      }
      if (v) b.set(v, { kind: "state" });
      if (set) b.set(set, { kind: "setter", of: v ?? uniqueName("state", taken) });
      notes.rule("react/state-useState");
      return;
    }
    if (m?.lib === "react" && m.name === "useReducer" && ts.isArrayBindingPattern(d.name)) {
      const [v, dispatch] = d.name.elements.map((e) => (ts.isOmittedExpression(e) ? null : e.name.getText(sf)));
      if (v) b.set(v, { kind: "state" });
      notes.rule("react/state-useReducer");
      void dispatch;
      return;
    }
    if (m?.lib === "react" && m.name === "useRef" && ts.isIdentifier(d.name)) { b.set(d.name.text, { kind: "ref", type: call.typeArguments?.[0]?.getText(sf) }); notes.rule("react/ref-useRef"); return; }
    if (m?.lib === "react" && m.name === "useMemo" && ts.isIdentifier(d.name)) { b.set(d.name.text, { kind: "derived", sig: readsSignal(call.arguments[0], b) }); notes.rule("react/derived-useMemo"); return; }
    if (m?.lib === "react" && m.name === "useCallback") { notes.rule("react/callback-useCallback"); return; }
    if (m?.lib === "react" && m.name === "useId") { notes.rule("react/hook-useId"); return; }
    if (m?.lib === "react" && (m.name === "useTransition" || m.name === "useDeferredValue")) { notes.add(stmt, "react/hook-transition", `${m.name}: March updates only what changed; the value is used as is`); if (m.name === "useDeferredValue" && ts.isIdentifier(d.name)) b.set(d.name.text, { kind: "alias", expr: call.arguments[0] }); if (ts.isArrayBindingPattern(d.name)) { const [pending, start] = d.name.elements.map((e) => (ts.isOmittedExpression(e) ? null : e.name.getText(sf))); if (pending) b.set(pending, { kind: "const", text: "false" }); if (start) b.set(start, { kind: "const", text: "((fn: () => void) => fn())" }); } return; }
    if (m?.lib === "react" && m.name === "useContext") {
      notes.rule("react/context-use");
      if (ts.isObjectBindingPattern(d.name)) { const base = lowerFirst(call.arguments[0]?.getText(sf).replace(/Context$/, "") || "ctx"); const members = new Set(d.name.elements.map((e) => e.name.getText(sf))); const obj = nameFor(d, () => uniqueName(members.has(base) || taken.has(base) ? `${base}Ctx` : base, taken)); memberBindings(d.name, b, obj); b.objects ??= new Map(); b.objects.set(d, obj); }
      return;
    }
    if (m?.lib === "router") {
      if (m.name === "useNavigate") { for (const n of names) b.set(n, { kind: "navigate" }); stmtOut.set(stmt, ""); notes.rule("react/lib-router-navigate"); return; }
      if (m.name === "useParams") { if (ts.isObjectBindingPattern(d.name)) for (const el of d.name.elements) b.set(el.name.getText(sf), { kind: "param", key: (el.propertyName ?? el.name).getText(sf) }); else for (const n of names) b.set(n, { kind: "params" }); stmtOut.set(stmt, ""); notes.rule("react/lib-router-params"); return; }
      if (m.name === "useLocation") { for (const n of names) b.set(n, { kind: "location" }); stmtOut.set(stmt, ""); return; }
      if (m.name === "useSearchParams" && ts.isArrayBindingPattern(d.name)) { const [sp, set] = d.name.elements.map((e) => (ts.isOmittedExpression(e) ? null : e.name.getText(sf))); if (sp) b.set(sp, { kind: "search" }); if (set) b.set(set, { kind: "setSearch" }); stmtOut.set(stmt, ""); notes.add(stmt, "react/lib-router-search", "useSearchParams: sp.get(k) became query()[k]; check the writes (setQuery)"); return; }
    }
    if (m?.lib === "query" && (m.name === "useQuery" || m.name === "useSuspenseQuery")) {
      const keyName = queryKeyName(call);
      let obj;
      if (ts.isObjectBindingPattern(d.name)) {
        const dataEl = d.name.elements.find((e) => (e.propertyName ?? e.name).getText(sf) === "data");
        // the data alias (`data: user`) stays the data (`userQuery()`): the query object gets a name of its own
        obj = nameFor(d, () => uniqueName(dataEl && dataEl.propertyName ? `${dataEl.name.getText(sf)}Query` : `${keyName}Query`, taken));
        for (const el of d.name.elements) b.set(el.name.getText(sf), { kind: "query-member", obj, key: (el.propertyName ?? el.name).getText(sf) });
      } else obj = d.name.getText(sf);
      b.set(obj, { kind: "query", obj });
      b.objects ??= new Map(); b.objects.set(d, obj);
      notes.rule("react/lib-query");
      return;
    }
    if (m?.lib === "query" && m.name === "useMutation") {
      let obj;
      if (ts.isObjectBindingPattern(d.name)) {
        const mut = d.name.elements.find((e) => /^mutate(Async)?$/.test((e.propertyName ?? e.name).getText(sf)));
        obj = nameFor(d, () => (mut && mut.propertyName ? mut.name.getText(sf) : uniqueName("mutate", taken)));
        for (const el of d.name.elements) b.set(el.name.getText(sf), { kind: "mutation-member", obj, key: (el.propertyName ?? el.name).getText(sf) });
      } else obj = d.name.getText(sf);
      b.set(obj, { kind: "mutation", obj });
      b.objects ??= new Map(); b.objects.set(d, obj);
      notes.rule("react/lib-mutation");
      return;
    }
    if (m?.lib === "query" && m.name === "useQueryClient") { for (const n of names) b.set(n, { kind: "query-client" }); stmtOut.set(stmt, ""); notes.add(stmt, "react/lib-query", "useQueryClient: a mutation's `invalidates` option replaces invalidateQueries"); return; }
    if (m?.lib === "i18next" && m.name === "useTranslation") { stmtOut.set(stmt, ""); imports.add("march", "t"); notes.rule("react/lib-i18next"); return; }
    // custom hooks
    if (call && ts.isIdentifier(call.expression) && /^use[A-Z0-9]/.test(call.expression.text) && !m) {
      const hookName = call.expression.text;
      if (ts.isObjectBindingPattern(d.name)) {
        const base = lowerFirst(hookName.slice(3)) || "hook";
        const members = new Set(d.name.elements.map((e) => e.name.getText(sf)));
        const obj = nameFor(d, () => uniqueName(members.has(base) || taken.has(base) ? `${base}Api` : base, taken));
        memberBindings(d.name, b, obj);
        b.objects ??= new Map(); b.objects.set(d, obj);
        notes.rule("react/hook-custom");
      } else if (ts.isArrayBindingPattern(d.name)) {
        const acc = arrayHooks.get(hookName);
        d.name.elements.forEach((e, i) => { if (!ts.isOmittedExpression(e) && ts.isIdentifier(e.name) && acc?.has(i)) b.set(e.name.text, { kind: "accessor" }); });
        if (!acc) notes.add(stmt, "react/hook-custom", `${hookName}() returns an array: values in it that change must be accessors (call them)`);
      }
      return;
    }
    // derived values: a const computed from state or props in the render body
    if (!hook && init && ts.isIdentifier(d.name) && stmt.declarationList.flags & ts.NodeFlags.Const && !isFunctionish(init) && !isJsx(init) && readsReactive(init, b)) {
      b.set(d.name.text, { kind: "derived", sig: readsSignal(init, b), plain: true });
      notes.rule("react/derived-render");
      return;
    }
    if (!hook && init && ts.isObjectBindingPattern(d.name) && ts.isIdentifier(init) && b.get(init.text)?.kind === undefined && isPropsParam(init)) {
      // const { a, b } = props
      for (const el of d.name.elements) if (ts.isIdentifier(el.name)) b.set(el.name.text, { kind: "prop", key: (el.propertyName ?? el.name).getText(sf), init: el.initializer ?? null, via: init.text });
      stmtOut.set(stmt, "");
      notes.rule("react/props-destructure");
    }
  }
  function memberBindings(pattern, b, obj) {
    for (const el of pattern.elements) {
      if (el.dotDotDotToken) { b.set(el.name.getText(sf), { kind: "alias-text", text: obj }); continue; }
      b.set(el.name.getText(sf), { kind: "member", obj, key: (el.propertyName ?? el.name).getText(sf) });
    }
  }
  function isPropsParam(id) {
    for (let p = id.parent; p; p = p.parent) if (isComponentFn.has(p)) return p.parameters[0] && ts.isIdentifier(p.parameters[0].name) && p.parameters[0].name.text === id.text;
    return false;
  }
  function queryKeyName(call) {
    const a0 = call.arguments[0];
    let key = a0 && ts.isObjectLiteralExpression(a0) ? a0.properties.find((p) => p.name?.getText(sf) === "queryKey")?.initializer : a0;
    if (key && ts.isArrayLiteralExpression(key)) key = key.elements[0];
    return key && ts.isStringLiteralLike(key) ? camel(key.text) : "data";
  }
  function unparen(n) { while (n && ts.isParenthesizedExpression(n)) n = n.expression; return n; }
  function isFunctionish(n) { return ts.isArrowFunction(n) || ts.isFunctionExpression(n); }
  function isJsx(n) { while (ts.isParenthesizedExpression(n)) n = n.expression; return ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n); }
  /** Does the expression read a binding that changes (state, props, derived, context…)? */
  function readsReactive(n, b) {
    let found = false;
    const v = (x) => {
      if (found) return;
      if (ts.isIdentifier(x) && isReference(ts, x)) { const k = b.get(x.text)?.kind; if (k && !["ref", "navigate", "setter", "const", "setSearch", "query-client"].includes(k)) found = true; }
      if (ts.isPropertyAccessExpression(x) && ts.isIdentifier(x.expression) && isPropsParam(x.expression)) found = true;
      if (!found) ts.forEachChild(x, v);
    };
    v(n);
    return found;
  }
  /** Does it read a `$` signal (state or a derived value that is one)? */
  function readsSignal(n, b) {
    let found = false;
    const v = (x) => { if (found) return; if (ts.isIdentifier(x) && isReference(ts, x)) { const e = b.get(x.text); if (e && (e.kind === "state" || e.kind === "state-member" || (e.kind === "derived" && e.sig))) found = true; } if (!found) ts.forEachChild(x, v); };
    if (n) v(n);
    return found;
  }

  // same-file hooks: which array return positions are accessors (needed before their callers are analysed again)
  for (const { fn, name, hook } of functions) if (hook) {
    const b = scopes.get(fn);
    let ret = ts.isBlock(fn.body) ? fn.body.statements.find((s) => ts.isReturnStatement(s))?.expression : fn.body;
    while (ret && (ts.isAsExpression(ret) || ts.isParenthesizedExpression(ret))) ret = ret.expression;
    if (ret && ts.isArrayLiteralExpression(ret)) arrayHooks.set(name, new Set(ret.elements.map((e, i) => (ts.isIdentifier(e) && ["state", "derived", "prop"].includes(b.get(e.text)?.kind) ? i : -1)).filter((i) => i >= 0)));
  }
  // re-analyse the components that destructure an array from a same-file hook
  if (arrayHooks.size) for (const { fn, name, hook } of functions) analyse(fn, name, hook);

  // ── 3. resolve an identifier to its binding (walking out through scopes, stopping at a shadowing declaration)
  function resolve(id) {
    const name = id.text;
    let child = id;
    for (let p = id.parent; p; child = p, p = p.parent) {
      const b = scopes.get(p);
      if (b) {
        if (b.has(name)) return b.get(name);
        if (isComponentFn.has(p) || b.accessorScope) {
          // the component's own params/body declarations that are not tracked are plain locals
          if (declaredIn(ts, p).includes(name)) return null;
          continue;
        }
      }
      if (p !== id.parent && (ts.isFunctionLike(p) || ts.isBlock(p) || ts.isForStatement(p) || ts.isForOfStatement(p) || ts.isForInStatement(p) || ts.isCatchClause(p))) {
        if (ts.isBlock(p) && isComponentFn.has(p.parent)) continue; // the component's body block: handled at the function
        if (declaredIn(ts, p).includes(name)) return null;
      }
      void child;
    }
    return null;
  }
  const componentOf = (n) => { for (let p = n.parent; p; p = p.parent) if (isComponentFn.has(p)) return p; return null; };

  // ── 4. rewrite
  const { emit, splice, src } = rewriter(ts, sf, rule);

  function propRead(e) {
    const base = `${e.via ?? "props"}.${e.key}`;
    if (e.init) return `(${base} ?? ${emit(e.init)})`;
    if (e.initText) return `(${base} ?? ${e.initText})`;
    return base;
  }
  /** The March text of a read of binding `e` (an identifier in expression position). */
  function readOf(e, id) {
    switch (e.kind) {
      case "state": return `$${id.text}`;
      case "state-member": return e.init ? `($${e.of}${e.path} ?? ${emit(e.init)})` : `$${e.of}${e.path}`;
      case "derived": return e.sig ? `$${id.text}` : `${id.text}()`;
      case "prop": return propRead(e);
      case "member": return `${e.obj}.${e.key}`;
      case "alias-text": return e.text;
      case "accessor": return `${id.text}()`;
      case "accessor-member": return `${e.item}().${e.key}`;
      case "param": imports.add("march/router", "params"); return `params().${e.key}`;
      case "params": imports.add("march/router", "params"); return "params()";
      case "navigate": imports.add("march/router", "navigate"); return "navigate";
      case "query-member": return queryMember(e.obj, e.key);
      case "query": return e.obj;
      case "mutation-member": return mutationMember(e.obj, e.key);
      case "setter": notes.add(id, "react/state-useState", `${id.text} is passed on as a value: it became $${e.of}.set (a caller that passes an updater function needs $${e.of}.update)`); return `$${e.of}.set`;
      case "forwarded-ref": return "props.ref";
      case "const": return e.text;
      case "alias": return emit(e.expr);
      case "location": notes.add(id, "react/lib-router-navigate", "useLocation(): use path() / hash() / query() from march/router"); return id.text;
      default: return undefined;
    }
  }
  /** A read that TypeScript had narrowed to present in the React code: a signal or accessor read is a call, which
   * TypeScript does not narrow, so it gets a non-null mark. */
  const LOST_NARROWING = new Set(["state", "state-member", "derived", "accessor", "accessor-member", "query-member"]);
  function markPresent(e, id, t) {
    if (!typed || !LOST_NARROWING.has(e.kind) || t === id.text || isAssignTarget(id) || !presentHere(id)) return t;
    notes.rule("react/state-narrowed");
    return /^[\w$.]+(\(\))?$/.test(t) ? `${t}!` : `(${t})!`;
  }
  function queryMember(obj, key) {
    switch (key) {
      case "data": return `${obj}()`;
      case "isLoading": case "isPending": case "isInitialLoading": return `${obj}.loading()`;
      case "isFetching": case "isRefetching": return `${obj}.refreshing()`;
      case "error": return `${obj}.error()`;
      case "isError": return `!!${obj}.error()`;
      case "isSuccess": return `(${obj}() !== undefined)`;
      case "refetch": return `${obj}.refetch`;
      default: notes.add(null, "react/lib-query", `useQuery().${key} has no direct March form`); return `${obj}.${key}`;
    }
  }
  function mutationMember(obj, key) {
    switch (key) {
      case "mutate": case "mutateAsync": return obj;
      case "isPending": case "isLoading": return `${obj}.pending()`;
      case "error": return `${obj}.error()`;
      case "isError": return `!!${obj}.error()`;
      default: notes.add(null, "react/lib-mutation", `useMutation().${key} has no direct March form`); return `${obj}.${key}`;
    }
  }

  function rule(node, emit) {
    if (skip.has(node)) return "";
    if (stmtOut.has(node)) return stmtOut.get(node);
    if (ts.isImportDeclaration(node) && dropImports.has(node)) return "";
    if (ts.isSourceFile(node)) return undefined;

    // functions: components and hooks
    if (isComponentFn.has(node)) return componentFn(node);

    if (ts.isVariableDeclaration(node) && node.type && node.initializer && isComponentFn.has(unwrapCalls(node.initializer)) && /\b(React\.)?(FC|FunctionComponent|VFC)\b/.test(node.type.getText(sf))) return `${node.name.getText(sf)} = ${emit(node.initializer)}`;
    // const statements inside components
    if (ts.isVariableStatement(node)) {
      const fn = node.parent && ts.isBlock(node.parent) && isComponentFn.has(node.parent.parent) ? node.parent.parent : null;
      if (fn) return variableStatement(node, scopes.get(fn));
    }
    if (ts.isExpressionStatement(node) && ts.isCallExpression(node.expression) && isHook(node.expression, ["useEffect", "useLayoutEffect", "useInsertionEffect"])) return effectStatement(node.expression);
    if (ts.isExpressionStatement(node) && ts.isCallExpression(node.expression) && isHook(node.expression, ["useImperativeHandle", "useDebugValue"])) return `// ${src(node)}  (march-convert: see note)`;
    // a hook's returned state stays live: getters (objects) and accessors (arrays)
    if (ts.isReturnStatement(node) && node.expression && node.parent && ts.isBlock(node.parent) && hookFns.has(node.parent.parent)) {
      const live = liveValue(node.expression, scopes.get(node.parent.parent));
      if (live !== undefined) return `return ${live}`;
    }

    // identifiers
    if (ts.isIdentifier(node) && isReference(ts, node)) {
      const e = resolve(node);
      if (e) {
        const t = readOf(e, node);
        if (t !== undefined && typed && narrowed.has(e) && (ts.isJsxExpression(node.parent) || (ts.isCallExpression(node.parent) && node.parent.arguments.includes(node)))) return `${t}!`;
        if (t !== undefined) return markPresent(e, node, t);
      }
      return undefined;
    }
    // a value proven present by an enclosing condition: member reads stay safe while the branch goes away
    if (ts.isPropertyAccessExpression(node) && !node.questionDotToken && ts.isIdentifier(node.expression) && isReference(ts, node.expression) && !isAssignTarget(node)) {
      const e = resolve(node.expression);
      if (e && narrowed.has(e)) { const t = readOf(e, node.expression); if (t !== undefined && t !== node.expression.text) return `${t}?.${node.name.text}`; }
    }
    if (ts.isShorthandPropertyAssignment(node)) {
      const e = resolve(node.name);
      if (e) { const t = readOf(e, node.name); if (t !== undefined && t !== node.name.text) return `${node.name.text}: ${markPresent(e, node.name, t)}`; }
      return undefined;
    }
    // props.size with defaultProps
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression)) {
      const e = resolve(node.expression);
      if (e?.kind === "props-object" && e.defaults.has(node.name.text) && !isAssignTarget(node)) return `(${node.expression.text}.${node.name.text} ?? ${e.defaults.get(node.name.text)})`;
      if (e?.kind === "query" && !isCallee(node)) return queryMember(e.obj, node.name.text);
      if (e?.kind === "query" && isCallee(node) && node.name.text === "refetch") return `${e.obj}.refetch`;
      if (e?.kind === "mutation") return mutationMember(e.obj, node.name.text);
      if (e?.kind === "search" && node.name.text === "get") return undefined;
      if (e?.kind === "location") { if (node.name.text === "pathname") { imports.add("march/router", "path"); return "path()"; } if (node.name.text === "hash") { imports.add("march/router", "hash"); return "hash()"; } }
      if (e?.kind === "event" && node.name.text === "target" && ts.isPropertyAccessExpression(node.parent) && node.parent.expression === node && e.form !== false) return e.cast ? `(${node.expression.text}.currentTarget as ${e.cast})` : `${node.expression.text}.currentTarget`;
      if (e?.kind === "event" && node.name.text === "currentTarget" && e.ctCast && ts.isPropertyAccessExpression(node.parent) && node.parent.expression === node) { notes.rule("react/event-target"); return `(${node.expression.text}.currentTarget as ${e.ctCast})`; }
      if (e?.kind === "ref" && node.name.text === "current") return undefined;
    }
    if (ts.isCallExpression(node)) return callExpr(node, emit);
    if (ts.isTypeReferenceNode(node)) return typeRef(node);
    // children are optional in March (a component reads them when it renders them)
    if (ts.isPropertySignature(node) && node.name.getText(sf) === "children" && !node.questionToken && node.type && /\b(ReactNode|ReactElement|ReactChild|JSX\.Element)\b/.test(node.type.getText(sf))) return splice(node).replace(/^children(\s*):/, "children?$1:");
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node)) return jsxElement(node);
    if (ts.isJsxExpression(node) && node.parent && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))) {
      if (!node.expression) return undefined;
      const j = jsxify(node.expression);
      return j.jsx ? j.text : `{${j.text}}`;
    }
    return undefined;
  }

  /** An object or array literal handed out of a component or hook: values that change become getters / accessors. */
  function liveValue(expr, b) {
    let e = expr;
    while (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression?.(e)) e = e.expression;
    const live = (x) => !isFunctionish(x) && readsReactive(x, b) && !(ts.isIdentifier(x) && ["setter", "ref", "navigate"].includes(b.get(x.text)?.kind));
    if (ts.isObjectLiteralExpression(e)) {
      if (!e.properties.some((p) => (ts.isShorthandPropertyAssignment(p) && live(p.name)) || (ts.isPropertyAssignment(p) && live(p.initializer)))) return undefined;
      const parts = e.properties.map((p) => {
        if (ts.isShorthandPropertyAssignment(p) && live(p.name)) return `get ${p.name.text}() { return ${emit(p.name)} }`;
        if (ts.isPropertyAssignment(p) && live(p.initializer)) return `get ${p.name.getText(sf)}() { return ${emit(p.initializer)} }`;
        return emit(p);
      });
      return `{ ${parts.join(", ")} }`;
    }
    if (ts.isArrayLiteralExpression(e)) {
      if (!e.elements.some(live)) return undefined;
      return `[${e.elements.map((x) => (live(x) ? `() => ${emit(x)}` : emit(x))).join(", ")}] as const`.replace(/ as const$/, typed ? " as const" : "");
    }
    return undefined;
  }
  function unwrapCalls(n) { while (n && (ts.isCallExpression(n) || ts.isParenthesizedExpression(n))) n = ts.isCallExpression(n) ? n.arguments[0] : n.expression; return n; }
  const NARROWABLE = new Set(["state", "state-member", "derived", "prop", "member", "query-member", "accessor", "accessor-member"]);
  function bindingOf(id) { const e = ts.isIdentifier(id) ? resolve(id) : null; return e && NARROWABLE.has(e.kind) ? e : null; }
  const isNullLit = (x) => x.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(x) && x.text === "undefined");
  /** Bindings a condition proves present (x, x !== null, a && b) or, with absent = true, proves missing (!x, x === null). */
  function proven(cond, absent = false) {
    let c = cond;
    while (ts.isParenthesizedExpression(c)) c = c.expression;
    const K = ts.SyntaxKind;
    if (!absent && ts.isIdentifier(c)) return [bindingOf(c)].filter(Boolean);
    if (absent && ts.isPrefixUnaryExpression(c) && c.operator === K.ExclamationToken) return proven(c.operand, false);
    if (!absent && ts.isPrefixUnaryExpression(c) && c.operator === K.ExclamationToken) return proven(c.operand, true);
    if (ts.isBinaryExpression(c)) {
      const op = c.operatorToken.kind;
      const side = isNullLit(c.right) ? c.left : isNullLit(c.left) ? c.right : null;
      if (side && ts.isIdentifier(side) && ((!absent && (op === K.ExclamationEqualsEqualsToken || op === K.ExclamationEqualsToken)) || (absent && (op === K.EqualsEqualsEqualsToken || op === K.EqualsEqualsToken)))) return [bindingOf(side)].filter(Boolean);
      if (!absent && op === K.AmpersandAmpersandToken) return [...proven(c.left), ...proven(c.right)];
      if (absent && op === K.BarBarToken) return [...proven(c.left, true), ...proven(c.right, true)];
    }
    return [];
  }
  function narrowing(list, fn) {
    const added = list.filter((e) => !narrowed.has(e));
    for (const e of added) narrowed.add(e);
    try { return fn(); } finally { for (const e of added) narrowed.delete(e); }
  }
  function isCallee(n) { return ts.isCallExpression(n.parent) && n.parent.expression === n; }
  function isAssignTarget(n) { return ts.isBinaryExpression(n.parent) && n.parent.left === n && n.parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment; }

  function componentFn(fn) {
    const b = scopes.get(fn);
    const name = fnName(fn);
    let text = "";
    // parameters
    const p0 = fn.parameters[0];
    let params = fn.parameters.map((p) => emit(p));
    if (p0 && ts.isObjectBindingPattern(p0.name)) {
      const type = p0.type ? `: ${emit(p0.type)}` : "";
      params[0] = `props${type}`;
      const rest = p0.name.elements.find((e) => e.dotDotDotToken);
      if (rest) b.restDecl = `const { ${p0.name.elements.filter((e) => !e.dotDotDotToken).map((e) => `${(e.propertyName ?? e.name).getText(sf)}: _${(e.propertyName ?? e.name).getText(sf)}`).join(", ")}, ...${rest.name.getText(sf)} } = props`;
    }
    if (fn.parameters[1] && b.has(fn.parameters[1].name.getText?.(sf))) params = params.slice(0, 1);
    // React.FC<P> on the variable: the props get P
    const vd = fn.parent && ts.isVariableDeclaration(fn.parent) ? fn.parent : null;
    if (vd?.type && /\b(React\.)?(FC|FunctionComponent|VFC)\b/.test(vd.type.getText(sf))) {
      const arg = vd.type.typeArguments?.[0];
      if (arg && params.length && !fn.parameters[0].type) params[0] = `${params[0]}: ${emit(arg)}`;
      else if (arg && !params.length) params = [`props: ${emit(arg)}`];
    }
    const head = () => {
      // everything from the function's start to its parameter list, and from there to the body
      const start = fn.getStart(sf);
      const open = fn.parameters.pos, close = fn.parameters.end;
      const before = sf.text.slice(start, open);
      const afterParams = sf.text.slice(close, fn.body.getStart(sf));
      return `${before}${params.join(", ")}${afterParams}`;
    };
    if (!ts.isBlock(fn.body)) {
      const j = jsxify(fn.body);
      text = `${head()}${j.text}`;
    } else {
      const stmts = fn.body.statements;
      const info = bodies.get(fn);
      let body = "{";
      let pos = fn.body.getStart(sf) + 1;
      const lead = b.restDecl ? `\n  ${b.restDecl}` : "";
      body += lead;
      for (const s of stmts) {
        if (info && info.guards.includes(s)) { pos = s.end; continue; }
        if (info && s === info.last) { body += sf.text.slice(pos, s.getStart(sf)) + guardReturn(info); pos = s.end; continue; }
        const st = emit(s);
        if (st === "") { pos = s.end; continue; }
        body += sf.text.slice(pos, s.getStart(sf)) + st;
        pos = s.end;
      }
      body += sf.text.slice(pos, fn.body.end);
      text = `${head()}${body}`;
    }
    void name;
    return text;
  }

  /** `if (a) return A; if (b) return B; return C` → nested If/Else. */
  function guardReturn({ guards, last }) {
    const present = (n) => guards.slice(0, n).flatMap((g) => proven(g.expression, true));
    let inner = narrowing(present(guards.length), () => returnJsx(last.expression));
    for (let i = guards.length - 1; i >= 0; i--) {
      const g = guards[i];
      const r = ts.isReturnStatement(g.thenStatement) ? g.thenStatement : g.thenStatement.statements[0];
      const value = r.expression && !isNullish(r.expression) ? narrowing(present(i), () => childOf(r.expression)) : "";
      imports.add("march", "If");
      if (!value) { inner = `<If when={${negate(g.expression)}}>${inner.jsx ? inner.text : `{${inner.text}}`}</If>`; }
      else { imports.add("march", "Else"); inner = `<If when={${emit(g.expression)}}>${value}<Else>${inner.jsx ? inner.text : `{${inner.text}}`}</Else></If>`; }
      inner = { jsx: true, text: inner };
    }
    notes.rule("react/render-early-return");
    return `return (\n    ${inner.text}\n  )`;
  }
  function isNullish(e) { return e.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(e) && e.text === "undefined") || e.kind === ts.SyntaxKind.FalseKeyword; }
  function negate(cond) {
    let c = cond;
    while (ts.isParenthesizedExpression(c)) c = c.expression;
    if (ts.isPrefixUnaryExpression(c) && c.operator === ts.SyntaxKind.ExclamationToken) return emit(c.operand);
    return `!(${emit(cond)})`;
  }
  function returnJsx(expr) { return expr ? jsxify(expr) : { jsx: false, text: "null" }; }
  function childOf(expr) { const j = jsxify(expr); return j.jsx ? j.text : `{${j.text}}`; }

  /** An expression in a JSX child (or returned): conditionals and lists become If/Else and For. */
  function jsxify(expr) {
    let e = expr;
    while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (ts.isJsxElement(e) || ts.isJsxSelfClosingElement(e) || ts.isJsxFragment(e)) {
      const t = emit(e);
      return { jsx: !t.startsWith("{"), text: t };
    }
    if (ts.isConditionalExpression(e) && (jsxish(e.whenTrue) || jsxish(e.whenFalse))) {
      imports.add("march", "If");
      notes.rule("react/render-ternary");
      const a = isNullish(e.whenTrue) ? "" : narrowing(proven(e.condition), () => childOf(e.whenTrue)), b = isNullish(e.whenFalse) ? "" : narrowing(proven(e.condition, true), () => childOf(e.whenFalse));
      if (!a) return { jsx: true, text: `<If when={${negate(e.condition)}}>${b}</If>` };
      if (!b) return { jsx: true, text: `<If when={${emit(e.condition)}}>${a}</If>` };
      imports.add("march", "Else");
      return { jsx: true, text: `<If when={${emit(e.condition)}}>${a}<Else>${b}</Else></If>` };
    }
    if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && jsxish(e.right)) {
      imports.add("march", "If");
      notes.rule("react/render-and");
      return { jsx: true, text: `<If when={${emit(e.left)}}>${narrowing(proven(e.left), () => childOf(e.right))}</If>` };
    }
    const list = mapCall(e);
    if (list) return { jsx: true, text: forList(list) };
    return { jsx: false, text: emit(e) };
  }
  function jsxish(e) {
    while (e && ts.isParenthesizedExpression(e)) e = e.expression;
    if (!e) return false;
    if (isJsx(e)) return true;
    if (ts.isConditionalExpression(e)) return jsxish(e.whenTrue) || jsxish(e.whenFalse);
    if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return jsxish(e.right);
    return !!mapCall(e);
  }
  /** `list.map((item, i) => <li key=…/>)` with a callback that returns JSX. */
  function mapCall(e) {
    if (!ts.isCallExpression(e) || !ts.isPropertyAccessExpression(e.expression) || e.expression.name.text !== "map" || e.arguments.length !== 1) return null;
    const cb = e.arguments[0];
    if (!isFunctionish(cb)) return null;
    const ret = ts.isBlock(cb.body) ? cb.body.statements.find((s) => ts.isReturnStatement(s))?.expression : cb.body;
    if (!ret || !jsxish(ret)) return null;
    return { call: e, list: e.expression.expression, cb, ret, optional: !!e.expression.questionDotToken };
  }
  function forList({ list, cb, ret, optional }) {
    imports.add("march", "For");
    notes.rule("react/render-map");
    // the callback's parameters become accessors
    const b = new Map();
    b.accessorScope = true;
    scopes.set(cb, b);
    const [p0, p1] = cb.parameters;
    let itemName = "item";
    if (p0 && ts.isIdentifier(p0.name)) { itemName = p0.name.text; b.set(itemName, { kind: "accessor" }); }
    else if (p0 && ts.isObjectBindingPattern(p0.name)) {
      itemName = uniqueName("item", taken);
      for (const el of p0.name.elements) if (ts.isIdentifier(el.name)) b.set(el.name.text, { kind: "accessor-member", item: itemName, key: (el.propertyName ?? el.name).getText(sf) });
    }
    if (p1 && ts.isIdentifier(p1.name)) b.set(p1.name.text, { kind: "accessor" });
    // key
    let keyAttr = "";
    let r = ret;
    while (ts.isParenthesizedExpression(r)) r = r.expression;
    const opening = ts.isJsxElement(r) ? r.openingElement : ts.isJsxSelfClosingElement(r) ? r : null;
    const key = opening?.attributes.properties.find((a) => ts.isJsxAttribute(a) && a.name.getText(sf) === "key");
    if (key) {
      skip.add(key);
      const k = key.initializer && ts.isJsxExpression(key.initializer) ? key.initializer.expression : null;
      if (k && ts.isPropertyAccessExpression(k) && ts.isIdentifier(k.expression) && k.expression.text === itemName && p0 && ts.isIdentifier(p0.name)) keyAttr = ` key="${k.name.text}"`;
      else if (k && ts.isIdentifier(k) && p0 && ts.isObjectBindingPattern(p0.name) && b.get(k.text)?.kind === "accessor-member") keyAttr = ` key="${b.get(k.text).key}"`;
      else if (k && ts.isIdentifier(k) && (k.text === itemName || (p1 && k.text === p1.name.getText(sf)))) keyAttr = "";
      else if (k && p0 && ts.isIdentifier(p0.name)) keyAttr = ` key={(${itemName}${typed ? ": any" : ""}) => ${src(k)}}`;
      else if (k) notes.add(key, "react/render-map", "the list key could not be converted: March keys rows by the item itself");
    }
    const each = optional ? `${emit(list)} ?? []` : emit(list);
    const params = [itemName, p1 ? p1.name.getText(sf) : null].filter(Boolean).join(", ");
    let body;
    if (ts.isBlock(cb.body)) body = emit(cb.body);
    else { const j = jsxify(cb.body); body = j.text; }
    return `<For each={${each}}${keyAttr}>{(${params}) => ${body}}</For>`;
  }

  function variableStatement(stmt, b) {
    const parts = [];
    for (const d of stmt.declarationList.declarations) parts.push(declarationText(d, stmt, b));
    const kept = parts.filter((p) => p !== "");
    if (!kept.length) return "";
    return kept.join("\n  ") + (src(stmt).endsWith(";") && !kept[kept.length - 1].endsWith(";") ? ";" : "");
  }
  function declarationText(d, stmt, b) {
    const init = d.initializer;
    const call = init && ts.isCallExpression(init) ? init : null;
    const m = call ? meaning(call.expression) : null;
    const kw = stmt.declarationList.flags & ts.NodeFlags.Const ? "const" : "let";
    const tsType = (n) => (typed && n ? emit(n) : null);
    if (m?.lib === "react" && m.name === "useState" && ts.isArrayBindingPattern(d.name)) {
      const v = b.stateNames?.get(d) ?? (d.name.elements[0] && !ts.isOmittedExpression(d.name.elements[0]) ? d.name.elements[0].name.getText(sf) : b.get(d.name.elements[1]?.name?.getText(sf))?.of);
      let value = call.arguments[0] ? emit(call.arguments[0]) : "undefined";
      if (call.arguments[0] && isFunctionish(call.arguments[0])) { notes.rule("react/state-lazy"); const f = call.arguments[0]; value = ts.isBlock(f.body) ? `(${emit(f)})()` : emit(f.body); }
      const t = tsType(call.typeArguments?.[0]);
      // `x as A<B, C>`: the compiler ends a declaration at a comma outside brackets, so the cast goes in parentheses
      if (t) { notes.rule("react/state-typed"); value = `${wrapAs(value)} as ${t}`; if (topLevelComma(t)) value = `(${value})`; }
      const once = b.readOnce?.has(d) ? `\n  const ${emit(d.name.elements[0].name)} = $${v}` : "";
      return `let $${v} = ${value}${once}`;
    }
    if (m?.lib === "react" && m.name === "useReducer" && ts.isArrayBindingPattern(d.name)) {
      const [v, dispatch] = d.name.elements.map((e) => (ts.isOmittedExpression(e) ? null : e.name.getText(sf)));
      const [reducer, initArg, initFn] = call.arguments;
      const init0 = initFn ? `${emit(initFn)}(${emit(initArg)})` : emit(initArg);
      const actionType = typed ? `: Parameters<typeof ${emit(reducer)}>[1]` : "";
      return `let $${v} = ${init0}${dispatch ? `\n  const ${dispatch} = (action${actionType}) => { $${v} = ${emit(reducer)}($${v}, action) }` : ""}`;
    }
    if (m?.lib === "react" && m.name === "useRef" && ts.isIdentifier(d.name)) {
      const arg = call.arguments[0] ? emit(call.arguments[0]) : (typed ? "null" : "undefined");
      const t = tsType(call.typeArguments?.[0]);
      const a0 = call.arguments[0];
      const empty = !a0 || a0.kind === ts.SyntaxKind.NullKeyword ? " | null" : ts.isIdentifier(a0) && a0.text === "undefined" ? " | undefined" : "";
      const type = t ? `: { current: ${t}${empty} }` : "";
      return `${kw} ${d.name.text}${type} = { current: ${arg} }`;
    }
    if (m?.lib === "react" && m.name === "useMemo" && ts.isIdentifier(d.name)) return derivedText(d.name.text, call.arguments[0], b, tsType(call.typeArguments?.[0]));
    if (m?.lib === "react" && m.name === "useCallback") return `${kw} ${emit(d.name)}${d.type ? `: ${emit(d.type)}` : ""} = ${call.arguments[0] ? emit(call.arguments[0]) : "undefined"}`;
    if (m?.lib === "react" && m.name === "useId") return `${kw} ${emit(d.name)} = \`m-\${Math.random().toString(36).slice(2, 9)}\``;
    if (m?.lib === "react" && (m.name === "useTransition" || m.name === "useDeferredValue")) return "";
    if (m?.lib === "react" && m.name === "useContext") {
      imports.add("march", "useContext");
      const obj = b.objects?.get(d);
      return `${kw} ${obj ?? emit(d.name)} = useContext(${call.arguments.map(emit).join(", ")})`;
    }
    if (m?.lib === "query" && (m.name === "useQuery" || m.name === "useSuspenseQuery")) return queryText(b.objects.get(d), call);
    if (m?.lib === "query" && m.name === "useMutation") return mutationText(b.objects.get(d), call);
    if (b.objects?.has(d)) return `${kw} ${b.objects.get(d)} = ${emit(init)}`;
    if (ts.isIdentifier(d.name) && b.get(d.name.text)?.kind === "derived" && b.get(d.name.text).plain) {
      const t = d.type ? emit(d.type) : null;
      return derivedText(d.name.text, init, b, t, true);
    }
    return undefined === (void 0) ? `${kw} ${emit(d)}` : "";
  }
  /** A comma outside (), [], {} (inside type arguments: `Record<string, number>`)? */
  function topLevelComma(t) { let depth = 0; for (const c of t) { if ("([{".includes(c)) depth++; else if (")]}".includes(c)) depth--; else if (c === "," && depth === 0) return true; } return false; }
  function wrapAs(v) { return (/^[\w$.[\]"'`]+$/.test(v) || /^\[.*\]$/s.test(v) || /^\{.*\}$/s.test(v) ? v : `(${v})`); }
  /** A derived value: `const $x = …` when it reads a signal, else `const x = computed(() => …)` read as `x()`. */
  function derivedText(name, fnOrExpr, b, type, isExpr = false) {
    const e = b.get(name);
    let body;
    if (isExpr) body = emit(fnOrExpr);
    else if (fnOrExpr && isFunctionish(fnOrExpr)) body = ts.isBlock(fnOrExpr.body) ? `(() => ${emit(fnOrExpr.body)})()` : emit(fnOrExpr.body);
    else body = `${emit(fnOrExpr)}()`;
    if (e.sig) return `const $${name}${type ? `: ${type}` : ""} = ${body}`;
    imports.add("march", "computed");
    if (!isExpr && fnOrExpr && isFunctionish(fnOrExpr) && ts.isBlock(fnOrExpr.body)) return `const ${name} = computed(${type ? `(): ${type} => ` : "() => "}${emit(fnOrExpr.body)})`;
    return `const ${name} = computed(${type ? `(): ${type} => ` : "() => "}${wrapObj(body)})`;
  }
  function wrapObj(t) { return (t.trim().startsWith("{") ? `(${t})` : t); }

  function queryText(obj, call) {
    imports.add("march/data", "query");
    const a0 = call.arguments[0];
    let fn = "undefined", key = null, rest = [];
    if (a0 && ts.isObjectLiteralExpression(a0)) {
      for (const p of a0.properties) {
        const k = p.name?.getText(sf);
        if (k === "queryFn" && ts.isPropertyAssignment(p)) fn = emit(p.initializer);
        else if (k === "queryKey" && ts.isPropertyAssignment(p)) key = emit(p.initializer);
        else if (k === "staleTime" || k === "retry" || k === "enabled") rest.push(emit(p));
        else notes.add(p, "react/lib-query", `useQuery option ${k} has no direct March form`);
      }
    } else if (a0) { key = emit(a0); fn = call.arguments[1] ? emit(call.arguments[1]) : "undefined"; }
    const opts = [key ? `key: () => ${key}` : null, ...rest].filter(Boolean);
    if (rest.some((r) => r.startsWith("enabled"))) notes.add(call, "react/lib-query", "enabled: March queries run when they are read; check the condition");
    return `const ${obj} = query(${fn}${opts.length ? `, { ${opts.join(", ")} }` : ""})`;
  }
  function mutationText(obj, call) {
    imports.add("march/data", "mutation");
    const a0 = call.arguments[0];
    let fn = "undefined";
    if (a0 && ts.isObjectLiteralExpression(a0)) {
      const extra = [];
      for (const p of a0.properties) {
        const k = p.name?.getText(sf);
        if (k === "mutationFn" && ts.isPropertyAssignment(p)) fn = emit(p.initializer);
        else extra.push(p);
      }
      const on = extra.find((p) => p.name?.getText(sf) === "onSuccess");
      if (on && ts.isPropertyAssignment(on)) { fn = `async (input${typed ? ": Parameters<typeof _fn>[0]" : ""}) => { const result = await (${fn})(input); (${emit(on.initializer)})(result, input); return result }`; if (typed) fn = fn.replace("Parameters<typeof _fn>[0]", "any"); }
      for (const p of extra) if (p !== on) notes.add(p, "react/lib-mutation", `useMutation option ${p.name?.getText(sf)}: use mutation's own options (invalidates…)`);
    } else if (a0) fn = emit(a0);
    return `const ${obj} = mutation(${fn})`;
  }

  function effectStatement(call) {
    imports.add("march", "effect");
    const [fn, deps] = call.arguments;
    const m = meaning(call.expression);
    if (m.name !== "useEffect") notes.rule("react/effect-layout");
    let body;
    if (fn && isFunctionish(fn)) {
      if (ts.isBlock(fn.body)) {
        // `return cleanup` at the top of the effect → onCleanup(cleanup)
        const parts = [];
        let pos = fn.body.getStart(sf) + 1;
        for (const s of fn.body.statements) {
          parts.push(sf.text.slice(pos, s.getStart(sf)));
          if (ts.isReturnStatement(s) && s.expression) { imports.add("march", "onCleanup"); parts.push(`onCleanup(${emit(s.expression)})`); }
          else parts.push(emit(s));
          pos = s.end;
        }
        parts.push(sf.text.slice(pos, fn.body.end - 1));
        body = `{${parts.join("")}}`;
      } else if (isFunctionish(unparen(fn.body))) {
        // useEffect(() => () => cleanup, deps): the returned function is the cleanup
        imports.add("march", "onCleanup");
        body = `{ onCleanup(${emit(unparen(fn.body))}) }`;
      } else body = `{ ${emit(fn.body)} }`;
      if (fn.modifiers?.some((x) => x.kind === ts.SyntaxKind.AsyncKeyword)) notes.add(fn, "react/effect-deps", "an async effect: its cleanup is not registered");
    } else body = `{ ${fn ? emit(fn) : ""}() }`;
    if (deps && ts.isArrayLiteralExpression(deps) && deps.elements.length === 0) {
      imports.add("march", "untrack");
      notes.rule("react/effect-mount");
      return `effect(() => untrack(() => ${body}))`;
    }
    if (!deps) notes.add(call, "react/effect-every-render", "this effect had no dependency list (it ran after every render)");
    else notes.rule("react/effect-deps");
    return `effect(() => ${body})`;
  }

  function callExpr(node, emit) {
    const callee = node.expression;
    const m = meaning(callee);
    // setX(v)
    if (ts.isIdentifier(callee)) {
      const e = resolve(callee);
      if (e?.kind === "setter") {
        const a = node.arguments[0];
        let t;
        if (a && isFunctionish(a)) t = `$${e.of}.update(${emit(a)})`;
        else t = `$${e.of} = ${a ? emit(a) : "undefined"}`;
        const bare = ts.isExpressionStatement(node.parent) || (ts.isArrowFunction(node.parent) && node.parent.body === node && t.includes(".update("));
        return bare || t.includes(".update(") ? t : `(${t})`;
      }
      if (e?.kind === "navigate") {
        const a = node.arguments[0];
        if (a && ts.isPrefixUnaryExpression(a) && a.operator === ts.SyntaxKind.MinusToken) { imports.add("march/router", "back"); return "back()"; }
        imports.add("march/router", "navigate");
        const opts = node.arguments[1] && ts.isObjectLiteralExpression(node.arguments[1]) ? `, ${emit(node.arguments[1])}` : "";
        return `navigate(${a ? emit(a) : ""}${opts})`;
      }
      if (e?.kind === "setSearch") { imports.add("march/router", "setQuery"); return `setQuery(${node.arguments.map(emit).join(", ")})`; }
      if (e?.kind === "member" && false) return undefined;
    }
    if (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression)) {
      const e = resolve(callee.expression);
      if (e?.kind === "search" && callee.name.text === "get" && node.arguments[0]) { imports.add("march/router", "query", "routeQuery"); return `routeQuery()[${emit(node.arguments[0])}]`; }
      if (e?.kind === "query-client") { notes.add(node, "react/lib-query", "queryClient call: use the mutation's invalidates option or query.refetch()"); return `/* ${src(node)} */ undefined`; }
    }
    if (m?.lib === "react" && (m.name === "memo")) { notes.rule("react/props-memo"); return node.arguments[0] ? emit(node.arguments[0]) : ""; }
    if (m?.lib === "react" && m.name === "forwardRef") return node.arguments[0] ? emit(node.arguments[0]) : "";
    if (m?.lib === "react" && m.name === "createContext") { imports.add("march", "context"); notes.rule("react/context-create"); return `context${node.typeArguments ? `<${node.typeArguments.map(emit).join(", ")}>` : ""}(${node.arguments.map(emit).join(", ")})`; }
    if (m?.lib === "clsx") { notes.rule("react/lib-clsx"); return `[${node.arguments.map(emit).join(", ")}]`; }
    if (m?.lib === "react-dom" && (m.name === "createRoot" || m.name === "hydrateRoot")) return undefined;
    // createRoot(el).render(<App />) / ReactDOM.render(<App />, el)
    if (ts.isPropertyAccessExpression(callee) && callee.name.text === "render" && ts.isCallExpression(callee.expression) && ["createRoot", "hydrateRoot"].includes(meaning(callee.expression.expression)?.name)) {
      imports.add("march", "render");
      return `render(() => ${unwrapRoot(node.arguments[0])}, ${emit(callee.expression.arguments[0])})`;
    }
    if (m?.lib === "react-dom" && m.name === "render") { imports.add("march", "render"); return `render(() => ${unwrapRoot(node.arguments[0])}, ${emit(node.arguments[1])})`; }
    return undefined;
  }
  /** <React.StrictMode><App /></React.StrictMode> → <App /> */
  function unwrapRoot(el) {
    let e = el;
    while (e && ts.isParenthesizedExpression(e)) e = e.expression;
    if (e && ts.isJsxElement(e) && ["StrictMode", "QueryClientProvider", "BrowserRouter", "HashRouter"].includes(tagMeaning(e.openingElement.tagName)?.name)) {
      const kids = e.children.filter((c) => !(ts.isJsxText(c) && !c.text.trim()));
      if (kids.length === 1 && !ts.isJsxText(kids[0])) return unwrapRoot(ts.isJsxExpression(kids[0]) ? kids[0].expression : kids[0]);
    }
    return emit(el);
  }

  function typeRef(node) {
    const name = node.typeName.getText(sf);
    const short = reactNs && name.startsWith(`${reactNs}.`) ? name.slice(reactNs.length + 1) : name.startsWith("React.") ? name.slice(6) : libNames.get(name)?.lib === "react" ? libNames.get(name).name : null;
    if (!short) return undefined;
    const arg = (i) => (node.typeArguments?.[i] ? emit(node.typeArguments[i]) : null);
    notes.rule("react/type-node");
    switch (short) {
      case "ReactNode": case "ReactChild": case "ReactChildren": return "unknown";
      case "ReactElement": case "JSX.Element": return "JSX.Element";
      case "FC": case "FunctionComponent": case "VFC": return `(props: ${arg(0) ?? "{}"}) => unknown`;
      case "ComponentType": return `(props: ${arg(0) ?? "any"}) => unknown`;
      case "PropsWithChildren": return `${arg(0) ?? "{}"} & { children?: unknown }`;
      case "CSSProperties": return "Record<string, string | number>";
      case "Dispatch": return `(value: ${arg(0) ?? "unknown"}) => void`;
      case "SetStateAction": return `${arg(0) ?? "unknown"}`;
      case "RefObject": case "MutableRefObject": return `{ current: ${arg(0) ?? "unknown"}${short === "RefObject" ? " | null" : ""} }`;
      case "Ref": case "ForwardedRef": return `((el: ${arg(0) ?? "Element"}) => void) | { current: ${arg(0) ?? "Element"} | null } | null`;
      case "ChangeEvent": case "FormEvent": case "InputEvent": notes.rule("react/event-types"); return `Event & { currentTarget: ${arg(0) ?? "HTMLInputElement"} }`;
      case "MouseEvent": case "KeyboardEvent": case "FocusEvent": case "PointerEvent": case "DragEvent": case "TouchEvent": case "WheelEvent": case "ClipboardEvent": case "AnimationEvent": case "TransitionEvent": case "UIEvent":
        notes.rule("react/event-types"); return arg(0) ? `${short} & { currentTarget: ${arg(0)} }` : short;
      case "SyntheticEvent": return "Event";
      case "HTMLAttributes": case "InputHTMLAttributes": case "ButtonHTMLAttributes": case "AnchorHTMLAttributes": case "ComponentProps": case "ComponentPropsWithoutRef": case "ComponentPropsWithRef": case "HTMLProps": case "SVGProps":
        notes.add(node, "react/type-node", `${short}: March has no attribute type of this name; Record<string, unknown> is used`); return "Record<string, unknown>";
      default: notes.add(node, "react/type-node", `React type ${short} has no March form`); return "unknown";
    }
  }

  function jsxElement(node) {
    if (ts.isJsxFragment(node)) return `<>${node.children.map(emitChild).join("")}</>`;
    const opening = ts.isJsxElement(node) ? node.openingElement : node;
    const tagMean = tagMeaning(opening.tagName);
    let tag = opening.tagName.getText(sf);
    const native = /^[a-z]/.test(tag) && !tag.includes(".");
    // wrappers with nothing to draw in March
    if (tagMean && ["Fragment", "StrictMode"].includes(tagMean.name) && tagMean.lib === "react") {
      notes.rule("react/render-fragment");
      return ts.isJsxElement(node) ? `<>${node.children.map(emitChild).join("")}</>` : "";
    }
    if (tagMean && ["QueryClientProvider", "BrowserRouter", "HashRouter", "MemoryRouter"].includes(tagMean.name)) {
      notes.add(node, tagMean.lib === "router" ? "react/lib-router-routes" : "react/lib-query", `<${tag}> is not needed in March: its children are kept`);
      return ts.isJsxElement(node) ? `<>${node.children.map(emitChild).join("")}</>` : "";
    }
    if (tagMean?.lib === "router" && ["Routes", "Route", "Outlet"].includes(tagMean.name)) {
      notes.add(node, "react/lib-router-routes", `<${tag}>: move each route to a file in src/pages (or createRouter({ routes }))`);
      if (tagMean.name === "Outlet") { imports.add("march/router", "Outlet"); return "<Outlet />"; }
    }
    if (tagMean?.lib === "router" && (tagMean.name === "Link" || tagMean.name === "NavLink")) { imports.add("march/router", "Link"); tag = "Link"; notes.rule("react/lib-router-link"); }
    const attrs = attributes(opening, tag, native, node);
    if (attrs.html !== undefined) {
      notes.add(node, "react/jsx-dangerous-html", "dangerouslySetInnerHTML became sanitized nodes (march/dom/sanitize parseHtml)");
      imports.add("march/dom/sanitize", "parseHtml");
      return `<${tag}${attrs.text}>{parseHtml(${attrs.html})}</${tag}>`;
    }
    if (ts.isJsxSelfClosingElement(node)) return `<${tag}${attrs.text}${attrs.text && !attrs.text.endsWith(" ") ? " " : " "}/>`.replace(/\s+\/>$/, " />");
    return `<${tag}${attrs.text}>${node.children.map(emitChild).join("")}</${tag}>`;
  }
  function emitChild(c) {
    if (ts.isJsxText(c)) return c.getFullText(sf);
    if (ts.isJsxExpression(c)) {
      if (!c.expression) return sf.text.slice(c.getStart(sf), c.end); // {/* comment */}
      const j = jsxify(c.expression);
      return j.jsx ? j.text : `{${j.text}}`;
    }
    return emit(c);
  }

  function attributes(opening, tag, native, element) {
    const props = opening.attributes.properties;
    const out = [];
    let html;
    const byName = new Map(props.filter((a) => ts.isJsxAttribute(a)).map((a) => [a.name.getText(sf), a]));
    const inputType = byName.get("type")?.initializer && ts.isStringLiteral(byName.get("type").initializer) ? byName.get("type").initializer.text : null;
    // controlled inputs → bind:value / bind:checked
    const bound = new Set();
    if (native && ["input", "textarea", "select"].includes(tag)) {
      for (const [prop, field] of [["value", "value"], ["checked", "checked"]]) {
        const v = byName.get(prop), ch = byName.get("onChange") ?? byName.get("onInput");
        const ve = v?.initializer && ts.isJsxExpression(v.initializer) ? v.initializer.expression : null;
        const he = ch?.initializer && ts.isJsxExpression(ch.initializer) ? ch.initializer.expression : null;
        if (!ve || !he || !ts.isIdentifier(ve) || resolve(ve)?.kind !== "state" || !isFunctionish(he) || he.parameters.length !== 1) continue;
        const body = ts.isBlock(he.body) && he.body.statements.length === 1 && ts.isExpressionStatement(he.body.statements[0]) ? he.body.statements[0].expression : he.body;
        const pn = he.parameters[0].name.getText(sf);
        if (ts.isCallExpression(body) && ts.isIdentifier(body.expression) && resolve(body.expression)?.kind === "setter" && resolve(body.expression).of === ve.text && body.arguments.length === 1 && new RegExp(`^${pn}\\.(target|currentTarget)\\.${field}$`).test(src(body.arguments[0]))) {
          bound.add(v); bound.add(ch);
          out.push(` bind:${field}={$${ve.text}}`);
          notes.rule(field === "value" ? "react/event-bind-value" : "react/event-bind-checked");
        }
      }
    }
    for (const a of props) {
      if (skip.has(a) || bound.has(a)) continue;
      if (ts.isJsxSpreadAttribute(a)) { out.push(` {...${emit(a.expression)}}`); continue; }
      let name = a.name.getText(sf);
      const init = a.initializer;
      const value = () => (init ? (ts.isJsxExpression(init) ? (init.expression ? `{${emit(init.expression)}}` : "") : emit(init)) : "");
      if (name === "key") { notes.rule("react/jsx-key"); continue; }
      if (name === "dangerouslySetInnerHTML" && init && ts.isJsxExpression(init)) {
        const o = init.expression;
        const h = o && ts.isObjectLiteralExpression(o) ? o.properties.find((p) => p.name?.getText(sf) === "__html") : null;
        html = h && ts.isPropertyAssignment(h) ? emit(h.initializer) : `${emit(o)}.__html`;
        continue;
      }
      if (!native) {
        if (tag === "Link" && (name === "to")) name = "href";
        if (/\.Provider$/.test(tag) && name === "value" && init && ts.isJsxExpression(init) && init.expression) {
          const fn = componentOf(opening);
          const live = fn && liveValue(init.expression, scopes.get(fn));
          if (live !== undefined && live !== null) { out.push(` value={${live}}`); notes.rule("react/context-provider"); continue; }
        }
        if (tag === "Link" && /^(className|style|end|caseSensitive)$/.test(name) && typeof init?.expression !== "undefined" && isFunctionish(init.expression)) notes.add(a, "react/lib-router-link", `NavLink ${name} as a function: use Link's active styling`);
        out.push(` ${name}${init ? `=${value()}` : ""}`);
        continue;
      }
      if (name === "className") { name = "class"; notes.rule("react/jsx-className"); }
      else if (name === "htmlFor") { name = "for"; notes.rule("react/jsx-className"); }
      else if (name === "defaultValue") { name = "value"; notes.rule("react/jsx-defaultValue"); }
      else if (name === "defaultChecked") { name = "checked"; notes.rule("react/jsx-defaultValue"); }
      else if (ATTR_CASE[name]) { name = ATTR_CASE[name]; notes.rule("react/jsx-attr-case"); }
      else if (SVG_ATTR_CASE[name]) { name = SVG_ATTR_CASE[name]; notes.rule("react/jsx-attr-case"); }
      if (name === "ref" && init && ts.isJsxExpression(init) && init.expression && ts.isIdentifier(init.expression) && resolve(init.expression)?.kind === "ref") {
        const rt = typed ? `: ${resolve(init.expression).type ?? domType(tag)}` : "";
        out.push(` ref={(el${rt}) => (${init.expression.text}.current = el)}`);
        continue;
      }
      // ref={(el) => …}: the element is typed from the tag (React typed it from the JSX)
      const rf = name === "ref" && typed && init && ts.isJsxExpression(init) ? unparen(init.expression) : null;
      if (rf && ts.isArrowFunction(rf) && rf.parameters.length === 1 && !rf.parameters[0].type && ts.isIdentifier(rf.parameters[0].name)) {
        const pn = rf.parameters[0].name.text, text = emit(rf);
        const re = new RegExp(`^\\(?\\s*${pn}\\s*\\)?\\s*=>`);
        if (re.test(text)) { out.push(` ref={${text.replace(re, `(${pn}: ${domType(tag)}) =>`)}}`); notes.rule("react/ref-callback"); continue; }
      }
      if (name === "ref" && init && ts.isJsxExpression(init) && init.expression && ts.isIdentifier(init.expression) && resolve(init.expression)?.kind === "forwarded-ref") {
        out.push(" ref={props.ref}");
        continue;
      }
      if (name === "style" && init && ts.isJsxExpression(init) && init.expression && ts.isObjectLiteralExpression(init.expression)) { out.push(` style=${styleObject(init.expression)}`); continue; }
      if (name === "class" && init && ts.isJsxExpression(init) && init.expression && ts.isTemplateExpression(init.expression)) { out.push(` class=${value()}`); continue; }
      if (/^on[A-Z]/.test(name)) {
        let ev = name.slice(2).toLowerCase();
        if (ev === "change" && (tag === "textarea" || (tag === "input" && !["checkbox", "radio", "file"].includes(inputType ?? "")))) { name = "onInput"; ev = "input"; notes.rule("react/event-change"); }
        if (ev === "doubleclick") { name = "onDblClick"; ev = "dblclick"; }
        out.push(` ${name}=${handler(init, ev, tag)}`);
        continue;
      }
      out.push(` ${name}${init ? `=${value()}` : ""}`);
    }
    // a click on an element the keyboard cannot reach (a backdrop): March's a11y check (M4203) wants a role; the
    // converter says so instead of hiding it, as the Vue and Svelte converters do
    if (native && STATIC_CLICK.has(tag) && byName.has("onClick") && !byName.has("role") && !props.some((a) => ts.isJsxSpreadAttribute(a))) {
      out.push(' role="presentation"');
      notes.add(byName.get("onClick"), "react/jsx-static-click", `a click handler on a <${tag}>: role="presentation" added; make sure the keyboard can do the same (a button, or a key handler)`);
    }
    void element;
    return { text: out.join(""), html };
  }
  /** An inline handler: the event parameter is typed (in .tsx) and e.target in form fields becomes currentTarget. */
  function handler(init, ev, tag) {
    const fn = init && ts.isJsxExpression(init) ? init.expression : null;
    if (!fn || !isFunctionish(fn) || !fn.parameters[0] || !ts.isIdentifier(fn.parameters[0].name)) return init ? (ts.isJsxExpression(init) ? `{${init.expression ? emit(init.expression) : ""}}` : emit(init)) : "";
    const p = fn.parameters[0];
    const cast = elementType(tag);
    const b = new Map();
    b.accessorScope = true;
    // cast: what e.target becomes (form fields); ctCast: the type e.currentTarget is read as (React typed it from the tag)
    b.set(p.name.text, { kind: "event", form: !!cast, cast: typed && !p.type && cast ? cast : null, ctCast: typed && !p.type ? domType(tag) : null });
    scopes.set(fn, b);
    if (!cast && !(typed && !p.type)) b.delete(p.name.text);
    if (typed && !p.type) {
      // (e) => … → (e: MouseEvent) => …
      const t = eventType(ev);
      const text = emit(fn);
      const pn = p.name.text;
      const re = new RegExp(`^(async\\s*)?\\(?\\s*${pn}\\s*\\)?\\s*=>`);
      if (ts.isArrowFunction(fn) && re.test(text)) return `{${text.replace(re, (m0, asy) => `${asy ?? ""}(${pn}: ${t}) =>`)}}`;
      return `{${text}}`;
    }
    return `{${emit(fn)}}`;
  }
  function styleObject(obj) {
    const parts = obj.properties.map((p) => {
      if (ts.isPropertyAssignment(p)) {
        const key = p.name.getText(sf).replace(/^["']|["']$/g, "");
        const v = styleValue(ts, key, p.initializer, emit);
        if (v.px) notes.rule("react/jsx-style-px");
        if (v.unsure) notes.add(p, "react/jsx-style-px", `style.${key}: a number here needs a unit (React added px)`);
        return `${p.name.getText(sf)}: ${v.text}`;
      }
      return emit(p);
    });
    return `{{ ${parts.join(", ")} }}`;
  }

  // ── 5. the file
  const out = emit(sf);
  let code2 = out;
  const head = imports.text();
  if (head) {
    // after the leading comments/directives, before the first statement
    const first = sf.statements.find((s) => !dropImports.has(s));
    const firstImport = sf.statements.find((s) => ts.isImportDeclaration(s));
    const at = firstImport ? firstImport.getStart(sf) : first ? first.getStart(sf) : 0;
    code2 = emitWithInsert(at, head);
  }
  code2 = code2.replace(/^\s*\n(?=\s*\n)/gm, "").replace(/\n{3,}/g, "\n\n").replace(/\s*$/, "\n");
  return { code: code2, notes: notes.list, rules: notes.rules() };

  function emitWithInsert(at, head) {
    // rebuild: the text before `at` (comments) + imports + the rest; the rewritten file keeps statements in order, so
    // split the rewritten output at the first non-comment statement position
    const lead = sf.text.slice(0, at);
    const rest = out.startsWith(lead) ? out.slice(lead.length) : out;
    const body = rest.replace(/^\n+/, "");
    return `${out.startsWith(lead) ? lead : ""}${head}\n${/^import\b/.test(body) ? "" : "\n"}${body}`;
  }
}

// The React types the narrowing check needs (the checker runs on the original file alone, without lib or node_modules)
const REACT_STUB = `declare module "react" {
  export function useState<S>(init: S | (() => S)): [S, (v: S | ((p: S) => S)) => void];
  export function useState<S = undefined>(): [S | undefined, (v: S | undefined | ((p: S | undefined) => S | undefined)) => void];
  export function useReducer<S, A>(r: (s: S, a: A) => S, init: S): [S, (a: A) => void];
  export function useReducer(...a: any[]): any;
  export function useMemo<T>(f: () => T, deps?: any): T;
  export function useCallback<T>(f: T, deps?: any): T;
  export interface Context<T> { Provider: any; Consumer: any; _value: T }
  export function createContext<T>(d: T): Context<T>;
  export function useContext<T>(c: Context<T>): T;
  export function useDeferredValue<T>(v: T): T;
  export const useEffect: any, useLayoutEffect: any, useInsertionEffect: any, useRef: any, useId: any, useTransition: any, useImperativeHandle: any, useSyncExternalStore: any, useDebugValue: any, memo: any, forwardRef: any, Fragment: any, StrictMode: any, Suspense: any, lazy: any, startTransition: any, use: any, Children: any, cloneElement: any, isValidElement: any, createElement: any;
}`;
/**
 * Where did TypeScript prove a value present in the original file? (`if (x === null) return; … x`, `x ? x.a : 0`,
 * `x && x.a`…) A `$` signal read is a call, which TypeScript does not narrow: those reads get a non-null mark.
 * Returns id → true when the identifier's declared type includes null/undefined and its type at this read does not.
 */
function narrowedPresent(ts, sf) {
  let checker = null;
  try {
    const stub = ts.createSourceFile("__march_react_stub.d.ts", REACT_STUB, ts.ScriptTarget.Latest, true);
    const files = new Map([[sf.fileName, sf], [stub.fileName, stub]]);
    const host = {
      getSourceFile: (f) => files.get(f), getDefaultLibFileName: () => "lib.d.ts", writeFile() {}, getCurrentDirectory: () => "",
      getCanonicalFileName: (f) => f, useCaseSensitiveFileNames: () => true, getNewLine: () => "\n",
      fileExists: (f) => files.has(f), readFile: () => undefined, getDirectories: () => [],
    };
    checker = ts.createProgram([sf.fileName, stub.fileName], { noLib: true, noResolve: true, strict: true, jsx: ts.JsxEmit.Preserve, types: [] }, host).getTypeChecker();
  } catch { return () => false; }
  const F = ts.TypeFlags;
  const nullable = (t) => !!t && (t.flags & (F.Null | F.Undefined | F.Void) ? true : t.isUnion?.() ? t.types.some(nullable) : false);
  return (id) => {
    try {
      const sym = checker.getSymbolAtLocation(id);
      const decl = sym?.valueDeclaration;
      if (!decl) return false;
      const declared = checker.getTypeOfSymbolAtLocation(sym, decl);
      if (!nullable(declared)) return false;
      const here = checker.getTypeAtLocation(id);
      return !(here.flags & (F.Any | F.Unknown)) && !nullable(here);
    } catch { return false; }
  };
}

function collectNames(ts, sf) {
  const names = [];
  const v = (n) => { if (ts.isIdentifier(n)) names.push(n.text); ts.forEachChild(n, v); };
  v(sf);
  return names;
}
const SVG_TAGS = new Set(["svg", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse", "g", "text", "tspan", "defs", "use", "symbol", "clipPath", "mask", "pattern", "linearGradient", "radialGradient", "stop", "filter", "image", "foreignObject", "marker"]);
/** The DOM type of a native tag (for typing a ref's element). */
const DOM_NAMES = { input: "Input", textarea: "TextArea", select: "Select", form: "Form", button: "Button", div: "Div", span: "Span", a: "Anchor", ul: "UList", ol: "OList", li: "LI", p: "Paragraph", img: "Image", canvas: "Canvas", video: "Video", audio: "Audio", dialog: "Dialog", label: "Label", table: "Table", iframe: "IFrame" };
const domType = (tag) => (DOM_NAMES[tag] ? `HTML${DOM_NAMES[tag]}Element` : tag.includes("-") ? "HTMLElement" : SVG_TAGS.has(tag) ? `SVGElementTagNameMap["${tag}"]` : `HTMLElementTagNameMap["${tag}"]`);
const lowerFirst = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s);
const camel = (s) => s.replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : "")).replace(/^[A-Z]/, (c) => c.toLowerCase()) || "data";
