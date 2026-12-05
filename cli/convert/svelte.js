// Svelte (4 and 5) → March. A component is parsed with Svelte's own compiler (svelte/compiler parse, the modern AST)
// and its script with TypeScript; sfc.js rewrites the code and prints the March component. The rules are the ones in
// rules.js (framework "svelte"); what is converted with doubt, or not at all, gets a note with the line.
import { loadParser } from "./parsers.js";
import { eventType } from "./shared.js";
import { Sfc, isHoisted, importText, shapeOf, signalReads, propSetter, isIdent, propAccess, asType } from "./sfc.js";

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const RUNES = /^\$(state|derived|effect|props|bindable|inspect|host)$/;

/**
 * @param {string} code
 * @param {{ filename?: string, cwd?: string }} [opts]
 * @returns {Promise<{ code: string, notes: import("./shared.js").Note[], rules: string[], files?: Record<string, string> }>}
 */
export async function convertSvelte(code, { filename = "Component.svelte", cwd = process.cwd() } = {}) {
  const ts = await loadParser("typescript", cwd);
  if (!/\.svelte$/.test(filename)) return convertStoreModule(ts, code, filename);
  const svelte = await loadParser("svelte/compiler", cwd);
  const ast = svelte.parse(code, { modern: true, filename });
  const lang = (s) => s?.attributes?.find((a) => a.name === "lang")?.value?.[0]?.data ?? (Array.isArray(s?.attributes?.find((a) => a.name === "lang")?.value) ? null : null);
  const typed = [ast.instance, ast.module].some((s) => s && lang(s) === "ts") || /<script[^>]*\blang=["']ts["']/.test(code);
  const c = new Sfc({ ts, fw: "svelte", filename, source: code, typed });
  c.stores = new Set();

  // what the template assigns or binds (Svelte 4: a `let` assigned anywhere is state)
  const assigned = new Set(), boundThis = new Set();
  walk(ast.fragment, (n) => {
    if (n.type === "AssignmentExpression") { const r = rootName(n.left); if (r) assigned.add(r); }
    if (n.type === "UpdateExpression") { const r = rootName(n.argument); if (r) assigned.add(r); }
    if (n.type === "BindDirective") { const r = rootName(n.expression); if (r) (n.name === "this" ? boundThis : assigned).add(r); }
  });
  // $store reads anywhere: `count` is a store
  for (const m of code.matchAll(/\$([A-Za-z_][\w]*)\b/g)) if (!RUNES.test(`$${m[1]}`) && m[1] !== "props" && m[1] !== "restProps" && m[1] !== "slots") c.storeCandidates = (c.storeCandidates ?? new Set()).add(m[1]);

  // ── the scripts
  if (ast.module) {
    const sf = c.parse(code.slice(ast.module.content.start, ast.module.content.end), ast.module.content.start);
    for (const s of sf.statements) c.head.push(ts.isImportDeclaration(s) ? importText(ts, s, sf) : s.getText(sf));
    c.rule("svelte/state-let");
  }
  const runes = /\$(state|derived|effect|props)\b/.test(code);
  if (ast.instance) script(c, code.slice(ast.instance.content.start, ast.instance.content.end), ast.instance.content.start, { runes, assigned, boundThis });

  // ── the template
  const nodes = fragment(c, ast.fragment.nodes, { top: true });
  for (const s of c.snippetDefs ?? []) {
    // a top-level {#snippet name(a, b)}: a local function returning JSX
    const locals = new Map(c.paramNames(s.params).map((p) => [p, { kind: "plain" }]));
    const params = c.typed ? c.paramNames(s.params).length && !/:/.test(s.params) ? s.params.split(",").map((p) => `${p.trim()}: any`).join(", ") : s.params : s.params;
    c.after.push(`const ${s.name} = (${params}) => ${c.value(s.children, { template: true, locals }, "")};`);
  }
  if (ast.css) c.style(code.slice(ast.css.content.start, ast.css.content.end), { scoped: true, start: ast.css.start });
  return c.assemble(nodes);
}

/** A .js / .ts module with Svelte stores: writable(v) → signal(v); get(store) → store.peek(). */
async function convertStoreModule(ts, code, filename) {
  const typed = /\.tsx?$/.test(filename);
  const c = new Sfc({ ts, fw: "svelte", filename, source: code, typed });
  const sf = c.parse(code, 0);
  const api = new Map();
  const drop = new Set();
  for (const s of sf.statements) if (ts.isImportDeclaration(s) && /^svelte(\/store)?$/.test(s.moduleSpecifier.text)) {
    drop.add(s);
    for (const el of s.importClause?.namedBindings?.elements ?? []) api.set(el.name.text, (el.propertyName ?? el.name).text);
  }
  const rw = c.rewriter(sf, {});
  // the stores this module makes
  const stores = new Set();
  for (const s of sf.statements) if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer && ts.isCallExpression(d.initializer) && ts.isIdentifier(d.initializer.expression) && ["writable", "readable", "derived"].includes(api.get(d.initializer.expression.text))) stores.add(d.name.text);
  c.hook = (node, emit) => {
    if (drop.has(node)) return "";
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && api.has(node.expression.text)) return storeCall(c, api.get(node.expression.text), node, emit, sf);
    const sub = subscribeCall(c, node, emit, (n) => stores.has(n));
    if (sub !== undefined) return sub;
    return undefined;
  };
  const out = sf.statements.map((s) => rw.emit(s)).filter((t) => t !== "").join("\n");
  const head = c.imports.text();
  return { code: `${head ? head + "\n" : ""}${out}\n`, notes: c.notes.list, rules: c.notes.rules() };
}
/** store.subscribe(fn) → effect(() => fn(store())) (it returns the stop function too). */
function subscribeCall(c, node, emit, isStore) {
  const ts = c.ts;
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression) || node.expression.name.text !== "subscribe" || !ts.isIdentifier(node.expression.expression)) return undefined;
  const store = node.expression.expression.text;
  if (!isStore(store) || !node.arguments[0]) return undefined;
  c.imports.add("march", "effect");
  c.rule("svelte/store");
  const fn = emit(node.arguments[0]);
  return `effect(() => ${/^[\w$.]+$/.test(fn) ? fn : `(${fn})`}(${store}()))`;
}
/** writable / readable / derived / get → March signals. */
function storeCall(c, a, node, emit, sf) {
  const ts = c.ts;
  const ta = node.typeArguments ? `<${node.typeArguments.map((t) => t.getText(sf)).join(", ")}>` : "";
  const args = node.arguments;
  c.rule("svelte/store");
  if (a === "writable" || (a === "readable" && args.length < 2)) {
    c.imports.add("march", "signal");
    if (a === "writable" && args.length > 1) c.noteAt(sf, node, "svelte/store", "a writable with a start function: run that code where the signal is created");
    return `signal${ta}(${args[0] ? emit(args[0]) : "undefined"})`;
  }
  if (a === "readable") { c.noteAt(sf, node, "svelte/store", "readable(value, start): a signal written by the start function (call it yourself, keep its stop function for onCleanup)"); c.imports.add("march", "signal"); return `signal${ta}(${emit(args[0])})`; }
  if (a === "derived") {
    c.imports.add("march", "computed");
    const src = args[0], fn = args[1];
    if (!fn) return "undefined";
    if (fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) && fn.parameters.length > 1) c.noteAt(sf, node, "svelte/store", "derived with set(): rewrite it as an effect writing a signal");
    const read = ts.isArrayLiteralExpression(src) ? `[${src.elements.map((e) => `${emit(e)}()`).join(", ")}]` : `${emit(src)}()`;
    return `computed(() => (${emit(fn)})(${read}))`;
  }
  if (a === "get") return `${emit(args[0])}.peek()`;
  c.noteAt(sf, node, "svelte/store", `${a}(): no automatic conversion`);
  return undefined;
}

// ─────────────────────────────────────────────────────────────── script
function script(c, text, start, { runes, assigned, boundThis }) {
  const ts = c.ts;
  const sf = c.parse(text, start);
  c.setScript(text);
  c.instanceSf = sf;
  const api = new Map(); // local → svelte API (svelte, svelte/store)
  const imported = new Set();
  for (const s of sf.statements) {
    if (!ts.isImportDeclaration(s)) continue;
    const from = s.moduleSpecifier.text;
    const clause = s.importClause;
    const names = [];
    if (clause?.name) names.push(clause.name.text);
    if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings)) for (const el of clause.namedBindings.elements) { names.push(el.name.text); if (/^svelte(\/store|\/transition|\/animate|\/easing|\/motion|\/elements)?$/.test(from)) api.set(el.name.text, (el.propertyName ?? el.name).text); }
    for (const n of names) imported.add(n);
  }
  // script assignments (any depth): a top-level `let` assigned later is state (Svelte 4)
  const scriptAssigned = new Set();
  const visit = (n) => {
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) { const r = tsRoot(ts, n.left); if (r && !c.shadowed(r, sf)) scriptAssigned.add(r.text); }
    if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken)) { const r = tsRoot(ts, n.operand); if (r && !c.shadowed(r, sf)) scriptAssigned.add(r.text); }
    ts.forEachChild(n, visit);
  };
  for (const s of sf.statements) {
    // `$: x = …` assigns x as its definition, not as a change
    if (ts.isLabeledStatement(s) && s.label.text === "$" && ts.isExpressionStatement(s.statement) && ts.isBinaryExpression(s.statement.expression) && s.statement.expression.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(s.statement.expression.left)) { visit(s.statement.expression.right); continue; }
    visit(s);
  }
  const isAssigned = (name) => assigned.has(name) || scriptAssigned.has(name);
  // stores: `$count` where count is imported or a top-level const
  for (const cand of c.storeCandidates ?? []) if (imported.has(cand) && !api.has(cand)) c.stores.add(cand);

  const rune = (init) => {
    if (!init || !ts.isCallExpression(init)) return null;
    const e = init.expression;
    if (ts.isIdentifier(e) && RUNES.test(e.text)) return e.text;
    if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.expression) && RUNES.test(e.expression.text)) return `${e.expression.text}.${e.name.text}`;
    return null;
  };
  const apiOf = (call) => (call && ts.isCallExpression(call) && ts.isIdentifier(call.expression) ? api.get(call.expression.text) ?? null : null);
  const plan = new Map();
  const pending = [];
  const typeOf = (d, init) => init?.typeArguments?.[0]?.getText(sf) ?? d.type?.getText(sf) ?? null;
  const labeledDerived = new Map(); // `$: x = e` → name

  for (const s of sf.statements) {
    if (ts.isLabeledStatement(s) && s.label.text === "$") {
      const st = s.statement;
      if (ts.isExpressionStatement(st) && ts.isBinaryExpression(st.expression) && st.expression.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(st.expression.left) && !scriptAssigned.has(st.expression.left.text) && !assigned.has(st.expression.left.text)) {
        const name = st.expression.left.text;
        const prev = c.bindings.get(name);
        const b = c.bind(name, { kind: "derived", type: prev?.type ?? null });
        labeledDerived.set(name, s);
        pending.push({ b, expr: st.expression.right });
        plan.set(s, "reactive-derived");
        c.rule("svelte/derived-reactive");
        if (prev?.decl) plan.set(prev.decl, ""); // `let x;` declared before `$: x = …`
        for (const o of sf.statements) if (ts.isVariableStatement(o) && !(o.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))) for (const od of o.declarationList.declarations) if (ts.isIdentifier(od.name) && od.name.text === name && !od.initializer) { plan.set(od, ""); if (od.type && !b.type) b.type = od.type.getText(sf); }
      } else { plan.set(s, "reactive-effect"); c.rule("svelte/effect-reactive"); }
      continue;
    }
    const exported = ts.isVariableStatement(s) && s.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (ts.isFunctionDeclaration(s) && s.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) c.note(start + s.getStart(sf), "svelte/props-export", `export function ${s.name?.text}: March components expose nothing; pass a callback prop that receives it`);
    if (!ts.isVariableStatement(s)) continue;
    const isConst = !!(s.declarationList.flags & ts.NodeFlags.Const);
    for (const d of s.declarationList.declarations) {
      const init = d.initializer;
      const r = rune(init);
      if (r === "$props") { propsDecl(c, sf, d, start); plan.set(d, "props"); continue; }
      const name = ts.isIdentifier(d.name) ? d.name.text : null;
      if (!name) continue;
      if (exported && !isConst) {
        // Svelte 4 prop
        const type = d.type?.getText(sf) ?? null;
        const def = init ? init.getText(sf) : null;
        c.usesProps = true;
        c.rule("svelte/props-export");
        // a typed prop without a default is required (Svelte warns when it is missing)
        if (c.typed) c.propTypes.push(`${name}${type && !def && !/\bundefined\b/.test(type) ? "" : "?"}: ${type ?? (def ? inferType(ts, init) : "any")};`);
        if (isAssigned(name)) {
          c.bind(name, { kind: "model", key: name, def, type: type ?? (def && c.typed ? inferType(ts, init) : null), setter: c.fresh(propSetter(name)) });
          if (c.typed) c.propTypes.push(`${propSetter(name)}?: (v: ${type ?? (def ? inferType(ts, init) : "any")}) => void;`);
          plan.set(d, "model");
        } else { c.bind(name, { kind: "prop", key: name, def }); plan.set(d, ""); }
        continue;
      }
      if (exported && isConst) c.note(start + d.getStart(sf), "svelte/props-export", `export const ${name}: a value the parent can read in Svelte; March components expose nothing`);
      if (r === "$state" || r === "$state.raw" || r === "$state.frozen") {
        const type = typeOf(d, init);
        c.bind(name, { kind: "state", type, shape: shapeOf(ts, init.arguments[0], type), bool: type === "boolean" || (!!init.arguments[0] && c.boolNode(init.arguments[0], { sf })) });
        plan.set(d, "state"); c.rule("svelte/state-rune");
        continue;
      }
      if (r === "$derived" || r === "$derived.by") {
        const b = c.bind(name, { kind: "derived", type: d.type?.getText(sf) ?? init.typeArguments?.[0]?.getText(sf) ?? null });
        pending.push({ b, expr: init.arguments[0], by: r === "$derived.by" });
        plan.set(d, "derived"); c.rule("svelte/derived-rune");
        continue;
      }
      if (apiOf(init) === "createEventDispatcher") { c.bind(name, { kind: "emit" }); plan.set(d, ""); c.usesProps = true; c.rule("svelte/event-dispatch"); continue; }
      if (apiOf(init) === "writable" || apiOf(init) === "readable" || apiOf(init) === "derived") { c.bind(name, { kind: "storeObj" }); if (c.storeCandidates?.has(name)) c.stores.add(name); plan.set(d, "store"); continue; }
      if (!runes && !isConst && !exported) {
        if (boundThis.has(name) && !isAssigned(name)) { c.bind(name, { kind: "domref", type: d.type?.getText(sf) ?? null, decl: d }); plan.set(d, "domref"); continue; }
        if (isAssigned(name)) {
          const type = d.type?.getText(sf) ?? null;
          c.bind(name, { kind: "state", type, shape: shapeOf(ts, init, type), decl: d, bool: type === "boolean" || (!!init && c.boolNode(init, { sf })) });
          plan.set(d, "state"); c.rule("svelte/state-let");
          continue;
        }
      }
      if (runes && boundThis.has(name)) { c.bind(name, { kind: "domref", type: d.type?.getText(sf) ?? null }); plan.set(d, "domref"); continue; }
    }
  }
  // derived: $x when it reads state, else computed(() => …) read as x()
  for (const p of pending) {
    const reads = p.expr ? signalReads(c, sf, p.expr) : [];
    p.b.sources = reads.filter((r) => c.bindings.get(r)?.kind === "state");
    if (!reads.length) p.b.kind = "fn";
    p.b.bool = !!p.expr && !p.by && c.boolNode(p.expr, { sf });
    p.b.expr = p.expr; p.b.by = p.by;
  }

  // ── framework calls
  const cleanupFns = new Set();
  c.hook = (node, emit, ctx) => {
    if (ctx.sf !== sf && !ctx.template) return undefined;
    if (ts.isCallExpression(node)) {
      const r = rune(node);
      if (r === "$state.snapshot") return node.arguments[0] ? emit(node.arguments[0]) : "undefined";
      if (r === "$effect" || r === "$effect.pre") {
        c.imports.add("march", "effect"); c.rule("svelte/effect-rune");
        const fn = node.arguments[0];
        if (fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) cleanupFns.add(fn);
        return `effect(${fn ? emit(fn) : "() => {}"})`;
      }
      if (r === "$effect.root" || r === "$effect.tracking") { c.noteAt(sf, node, "svelte/effect-rune", `${r}: no March form`); return undefined; }
      if (r === "$inspect") { c.noteAt(sf, node, "svelte/effect-rune", "$inspect: dropped (use effect(() => console.log(…)))"); return "undefined"; }
      const a = apiOf(node);
      if (a === "onMount") {
        c.imports.add("march", "effect"); c.imports.add("march", "untrack"); c.rule("svelte/lifecycle");
        const fn = node.arguments[0];
        if (fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) cleanupFns.add(fn);
        return `effect(() => untrack(${fn ? emit(fn) : "() => {}"}))`;
      }
      if (a === "onDestroy") { c.imports.add("march", "onCleanup"); c.rule("svelte/lifecycle"); return `onCleanup(${emit(node.arguments[0])})`; }
      if (a === "beforeUpdate" || a === "afterUpdate") {
        c.noteAt(sf, node, "svelte/lifecycle", `${a}: March has no re-render; run the code in an effect that reads what it depends on`);
        c.imports.add("march", "effect"); c.imports.add("march", "untrack");
        return `effect(() => untrack(${emit(node.arguments[0])}))`;
      }
      if (a === "tick") { c.rule("svelte/tick"); return "Promise.resolve()"; }
      if ((a === "setContext" || a === "getContext" || a === "hasContext") && node.arguments[0]) {
        const ctxText = c.namedContext(emit(node.arguments[0]));
        c.noteAt(sf, node, "svelte/context", `${a}(${node.arguments[0].getText(sf)}): a March context per key (one context() exported from a module, used by both files, is the clean form)`);
        if (a === "setContext") { c.imports.add("march", "provide"); return `provide(${ctxText}, ${node.arguments[1] ? emit(node.arguments[1]) : "undefined"})`; }
        c.imports.add("march", "useContext");
        return a === "hasContext" ? `(useContext(${ctxText}) !== undefined)` : `useContext(${ctxText})`;
      }
      if (a === "writable" || a === "readable" || a === "derived" || a === "get") return storeCall(c, a, node, emit, sf);
      const sub = subscribeCall(c, node, emit, (n) => c.stores.has(n) || c.bindings.get(n)?.kind === "storeObj" || (imported.has(n) && !api.has(n)));
      if (sub !== undefined) return sub;
    }
    // `return () => …` in onMount / $effect: the cleanup
    if (ts.isReturnStatement(node) && node.expression) {
      let fn = node.parent;
      while (fn && !ts.isFunctionLike(fn)) fn = fn.parent;
      if (fn && cleanupFns.has(fn)) {
        c.imports.add("march", "onCleanup");
        const last = ts.isBlock(fn.body) && fn.body.statements[fn.body.statements.length - 1] === node;
        return last ? `onCleanup(${emit(node.expression)});` : `{ onCleanup(${emit(node.expression)}); return; }`;
      }
    }
    // $$props / $$restProps
    if (ts.isIdentifier(node) && (node.text === "$$props" || node.text === "$$restProps")) { c.usesProps = true; if (node.text === "$$restProps") c.noteAt(sf, node, "svelte/props-export", "$$restProps: all props (the declared ones too)"); return c.propsName; }
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "$$slots") { c.slots.set(node.name.text === "default" ? "children" : node.name.text, { scoped: false }); return `${propAccess(c.propsName, node.name.text === "default" ? "children" : node.name.text)} != null`; }
    return undefined;
  };

  // ── print
  const late = [];
  const rw = c.rewriter(sf, {});
  for (const s of sf.statements) {
    if (ts.isImportDeclaration(s)) {
      const from = s.moduleSpecifier.text;
      if (/^svelte(\/(store|transition|animate|easing|motion|elements|legacy|events|reactivity))?$/.test(from)) {
        if (/^svelte\/(transition|animate|easing|motion)$/.test(from)) c.note(start + s.getStart(sf), "svelte/transition", `"${from}": March has fade / slide / scale built in, and march/motion for the rest`);
        if (/\bSnippet\b/.test(s.getText(sf))) c.head.push("type Snippet<T extends unknown[] = []> = T extends [] ? unknown : (...args: T) => unknown;");
        if (from === "svelte/elements") { for (const el of s.importClause?.namedBindings?.elements ?? []) c.head.push(`type ${el.name.text}<T = any> = Record<string, any> & { _?: T };`); c.note(start + s.getStart(sf), "svelte/props-rune", "svelte/elements types: replaced by a loose record type"); }
        continue;
      }
      c.head.push(importText(ts, s, sf));
      continue;
    }
    if (isHoisted(ts, s)) { c.head.push(c.fromScript(s.getText(sf))); continue; }
    const p = plan.get(s);
    if (p === "reactive-derived") {
      const st = s.statement.expression;
      const b = c.bindings.get(st.left.text);
      late.push(c.fromScript(derivedText(c, b, st.right, false, rw)));
      continue;
    }
    if (p === "reactive-effect") {
      c.imports.add("march", "effect");
      const body = s.statement;
      const t = ts.isBlock(body) ? rw.emit(body) : `{ ${rw.emit(body)} }`;
      late.push(c.fromScript(`effect(() => ${t});`));
      continue;
    }
    if (ts.isVariableStatement(s) && s.declarationList.declarations.some((d) => plan.has(d))) {
      const kw = s.declarationList.flags & ts.NodeFlags.Const ? "const" : "let";
      const parts = [], rest = [];
      for (const d of s.declarationList.declarations) {
        const k = plan.get(d);
        if (k === undefined) { rest.push(rw.emit(d)); continue; }
        if (k === "") continue;
        if (rest.length) { parts.push(`${kw} ${rest.join(", ")};`); rest.length = 0; }
        parts.push(declText(c, sf, d, k, rw));
      }
      if (rest.length) parts.push(`${kw} ${rest.join(", ")};`);
      if (parts.length) c.body.push(c.fromScript(parts.join("\n")));
      continue;
    }
    let out = rw.emit(s);
    if (ts.isFunctionDeclaration(s)) out = out.replace(/^export\s+/, "");
    c.body.push(c.fromScript(out));
  }
  // `$:` statements run after the script (Svelte runs them once everything is declared)
  c.body.push(...late);
}

/** The root identifier of a member chain (TypeScript). */
function tsRoot(ts, n) {
  while (n && (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n) || ts.isParenthesizedExpression(n) || ts.isNonNullExpression(n))) n = n.expression;
  return n && ts.isIdentifier(n) ? n : null;
}
/** The type a default value gives a prop (for the props type). */
function inferType(ts, init) {
  let n = init;
  while (n && ts.isParenthesizedExpression(n)) n = n.expression;
  if (!n) return "any";
  if (ts.isStringLiteralLike(n) || ts.isTemplateExpression(n)) return "string";
  if (ts.isNumericLiteral(n) || (ts.isPrefixUnaryExpression(n) && ts.isNumericLiteral(n.operand))) return "number";
  if (n.kind === ts.SyntaxKind.TrueKeyword || n.kind === ts.SyntaxKind.FalseKeyword) return "boolean";
  if (ts.isAsExpression(n)) return n.type.getText();
  return "any";
}

/** let { a, b = 1, value = $bindable(), children, ...rest }: Props = $props() */
function propsDecl(c, sf, d, start) {
  const ts = c.ts;
  c.usesProps = true;
  c.rule("svelte/props-rune");
  if (d.type) {
    if (ts.isTypeLiteralNode(d.type)) for (const m of d.type.members) c.propTypes.push(m.getText(sf).replace(/[;,]?\s*$/, ";"));
    else c.propTypeNames.push(d.type.getText(sf));
  }
  if (ts.isIdentifier(d.name)) { c.taken.delete(c.propsName); c.propsName = d.name.text; c.bind(d.name.text, { kind: "propsObj", defaults: new Map() }); return; }
  if (!ts.isObjectBindingPattern(d.name)) return;
  const keys = [];
  for (const el of d.name.elements) {
    if (el.dotDotDotToken) {
      const name = el.name.getText(sf);
      c.note(start + el.getStart(sf), "svelte/props-rune", "the rest props are read once (fine for attributes passed on)");
      c.restProps = { name, keys };
      c.bind(name, { kind: "plain" });
      continue;
    }
    const key = (el.propertyName ?? el.name).getText(sf);
    keys.push(key);
    if (!ts.isIdentifier(el.name)) { c.note(start + el.getStart(sf), "svelte/props-rune", "nested destructuring of a prop: read it from props where it is used"); continue; }
    const name = el.name.text;
    const init = el.initializer;
    const bindable = init && ts.isCallExpression(init) && ts.isIdentifier(init.expression) && init.expression.text === "$bindable";
    if (bindable) {
      const def = init.arguments[0] ? init.arguments[0].getText(sf) : null;
      c.bind(name, { kind: "model", key, def, type: null, setter: c.fresh(propSetter(name)) });
      if (c.typed) c.propTypes.push(`${propSetter(key)}?: (v: any) => void;`);
      c.rule("svelte/props-bindable");
      c.models = (c.models ?? new Set()).add(name);
      continue;
    }
    c.bind(name, { kind: "prop", key, def: init ? init.getText(sf) : null });
  }
}

function declText(c, sf, d, kind, rw) {
  const ts = c.ts;
  const name = d.name.getText(sf);
  const b = c.bindings.get(name);
  const init = d.initializer;
  if (kind === "state") {
    const arg = init && ts.isCallExpression(init) && /^\$state/.test(init.expression.getText(sf)) ? init.arguments[0] : init;
    const v = arg ? rw.emit(arg) : "undefined";
    if (c.typed && b.type) return `let $${name} = ${arg ? (/^[\w$.]+$|^\[|^["'`\d-]/.test(v) ? v : `(${v})`) : "undefined as unknown"} as ${asType(b.type)};`;
    return `let $${name} = ${v};`;
  }
  if (kind === "derived") {
    const fn = init.arguments[0];
    return derivedText(c, b, fn, b.by, rw, d.type?.getText(sf));
  }
  if (kind === "domref") {
    const t = b.type ?? (d.type ? d.type.getText(sf) : null);
    return `let ${name}${c.typed ? `: ${t ?? "HTMLElement"}` : ""}${init ? ` = ${rw.emit(init)}` : ""};`;
  }
  if (kind === "store") return `const ${name} = ${rw.emit(init)};`;
  if (kind === "props") {
    // $props(): the $bindable ones become local signals, the rest object is read once
    const out = [];
    for (const m of c.models ?? []) out.push(declText(c, sf, { name: { getText: () => m } }, "model", rw));
    if (c.restProps) {
      const { name: restName, keys } = c.restProps;
      out.push(keys.length ? `const { ${keys.map((k, i) => `${isIdent(k) ? k : JSON.stringify(k)}: _${i}`).join(", ")}, ...${restName} } = ${c.propsName};` : `const ${restName} = ${c.propsName};`);
    }
    return out.join("\n");
  }
  if (kind === "model") {
    c.imports.add("march", "effect");
    const read = `${propAccess(c.propsName, b.key)}${b.def != null ? ` ?? ${b.def}` : ""}`;
    return [
      `let $${name} = ${b.type && c.typed ? `(${read}) as ${asType(b.type)}` : read};`,
      `effect(() => { $${name} = ${read}; });`,
      `const ${b.setter} = (v${c.typed ? `: ${b.type ?? "any"}` : ""}) => { $${name} = v; ${propAccess(c.propsName, propSetter(b.key))}?.(v); };`,
    ].join("\n");
  }
  return rw.emit(d);
}
function derivedText(c, b, expr, by, rw, typeText) {
  const ts = c.ts;
  let text;
  if (by && expr && (ts.isArrowFunction(expr) || ts.isFunctionExpression(expr))) text = ts.isBlock(expr.body) ? `(() => ${rw.emit(expr.body)})()` : rw.emit(expr.body);
  else if (by) text = `(${rw.emit(expr)})()`;
  else text = expr ? rw.emit(expr) : "undefined";
  const type = typeText ?? b.type;
  if (b.kind === "fn") { c.imports.add("march", "computed"); return `const ${b.name} = computed(() => ${/^\{/.test(text) ? `(${text})` : text});`; }
  return `const $${b.name}${type && c.typed ? `: ${type}` : ""} = ${text};`;
}

// ─────────────────────────────────────────────────────────────── template
/** Walk a Svelte AST (any node with a type). */
function walk(node, fn) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) { for (const x of node) walk(x, fn); return; }
  if (node.type) fn(node);
  for (const k in node) if (k !== "parent" && k !== "metadata" && node[k] && typeof node[k] === "object") walk(node[k], fn);
}
function rootName(n) {
  while (n && (n.type === "MemberExpression" || n.type === "TSNonNullExpression")) n = n.object ?? n.expression;
  return n?.type === "Identifier" ? n.name : null;
}
const src = (c, n) => c.source.slice(n.start, n.end);
const exprOf = (c, n) => (n ? { text: src(c, n), start: n.start } : null);

/** Svelte fragment nodes → neutral nodes (sfc.js). */
function fragment(c, list, opts = {}) {
  const out = [];
  for (const n of list) {
    switch (n.type) {
      case "Text": out.push({ t: "text", value: n.data, pre: !!opts.pre }); break;
      case "Comment": break;
      case "ExpressionTag": out.push({ t: "expr", expr: exprOf(c, n.expression) }); break;
      case "HtmlTag": out.push({ t: "html", expr: exprOf(c, n.expression) }); c.rule("svelte/template-html"); break;
      case "ConstTag": {
        const decl = n.declaration?.declarations?.[0];
        if (decl?.id?.type === "Identifier") out.push({ t: "const", name: decl.id.name, expr: exprOf(c, decl.init) });
        else c.note(n.start, "svelte/template-each", "{@const} with destructuring: write each value out");
        break;
      }
      case "DebugTag": break;
      case "IfBlock": out.push(ifBlock(c, n, opts)); break;
      case "EachBlock": out.push(eachBlock(c, n, opts)); break;
      case "AwaitBlock": {
        const pat = (p) => (p ? (p.type === "Identifier" ? p.name : (c.note(p.start, "svelte/template-await", "a destructured {:then} value: read the fields from the value"), "value")) : null);
        out.push({ t: "await", expr: exprOf(c, n.expression), pending: n.pending ? fragment(c, n.pending.nodes, opts) : [], then: n.then ? { name: pat(n.value), children: fragment(c, n.then.nodes, opts) } : null, catch: n.catch ? { name: pat(n.error), children: fragment(c, n.catch.nodes, opts) } : null });
        break;
      }
      case "KeyBlock":
        c.note(n.start, "svelte/template-each", "{#key}: March does not re-create the content when the key changes (use <For each={[key]}> for that)");
        out.push({ t: "frag", children: fragment(c, n.fragment.nodes, opts) });
        break;
      case "SnippetBlock": {
        // a top-level snippet: a local function returning JSX
        const name = n.expression.name;
        const params = (n.parameters ?? []).map((p) => src(c, p)).join(", ");
        c.snippets = (c.snippets ?? new Set()).add(name);
        c.pendingSnippets = c.pendingSnippets ?? [];
        c.pendingSnippets.push({ name, params, children: fragment(c, n.body.nodes, opts), start: n.start });
        break;
      }
      case "RenderTag": out.push(renderTag(c, n)); break;
      case "SlotElement": {
        const nameAttr = n.attributes.find((a) => a.type === "Attribute" && a.name === "name");
        const props = n.attributes.filter((a) => a !== nameAttr && a.type === "Attribute").map((a) => (a.value === true ? { name: a.name, value: true } : Array.isArray(a.value) && a.value.every((v) => v.type === "Text") ? { name: a.name, value: a.value.map((v) => v.data).join("") } : { name: a.name, expr: attrExpr(c, a) }));
        out.push({ t: "slot", name: nameAttr ? staticValue(nameAttr) : "default", props, fallback: fragment(c, n.fragment.nodes, opts) });
        break;
      }
      case "RegularElement": out.push(element(c, n, opts)); break;
      case "Component": case "SvelteComponent": case "SvelteSelf": out.push(component(c, n, opts)); break;
      case "SvelteElement": {
        c.imports.add("march", "Dynamic");
        c.note(n.start, "svelte/special-elements", "<svelte:element this>: <Dynamic component={tag}>");
        const el = element(c, { ...n, name: "Dynamic" }, opts);
        el.attrs.unshift({ k: "expr", name: "component", expr: exprOf(c, n.tag) });
        el.component = true;
        out.push(el);
        break;
      }
      case "SvelteWindow": case "SvelteDocument": case "SvelteBody": globalListeners(c, n); break;
      case "SvelteHead": c.note(n.start, "svelte/special-elements", "<svelte:head>: use march/seo (title, meta) instead"); break;
      case "TitleElement": break;
      case "SvelteOptions": break;
      case "SvelteFragment": out.push({ t: "frag", children: fragment(c, n.fragment.nodes, opts) }); break;
      case "SvelteBoundary": c.note(n.start, "svelte/special-elements", "<svelte:boundary>: wrap the content in <Try fallback={(e, retry) => …}>"); out.push({ t: "frag", children: fragment(c, n.fragment.nodes, opts) }); break;
      default: c.note(n.start, "svelte/special-elements", `${n.type}: no automatic conversion`);
    }
  }
  if (opts.top && c.pendingSnippets?.length) {
    for (const s of c.pendingSnippets) c.snippetDefs = [...(c.snippetDefs ?? []), s];
    c.pendingSnippets = [];
  }
  return out;
}
function staticValue(a) { return a.value === true ? "" : Array.isArray(a.value) ? a.value.map((v) => v.data ?? "").join("") : ""; }
/** An attribute value as one expression: `{x}` → x; `"a {b}"` → a template literal. */
function attrExpr(c, a) {
  if (a.value === true) return { text: "true", start: a.start };
  if (!Array.isArray(a.value)) return exprOf(c, a.value.expression);
  if (a.value.length === 1 && a.value[0].type === "ExpressionTag") return exprOf(c, a.value[0].expression);
  const parts = a.value.map((v) => (v.type === "Text" ? v.data.replace(/[`\\]/g, "\\$&").replace(/\$\{/g, "\\${") : `\${${src(c, v.expression)}}`));
  return { text: `\`${parts.join("")}\``, start: a.start, synthetic: true };
}
function ifBlock(c, n, opts) {
  const branches = [];
  let cur = n;
  for (;;) {
    branches.push({ cond: exprOf(c, cur.test), children: fragment(c, cur.consequent.nodes, opts) });
    const alt = cur.alternate;
    if (!alt) break;
    const only = alt.nodes.filter((x) => !(x.type === "Text" && !x.data.trim()));
    if (only.length === 1 && only[0].type === "IfBlock" && only[0].elseif) { cur = only[0]; continue; }
    branches.push({ cond: null, children: fragment(c, alt.nodes, opts) });
    break;
  }
  return { t: "if", branches };
}
function eachBlock(c, n, opts) {
  const node = { t: "for", each: exprOf(c, n.expression), children: fragment(c, n.body.nodes, opts), fallback: n.fallback ? fragment(c, n.fallback.nodes, opts) : null };
  const ctx = n.context;
  if (!ctx) node.item = { name: c.fresh("_") };
  else if (ctx.type === "Identifier") node.item = { name: ctx.name };
  else node.item = { pattern: patternPaths(c, src(c, ctx)) };
  if (n.index) node.index = n.index;
  if (n.key) node.key = exprOf(c, n.key);
  // {#each { length: 5 } as _, i} / {#each Array(n) as …}
  return node;
}
/** {@render children?.()} → {props.children}; {@render row(item)} → {props.row?.(item)}; a local snippet → {row(item)} */
function renderTag(c, n) {
  let call = n.expression;
  if (call.type === "ChainExpression") call = call.expression;
  const callee = call.callee;
  c.rule("svelte/template-slot");
  if (callee?.type === "Identifier") {
    const b = c.bindings.get(callee.name);
    if (b?.kind === "prop") {
      const args = call.arguments.map((a) => exprOf(c, a));
      return { t: "slot", name: b.key === "children" ? "default" : b.key, props: [], args: args.length ? args : null, fallback: [] };
    }
    if (b?.kind === "propsObj") return { t: "expr", expr: exprOf(c, n.expression) };
  }
  if (callee?.type === "MemberExpression" && callee.object.type === "Identifier" && c.bindings.get(callee.object.name)?.kind === "propsObj") {
    const key = callee.property.name;
    const args = call.arguments.map((a) => exprOf(c, a));
    return { t: "slot", name: key === "children" ? "default" : key, props: [], args: args.length ? args : null, fallback: [] };
  }
  return { t: "expr", expr: exprOf(c, n.expression) };
}
/** <svelte:window on:keydown={f} /> → listeners added in the component, removed with it. */
function globalListeners(c, n) {
  const target = n.type === "SvelteWindow" ? "window" : n.type === "SvelteDocument" ? "document" : "document.body";
  c.rule("svelte/special-elements");
  for (const a of n.attributes) {
    let ev = null, expr = null, mods = [];
    if (a.type === "OnDirective") { ev = a.name; expr = a.expression; mods = a.modifiers ?? []; }
    else if (a.type === "Attribute" && /^on[a-z]/.test(a.name)) { ev = a.name.slice(2); expr = Array.isArray(a.value) ? a.value[0]?.expression : a.value?.expression; }
    else if (a.type === "BindDirective") { c.note(a.start, "svelte/special-elements", `bind:${a.name} on <svelte:${target === "window" ? "window" : "document"}>: read ${target}.${a.name} in a listener (resize / scroll) into a $ variable`); continue; }
    if (!ev || !expr) continue;
    c.imports.add("march", "onCleanup");
    const e = exprOf(c, expr);
    let fn = c.expr(e, { eventParam: c.typed ? eventType(ev) : null });
    if (mods.length) c.note(a.start, "svelte/template-on", `modifiers on a <svelte:${target}> listener (${mods.join(", ")}): add them inside the handler`);
    if (!/^[\w$.]+$/.test(fn)) { const name = c.fresh(`on${ev.charAt(0).toUpperCase()}${ev.slice(1)}`); c.after.push(`const ${name} = ${fn};`); fn = name; }
    c.after.push(`${target}.addEventListener("${ev}", ${fn});`, `onCleanup(() => ${target}.removeEventListener("${ev}", ${fn}));`);
  }
}

function element(c, n, opts) {
  const tag = n.name;
  const pre = opts.pre || tag === "pre" || tag === "textarea";
  const attrs = attributes(c, n, false);
  const inputType = n.attributes.find((a) => a.type === "Attribute" && a.name === "type");
  return { t: "el", tag, component: false, attrs, children: fragment(c, n.fragment.nodes, { ...opts, pre, top: false }), void: VOID.has(tag), inputType: inputType ? staticValue(inputType) : undefined };
}
function attributes(c, n, isComponent) {
  const out = [];
  for (const a of n.attributes) {
    switch (a.type) {
      case "Attribute": {
        if (isComponent && a.name === "slot") break;
        if (!isComponent && /^on[a-z]+$/.test(a.name) && a.value !== true) {
          // Svelte 5 event attribute: onclick={f}
          out.push({ k: "on", h: { name: a.name.slice(2), expr: attrExpr(c, a), mods: [], form: "fn", start: a.start } });
          c.rule("svelte/template-on");
          break;
        }
        if (a.value === true) { out.push({ k: "static", name: a.name, value: true, start: a.start }); break; }
        if (Array.isArray(a.value) && a.value.every((v) => v.type === "Text")) { out.push({ k: "static", name: a.name, value: a.value.map((v) => v.data).join(""), start: a.start }); break; }
        if (a.name === "style" && Array.isArray(a.value)) {
          // style="width: {w}px; color: red" → style entries
          const entries = styleWithValues(c, a);
          if (entries) { for (const e of entries) out.push(e); break; }
          c.note(a.start, "svelte/template-class", "a style text with values March could not split: write it as an object");
          break;
        }
        out.push({ k: "expr", name: a.name, expr: attrExpr(c, a) });
        break;
      }
      case "SpreadAttribute": out.push({ k: "spread", expr: exprOf(c, a.expression) }); break;
      case "OnDirective":
        out.push({ k: "on", h: { name: a.name, expr: exprOf(c, a.expression), mods: a.modifiers ?? [], form: "fn", start: a.start, detail: isComponent } });
        c.rule("svelte/template-on");
        break;
      case "BindDirective": {
        const known = ["value", "checked", "group", "this"];
        if (isComponent) { out.push({ k: "bind", what: a.name, target: exprOf(c, a.expression), start: a.start }); break; }
        if (!known.includes(a.name)) { c.note(a.start, "svelte/template-bind", `bind:${a.name}: no March binding; read it in a listener into a $ variable`); break; }
        out.push({ k: "bind", what: a.name, target: exprOf(c, a.expression), start: a.start });
        break;
      }
      case "ClassDirective": out.push({ k: "classdir", name: a.name, expr: exprOf(c, a.expression) ?? { text: a.name, start: a.start } }); break;
      case "StyleDirective": {
        const v = a.value === true ? { text: a.name, start: a.start } : attrExpr(c, a);
        out.push({ k: "style-entry", name: a.name, expr: v });
        break;
      }
      case "UseDirective": out.push({ k: "use", name: a.name, expr: a.expression ? exprOf(c, a.expression) : null }); break;
      case "TransitionDirective": out.push({ k: "transition", name: a.name, dir: a.intro && a.outro ? "transition" : a.intro ? "in" : "out", start: a.start }); break;
      case "AnimateDirective": c.note(a.start, "svelte/transition", `animate:${a.name}: use <For animate> (march/motion's installFlip)`); break;
      case "LetDirective": break;
      case "AttachTag": c.note(a.start, "svelte/template-on", "{@attach}: write it as an action (use:fn)"); break;
      default: c.note(a.start, "svelte/template-on", `${a.type}: no automatic conversion`);
    }
  }
  return out;
}
/** `width: {w}px; color: red` → style entries with template-literal values. */
function styleWithValues(c, a) {
  let text = "";
  const exprs = [];
  for (const v of a.value) {
    if (v.type === "Text") text += v.data;
    else { text += `\u0000${exprs.length}\u0000`; exprs.push(src(c, v.expression)); }
  }
  const out = [];
  for (const decl of text.split(";")) {
    if (!decl.trim()) continue;
    const i = decl.indexOf(":");
    if (i < 1 || decl.slice(0, i).includes("\u0000")) return null;
    const prop = decl.slice(0, i).trim();
    const value = decl.slice(i + 1).trim();
    const whole = /^\u0000(\d+)\u0000$/.exec(value);
    const exprText = whole ? exprs[+whole[1]] : `\`${value.replace(/[`\\]/g, "\\$&").replace(/\u0000(\d+)\u0000/g, (_, k) => `\${${exprs[+k]}}`)}\``;
    out.push({ k: "style-entry", name: prop, expr: { text: exprText, start: a.start } });
  }
  return out;
}
function component(c, n, opts) {
  let tag = n.name;
  const attrs = attributes(c, n, true);
  if (n.type === "SvelteSelf") tag = c.name;
  if (n.type === "SvelteComponent") {
    c.imports.add("march", "Dynamic");
    attrs.unshift({ k: "expr", name: "component", expr: exprOf(c, n.expression) });
    tag = "Dynamic";
  }
  // slot content: children with slot="x", <svelte:fragment slot="x">, snippets; let:x → the default slot's scope
  const slots = [];
  const def = [];
  const lets = n.attributes.filter((a) => a.type === "LetDirective");
  const named = new Map();
  for (const ch of n.fragment.nodes) {
    const slotAttr = ch.attributes?.find((a) => a.type === "Attribute" && a.name === "slot");
    if (ch.type === "SnippetBlock") {
      const params = (ch.parameters ?? []).map((p) => src(c, p)).join(", ");
      slots.push({ name: ch.expression.name === "children" ? "default" : ch.expression.name, params: params || null, children: fragment(c, ch.body.nodes, opts), snippet: true });
      continue;
    }
    if (slotAttr) {
      const name = staticValue(slotAttr);
      const kids = ch.type === "SvelteFragment" ? fragment(c, ch.fragment.nodes, opts) : fragment(c, [ch], opts);
      const chLets = (ch.attributes ?? []).filter((a) => a.type === "LetDirective");
      const params = chLets.length ? `{ ${chLets.map((l) => (l.expression ? `${l.name}: ${src(c, l.expression)}` : l.name)).join(", ")} }` : null;
      if (named.has(name)) named.get(name).children.push(...kids);
      else { const s = { name, params, children: kids }; named.set(name, s); slots.push(s); }
      continue;
    }
    def.push(ch);
  }
  const defNodes = fragment(c, def, opts);
  if (defNodes.some((x) => x.t !== "text" || x.value.trim())) slots.unshift({ name: "default", params: lets.length ? `{ ${lets.map((l) => (l.expression ? `${l.name}: ${src(c, l.expression)}` : l.name)).join(", ")} }` : null, children: defNodes });
  if (slots.length) c.rule("svelte/template-slot");
  // a snippet with parameters is a function prop; without, a value (unknown)
  for (const s of slots) if (s.snippet && s.params == null) s.params = null;
  return { t: "el", tag, component: true, attrs, children: [], slots };
}
/** A destructuring pattern text → [local, accessor path]. */
function patternPaths(c, text) {
  const ts = c.ts;
  const sf = ts.createSourceFile("p.ts", `(${text}) => 0`, ts.ScriptTarget.Latest, true);
  const fn = sf.statements[0]?.expression;
  const out = [];
  const go = (name, path) => {
    if (ts.isIdentifier(name)) { out.push([name.text, path]); return; }
    if (ts.isObjectBindingPattern(name)) for (const el of name.elements) { if (el.dotDotDotToken) continue; go(el.name, `${path}.${(el.propertyName ?? el.name).getText(sf)}`); }
    if (ts.isArrayBindingPattern(name)) name.elements.forEach((el, i) => { if (!ts.isOmittedExpression(el)) go(el.name, `${path}[${i}]`); });
  };
  if (fn && ts.isArrowFunction(fn)) go(fn.parameters[0].name, "");
  return out;
}
