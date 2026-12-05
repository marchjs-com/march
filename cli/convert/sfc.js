// The shared half of the Vue and Svelte converters (vue.js, svelte.js): both turn a single-file component into one
// March component function. The framework file parses its own format with the official parser and hands this module
//   - the script's bindings (what each top-level name is: state, derived, prop, model, template ref…), and
//   - the template as a small neutral tree (elements, text, expressions, if/for/await blocks, slots),
// and this module rewrites the script and the template expressions on a TypeScript syntax tree (rewrite.js: the
// source text is kept, only the rules' targets change), prints the JSX and assembles the file.
import { rewriter, declaredIn, isReference, uniqueName } from "./rewrite.js";
import { Notes, Imports, eventType } from "./shared.js";

/** Array methods that change the array in place (a March signal does not see them: the converter assigns a copy). */
export const ARRAY_MUTATORS = new Set(["push", "pop", "shift", "unshift", "splice", "sort", "reverse", "fill", "copyWithin"]);
const COLL_MUTATORS = new Set(["set", "delete", "add", "clear"]);
const SIGNAL_KINDS = new Set(["state", "derived", "model"]);

/** `my-card` / `my_card` / `+page` → `MyCard` / `Page`: a component name from a file name. */
export function componentName(filename) {
  const base = String(filename).split(/[\\/]/).pop().replace(/\.(vue|svelte|[cm]?[jt]sx?)$/, "").replace(/\.svelte$/, "");
  const n = base.replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : "")).replace(/^[a-z]/, (c) => c.toUpperCase());
  return /^[A-Z]/.test(n) ? n : `C${n || "omponent"}`;
}
export const camel = (s) => s.replace(/-+([a-z0-9])/g, (_, c) => c.toUpperCase());
export const pascal = (s) => camel(s).replace(/^[a-z]/, (c) => c.toUpperCase());
const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
const isIdent = (s) => /^[A-Za-z_$][\w$]*$/.test(s);
const propAccess = (obj, key) => (isIdent(key) ? `${obj}.${key}` : `${obj}[${JSON.stringify(key)}]`);
/** Remove the common indentation of a block of code. */
export function dedent(text) {
  const lines = text.replace(/^\s*\n/, "").replace(/\s+$/, "").split("\n");
  const ind = Math.min(...lines.filter((l) => l.trim()).map((l) => /^[ \t]*/.exec(l)[0].length));
  return lines.map((l) => l.slice(Number.isFinite(ind) ? ind : 0)).join("\n");
}
const indent = (text, pad) => text.split("\n").map((l) => (l.trim() ? pad + l : "")).join("\n");

/**
 * The converter state for one component file.
 * fw: "vue" | "svelte"; source: the whole file; typed: TypeScript output (.tsx).
 */
export class Sfc {
  constructor({ ts, fw, filename, source, typed }) {
    Object.assign(this, { ts, fw, filename, source, typed });
    this.notes = new Notes(null, ts);
    this.imports = new Imports();
    this.name = componentName(filename);
    this.bindings = new Map();
    this.taken = new Set(source.match(/[A-Za-z_$][\w$]*/g) ?? []);
    this.taken.add(this.name);
    // `props`, unless the code declares a name `props` of its own (comments and the template do not count)
    this.propsName = /\b(?:let|const|var|function|class)\s+props\b|[(,]\s*props\s*[,):=]/.test(source.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "")) ? uniqueName("props", this.taken) : "props";
    this.taken.add("props");
    this.head = []; // module-level statements (imports, types, module scripts)
    this.body = []; // statements inside the component, before the return
    this.after = []; // statements after the script (window/document listeners)
    this.propTypes = []; // members of the props type (TS) as text
    this.propTypeNames = []; // whole types to intersect (TS): `Props`
    this.slots = new Map(); // slot name → { scoped }
    this.events = new Map(); // emitted event → TS parameter list text
    this.css = null;
    this.hook = null; // framework rule: (node, emit, ctx) => string | undefined
    this.lineStarts = [0];
    for (let i = 0; i < source.length; i++) if (source[i] === "\n") this.lineStarts.push(i + 1);
    this.declCache = new WeakMap();
  }
  /** 1-based line of an offset in the original file. */
  line(offset) {
    let lo = 0, hi = this.lineStarts.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (this.lineStarts[mid] <= offset) lo = mid; else hi = mid - 1; }
    return lo + 1;
  }
  /** Script text (a statement's lines after the first keep the script's own indentation): moved back by it. */
  fromScript(text) {
    const n = this.scriptIndent ?? 0;
    if (!n) return text;
    return text.split("\n").map((l, i) => (i === 0 ? l : l.replace(new RegExp(`^[ \\t]{0,${n}}`), ""))).join("\n");
  }
  setScript(text) {
    const lines = text.split("\n").filter((l) => l.trim());
    this.scriptIndent = lines.length ? Math.min(...lines.map((l) => /^[ \t]*/.exec(l)[0].length)) : 0;
  }
  note(offset, rule, message) { this.notes.add(offset == null ? null : this.line(offset), rule, message); }
  rule(id) { this.notes.rule(id); }
  fresh(base) { return uniqueName(base, this.taken); }
  bind(name, b) { this.bindings.set(name, { name, ...b }); return this.bindings.get(name); }

  // ── parsing pieces of code (offset = where the text starts in the original file)
  parse(text, offset, kind = "statements") {
    const ts = this.ts;
    const body = kind === "expression" ? `(${text}\n)` : text;
    const sf = ts.createSourceFile(this.typed ? "x.ts" : "x.js", body, ts.ScriptTarget.Latest, true, this.typed ? ts.ScriptKind.TS : ts.ScriptKind.JS);
    sf.__base = offset - (kind === "expression" ? 1 : 0);
    return sf;
  }
  nodeLine(sf, node) { return this.line(sf.__base + node.getStart(sf)); }
  noteAt(sf, node, rule, message) { this.notes.add(this.nodeLine(sf, node), rule, message); }

  // ── what a name means where it is used
  shadowed(id, sf) {
    const ts = this.ts, name = id.text;
    for (let n = id.parent; n && n !== sf; n = n.parent) {
      if (!(ts.isFunctionLike(n) || ts.isBlock(n) || ts.isForStatement(n) || ts.isForInStatement(n) || ts.isForOfStatement(n) || ts.isCatchClause(n) || ts.isCaseClause(n) || ts.isDefaultClause(n))) continue;
      let d = this.declCache.get(n);
      if (!d) { d = new Set(declaredIn(ts, n)); this.declCache.set(n, d); }
      if (d.has(name)) return true;
    }
    return false;
  }
  /** The binding an identifier refers to (null when it is a local of a function inside, or unknown). */
  lookup(id, ctx) {
    if (this.shadowed(id, ctx.sf)) return null;
    if (ctx.locals?.has(id.text)) return { local: ctx.locals.get(id.text) };
    const b = this.bindings.get(id.text) ?? (ctx.template ? this.templateProps?.get(id.text) : undefined);
    return b ? { b } : null;
  }
  /** The text a read of binding b becomes. */
  ref(b) {
    switch (b.kind) {
      case "state": case "derived": case "model": return `$${b.name}`;
      case "fn": return `${b.name}()`;
      case "prop": { const r = propAccess(this.propsName, b.key); return b.def != null ? `(${r} ?? ${b.def})` : r; }
      case "propsObj": return this.propsName;
      default: return b.name;
    }
  }
  /** The signal binding a target expression (identifier, or `x.value` for a Vue ref) names, if any. */
  target(node, ctx) {
    const ts = this.ts;
    node = skipParens(ts, node);
    if (ts.isIdentifier(node)) { const r = this.lookup(node, ctx); return r?.b ? { b: r.b } : r?.local ? { local: r.local } : null; }
    if (ts.isPropertyAccessExpression(node) && node.name.text === "value" && ts.isIdentifier(node.expression)) {
      const r = this.lookup(node.expression, ctx);
      if (r?.b?.vueRef) return { b: r.b };
    }
    return null;
  }
  /** For a member chain (`todos.value[0].done`, `form.name`, `item.done`), the state or list item at its root. */
  root(node, ctx) {
    const ts = this.ts;
    let n = skipParens(ts, node), depth = 0, first = null;
    for (;;) {
      if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) {
        const t = this.target(n, ctx);
        if (t?.b) return depth ? { b: t.b, depth, first } : null;
        first = n; depth++; n = skipParens(ts, n.expression);
      } else if (ts.isNonNullExpression(n)) n = n.expression;
      else break;
    }
    if (!depth) return null;
    const t = ts.isIdentifier(n) ? this.target(n, ctx) : null;
    if (t?.b && (t.b.kind === "state" || t.b.kind === "model")) return { b: t.b, depth, first };
    if (t?.local?.kind === "item") return { item: t.local, name: n.text, depth, first };
    return null;
  }
  /** `$x = [...$x]`: the statement that makes a signal see an in-place change. */
  copyAssign(b, hint) {
    const shape = b.shape ?? hint;
    const r = `$${b.name}`;
    const copy = shape === "array" ? `[...${r}]` : shape === "object" ? `{ ...${r} }` : shape === "map" ? `new Map(${r})` : shape === "set" ? `new Set(${r})` : null;
    if (!copy) return null;
    return b.kind === "model" ? `${b.setter}(${copy})` : `${r} = ${copy}`;
  }

  // ── rewriting code
  /** Rewrite a parsed piece of code. ctx: { sf, locals?: Map, proven?: Set } */
  rewriter(sf, ctx = {}) {
    ctx.sf = sf;
    const rw = rewriter(this.ts, sf, (node, emit) => this.rewriteRule(node, emit, ctx, rw));
    return rw;
  }
  /** A template expression → its March text. */
  expr(e, ctx = {}) {
    if (!e) return "undefined";
    const sf = this.parse(e.text, e.start, "expression");
    const rw = this.rewriter(sf, { ...ctx });
    const st = sf.statements[0];
    if (!st || !this.ts.isExpressionStatement(st)) { this.note(e.start, (this.fw === "vue" ? "vue/template-interp" : "svelte/template-expr"), `could not read the expression \`${e.text}\``); return `undefined /* ${e.text.replace(/\*\//g, "* /")} */`; }
    return rw.emit(skipParens(this.ts, st.expression));
  }
  /** Statements (an event handler written as code) → their March text. */
  statements(e, ctx = {}) {
    const sf = this.parse(e.text, e.start, "statements");
    const rw = this.rewriter(sf, { ...ctx });
    return sf.statements.map((s) => rw.emit(s)).join(" ");
  }

  rewriteRule(node, emit, ctx, rw) {
    const ts = this.ts;
    if (this.hook) { const h = this.hook(node, emit, ctx, rw); if (h !== undefined) return h; }
    // an inline event handler in .tsx: its untyped event parameter gets the event's type
    if (ctx.eventParam && (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) && node.parameters.length && !node.parameters[0].type && skipParens(ts, ctx.sf.statements[0]?.expression) === node) {
      const ps = node.parameters.map((p, i) => (i === 0 ? `${p.dotDotDotToken ? "..." : ""}${emit(p.name)}${p.questionToken ? "?" : ""}: ${p.dotDotDotToken ? "any[]" : ctx.eventParam}${p.initializer ? ` = ${emit(p.initializer)}` : ""}` : emit(p)));
      const asyncKw = node.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword) ? "async " : "";
      if (ts.isArrowFunction(node)) return `${asyncKw}(${ps.join(", ")}) => ${emit(node.body)}`;
      return `${asyncKw}function${node.asteriskToken ? "*" : ""}${node.name ? ` ${node.name.text}` : ""}(${ps.join(", ")}) ${emit(node.body)}`;
    }
    // a statement `list.push(x)` on state: an assignment of a new array
    if (ts.isExpressionStatement(node) && ts.isCallExpression(node.expression)) {
      const c = node.expression;
      if (ts.isPropertyAccessExpression(c.expression) && (c.expression.name.text === "push" || c.expression.name.text === "unshift")) {
        const t = this.target(c.expression.expression, ctx);
        if (t?.b && (t.b.kind === "state" || t.b.kind === "model")) {
          const args = c.arguments.map(emit).join(", ");
          const r = `$${t.b.name}`;
          const next = c.expression.name.text === "push" ? `[...${r}, ${args}]` : `[${args}, ...${r}]`;
          return t.b.kind === "model" ? `${t.b.setter}(${next});` : `${r} = ${next};`;
        }
      }
    }
    // `items = items` (Svelte 4's "tell it the array changed"): the change itself already assigned a copy
    if (ts.isExpressionStatement(node) && ts.isBinaryExpression(node.expression) && node.expression.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(node.expression.left) && ts.isIdentifier(node.expression.right) && node.expression.left.text === node.expression.right.text) {
      const t = this.target(node.expression.left, ctx);
      if (t?.b && t.b.kind === "state") return `/* ${node.expression.left.text} = ${node.expression.left.text}: not needed (the change above assigns a copy) */`;
    }
    // assignments
    if (ts.isBinaryExpression(node) && isAssignOp(ts, node.operatorToken.kind)) {
      const t = this.target(node.left, ctx);
      const op = node.operatorToken.getText(ctx.sf);
      if (t?.b?.kind === "model") return op === "=" ? `${t.b.setter}(${emit(node.right)})` : `${t.b.setter}(${this.ref(t.b)} ${op.slice(0, -1)} (${emit(node.right)}))`;
      if (t?.b?.kind === "svstore") return op === "=" ? `${t.b.store}.set(${emit(node.right)})` : `${t.b.store}.set(${t.b.store}() ${op.slice(0, -1)} (${emit(node.right)}))`;
      if (!t) { const m = this.root(node.left, ctx); if (m) return this.mutation(node, m, emit, ctx, rw); const p = this.paramMutation(node, emit, ctx); if (p !== undefined) return p; }
    }
    if ((ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) && (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken)) {
      const t = this.target(node.operand, ctx);
      const op = node.operator === ts.SyntaxKind.PlusPlusToken ? "+" : "-";
      if (t?.b?.kind === "model") return `${t.b.setter}(${this.ref(t.b)} ${op} 1)`;
      if (t?.b?.kind === "svstore") return `${t.b.store}.set(${t.b.store}() ${op} 1)`;
      if (!t) { const m = this.root(node.operand, ctx); if (m) return this.mutation(node, m, emit, ctx, rw); }
    }
    if (ts.isDeleteExpression(node)) { const m = this.root(node.expression, ctx); if (m) return this.mutation(node, m, emit, ctx, rw); }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && (ARRAY_MUTATORS.has(node.expression.name.text) || COLL_MUTATORS.has(node.expression.name.text))) {
      const obj = node.expression.expression;
      const t = this.target(obj, ctx);
      const m = t?.b && (t.b.kind === "state" || t.b.kind === "model") ? { b: t.b, depth: 0 } : this.root(obj, ctx);
      if (m && (m.b || m.item)) return this.mutation(node, m, emit, ctx, rw, ARRAY_MUTATORS.has(node.expression.name.text) ? "array" : null);
    }
    // emit('save', v) / dispatch('save', v)
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const r = this.lookup(node.expression, ctx);
      if (r?.b?.kind === "emit") return this.emitCall(node, emit, ctx);
      if (!r && ctx.template && this.fw === "vue" && node.expression.text === "$emit" && !this.shadowed(node.expression, ctx.sf)) return this.emitCall(node, emit, ctx);
    }
    // $slots.x / $attrs / $props in a Vue template
    if (ctx.template && this.fw === "vue" && ts.isIdentifier(node) && /^\$(slots|attrs|props)$/.test(node.text) && isReference(ts, node) && !this.shadowed(node, ctx.sf)) {
      this.usesProps = true;
      if (node.text === "$attrs") this.noteAt(ctx.sf, node, "vue/template-bind", "$attrs: all props (the declared ones too)");
      return this.propsName;
    }
    // x.value (Vue refs)
    if (ts.isPropertyAccessExpression(node) && node.name.text === "value" && ts.isIdentifier(node.expression)) {
      const r = this.lookup(node.expression, ctx);
      if (r?.b?.vueRef) return this.ref(r.b);
    }
    // props.x with a default
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression)) {
      const r = this.lookup(node.expression, ctx);
      if (r?.b?.kind === "propsObj") {
        const key = node.name.text, def = r.b.defaults?.get(key);
        const model = r.b.models?.get(key);
        if (model) return `$${model}`;
        const base = propAccess(this.propsName, key);
        return def != null && !isWriteTarget(ts, node) ? `(${base} ?? ${def})` : base;
      }
    }
    // a value a surrounding <If> proved present: `user.name` → `user!.name` (TypeScript does not narrow across JSX)
    if (this.typed && ctx.proven?.size && (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) && !node.questionDotToken) {
      const obj = emit(node.expression);
      const bang = ctx.proven.has(obj.replace(/!/g, "")) && !obj.endsWith("!") ? "!" : "";
      const full = ts.isPropertyAccessExpression(node) ? `${obj}${bang}.${node.name.text}` : `${obj}${bang}[${emit(node.argumentExpression)}]`;
      if (ctx.proven.has(full.replace(/!/g, "")) && !isWriteTarget(ts, node) && !(ts.isCallExpression(node.parent) && node.parent.expression === node)) return `${full}!`;
      if (bang) return full;
    }
    if (ts.isShorthandPropertyAssignment(node)) {
      const out = this.identifier(node.name, ctx);
      if (out !== undefined && out !== node.name.text) return `${node.name.text}: ${out}`;
      return undefined;
    }
    if (ts.isIdentifier(node)) { const out = this.identifier(node, ctx); if (out !== undefined) return out; }
    return undefined;
  }
  identifier(id, ctx) {
    const ts = this.ts;
    if (!isReference(ts, id) && !ts.isShorthandPropertyAssignment(id.parent)) return undefined;
    if (ts.isShorthandPropertyAssignment(id.parent) && id.parent.name !== id) return undefined;
    // Svelte store auto-subscription: `$count` reads the store `count`
    if (this.fw === "svelte" && /^\$[A-Za-z_]/.test(id.text) && !this.shadowed(id, ctx.sf) && !this.bindings.has(id.text)) {
      const store = id.text.slice(1);
      if (this.stores?.has(store)) return `${store}()`;
    }
    const r = this.lookup(id, ctx);
    if (!r) return undefined;
    if (r.local) {
      const l = r.local;
      return l.kind === "item" || l.kind === "index" ? `${l.name}()` : l.kind === "inline" ? l.text : l.kind === "rename" ? l.text : undefined;
    }
    const b = r.b;
    if (b.kind === "state" && b.vueRef && !ctx.template) {
      // a ref used as a value (not .value): passed on as the signal's current value
      if (!(ts.isCallExpression(id.parent) && id.parent.expression === id)) this.noteAt(ctx.sf, id, "vue/state-ref", `the ref \`${id.text}\` is used as a value: it is now the plain value $${id.text} (a function that took a ref needs the value or a getter)`);
    }
    return this.ref(b);
  }
  emitCall(node, emit, ctx) {
    const ts = this.ts;
    const ev = node.arguments[0];
    if (!ev || !ts.isStringLiteralLike(ev)) { this.noteAt(ctx.sf, node, `${this.fw === "vue" ? "vue/emit-define" : "svelte/event-dispatch"}`, "an event name that is not a string: call the callback prop yourself"); return undefined; }
    const args = node.arguments.slice(1).map(emit).join(", ");
    this.rule(this.fw === "vue" ? "vue/emit-define" : "svelte/event-dispatch");
    const prop = eventProp(ev.text);
    if (!this.events.has(ev.text)) this.events.set(ev.text, null);
    return `${propAccess(this.propsName, prop)}?.(${args})`;
  }
  /** An in-place change of state (or of a list item): made visible by assigning a new value. */
  mutation(node, m, emit, ctx, rw, hint = null) {
    const ts = this.ts;
    if (m.item) {
      const list = m.item.list;
      // item.done = v  →  $todos = $todos.map((x) => (x === item() ? { ...x, done: v } : x))
      if (list && m.depth === 1 && ts.isBinaryExpression(node) && ts.isPropertyAccessExpression(skipParens(ts, node.left))) {
        const left = skipParens(ts, node.left), key = left.name.text, op = node.operatorToken.getText(ctx.sf);
        const x = this.fresh("x");
        const cur = `${m.name}().${key}`;
        const value = op === "=" ? emit(node.right) : `${cur} ${op.slice(0, -1)} (${emit(node.right)})`;
        this.taken.delete(x);
        return `(${this.listAssign(list, `${this.ref(list)}.map((${x}) => (${x} === ${m.name}() ? { ...${x}, ${key}: ${value} } : ${x}))`)})`;
      }
      if (list) {
        const c = this.copyAssign(list, "array");
        this.noteAt(ctx.sf, node, `${this.fw === "vue" ? "vue/state-ref" : "svelte/state-rune"}`, `in-place change of a list item: the list is copied so it updates, but the row keeps the same object (assign a new item to update the row)`);
        return `(${rw.splice(node)}, ${c})`;
      }
      this.noteAt(ctx.sf, node, `${this.fw === "vue" ? "vue/state-ref" : "svelte/state-rune"}`, "in-place change of a list item: March does not see it; assign a new list (or item)");
      return undefined;
    }
    const c = this.copyAssign(m.b, hint);
    if (!c) { this.noteAt(ctx.sf, node, `${this.fw === "vue" ? "vue/state-ref" : "svelte/state-rune"}`, `in-place change of ${m.b.name}: March signals see assignments only; assign a new value`); return undefined; }
    return `(${rw.splice(node)}, ${c})`;
  }
  /**
   * `person.name = v` on a function parameter: when the parameter's type is the item type of one state list
   * (`person: Person`, `$people: Person[]`), the list gets a new item; otherwise a note (March does not see it).
   */
  paramMutation(node, emit, ctx) {
    const ts = this.ts;
    if (ctx.template) return undefined;
    let n = skipParens(ts, node.left), depth = 0, first = null;
    while (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n) || ts.isNonNullExpression(n)) { if (!ts.isNonNullExpression(n)) { first = n; depth++; } n = skipParens(ts, n.expression); }
    if (!depth || !ts.isIdentifier(n) || !this.shadowed(n, ctx.sf)) return undefined;
    // the parameter that declares it
    let param = null;
    for (let p = n.parent; p && !param; p = p.parent) if (ts.isFunctionLike(p)) param = p.parameters?.find((x) => ts.isIdentifier(x.name) && x.name.text === n.text) ?? null;
    if (!param) return undefined;
    const type = param.type?.getText(ctx.sf);
    if (type && /^(HTML|SVG)\w*Element$|Event$|^Element$|^Node$/.test(type)) return undefined;
    const lists = type ? [...this.bindings.values()].filter((b) => (b.kind === "state" || b.kind === "model") && b.type && (b.type.trim() === `${type}[]` || b.type.trim() === `Array<${type}>`)) : [];
    const id = this.fw === "vue" ? "vue/state-ref" : "svelte/state-rune";
    if (lists.length === 1 && depth === 1 && ts.isPropertyAccessExpression(first)) {
      const list = lists[0], key = first.name.text, op = node.operatorToken.getText(ctx.sf);
      const x = this.fresh("x");
      this.taken.delete(x);
      const value = op === "=" ? emit(node.right) : `${n.text}.${key} ${op.slice(0, -1)} (${emit(node.right)})`;
      this.noteAt(ctx.sf, node, id, `${n.text}.${key} = …: ${n.text} is an item of $${list.name}, so the list gets a new item (later reads of ${n.text} in this function still see the old one)`);
      return `(${this.listAssign(list, `${this.ref(list)}.map((${x}) => (${x} === ${n.text} ? { ...${x}, ${key}: ${value} } : ${x}))`)})`;
    }
    if ([...this.bindings.values()].some((b) => (b.kind === "state" || b.kind === "model") && (b.shape === "array" || b.shape === "object"))) this.noteAt(ctx.sf, node, id, `in-place change of ${n.text}: if it is an object held in state, March does not see it; assign a new value to the state`);
    return undefined;
  }
  listAssign(b, value) { return b.kind === "model" ? `${b.setter}(${value})` : `$${b.name} = ${value}`; }

  // ── the template
  /** Print template nodes as JSX children lines. ctx: { locals, proven, depth } */
  jsx(nodes, ctx = {}, pad = "") {
    const out = [];
    // a fragment among children needs no wrapper
    const flat = (ns) => ns.flatMap((n) => (n.t === "frag" ? flat(n.children) : [n]));
    const list = condense(flat(nodes));
    let run = [];
    const flush = (last) => {
      if (!run.length) return;
      const line = this.inline(run, ctx, out.length === 0, last);
      run = [];
      if (line) out.push(pad + line);
    };
    for (const n of list) {
      // {@const x = …}: x reads its expression where it is used (so it stays live)
      if (n.t === "const") { ctx = { ...ctx, locals: new Map(ctx.locals ?? []).set(n.name, { kind: "inline", text: `(${this.expr(n.expr, ctx)})` }) }; continue; }
      if (n.t === "text" && n.pre) { flush(false); out.push(pad + `{${JSON.stringify(n.value)}}`); continue; }
      if (n.t === "text" || n.t === "expr") { run.push(n); continue; }
      flush(false);
      const t = this.node(n, ctx, pad);
      if (t) out.push(t);
    }
    flush(true);
    return out;
  }
  /** Text and values on one line: the spaces between them are kept as written. */
  inline(run, ctx, first, last) {
    let text = "";
    for (const n of run) {
      if (n.t === "expr") { text += `{${this.expr(n.expr, ctx)}}`; continue; }
      const s = n.value.replace(/\s+/g, " ");
      text += /[{}<>&"]/.test(s) ? s.replace(/^(\s*)(.*?)(\s*)$/, (_, a, b, c) => `${a}{${JSON.stringify(b)}}${c}`) : s;
    }
    if (/^\s/.test(text)) text = first ? text.trimStart() : `{" "}${text.trimStart()}`;
    if (/\s$/.test(text)) text = last ? text.trimEnd() : `${text.trimEnd()}{" "}`;
    return text === `{" "}` && (first || last) ? "" : text;
  }
  /** One child node as JSX (with leading pad). */
  node(n, ctx, pad) {
    switch (n.t) {
      case "expr": return `${pad}{${this.expr(n.expr, ctx)}}`;
      case "html": return `${pad}{${this.html(n.expr, ctx)}}`;
      case "el": return this.element(n, ctx, pad);
      case "frag": return this.fragment(n.children, ctx, pad);
      case "if": return this.ifBlock(n, ctx, pad);
      case "for": return this.forBlock(n, ctx, pad);
      case "await": return this.awaitBlock(n, ctx, pad);
      case "slot": return this.slotOut(n, ctx, pad);
      case "raw": return `${pad}${n.text}`;
      case "comment": return null;
      default: return null;
    }
  }
  html(e, ctx) {
    this.imports.add("march/dom/sanitize", "parseHtml");
    this.note(e.start, `${this.fw}/template-html`, "raw HTML: parseHtml keeps only safe tags and attributes (March never sets innerHTML)");
    return `parseHtml(${this.expr(e, ctx)})`;
  }
  /** Children as one JSX value: a single element as is, else a fragment. */
  fragment(children, ctx, pad) {
    const lines = this.jsx(children, ctx, pad + "  ");
    if (!lines.length) return `${pad}{null}`;
    if (lines.length === 1 && /^\s*</.test(lines[0]) && !/^\s*<>/.test(lines[0])) return pad + lines[0].trimStart();
    return `${pad}<>\n${lines.join("\n")}\n${pad}</>`;
  }
  /** A JSX expression for children: `<x />` or `<>…</>` (no pad on the first line). */
  value(children, ctx, pad) {
    const lines = this.jsx(children, ctx, pad + "  ");
    if (!lines.length) return "null";
    if (lines.length === 1 && /^\s*</.test(lines[0])) return lines[0].trimStart();
    if (lines.length === 1 && /^\s*\{/.test(lines[0]) && !/^\s*\{"/.test(lines[0])) return lines[0].trim().slice(1, -1);
    return `<>\n${lines.join("\n")}\n${pad}</>`;
  }
  ifBlock(n, ctx, pad) {
    this.imports.add("march", "If");
    this.rule(`${this.fw}/template-if`);
    const [first, ...rest] = n.branches;
    const cond = this.expr(first.cond, ctx);
    const proven = new Set(ctx.proven ?? []);
    for (const p of provenParts(cond)) proven.add(p);
    const inner = this.jsx(first.children, { ...ctx, proven }, pad + "  ");
    let elseText = "";
    if (rest.length) {
      this.imports.add("march", "Else");
      const r = rest[0].cond ? this.ifBlock({ t: "if", branches: rest }, ctx, pad + "    ") : this.jsx(rest[0].children, ctx, pad + "    ").join("\n");
      elseText = `\n${pad}  <Else>\n${r}\n${pad}  </Else>`;
    }
    return `${pad}<If when={${cond}}>\n${inner.join("\n")}${elseText}\n${pad}</If>`;
  }
  forBlock(n, ctx, pad) {
    this.imports.add("march", "For");
    this.rule((this.fw === "vue" ? "vue/template-for" : "svelte/template-each"));
    const each = n.range != null ? `Array.from({ length: ${this.expr(n.range, ctx)} }, (_, i) => i + 1)` : this.expr(n.each, ctx);
    // the list a row's item comes from (for writes to item fields)
    const list = n.each && !n.range ? this.listOf(n.each, ctx) : null;
    const locals = new Map(ctx.locals ?? []);
    let itemName = n.item?.name ?? this.fresh("item");
    if (n.item?.pattern) {
      itemName = this.fresh("item");
      for (const [k, path] of n.item.pattern) locals.set(k, { kind: "inline", text: `${itemName}()${path}` });
    } else locals.set(itemName, { kind: "item", name: itemName, list });
    const idx = n.index ?? null;
    if (idx) locals.set(idx, { kind: "index", name: idx });
    let key = "";
    if (n.key) {
      const kt = n.key.text.trim();
      const m = new RegExp(`^${escapeRe(n.item?.name ?? "\0")}\\s*(?:\\.\\s*([A-Za-z_$][\\w$]*)|\\[\\s*["']([^"']+)["']\\s*\\])$`).exec(kt);
      if (m) key = ` key=${JSON.stringify(m[1] ?? m[2])}`;
      else if (kt === n.item?.name || (idx && kt === idx)) key = "";
      else if (n.item?.name && !n.item.pattern) key = ` key={(${n.item.name}${this.typed ? ": any" : ""}) => ${this.expr(n.key, { ...ctx, locals: new Map([...(ctx.locals ?? []), [n.item.name, { kind: "plain" }]]) })}}`;
      else if (n.item?.pattern) {
        // a destructured row: the key reads the same fields of the item
        const kx = this.fresh("row");
        this.taken.delete(kx);
        const locals = new Map(ctx.locals ?? []);
        for (const [k, path] of n.item.pattern) locals.set(k, { kind: "inline", text: `${kx}${path}` });
        key = ` key={(${kx}${this.typed ? ": any" : ""}) => ${this.expr(n.key, { ...ctx, locals })}}`;
      }
      else this.note(n.key.start, (this.fw === "vue" ? "vue/template-for" : "svelte/template-each"), "a key March cannot express: the list is keyed by the item itself");
    }
    const params = idx ? `(${itemName}, ${idx})` : `(${itemName})`;
    const body = this.value(n.children, { ...ctx, locals, inFor: true }, pad + "  ");
    const fallback = n.fallback?.length ? ` fallback={${this.value(n.fallback, ctx, pad + "  ")}}` : "";
    return `${pad}<For each={${each}}${key}${fallback}>\n${pad}  {${params} => ${body}}\n${pad}</For>`;
  }
  /** Is a template expression a boolean (a comparison, a negation, a boolean state…)? */
  boolish(e, ctx) {
    const sf = this.parse(e.text, e.start, "expression");
    const n = sf.statements[0]?.expression;
    return !!n && this.boolNode(n, { ...ctx, sf });
  }
  boolNode(n, ctx) {
    const ts = this.ts, K = ts.SyntaxKind;
    n = skipParens(ts, n);
    if (!n) return false;
    if (n.kind === K.TrueKeyword || n.kind === K.FalseKeyword) return true;
    if (ts.isPrefixUnaryExpression(n) && n.operator === K.ExclamationToken) return true;
    if (ts.isBinaryExpression(n)) {
      const op = n.operatorToken.kind;
      if ([K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken, K.EqualsEqualsToken, K.ExclamationEqualsToken, K.LessThanToken, K.GreaterThanToken, K.LessThanEqualsToken, K.GreaterThanEqualsToken, K.InstanceOfKeyword, K.InKeyword].includes(op)) return true;
      if (op === K.AmpersandAmpersandToken || op === K.BarBarToken) return this.boolNode(n.left, ctx) && this.boolNode(n.right, ctx);
      return false;
    }
    if (ts.isConditionalExpression(n)) return this.boolNode(n.whenTrue, ctx) && this.boolNode(n.whenFalse, ctx);
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) return /^(includes|has|some|every|startsWith|endsWith|test|contains|matches|isArray)$/.test(n.expression.name.text);
    if (ts.isIdentifier(n) || (ts.isPropertyAccessExpression(n) && n.name.text === "value" && ts.isIdentifier(n.expression))) {
      const id = ts.isIdentifier(n) ? n : n.expression;
      const r = this.lookup(id, ctx);
      return !!r?.b?.bool;
    }
    return false;
  }
  /** The state list an `each` expression reads (directly, or through one derived value). */
  listOf(e, ctx) {
    const t = e.text.trim();
    const local = ctx.locals?.get(t);
    if (local) return null;
    const b = this.bindings.get(t);
    if (!b) return null;
    if (b.kind === "state" || b.kind === "model") return b;
    if (b.kind === "derived" || b.kind === "fn") {
      // the one list it is computed from (a filter of todos: todos)
      const lists = (b.sources ?? []).map((s) => this.bindings.get(s)).filter((x) => x && (b.sources.length === 1 || x.shape === "array"));
      return lists.length === 1 ? lists[0] : null;
    }
    return null;
  }
  awaitBlock(n, ctx, pad) {
    this.imports.add("march", "Await");
    this.rule("svelte/template-await");
    const p = this.expr(n.expr, ctx);
    const loading = n.pending?.length ? ` loading={${this.value(n.pending, ctx, pad + "  ")}}` : "";
    const withLocal = (name) => (name ? new Map([...(ctx.locals ?? []), [name, { kind: "plain" }]]) : ctx.locals);
    const ann = this.typed ? ": any" : "";
    const err = n.catch ? ` catch={(${n.catch.name ?? "_error"}${ann}) => ${this.value(n.catch.children, { ...ctx, locals: withLocal(n.catch.name) }, pad + "  ")}}` : "";
    const then = n.then ? `\n${pad}  {(${n.then.name ?? "_value"}${ann}) => ${this.value(n.then.children, { ...ctx, locals: withLocal(n.then.name) }, pad + "  ")}}\n${pad}` : "";
    return `${pad}<Await for={${p}}${loading}${err}>${then}</Await>`;
  }
  slotOut(n, ctx, pad) {
    this.rule(`${this.fw}/template-slot`);
    const name = n.name === "default" ? "children" : camel(n.name);
    const scoped = n.props?.length > 0;
    const prev = this.slots.get(name);
    this.slots.set(name, { scoped: scoped || !!prev?.scoped, args: n.args ?? prev?.args });
    const access = propAccess(this.propsName, name);
    let v;
    if (n.args) v = `${access}?.(${n.args.map((a) => this.expr(a, ctx)).join(", ")})`;
    else if (scoped) {
      // a slot with props: the parent passes a function (or plain content, which is shown as it is)
      if (!this.slotHelper) {
        this.slotHelper = true;
        this.head.push(this.typed
          ? "// slot content: a function of the slot's props, or plain content\nconst renderSlot = (slot: unknown, scope: object): unknown => (typeof slot === \"function\" ? slot(scope) : slot);"
          : "// slot content: a function of the slot's props, or plain content\nconst renderSlot = (slot, scope) => (typeof slot === \"function\" ? slot(scope) : slot);");
      }
      v = `renderSlot(${access}, { ${n.props.map((p) => `${isIdent(p.name) ? p.name : JSON.stringify(p.name)}: ${p.expr ? this.expr(p.expr, ctx) : JSON.stringify(p.value)}`).join(", ")} })`;
    }
    else v = access;
    if (n.fallback?.length) return `${pad}{${v} ?? ${this.value(n.fallback, ctx, pad)}}`;
    return `${pad}{${v}}`;
  }
  /** A component with slot content: named slots become props, scoped ones functions; the default slot the children. */
  componentEl(n, ctx, pad) {
    let attrs = this.attributes(n, ctx);
    let kids = [];
    for (const s of n.slots) {
      const locals = new Map(ctx.locals ?? []);
      let param = "";
      if (s.params) {
        for (const name of this.paramNames(s.params)) locals.set(name, { kind: "plain" });
        param = `(${s.params}${this.typed && !/:\s*[\w{[]/.test(s.params.replace(/\{[^}]*\}/g, "")) ? ": any" : ""})`;
      }
      const sctx = { ...ctx, locals };
      if (s.name === "default") {
        if (param) kids = [`${pad}  {${param} => ${this.value(s.children, sctx, pad + "  ")}}`];
        else kids = this.jsx(s.children, sctx, pad + "  ");
      } else {
        const v = this.value(s.children, sctx, pad + "  ");
        attrs += ` ${camel(s.name)}={${param ? `${param} => ${v}` : v}}`;
      }
    }
    if (!kids.length) return `${pad}<${n.tag}${attrs} />`;
    return `${pad}<${n.tag}${attrs}>\n${kids.join("\n")}\n${pad}</${n.tag}>`;
  }
  /** The names a parameter list text binds (`{ item, index }` → item, index). */
  paramNames(text) {
    const ts = this.ts;
    const sf = ts.createSourceFile("p.ts", `(${text}) => 0`, ts.ScriptTarget.Latest, true);
    const fn = sf.statements[0]?.expression;
    const out = [];
    const walk = (name) => {
      if (!name) return;
      if (ts.isIdentifier(name)) out.push(name.text);
      else for (const el of name.elements ?? []) if (!ts.isOmittedExpression(el)) walk(el.name);
    };
    if (fn && ts.isArrowFunction(fn)) for (const p of fn.parameters) walk(p.name);
    return out;
  }
  /** provide / inject (setContext / getContext) by key: one March context per key, shared by every converted file. */
  namedContext(keyText) {
    this.imports.add("march", "context");
    if (!this.namedContextDone) {
      this.namedContextDone = true;
      this.head.push(this.typed
        ? "// a March context per provide / inject key (a string or symbol), shared by the files march convert wrote\nconst namedContext = (key: unknown) => {\n  const all: Map<unknown, ReturnType<typeof context<any>>> = ((globalThis as any).__marchConvertContexts ??= new Map());\n  if (!all.has(key)) all.set(key, context<any>());\n  return all.get(key)!;\n};"
        : "// a March context per provide / inject key (a string or symbol), shared by the files march convert wrote\nconst namedContext = (key) => {\n  const all = (globalThis.__marchConvertContexts ??= new Map());\n  if (!all.has(key)) all.set(key, context());\n  return all.get(key);\n};");
    }
    return `namedContext(${keyText})`;
  }
  /** A Svelte action (el, param) → { destroy } as a March action that runs after the element is in the page. */
  svelteAction(name) {
    this.actions ??= new Map();
    if (this.actions.has(name)) return this.actions.get(name);
    const fn = this.fresh(`${name.replace(/\W/g, "_")}Action`);
    this.actions.set(name, fn);
    this.after.push(this.typed
      ? `function ${fn}(el: HTMLElement, param?: unknown) {\n  let r: { destroy?: () => void } | void;\n  queueMicrotask(() => { r = (${name} as (el: HTMLElement, param?: unknown) => { destroy?: () => void } | void)(el, param); });\n  return () => r?.destroy?.();\n}`
      : `function ${fn}(el, param) {\n  let r;\n  queueMicrotask(() => { r = ${name}(el, param); });\n  return () => r?.destroy?.();\n}`);
    return fn;
  }
  /** A Vue directive object as an action: `(el, value) => { mounted(el, { value }); return () => unmounted(el) }`. */
  directiveAction(name) {
    this.directives ??= new Map();
    if (this.directives.has(name)) return this.directives.get(name);
    const fn = this.fresh(`${name}Action`);
    this.directives.set(name, fn);
    const T = this.typed;
    this.after.push(T
      ? `function ${fn}(el: HTMLElement, value?: unknown) {\n  const d = ${name} as { mounted?: (el: HTMLElement, binding: { value: unknown }) => void; unmounted?: (el: HTMLElement) => void };\n  queueMicrotask(() => d.mounted?.(el, { value }));\n  return () => d.unmounted?.(el);\n}`
      : `function ${fn}(el, value) {\n  queueMicrotask(() => ${name}.mounted?.(el, { value }));\n  return () => ${name}.unmounted?.(el);\n}`);
    return fn;
  }
  element(n, ctx, pad) {
    if (n.component && n.slots) return this.componentEl(n, ctx, pad);
    const tag = n.tag;
    const attrs = this.attributes(n, ctx);
    if (n.void || !n.children?.length) return `${pad}<${tag}${attrs} />`;
    const kids = this.jsx(n.children, ctx, pad + "  ");
    if (!kids.length) return `${pad}<${tag}${attrs} />`;
    if (kids.length === 1 && !kids[0].includes("\n") && n.children.every((c) => c.t === "text" || c.t === "expr") && kids[0].length < 110) return `${pad}<${tag}${attrs}>${kids[0].trim()}</${tag}>`;
    return `${pad}<${tag}${attrs}>\n${kids.join("\n")}\n${pad}</${tag}>`;
  }
  /** The DOM type of an element tag (for typed ref callbacks and handlers). */
  elementType(tag) {
    return ELEMENT_TYPES[tag] ?? (/^[a-z]/.test(tag ?? "") ? "HTMLElement" : "any");
  }
  /** Attributes in March form (the framework file turned directives into these kinds). */
  attributes(n, ctx) {
    const out = [];
    const classes = [], styles = [];
    const events = new Map(); // event → handlers (several listeners for one event become one)
    for (const a of n.attrs) {
      switch (a.k) {
        case "static": {
          if (a.name === "class") { classes.push(JSON.stringify(a.value)); break; }
          if (a.name === "style") { const s = styleEntries(a.value); if (s) styles.push(s); else this.note(a.start, `${this.fw}/template-class`, "a style text March could not read: write it as an object"); break; }
          if (a.value === true) out.push(a.name);
          else if (/["&\\{}]/.test(a.value) || /\n/.test(a.value)) out.push(`${a.name}={${JSON.stringify(a.value)}}`);
          else out.push(`${a.name}="${a.value}"`);
          break;
        }
        case "expr": {
          const v = a.text ?? this.expr(a.expr, ctx);
          if (a.name === "class" && !n.component) { classes.push(v); break; }
          if (a.name === "style" && !n.component) {
            // :style="[a, b]": the objects merged
            styles.push(/^\s*\[/.test(a.expr?.text ?? "") ? `...Object.assign({}, ...${v})` : `...${wrapSpread(v)}`);
            this.rule(`${this.fw}/template-class`);
            break;
          }
          // aria-expanded={open}: Vue and Svelte write "true" / "false"; March drops the attribute for false
          if (!n.component && a.expr && /^(aria-|data-)|^(draggable|spellcheck|contenteditable|translate)$/.test(a.name) && this.boolish(a.expr, ctx)) { out.push(`${a.name}={String(${v})}`); break; }
          out.push(`${a.name}={${v}}`);
          break;
        }
        case "style-entry": styles.push(`${JSON.stringify(a.name)}: ${a.text ?? this.expr(a.expr, ctx)}`); break;
        case "raw": out.push(a.text); break;
        case "spread": out.push(`{...${this.expr(a.expr, ctx)}}`); break;
        case "classdir": out.push(`class:${a.name}={${this.expr(a.expr, ctx)}}`); this.rule(`${this.fw}/template-class`); break;
        case "on": {
          const h = this.handler(a.h, ctx, { component: n.component, tag: n.tag });
          if (!h) break;
          if (h.attr) { out.push(h.attr); break; }
          if (!events.has(h.ev)) { events.set(h.ev, []); out.push({ ev: h.ev }); }
          events.get(h.ev).push(h);
          break;
        }
        case "bind": out.push(this.binding({ ...a, tag: n.tag, type: n.inputType, component: n.component, value: n.attrs.find((x) => x.k === "expr" && x.name === "value") }, ctx)); break;
        case "show": out.push(`hidden={!(${this.expr(a.expr, ctx)})}`); break;
        case "ref": {
          if (a.component) { this.note(a.start, "vue/template-ref", `ref on a component (<${n.tag}>): March components have no instance; pass a callback prop`); break; }
          const local = this.templateRefs?.get(a.name) ?? a.name;
          const b = this.bindings.get(local);
          const elAnn = this.typed ? `: ${this.elementType(n.tag)}` : "";
          if (ctx.inFor && b && (b.kind === "state" || b.kind === "domref")) {
            // ref inside v-for: Vue collects the elements into an array (in list order)
            this.imports.add("march", "onCleanup");
            const r = b.kind === "state" ? `$${local}` : local;
            out.push(`ref={(el${elAnn}) => { ${r} = [...${r}, el]; onCleanup(() => { ${r} = ${r}.filter((x) => x !== el); }); }}`);
            break;
          }
          if (b?.kind === "domref") out.push(`ref={(el${elAnn}) => (${local} = el)}`);
          else if (b?.kind === "state") out.push(`bind:this={$${local}}`);
          else this.note(a.start, "vue/template-ref", `ref="${a.name}" has no ref(null) of that name in the script: dropped`);
          break;
        }
        case "directive": {
          // a Vue custom directive object (local vFocus): its mounted/unmounted hooks as a March action
          if (!this.bindings.has(a.name) && !this.taken.has(a.name)) { this.note(a.start, "vue/template-directive", `v-${kebabName(a.name)}: a global directive; write it as an action (use:fn)`); break; }
          const fn = this.directiveAction(a.name);
          out.push(`use:${fn}${a.expr ? `={${this.expr(a.expr, ctx)}}` : ""}`);
          this.note(a.start, "vue/template-directive", `v-${kebabName(a.name)} → use:${fn} (its mounted / unmounted hooks)`);
          break;
        }
        case "use": {
          // a Svelte action runs once the element is in the page: March's use: runs when it is made, so it waits a microtask
          const fn = this.svelteAction(a.name);
          if (a.expr) this.note(a.expr.start, "svelte/template-on", `use:${a.name} with a parameter: the action's update() is not called when it changes`);
          out.push(`use:${fn}${a.expr ? `={${this.expr(a.expr, ctx)}}` : ""}`);
          break;
        }
        case "transition": {
          const ok = ["fade", "slide", "scale"].includes(a.name);
          this.note(a.start, "svelte/transition", ok ? `${a.dir}:${a.name} → transition:${a.name} (March's built-in; its parameters are not used)` : `${a.dir}:${a.name}: no built-in March transition of that name: dropped (march/motion has more)`);
          if (ok && !out.includes(`transition:${a.name}`)) out.push(`transition:${a.name}`);
          break;
        }
      }
    }
    const attrs = out.map((x) => (typeof x === "string" ? x : this.listener(x.ev, events.get(x.ev))));
    // a click handler on a static element: March's a11y check wants a role (and keyboard users a way to do the same)
    if (!n.component && events.has("click") && CLICK_STATIC.has(n.tag) && !n.attrs.some((a) => a.name === "role")) {
      attrs.push('role="presentation"');
      this.note(n.attrs.find((a) => a.k === "on")?.h?.start ?? null, this.fw === "vue" ? "vue/template-on" : "svelte/template-on", `a click handler on a <${n.tag}>: role="presentation" added; make sure the keyboard can do the same (a button, or a key handler)`);
    }
    if (n.scopeClass) classes.unshift(JSON.stringify(n.scopeClass));
    if (classes.length === 1) attrs.unshift(/^"/.test(classes[0]) ? `class=${classes[0]}` : `class={${classes[0]}}`);
    else if (classes.length > 1) attrs.unshift(`class={[${classes.join(", ")}]}`);
    if (styles.length) attrs.push(`style={{ ${styles.join(", ")} }}`);
    return attrs.length ? " " + attrs.join(" ") : "";
  }
  /** One `on:x` attribute for the handlers of an event. */
  listener(ev, hs) {
    const ann = this.typed ? `: ${eventType(ev)}` : "";
    if (hs.length === 1 && !hs[0].guard) {
      const h = hs[0];
      return `on:${ev}${h.pipes.length ? `|${h.pipes.join("|")}` : ""}={${h.fn}}`;
    }
    // several (or with key checks): one function, each part in its own block
    const pipes = [...new Set(hs.flatMap((h) => h.pipes.filter((p) => !["prevent", "stop", "self"].includes(p))))];
    const parts = hs.map((h) => {
      const pre = [];
      const skip = [h.pipes.includes("self") ? "e.target !== e.currentTarget" : null, h.guard].filter(Boolean);
      if (h.pipes.includes("prevent")) pre.push("e.preventDefault();");
      if (h.pipes.includes("stop")) pre.push("e.stopPropagation();");
      const body = `${pre.join(" ")}${pre.length ? " " : ""}${h.call("e")}`;
      if (hs.length === 1) return `${skip.length ? `if (${skip.join(" || ")}) return; ` : ""}${body}`;
      const when = [h.pipes.includes("self") ? "e.target === e.currentTarget" : null, h.match].filter(Boolean);
      return when.length ? `if (${when.join(" && ")}) { ${body} }` : `{ ${body} }`;
    });
    return `on:${ev}${pipes.length ? `|${pipes.join("|")}` : ""}={(e${ann}) => { ${parts.join(" ")} }}`;
  }

  // ── handlers
  /**
   * An event handler. h: { name, expr, mods, form: "vue" (expression or statements) | "fn" (a function value) }.
   * On a component: { attr } (a callback prop); on an element: { ev, pipes, fn, call(e), guard }.
   */
  handler(h, ctx, { component = false } = {}) {
    const ts = this.ts;
    const fw = this.fw;
    const keyMods = [], pipes = [];
    for (const m of h.mods ?? []) {
      const mm = MOD_ALIASES[m] ?? m;
      if (["prevent", "stop", "once", "self", "capture", "passive", "trusted"].includes(mm)) pipes.push(mm);
      else if (KEYS[m.toLowerCase()] && !/^key/.test(h.name) && !(["left", "right", "middle"].includes(m) && /click|mouse|pointer/.test(h.name))) this.note(h.start, `${fw}/template-on`, `key modifier .${m} on a ${h.name} event: dropped (it has no key)`);
      else if (KEYS[m.toLowerCase()] || ["ctrl", "shift", "alt", "meta", "exact", "left", "right", "middle"].includes(m)) keyMods.push(m);
      else this.note(h.start, `${fw}/template-on`, `event modifier ${m} has no March form: dropped`);
    }
    if (!h.expr) {
      this.note(h.start, `${fw}/template-on`, `forwarding the ${h.name} event (an on: without a handler): pass an on${pascal(h.name)} prop instead`);
      return null;
    }
    const T = component ? null : this.typed ? eventType(h.name) : null;
    const ann = T ? `: ${T}` : "";
    let fn, call;
    const exprCtx = { ...ctx, eventParam: T };
    if (h.form === "vue") {
      const text = h.expr.text.trim();
      const sf = this.parse(text, h.expr.start, "statements");
      const single = sf.statements.length === 1 && ts.isExpressionStatement(sf.statements[0]) ? skipParens(ts, sf.statements[0].expression) : null;
      if (single && isMemberPath(ts, single)) { fn = this.expr(h.expr, exprCtx); call = (e) => `${fn}(${e});`; }
      else if (single && (ts.isArrowFunction(single) || ts.isFunctionExpression(single))) { fn = this.expr(h.expr, exprCtx); call = (e) => `(${fn})(${e});`; }
      else {
        const marker = "__march_event__";
        const locals = new Map(ctx.locals ?? []);
        locals.set("$event", { kind: "rename", text: marker });
        let body = this.statements(h.expr, { ...ctx, locals });
        if (!/[;}]\s*$/.test(body)) body += ";";
        const usesEvent = body.includes(marker);
        fn = `(${usesEvent ? `event${component ? (this.typed ? ": any" : "") : ann}` : ""}) => { ${body.split(marker).join("event")} }`;
        call = (e) => body.split(marker).join(e);
      }
    } else {
      fn = this.expr(h.expr, exprCtx);
      call = (e) => (/^[\w$.]+$/.test(fn) ? `${fn}(${e});` : `(${fn})(${e});`);
    }
    if (component) {
      if (h.mods?.length) this.note(h.start, `${fw}/template-on`, `modifiers on a component event (${h.mods.join(", ")}): dropped`);
      const prop = eventProp(h.name);
      const fnNode = skipParens(ts, this.parse(h.expr.text, h.expr.start, "expression").statements[0]?.expression);
      const noParams = fnNode && (ts.isArrowFunction(fnNode) || ts.isFunctionExpression(fnNode)) && !fnNode.parameters.length;
      if (h.detail && !noParams) {
        // Svelte 4: the listener took a CustomEvent; March passes the value itself
        this.note(h.start, "svelte/event-dispatch", `on:${h.name} on a component: the callback now gets the value (wrapped back into { detail } for this handler)`);
        const ev = this.typed ? "{ detail } as CustomEvent" : "{ detail }";
        return { attr: `${prop}={(detail${this.typed ? ": any" : ""}) => { ${call(ev)} }}` };
      }
      return { attr: `${prop}={${fn}}` };
    }
    let guard = null, match = null;
    if (keyMods.length) {
      const checks = [], matches = [];
      for (const m of keyMods) {
        if (["ctrl", "shift", "alt", "meta"].includes(m)) { checks.push(`!e.${m}Key`); matches.push(`e.${m}Key`); }
        else if (m === "exact") continue;
        else if (["left", "right", "middle"].includes(m) && /click|mouse|pointer/.test(h.name)) { const b = ({ left: 0, middle: 1, right: 2 })[m]; checks.push(`e.button !== ${b}`); matches.push(`e.button === ${b}`); }
        else { const keys = KEYS[m.toLowerCase()]; if (keys) { checks.push(keys.map((k) => `e.key !== ${JSON.stringify(k)}`).join(" && ")); matches.push(keys.length > 1 ? `(${keys.map((k) => `e.key === ${JSON.stringify(k)}`).join(" || ")})` : `e.key === ${JSON.stringify(keys[0])}`); } }
      }
      guard = checks.length ? checks.join(" || ") : null;
      match = matches.length ? matches.join(" && ") : null;
    }
    return { ev: h.name, pipes: [...new Set(pipes)], fn, call, guard, match };
  }

  /**
   * A two-way binding on an element or component. target: the bound expression (source form); what: "value" |
   * "checked" | "group" | "this"; mods: Vue's v-model modifiers.
   */
  binding({ what, target, mods = [], tag, type, component = false, start, value }, ctx) {
    const ts = this.ts;
    const sf = this.parse(target.text, target.start, "expression");
    const node = skipParens(ts, sf.statements[0]?.expression);
    const t = node ? this.target(node, { ...ctx, sf }) : null;
    const b = t?.b;
    this.rule(this.fw === "vue" ? "vue/template-model" : "svelte/template-bind");
    if (what === "this") {
      const el = this.typed ? `: ${this.elementType(tag)}` : "";
      if (b?.kind === "domref") return `ref={(el${el}) => (${b.name} = el)}`;
      if (b?.kind === "state") return `bind:this={$${b.name}}`;
      return `ref={(el${el}) => { ${this.assignText(target, "el", ctx)} }}`;
    }
    const plainState = b && b.kind === "state";
    if (component) {
      const prop = what;
      if (plainState && !mods.length) return `bind:${prop}={$${b.name}}`;
      const v = this.expr(target, ctx);
      return `${prop}={${v}} ${propSetter(prop)}={(v${this.typed ? ": any" : ""}) => { ${this.assignText(target, "v", ctx)} }}`;
    }
    const numericInput = type === "number" || type === "range";
    if (plainState && !(what === "group" && value) && (!mods.length || (mods.length === 1 && mods[0] === "number" && numericInput))) {
      if (this.fw === "vue" && what === "value" && numericInput && !mods.includes("number")) this.note(start, "vue/template-model", "v-model on a number input: March's bind:value gives a number (Vue gave a string)");
      return `bind:${what}={$${b.name}}`;
    }
    // an explicit value + listener
    const elType = this.typed ? ({ input: "HTMLInputElement", textarea: "HTMLTextAreaElement", select: "HTMLSelectElement" })[tag] ?? "HTMLInputElement" : null;
    const cur = elType ? `(e.currentTarget as ${elType})` : "e.currentTarget";
    const v = this.expr(target, ctx);
    if (what === "checked") return `checked={${v}} on:change={(e${this.typed ? ": Event" : ""}) => { ${this.assignText(target, `${cur}.checked`, ctx)} }}`;
    if (what === "group") {
      // value={n}: the value itself (not the input's text) goes into the bound state
      const val = value ? this.expr(value.expr, ctx) : `${cur}.value`;
      if (type === "checkbox") return `checked={${v}.includes(${val})} on:change={(e${this.typed ? ": Event" : ""}) => { ${this.assignText(target, `${cur}.checked ? [...${v}, ${val}] : ${v}.filter((x) => x !== ${val})`, ctx)} }}`;
      return `checked={${v} === ${val}} on:change={() => { ${this.assignText(target, val, ctx)} }}`;
    }
    let val = `${cur}.value`;
    if (mods.includes("trim")) val = `${val}.trim()`;
    if (mods.includes("number") || (this.fw === "svelte" && numericInput)) val = `Number(${val})`;
    const ev = mods.includes("lazy") || tag === "select" ? "change" : "input";
    return `value={${v}} on:${ev}={(e${this.typed ? ": Event" : ""}) => { ${this.assignText(target, val, ctx)} }}`;
  }
  /** `target = value` in March form (target: a source expression). */
  assignText(target, value, ctx) {
    const marker = "__march_value__";
    const out = this.statements({ text: `${target.text} = ${marker}`, start: target.start }, ctx);
    return out.replace(marker, value).replace(/;?\s*$/, ";");
  }

  // ── styles
  /** A component stylesheet: Comp.css, its selectors prefixed with the root class when scoped. */
  style(text, { scoped, start }) {
    const id = this.fw === "vue" ? "all/style-scoped" : "all/style-svelte";
    const css = dedent(text);
    if (!css.trim()) return;
    this.rule(id);
    if (!scoped) { this.css = (this.css ? this.css + "\n\n" : "") + css; return; }
    this.scopeClass ??= kebab(this.name).replace(/^-/, "");
    this.css = (this.css ? this.css + "\n\n" : "") + scopeCss(css, this.scopeClass, this.fw);
  }

  // ── the file
  /** Assemble the component: { code, notes, rules, files? }. */
  assemble(templateNodes) {
    if (this.scopeClass) markRoots(templateNodes, this.scopeClass, (msg) => this.note(null, this.fw === "vue" ? "all/style-scoped" : "all/style-svelte", msg));
    const roots = this.jsx(templateNodes, { template: true }, "    ");
    let ret;
    if (!roots.length) ret = "  return null;";
    else if (roots.length === 1 && /^\s*</.test(roots[0])) ret = `  return (\n${roots[0]}\n  );`;
    else ret = `  return (\n    <>\n${roots.map((l) => "  " + l.split("\n").join("\n  ")).join("\n")}\n    </>\n  );`;
    const after = this.after.map((s) => indent(s, "  ")).join("\n");
    const body = this.body.filter((s) => s.trim()).map((s) => indent(s, "  ")).join("\n");
    const files = {};
    let cssImport = "";
    if (this.css) {
      files[`${this.name}.css`] = this.css.replace(/\s*$/, "\n");
      cssImport = `import "./${this.name}.css";`;
    }
    const params = this.propsParam();
    const head = [this.imports.text(), cssImport, ...this.head].filter((s) => s && s.trim());
    const inner = [body, after].filter(Boolean).join("\n");
    const code = `${head.join("\n")}${head.length ? "\n\n" : ""}export default function ${this.name}(${params}) {\n${inner}${inner ? "\n\n" : ""}${ret}\n}\n`;
    const notes = [...this.notes.list].sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
    return { code: code.replace(/\n{3,}/g, "\n\n"), notes, rules: this.notes.rules(), ...(Object.keys(files).length ? { files } : {}) };
  }
  propsParam() {
    const members = [...this.propTypes];
    const has = (k) => members.some((m) => new RegExp(`^["']?${escapeRe(k)}["']?\\??:`).test(m));
    for (const [name, s] of this.slots) if (!has(name)) members.push(`${isIdent(name) ? name : JSON.stringify(name)}?: ${s.args ? "(...args: any[]) => unknown" : s.scoped ? "(scope: any) => unknown" : "unknown"};`);
    for (const [ev, params] of this.events) { const p = eventProp(ev); if (!has(p)) members.push(`${isIdent(p) ? p : JSON.stringify(p)}?: (${params ?? "...args: any[]"}) => void;`); }
    if (!this.usesProps && !members.length && !this.propTypeNames.length) return "";
    if (!this.typed) return this.propsName;
    const types = [...this.propTypeNames];
    if (members.length) types.push(`{ ${members.join(" ")} }`);
    return `${this.propsName}: ${types.length ? types.join(" & ") : "{}"}`;
  }
}

// ── helpers
const ELEMENT_TYPES = { input: "HTMLInputElement", textarea: "HTMLTextAreaElement", select: "HTMLSelectElement", button: "HTMLButtonElement", form: "HTMLFormElement", dialog: "HTMLDialogElement", div: "HTMLDivElement", span: "HTMLSpanElement", ul: "HTMLUListElement", ol: "HTMLOListElement", li: "HTMLLIElement", a: "HTMLAnchorElement", img: "HTMLImageElement", canvas: "HTMLCanvasElement", video: "HTMLVideoElement", audio: "HTMLAudioElement", p: "HTMLParagraphElement", table: "HTMLTableElement", label: "HTMLLabelElement", section: "HTMLElement", nav: "HTMLElement", main: "HTMLElement", header: "HTMLElement", footer: "HTMLElement", article: "HTMLElement", aside: "HTMLElement", output: "HTMLOutputElement", progress: "HTMLProgressElement", svg: "SVGSVGElement" };
const CLICK_STATIC = new Set(["div", "span", "li", "p", "section", "article", "td", "tr", "img", "label", "header", "footer", "main", "ul", "ol"]);
const MOD_ALIASES = { preventDefault: "prevent", stopPropagation: "stop" };
const KEYS = { enter: ["Enter"], tab: ["Tab"], delete: ["Delete", "Backspace"], esc: ["Escape"], escape: ["Escape"], space: [" "], up: ["ArrowUp"], down: ["ArrowDown"], left: ["ArrowLeft"], right: ["ArrowRight"], "arrow-up": ["ArrowUp"], "arrow-down": ["ArrowDown"], "arrow-left": ["ArrowLeft"], "arrow-right": ["ArrowRight"], arrowup: ["ArrowUp"], arrowdown: ["ArrowDown"], arrowleft: ["ArrowLeft"], arrowright: ["ArrowRight"], "page-up": ["PageUp"], "page-down": ["PageDown"], home: ["Home"], end: ["End"] };
/** The callback prop an emitted event becomes: save → onSave, update:modelValue → setValue, update:title → setTitle. */
export function eventProp(ev) {
  const m = /^update:(.+)$/.exec(ev);
  if (m) return propSetter(m[1] === "modelValue" ? "value" : camel(m[1]));
  return `on${pascal(ev.replace(/:/g, "-"))}`;
}
/** A type after `as` in a `$` declaration: parenthesised when it has a comma (the compiler ends the value at one). */
export const asType = (t) => (/,/.test(t) && !/^\(.*\)$/s.test(t) ? `(${t})` : t);
export const propSetter = (prop) => `set${prop.charAt(0).toUpperCase()}${prop.slice(1)}`;
export function skipParens(ts, n) { while (n && ts.isParenthesizedExpression(n)) n = n.expression; return n; }
function isAssignOp(ts, k) { return k >= ts.SyntaxKind.FirstAssignment && k <= ts.SyntaxKind.LastAssignment; }
function isWriteTarget(ts, node) {
  const p = node.parent;
  return (ts.isBinaryExpression(p) && p.left === node && isAssignOp(ts, p.operatorToken.kind)) || ((ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) && (p.operator === ts.SyntaxKind.PlusPlusToken || p.operator === ts.SyntaxKind.MinusMinusToken));
}
/** `a`, `a.b`, `a['b']`, `a[0]`: a handler reference (Vue calls it with the event) rather than code to run. */
export function isMemberPath(ts, n) {
  if (ts.isIdentifier(n)) return true;
  if (ts.isPropertyAccessExpression(n)) return isMemberPath(ts, n.expression);
  if (ts.isElementAccessExpression(n)) return (ts.isStringLiteralLike(n.argumentExpression) || ts.isNumericLiteral(n.argumentExpression) || ts.isIdentifier(n.argumentExpression)) && isMemberPath(ts, n.expression);
  return false;
}
const kebabName = (vName) => vName.replace(/^v/, "").replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The parts of a condition that are proven present inside its branch: `a && b.c` → a, b.c */
function provenParts(cond) {
  const out = [];
  let c = cond.trim();
  while (/^\(.*\)$/s.test(c) && balanced(c.slice(1, -1))) c = c.slice(1, -1).trim();
  for (const part of splitTop(c, "&&")) {
    let p = part.trim();
    while (/^\(.*\)$/s.test(p) && balanced(p.slice(1, -1))) p = p.slice(1, -1).trim();
    const m = /^([\w$.!]+?(?:\(\))?)\s*(?:!==?\s*(?:null|undefined))?$/.exec(p);
    if (m && !/^\d/.test(m[1]) && !/^!/.test(m[1])) out.push(m[1].replace(/!/g, ""));
  }
  return out;
}
function balanced(s) { let d = 0; for (const ch of s) { if (ch === "(") d++; else if (ch === ")" && --d < 0) return false; } return d === 0; }
function splitTop(s, sep) {
  const out = []; let d = 0, cur = "", q = null;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { cur += ch; if (ch === q && s[i - 1] !== "\\") q = null; continue; }
    if (ch === '"' || ch === "'" || ch === "`") { q = ch; cur += ch; continue; }
    if ("([{".includes(ch)) d++; else if (")]}".includes(ch)) d--;
    if (d === 0 && s.startsWith(sep, i)) { out.push(cur); cur = ""; i += sep.length - 1; continue; }
    if (d === 0 && (s.startsWith("||", i) || s.startsWith("??", i) || ch === "?")) return [];
    cur += ch;
  }
  out.push(cur);
  return out;
}
const wrapSpread = (v) => (/^[\w$.()]+$/.test(v) || /^\{.*\}$/s.test(v) ? v : `(${v})`);
/** `color: red; font-size: 2px` → `"color": "red", "font-size": "2px"` (null when it is not plain declarations). */
export function styleEntries(text) {
  const parts = text.split(";").map((s) => s.trim()).filter(Boolean);
  const out = [];
  for (const p of parts) {
    const i = p.indexOf(":");
    if (i < 1) return null;
    out.push(`${JSON.stringify(p.slice(0, i).trim())}: ${JSON.stringify(p.slice(i + 1).trim())}`);
  }
  return out.join(", ");
}
/** Vue's whitespace condensing: whitespace-only text with a line break between two non-text nodes goes. */
function condense(nodes) {
  const out = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.t === "comment") continue;
    if (n.t === "text" && !n.pre && !n.value.trim()) {
      const prev = out[out.length - 1], next = nodes.slice(i + 1).find((x) => x.t !== "comment");
      if (!prev || !next) continue;
      const inlineish = (x) => x.t === "text" || x.t === "expr";
      if (/\n/.test(n.value) && !inlineish(prev) && !inlineish(next)) continue;
      out.push({ ...n, value: " " });
      continue;
    }
    out.push(n);
  }
  return out;
}
/** Put the scope class on the elements at the root of the template (through if/for/fragments). */
function markRoots(nodes, cls, warn) {
  for (const n of nodes) {
    if (n.t === "el") { if (n.component) warn(`the root <${n.tag}> is a component: the scoped styles' root class is not on it`); else n.scopeClass = cls; }
    else if (n.t === "if") for (const b of n.branches) markRoots(b.children, cls, warn);
    else if (n.t === "for" || n.t === "frag") markRoots(n.children, cls, warn);
    else if (n.t === "await") { markRoots(n.pending ?? [], cls, warn); if (n.then) markRoots(n.then.children, cls, warn); if (n.catch) markRoots(n.catch.children, cls, warn); }
  }
}

/**
 * Scope a stylesheet by a class on the component's root elements: `.x` → `.scope .x, .x.scope` (the second form
 * matches the root itself). `:global(x)` (Svelte) stays unscoped; `:deep(x)` / `::v-deep` (Vue) reach into children.
 * A small reader of rules and blocks: comments and strings are skipped, @media / @supports are scoped inside.
 */
export function scopeCss(css, scope, fw) {
  let i = 0;
  const n = css.length;
  const out = [];
  while (i < n) {
    // the prelude: up to "{" or ";" at depth 0 (outside strings, comments and parentheses)
    let pre = "", q = null, d = 0;
    for (; i < n; i++) {
      const ch = css[i];
      if (q) { pre += ch; if (ch === q && css[i - 1] !== "\\") q = null; continue; }
      if (ch === "/" && css[i + 1] === "*") { const e = css.indexOf("*/", i + 2); const end = e < 0 ? n : e + 2; pre += css.slice(i, end); i = end - 1; continue; }
      if (ch === '"' || ch === "'") { q = ch; pre += ch; continue; }
      if (ch === "(") d++; else if (ch === ")") d--;
      if (d === 0 && (ch === "{" || ch === ";" || ch === "}")) break;
      pre += ch;
    }
    if (i >= n) { out.push(pre); break; }
    if (css[i] === ";" || css[i] === "}") { out.push(pre + css[i]); i++; continue; }
    // the block
    let depth = 0, body = "";
    q = null;
    for (i++; i < n; i++) {
      const ch = css[i];
      if (q) { body += ch; if (ch === q && css[i - 1] !== "\\") q = null; continue; }
      if (ch === '"' || ch === "'") { q = ch; body += ch; continue; }
      if (ch === "{") depth++;
      if (ch === "}") { if (depth === 0) { i++; break; } depth--; }
      body += ch;
    }
    const lead = /^\s*(\/\*[\s\S]*?\*\/\s*)*/.exec(pre)[0];
    const sel = pre.slice(lead.length).trim();
    if (/^@(media|supports|container|layer|document)\b/.test(sel)) out.push(`${lead}${sel} {\n${scopeCss(body, scope, fw)}\n}`);
    else if (/^@/.test(sel)) out.push(`${lead}${sel} {${body}}`);
    else out.push(`${lead}${splitSelectors(sel).map((s) => scopeOne(s.trim(), scope, fw)).join(", ")} {${body}}`);
  }
  return out.join("").trim();
}
function scopeOne(s, scope, fw) {
  if (/^(:root|html|body)\b/.test(s)) return s;
  const g = /^:global\((.*)\)$/.exec(s);
  if (g) return g[1];
  if (/^:global\b/.test(s)) return s.replace(/^:global\s*/, "");
  let deep = null;
  const dm = /^(.*?)\s*(?::deep\((.*)\)|::v-deep\s*(.*)|>>>\s*(.*))$/.exec(s);
  if (dm && fw === "vue") { s = dm[1].trim(); deep = (dm[2] ?? dm[3] ?? dm[4]).trim(); }
  s = s.replace(/:global\(([^)]*)\)/g, "$1");
  if (!s) return `.${scope} ${deep}`;
  const tail = deep ? ` ${deep}` : "";
  // the root itself: the class on the last compound (before its pseudo-classes and pseudo-elements)
  const self = /[\s>+~]/.test(s.replace(/\([^)]*\)/g, "")) ? null : s.replace(/((?:::?[a-zA-Z-]+(?:\([^)]*\))?)*)$/, (pseudo) => `.${scope}${pseudo}`);
  return self ? `.${scope} ${s}${tail}, ${self}${tail}` : `.${scope} ${s}${tail}`;
}
function splitSelectors(sel) {
  const out = []; let d = 0, cur = "";
  for (const ch of sel) { if (ch === "(" || ch === "[") d++; else if (ch === ")" || ch === "]") d--; if (ch === "," && d === 0) { out.push(cur); cur = ""; } else cur += ch; }
  out.push(cur);
  return out.filter((s) => s.trim());
}

/** A script's TypeScript text at module level vs in the component: imports, types and enums go to the top. */
export function isHoisted(ts, s) {
  return ts.isImportDeclaration(s) || ts.isInterfaceDeclaration(s) || ts.isTypeAliasDeclaration(s) || ts.isEnumDeclaration(s) || (ts.isExportDeclaration(s) && !!s.moduleSpecifier);
}
/** An import of another component file: `./Child.vue` → `./Child`. */
export function importText(ts, s, sf) {
  let text = s.getText(sf);
  const spec = s.moduleSpecifier?.text;
  if (spec && /\.(vue|svelte)$/.test(spec)) text = text.replace(/(["'])([^"']*?)\.(vue|svelte)\1/, "$1$2$1");
  return text;
}
/** The shape of a state value (for copying it after an in-place change). */
export function shapeOf(ts, init, typeText) {
  const t = (typeText ?? "").trim();
  if (/\[\]$|^Array<|^ReadonlyArray<|^\[/.test(t)) return "array";
  if (/^Map</.test(t)) return "map";
  if (/^Set</.test(t)) return "set";
  if (/^(Record<|\{)/.test(t)) return "object";
  if (!init) return null;
  let n = init;
  while (n && (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isSatisfiesExpression?.(n) || ts.isTypeAssertionExpression?.(n))) {
    if ((ts.isAsExpression(n) || ts.isTypeAssertionExpression?.(n)) && n.type) { const s = shapeOf(ts, null, n.type.getText()); if (s) return s; }
    n = n.expression;
  }
  if (ts.isArrayLiteralExpression(n)) return "array";
  if (ts.isObjectLiteralExpression(n)) return "object";
  if (ts.isNewExpression(n) && ts.isIdentifier(n.expression)) return n.expression.text === "Map" ? "map" : n.expression.text === "Set" ? "set" : n.expression.text === "Array" ? "array" : null;
  if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.expression.getText() === "Array") return "array";
  return null;
}
/** Names of the signal bindings (state/derived/model; svelte stores) a piece of code reads. */
export function signalReads(sfc, sf, node) {
  const ts = sfc.ts, out = new Set();
  const v = (n) => {
    if (ts.isIdentifier(n) && isReference(ts, n) && !sfc.shadowed(n, sf)) {
      const b = sfc.bindings.get(n.text);
      if (b && SIGNAL_KINDS.has(b.kind)) out.add(n.text);
      if (sfc.fw === "svelte" && /^\$[A-Za-z_]/.test(n.text) && sfc.stores?.has(n.text.slice(1))) out.add(n.text);
    }
    ts.forEachChild(n, v);
  };
  v(node);
  return [...out];
}
export { indent, kebab, isIdent, propAccess };
