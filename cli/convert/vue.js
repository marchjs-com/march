// Vue → March. A single-file component is parsed with Vue's own compiler (@vue/compiler-sfc: the script blocks and the
// template AST) and the script with TypeScript; sfc.js rewrites the code and prints the March component. The rules are
// the ones in rules.js (framework "vue"); what is converted with doubt, or not at all, gets a note with the line.
import { loadParser } from "./parsers.js";
import { Sfc, isHoisted, importText, shapeOf, signalReads, skipParens, camel, pascal, propSetter, dedent, isIdent, propAccess, asType } from "./sfc.js";

const VUE_APIS = new Set(["ref", "shallowRef", "reactive", "shallowReactive", "computed", "watch", "watchEffect", "watchPostEffect", "watchSyncEffect", "onMounted", "onBeforeMount", "onUnmounted", "onBeforeUnmount", "onUpdated", "onBeforeUpdate", "onActivated", "onDeactivated", "onErrorCaptured", "nextTick", "defineProps", "defineEmits", "defineModel", "defineExpose", "defineOptions", "defineSlots", "withDefaults", "useTemplateRef", "toRef", "toRefs", "toValue", "unref", "isRef", "readonly", "provide", "inject", "useSlots", "useAttrs", "defineComponent", "markRaw", "toRaw", "triggerRef", "customRef", "useId"]);
const MACROS = new Set(["defineProps", "defineEmits", "defineModel", "defineExpose", "defineOptions", "defineSlots", "withDefaults"]);
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

/**
 * @param {string} code
 * @param {{ filename?: string, cwd?: string }} [opts]
 * @returns {Promise<{ code: string, notes: import("./shared.js").Note[], rules: string[], files?: Record<string, string> }>}
 */
export async function convertVue(code, { filename = "Component.vue", cwd = process.cwd() } = {}) {
  const ts = await loadParser("typescript", cwd);
  if (!/\.vue$/.test(filename)) return convertVueModule(ts, code, filename);
  const compiler = await loadParser("@vue/compiler-sfc", cwd);
  const { descriptor, errors } = compiler.parse(code, { filename, ignoreEmpty: false });
  const setup = descriptor.scriptSetup, plain = descriptor.script;
  const lang = setup?.lang ?? plain?.lang;
  const c = new Sfc({ ts, fw: "vue", filename, source: code, typed: lang === "ts" || lang === "tsx" });
  for (const e of errors ?? []) c.note(e.loc?.start?.offset ?? null, "vue/template-interp", `Vue could not parse this: ${e.message ?? e}`);

  // template refs (ref="x") first: a ref(null) of that name is an element, not state
  const templateRefs = new Set();
  const visit = (n) => { if (n.type === 1) { for (const p of n.props) if (p.type === 6 && p.name === "ref" && p.value) templateRefs.add(p.value.content); for (const ch of n.children) visit(ch); } };
  if (descriptor.template?.ast) for (const ch of descriptor.template.ast.children) visit(ch);
  c.templateRefs = new Map([...templateRefs].map((r) => [r, r]));

  // ── the script
  let setupText = setup?.content ?? null, setupStart = setup?.loc.start.offset ?? 0;
  if (plain && !setup) {
    const sf = c.parse(plain.content, plain.loc.start.offset);
    const opts = optionsApi(c, sf);
    if (opts) { setupText = opts; setupStart = plain.loc.start.offset; c.optionsSf = sf; }
    else for (const s of sf.statements) c.head.push(s.getText(sf));
  } else if (plain) {
    // a plain <script> next to <script setup>: module level
    const sf = c.parse(plain.content, plain.loc.start.offset);
    for (const s of sf.statements) {
      if (ts.isExportAssignment(s)) { c.note(plain.loc.start.offset + s.getStart(sf), "vue/options-api", "the plain <script>'s export default (component options) is dropped"); continue; }
      c.head.push(ts.isImportDeclaration(s) ? importText(ts, s, sf) : s.getText(sf));
    }
  }
  if (setupText != null) script(c, setupText, setupStart, !!c.optionsSf);

  // ── the template
  const tpl = descriptor.template;
  const nodes = tpl?.ast ? children(c, tpl.ast.children) : [];
  for (const st of descriptor.styles) c.style(st.content, { scoped: !!st.scoped, start: st.loc.start.offset });
  if (descriptor.styles.some((s) => s.module)) c.note(null, "all/style-scoped", "<style module>: the classes are plain global classes now (use them by name)");
  if (descriptor.cssVars?.length) c.note(null, "all/style-scoped", "v-bind() in <style>: set the value as a CSS variable with style={{ \"--x\": value }} on the root");
  return c.assemble(nodes);
}

/** A .js / .ts module that uses Vue (composables, shared state): ref → signal, computed → computed, reactive → store. */
async function convertVueModule(ts, code, filename) {
  const typed = /\.tsx?$/.test(filename);
  const c = new Sfc({ ts, fw: "vue", filename, source: code, typed });
  const sf = c.parse(code, 0);
  const api = new Map();
  const drop = new Set();
  for (const s of sf.statements) if (ts.isImportDeclaration(s) && s.moduleSpecifier.text === "vue") {
    drop.add(s);
    for (const el of s.importClause?.namedBindings?.elements ?? []) api.set(el.name.text, (el.propertyName ?? el.name).text);
  }
  const rw = c.rewriter(sf, {});
  c.hook = (node, emit) => {
    if (drop.has(node)) return "";
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && api.has(node.expression.text)) {
      const a = api.get(node.expression.text), args = node.arguments.map(emit).join(", ");
      const ta = node.typeArguments ? `<${node.typeArguments.map((t) => t.getText(sf)).join(", ")}>` : "";
      if (a === "ref" || a === "shallowRef") { c.imports.add("march", "signal"); c.rule("vue/state-ref"); return `signal${ta}(${args})`; }
      if (a === "computed") { c.imports.add("march", "computed"); c.rule("vue/state-computed"); return `computed${ta}(${args})`; }
      if (a === "reactive" || a === "shallowReactive") { c.imports.add("march/store", "store"); c.rule("vue/state-reactive"); return `store${ta}(${args})`; }
      if (a === "watchEffect") { c.imports.add("march", "effect"); c.rule("vue/state-watchEffect"); return `effect(${args})`; }
      c.noteAt(sf, node, "vue/state-ref", `${a}() in a module has no automatic conversion`);
    }
    if (ts.isPropertyAccessExpression(node) && node.name.text === "value") {
      c.noteAt(sf, node, "vue/state-ref", "`.value` of a ref made with signal(): read it as x(), write it with x.set(v)");
    }
    return undefined;
  };
  const out = sf.statements.map((s) => rw.emit(s)).filter((t) => t !== "").join("\n");
  const head = c.imports.text();
  return { code: `${head ? head + "\n" : ""}${out}\n`, notes: c.notes.list, rules: c.notes.rules() };
}

// ─────────────────────────────────────────────────────────────── script
function script(c, text, start, fromOptions) {
  const ts = c.ts;
  const sf = c.parse(text, start);
  c.setScript(text);
  const api = new Map(); // local name → Vue API name
  const router = new Map(); // local → vue-router API
  for (const s of sf.statements) {
    if (!ts.isImportDeclaration(s)) continue;
    const from = s.moduleSpecifier.text;
    const named = s.importClause?.namedBindings;
    if (from === "vue") { if (named && ts.isNamedImports(named)) for (const el of named.elements) api.set(el.name.text, (el.propertyName ?? el.name).text); continue; }
    if (from === "vue-router") { if (named && ts.isNamedImports(named)) for (const el of named.elements) router.set(el.name.text, (el.propertyName ?? el.name).text); continue; }
  }
  // macros are global in <script setup>
  for (const m of MACROS) if (!api.has(m)) api.set(m, m);
  c.api = api;
  const apiOf = (call) => (call && ts.isCallExpression(call) && ts.isIdentifier(call.expression) ? api.get(call.expression.text) ?? null : null);
  const routerOf = (call) => (call && ts.isCallExpression(call) && ts.isIdentifier(call.expression) ? router.get(call.expression.text) ?? null : null);
  const typeArg = (call) => call.typeArguments?.[0]?.getText(sf) ?? null;

  // ── 1. what each top-level name is
  const pending = []; // computeds: decided once every state name is known
  const plan = new Map(); // declaration → how to print it
  const propsDecl = (call, d) => {
    // withDefaults(defineProps<T>(), { … }) / defineProps<T>() / defineProps({ … }) / defineProps([…])
    let defaults = new Map(), inner = call;
    if (apiOf(call) === "withDefaults") {
      inner = call.arguments[0];
      const obj = call.arguments[1];
      if (obj && ts.isObjectLiteralExpression(obj)) for (const p of obj.properties) if (ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p)) defaults.set(p.name.getText(sf), defaultText(ts, sf, p));
    }
    const t = inner.typeArguments?.[0];
    if (t) {
      if (ts.isTypeLiteralNode(t)) for (const m of t.members) c.propTypes.push(m.getText(sf).replace(/[;,]?\s*$/, ";"));
      else c.propTypeNames.push(t.getText(sf));
    }
    const rt = inner.arguments[0];
    if (rt && ts.isArrayLiteralExpression(rt)) for (const e of rt.elements) { if (ts.isStringLiteralLike(e)) c.propTypes.push(`${isIdent(e.text) ? e.text : JSON.stringify(e.text)}?: any;`); }
    if (rt && ts.isObjectLiteralExpression(rt)) for (const p of rt.properties) {
      if (!ts.isPropertyAssignment(p)) continue;
      const key = p.name.getText(sf).replace(/^["']|["']$/g, "");
      const { type, required, def } = runtimeProp(ts, sf, p.initializer);
      c.propTypes.push(`${isIdent(key) ? key : JSON.stringify(key)}${required ? "" : "?"}: ${type};`);
      if (def != null) defaults.set(key, def);
    }
    // the template reads props by their names
    const names = new Set(), boolProps = new Set();
    const members = (type) => {
      if (!type) return;
      if (ts.isTypeLiteralNode(type)) { for (const m of type.members) if (m.name) { const k = m.name.getText(sf).replace(/^["']|["']$/g, ""); names.add(k); if (m.type?.getText(sf) === "boolean") boolProps.add(k); } return; }
      if (ts.isIntersectionTypeNode(type)) { for (const x of type.types) members(x); return; }
      if (ts.isTypeReferenceNode(type)) {
        const n = type.typeName.getText(sf);
        for (const s of sf.statements) {
          if (ts.isInterfaceDeclaration(s) && s.name.text === n) for (const m of s.members) if (m.name) names.add(m.name.getText(sf).replace(/^["']|["']$/g, ""));
          if (ts.isTypeAliasDeclaration(s) && s.name.text === n) members(s.type);
        }
      }
    };
    members(t);
    if (rt && ts.isArrayLiteralExpression(rt)) for (const e of rt.elements) if (ts.isStringLiteralLike(e)) names.add(e.text);
    if (rt && ts.isObjectLiteralExpression(rt)) for (const p of rt.properties) if (p.name) names.add(p.name.getText(sf).replace(/^["']|["']$/g, ""));
    c.templateProps ??= new Map();
    for (const n of names) c.templateProps.set(n, { name: n, kind: "prop", key: n, def: defaults.get(n) ?? null, bool: boolProps.has(n) });
    c.usesProps = true;
    c.rule("vue/props-define");
    if (d && ts.isObjectBindingPattern(d.name)) {
      // Vue 3.5 reactive props destructure: const { a, b = 1 } = defineProps()
      for (const el of d.name.elements) {
        if (el.dotDotDotToken) { c.note(start + el.getStart(sf), "vue/props-define", "rest props: read them from props"); continue; }
        const key = (el.propertyName ?? el.name).getText(sf);
        c.bind(el.name.getText(sf), { kind: "prop", key, def: el.initializer ? el.initializer.getText(sf) : defaults.get(key) ?? null });
      }
      return;
    }
    if (d && ts.isIdentifier(d.name)) {
      if (d.name.text !== c.propsName) {
        // keep the user's name for props: the parameter takes it
        c.taken.delete(c.propsName);
        c.propsName = d.name.text;
      }
      c.bind(d.name.text, { kind: "propsObj", defaults });
    } else c.propsDefaults = defaults;
    c.propsObjDefaults = defaults;
  };
  const emitsDecl = (call, d) => {
    const t = call.typeArguments?.[0];
    if (t && ts.isTypeLiteralNode(t)) for (const m of t.members) {
      if (ts.isCallSignatureDeclaration(m) && m.parameters[0]?.type && ts.isLiteralTypeNode(m.parameters[0].type)) {
        const ev = m.parameters[0].type.literal.text;
        c.events.set(ev, m.parameters.slice(1).map((p) => p.getText(sf)).join(", "));
      } else if (ts.isPropertySignature(m) && m.type && ts.isTupleTypeNode(m.type)) {
        const ev = m.name.getText(sf).replace(/^["']|["']$/g, "");
        c.events.set(ev, m.type.elements.map((e, i) => (ts.isNamedTupleMember(e) ? e.getText(sf) : `arg${i}: ${e.getText(sf)}`)).join(", "));
      }
    }
    const rt = call.arguments[0];
    if (rt && ts.isArrayLiteralExpression(rt)) for (const e of rt.elements) if (ts.isStringLiteralLike(e)) c.events.set(e.text, null);
    if (rt && ts.isObjectLiteralExpression(rt)) for (const p of rt.properties) {
      const ev = p.name?.getText(sf).replace(/^["']|["']$/g, "");
      if (!ev) continue;
      const fn = ts.isPropertyAssignment(p) ? p.initializer : p;
      c.events.set(ev, fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn) || ts.isMethodDeclaration(fn)) && c.typed ? fn.parameters.map((x) => x.getText(sf)).join(", ") : null);
    }
    if (d && ts.isIdentifier(d.name)) c.bind(d.name.text, { kind: "emit" });
    c.usesProps = true;
    c.rule("vue/emit-define");
  };

  for (const s of sf.statements) {
    if (ts.isExpressionStatement(s)) {
      const a = apiOf(s.expression);
      if (a === "defineProps" || a === "withDefaults") { propsDecl(s.expression, null); plan.set(s, ""); }
      else if (a === "defineEmits") { emitsDecl(s.expression, null); plan.set(s, ""); }
      else if (a === "defineExpose") { c.note(start + s.getStart(sf), "vue/expose", "defineExpose: March components expose nothing; pass a ref callback prop that receives these functions"); plan.set(s, ""); }
      else if (a === "defineOptions" || a === "defineSlots") { plan.set(s, ""); if (a === "defineOptions") c.note(start + s.getStart(sf), "vue/options-api", "defineOptions: dropped"); }
      else if (a === "defineModel") { modelDecl(c, sf, s.expression, null, start); plan.set(s, ""); }
      continue;
    }
    if (!ts.isVariableStatement(s)) continue;
    for (const d of s.declarationList.declarations) {
      const init = d.initializer;
      const a = apiOf(init) ?? (init && ts.isCallExpression(init) && apiOf(init) == null && ts.isAsExpression?.(init) ? null : null);
      const name = ts.isIdentifier(d.name) ? d.name.text : null;
      if (a === "defineProps" || a === "withDefaults") { propsDecl(init, d); plan.set(d, ""); continue; }
      if (a === "defineEmits") { emitsDecl(init, d); plan.set(d, ""); continue; }
      if (a === "defineModel") { modelDecl(c, sf, init, d, start); plan.set(d, "model"); continue; }
      if (a === "defineSlots") { plan.set(d, ""); if (name) c.bind(name, { kind: "slots" }); continue; }
      if (a === "useSlots") { plan.set(d, ""); if (name) c.bind(name, { kind: "slots" }); continue; }
      if (!name) {
        if (a === "toRefs" && ts.isObjectBindingPattern(d.name)) {
          for (const el of d.name.elements) c.bind(el.name.getText(sf), { kind: "prop", key: (el.propertyName ?? el.name).getText(sf), def: c.propsObjDefaults?.get((el.propertyName ?? el.name).getText(sf)) ?? null, vueRef: true });
          plan.set(d, ""); c.rule("vue/props-define");
        }
        continue;
      }
      if (a === "ref" || a === "shallowRef" || a === "customRef") {
        const arg = init.arguments[0];
        if (templateRefsHas(c, name) && (!arg || /^(null|undefined)$/.test(arg.getText(sf)))) { c.bind(name, { kind: "domref", vueRef: true, type: typeArg(init) }); plan.set(d, "domref"); c.rule("vue/template-ref"); continue; }
        const type = typeArg(init) ?? (d.type ? d.type.getText(sf).replace(/^(Ref|ShallowRef)<(.*)>$/, "$2") : null);
        c.bind(name, { kind: "state", vueRef: true, type, shape: shapeOf(ts, arg, type), bool: type === "boolean" || (!!arg && c.boolNode(arg, { sf })) });
        plan.set(d, "state");
        c.rule("vue/state-ref");
        continue;
      }
      if (a === "useTemplateRef") {
        const key = init.arguments[0] && ts.isStringLiteralLike(init.arguments[0]) ? init.arguments[0].text : name;
        c.templateRefs.set(key, name);
        c.bind(name, { kind: "domref", vueRef: true, type: typeArg(init) ? `${typeArg(init)} | null` : null });
        plan.set(d, "domref"); c.rule("vue/template-ref");
        continue;
      }
      if (a === "reactive" || a === "shallowReactive") { c.bind(name, { kind: "store" }); plan.set(d, "store"); c.rule("vue/state-reactive"); continue; }
      if (a === "computed") { const b = c.bind(name, { kind: "derived", vueRef: true, type: typeArg(init) }); pending.push({ d, b }); plan.set(d, "computed"); c.rule("vue/state-computed"); continue; }
      if (a === "toRef" && init.arguments.length === 2 && ts.isStringLiteralLike(init.arguments[1])) { c.bind(name, { kind: "prop", key: init.arguments[1].text, def: c.propsObjDefaults?.get(init.arguments[1].text) ?? null, vueRef: true }); plan.set(d, ""); continue; }
      if (routerOf(init) === "useRouter") { c.bind(name, { kind: "router" }); plan.set(d, ""); c.rule("vue/lib-router"); continue; }
      if (routerOf(init) === "useRoute") { c.bind(name, { kind: "route" }); plan.set(d, ""); c.rule("vue/lib-router"); continue; }
    }
  }
  // computed: derived ($x) when it reads state, else computed(() => …) read as x()
  for (const { d, b } of pending) {
    const fn = d.initializer.arguments[0];
    if (fn && ts.isObjectLiteralExpression(fn)) { b.kind = "fn"; b.writable = true; c.note(start + d.getStart(sf), "vue/state-computed", "a writable computed (get/set): reads use the getter; call the setter where it was assigned"); continue; }
    const reads = fn ? signalReads(c, sf, fn) : [];
    b.sources = reads.filter((r) => c.bindings.get(r)?.kind === "state");
    if (!reads.length) b.kind = "fn";
    const body = fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) ? (ts.isBlock(fn.body) ? (fn.body.statements.length === 1 && ts.isReturnStatement(fn.body.statements[0]) ? fn.body.statements[0].expression : null) : fn.body) : null;
    b.bool = !!body && c.boolNode(body, { sf });
  }

  // ── 2. the framework calls (in any position)
  c.hook = (node, emit, ctx, rw) => {
    if (ctx.sf !== sf && !ctx.template) return undefined;
    if (ts.isExpressionStatement(node) && ts.isCallExpression(node.expression)) {
      const a = apiOf(node.expression);
      if (a === "watch") return watchText(c, node.expression, emit, ctx, true);
    }
    if (ts.isCallExpression(node)) {
      const a = apiOf(node);
      if (a) return apiCall(c, a, node, emit, ctx);
      // router.push('/x') / route.params.id
      if (ts.isPropertyAccessExpression(node.expression) && ts.isIdentifier(node.expression.expression)) {
        const b = c.lookup(node.expression.expression, ctx)?.b;
        if (b?.kind === "router") {
          const m = node.expression.name.text, args = node.arguments.map(emit);
          if (m === "push") { c.imports.add("march/router", "navigate"); return `navigate(${args.join(", ")})`; }
          if (m === "replace") { c.imports.add("march/router", "navigate"); return `navigate(${args[0]}, { replace: true })`; }
          if (m === "back") { c.imports.add("march/router", "back"); return "back()"; }
          c.noteAt(sf, node, "vue/lib-router", `router.${m}(): no automatic conversion`);
        }
      }
    }
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression)) {
      const b = c.lookup(node.expression, ctx)?.b;
      if (b?.kind === "route") {
        const m = node.name.text;
        if (m === "params" || m === "query") { c.imports.add("march/router", m === "params" ? "params" : "query"); return m === "params" ? "params()" : "query()"; }
        if (m === "path" || m === "fullPath") { c.imports.add("march/router", "path"); return "path()"; }
        if (m === "hash") { c.imports.add("march/router", "hash"); return "hash()"; }
      }
      if (b?.kind === "slots") { c.slots.set(node.name.text, c.slots.get(node.name.text) ?? { scoped: false }); return propAccess(c.propsName, node.name.text === "default" ? "children" : node.name.text); }
    }
    return undefined;
  };

  // ── 3. print the statements
  const rw = c.rewriter(sf, {});
  for (const s of sf.statements) {
    if (ts.isImportDeclaration(s)) {
      const from = s.moduleSpecifier.text;
      if (from === "vue" || from === "vue-router") continue;
      if (from === "pinia" || /stores?\//.test(from) && /use\w+Store/.test(s.getText(sf))) c.note(start + s.getStart(sf), "vue/lib-pinia", `"${from}": a pinia store has no automatic conversion: make it a store() from march/store`);
      c.head.push(importText(ts, s, sf));
      continue;
    }
    if (isHoisted(ts, s)) { c.head.push(c.fromScript(s.getText(sf))); continue; }
    if (plan.get(s) === "") continue;
    if (ts.isVariableStatement(s) && s.declarationList.declarations.some((d) => plan.has(d))) {
      const kw = s.declarationList.flags & ts.NodeFlags.Const ? "const" : "let";
      const parts = [];
      const rest = [];
      for (const d of s.declarationList.declarations) {
        const p = plan.get(d);
        if (p === undefined) { rest.push(rw.emit(d)); continue; }
        if (p === "") continue;
        if (rest.length) { parts.push(`${kw} ${rest.join(", ")};`); rest.length = 0; }
        parts.push(declText(c, sf, d, p, rw));
      }
      if (rest.length) parts.push(`${kw} ${rest.join(", ")};`);
      c.body.push(c.fromScript(parts.join("\n")));
      continue;
    }
    c.body.push(c.fromScript(rw.emit(s)));
  }
}

function templateRefsHas(c, name) { return [...c.templateRefs.values()].includes(name); }

/** The default of a withDefaults entry: `() => []` → `[]`. */
function defaultText(ts, sf, p) {
  const v = ts.isPropertyAssignment(p) ? p.initializer : null;
  if (!v) return "undefined";
  if ((ts.isArrowFunction(v) || ts.isFunctionExpression(v)) && !v.parameters.length) {
    if (!ts.isBlock(v.body)) return v.body.getText(sf);
    return `(${v.getText(sf)})()`;
  }
  return v.getText(sf);
}
/** A runtime prop declaration: String / { type: Number, default: 0, required: true }. */
function runtimeProp(ts, sf, init) {
  const typeOf = (t) => {
    if (!t) return "any";
    if (ts.isArrayLiteralExpression(t)) return t.elements.map(typeOf).join(" | ") || "any";
    const n = t.getText(sf).replace(/\s+as\s+PropType<(.*)>$/s, "\u0000$1");
    if (n.startsWith("\u0000")) return n.slice(1);
    return ({ String: "string", Number: "number", Boolean: "boolean", Array: "any[]", Object: "Record<string, any>", Function: "(...args: any[]) => any", Date: "Date", Symbol: "symbol" })[n] ?? "any";
  };
  if (!ts.isObjectLiteralExpression(init)) return { type: typeOf(init), required: false, def: null };
  let type = "any", required = false, def = null;
  for (const p of init.properties) {
    const k = p.name?.getText(sf);
    if (k === "type" && ts.isPropertyAssignment(p)) type = typeOf(p.initializer);
    if (k === "required" && ts.isPropertyAssignment(p)) required = p.initializer.kind === ts.SyntaxKind.TrueKeyword;
    if (k === "default") def = defaultText(ts, sf, p);
  }
  return { type, required: required && def == null, def };
}

/** defineModel(): a prop + its setter (bind:value on the parent), kept in a local signal. */
function modelDecl(c, sf, call, d, start) {
  const ts = c.ts;
  let key = "value", opts = call.arguments[0];
  if (opts && ts.isStringLiteralLike(opts)) { key = opts.text === "modelValue" ? "value" : camel(opts.text); opts = call.arguments[1]; }
  let def = null, required = false;
  if (opts && ts.isObjectLiteralExpression(opts)) for (const p of opts.properties) {
    if (p.name?.getText(sf) === "default") def = defaultText(ts, sf, p);
    if (p.name?.getText(sf) === "required" && ts.isPropertyAssignment(p)) required = p.initializer.kind === ts.SyntaxKind.TrueKeyword;
  }
  const type = call.typeArguments?.[0]?.getText(sf) ?? null;
  c.propTypes.push(`${key}?: ${type ?? "any"};`, `${propSetter(key)}?: (v: ${type ?? "any"}) => void;`);
  c.usesProps = true;
  c.rule("vue/model-define");
  if (!d || !ts.isIdentifier(d.name)) { c.note(start + call.getStart(sf), "vue/model-define", "defineModel() without a name: read props.value, write props.setValue(v)"); return; }
  const name = d.name.text;
  c.bind(name, { kind: "model", vueRef: true, key, def, type: type && !def && !required ? `${type} | undefined` : type, rawType: type, setter: c.fresh(propSetter(name)) });
}

/** One declaration of a classified kind, printed. */
function declText(c, sf, d, kind, rw) {
  const ts = c.ts;
  const name = d.name.getText(sf);
  const b = c.bindings.get(name);
  const init = d.initializer;
  const as = (t) => (c.typed && t ? ` as ${asType(t)}` : "");
  if (kind === "state") {
    const arg = init.arguments[0];
    const v = arg ? rw.emit(arg) : "undefined";
    return `let $${name} = ${b.type && c.typed ? `${/^[\w$.]+$|^\[|^\{|^["'`\d-]/.test(v) && !/^\{/.test(v) ? v : `(${v})`}${as(b.type)}` : v};`;
  }
  if (kind === "domref") return `let ${name} = null${c.typed ? ` as ${b.type ? (/null/.test(b.type) ? b.type : `${b.type} | null`) : "HTMLElement | null"}` : ""};`;
  if (kind === "store") { c.imports.add("march/store", "store"); return `const ${name} = store${init.typeArguments ? `<${init.typeArguments.map((t) => t.getText(sf)).join(", ")}>` : ""}(${init.arguments.map((a) => rw.emit(a)).join(", ")});`; }
  if (kind === "computed") {
    const fn = init.arguments[0];
    if (b.writable) {
      c.imports.add("march", "computed");
      const get = fn.properties.find((p) => p.name?.getText(sf) === "get");
      const getText = get ? (ts.isMethodDeclaration(get) ? `() => ${rw.emit(get.body)}` : rw.emit(get.initializer)) : "() => undefined";
      return `const ${name} = computed(${getText});`;
    }
    const only = fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) && ts.isBlock(fn.body) && fn.body.statements.length === 1 && ts.isReturnStatement(fn.body.statements[0]) && fn.body.statements[0].expression;
    const expr = only ? rw.emit(only) : fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) ? (ts.isBlock(fn.body) ? `(() => ${rw.emit(fn.body)})()` : rw.emit(fn.body)) : fn ? `(${rw.emit(fn)})()` : "undefined";
    if (b.kind === "fn") {
      c.imports.add("march", "computed");
      return `const ${name} = computed(${b.type && c.typed ? "" : ""}() => ${/^\{/.test(expr) ? `(${expr})` : expr});`;
    }
    return `const $${name}${b.type && c.typed ? `: ${b.type}` : ""} = ${expr};`;
  }
  if (kind === "model") {
    c.imports.add("march", "effect");
    const read = `${propAccess(c.propsName, b.key)}${b.def != null ? ` ?? ${b.def}` : ""}`;
    return [
      `let $${name} = ${b.type && c.typed ? `(${read}) as ${asType(b.type)}` : read};`,
      `effect(() => { $${name} = ${read}; });`,
      `const ${b.setter} = (v${c.typed ? `: ${b.rawType ?? "any"}` : ""}) => { $${name} = v; ${propAccess(c.propsName, propSetter(b.key))}?.(v); };`,
    ].join("\n");
  }
  return rw.emit(d);
}

/** A Vue API call anywhere in the script. */
function apiCall(c, a, node, emit, ctx) {
  const ts = c.ts;
  const sf = ctx.sf;
  const args = node.arguments;
  const fnArg = () => (args[0] ? emit(args[0]) : "() => {}");
  switch (a) {
    case "watch": return watchText(c, node, emit, ctx, false);
    case "watchEffect": case "watchPostEffect": case "watchSyncEffect": {
      c.imports.add("march", "effect"); c.rule("vue/state-watchEffect");
      const f = args[0];
      if (f && (ts.isArrowFunction(f) || ts.isFunctionExpression(f)) && f.parameters.length) {
        c.imports.add("march", "onCleanup");
        return `effect(() => { const ${f.parameters[0].name.getText(sf)} = onCleanup; (${emit(f)})(${f.parameters[0].name.getText(sf)}); })`;
      }
      return `effect(${fnArg()})`;
    }
    case "onMounted": case "onActivated": {
      c.imports.add("march", "effect"); c.imports.add("march", "untrack"); c.rule("vue/lifecycle-mounted");
      if (a === "onActivated") c.noteAt(sf, node, "vue/lifecycle-mounted", "onActivated (KeepAlive): runs once, when the component is created");
      return `effect(() => untrack(${fnArg()}))`;
    }
    case "onBeforeMount": c.rule("vue/lifecycle-mounted"); return `(${fnArg()})()`;
    case "onUnmounted": case "onBeforeUnmount": case "onDeactivated": c.imports.add("march", "onCleanup"); c.rule("vue/lifecycle-mounted"); return `onCleanup(${fnArg()})`;
    case "onUpdated": case "onBeforeUpdate": {
      c.noteAt(sf, node, "vue/lifecycle-mounted", `${a}: March has no re-render; run the code in an effect that reads what it depends on`);
      c.imports.add("march", "effect"); c.imports.add("march", "untrack");
      return `effect(() => untrack(${fnArg()}))`;
    }
    case "onErrorCaptured": c.noteAt(sf, node, "vue/lifecycle-mounted", "onErrorCaptured: wrap the children in <Try fallback={(e) => …}>"); return "undefined";
    case "nextTick": c.rule("vue/lifecycle-nextTick"); return args[0] ? `Promise.resolve().then(${emit(args[0])})` : "Promise.resolve()";
    case "unref": case "toValue": return args[0] ? emit(args[0]) : "undefined";
    case "isRef": return "false";
    case "markRaw": case "toRaw": case "readonly": return args[0] ? emit(args[0]) : "undefined";
    case "triggerRef": return "undefined";
    case "useId": { const id = c.fresh("uid"); c.head.push(`let ${id} = 0;`); return `\`m-\${++${id}}\``; }
    case "provide": case "inject": {
      // a context per key; the value is what was provided (a ref stays its current value, a reactive() a store)
      if (!args[0]) return undefined;
      const ctxText = c.namedContext(emit(args[0]));
      c.noteAt(sf, node, "vue/provide-inject", `${a}(${args[0].getText(sf)}): a March context per key (one context() exported from a module, used by both files, is the clean form)`);
      if (a === "provide") { c.imports.add("march", "provide"); return `provide(${ctxText}, ${args[1] ? emit(args[1]) : "undefined"})`; }
      c.imports.add("march", "useContext");
      return args[1] ? `(useContext(${ctxText}) ?? ${emit(args[1])})` : `useContext(${ctxText})`;
    }
    default: return undefined;
  }
}

/** watch(source, (value, old) => …, { immediate, deep }) → an effect that skips its first run. */
function watchText(c, call, emit, ctx, statement) {
  const ts = c.ts, sf = ctx.sf;
  const [src, cb, opts] = call.arguments;
  c.imports.add("march", "effect"); c.imports.add("march", "untrack");
  c.rule("vue/state-watch");
  let immediate = false, deep = false, once = false;
  if (opts && ts.isObjectLiteralExpression(opts)) for (const p of opts.properties) {
    const k = p.name?.getText(sf), on = ts.isPropertyAssignment(p) && p.initializer.kind === ts.SyntaxKind.TrueKeyword;
    if (k === "immediate") immediate = on; else if (k === "deep") deep = on; else if (k === "once") once = on;
  }
  const source = (s) => {
    s = skipParens(ts, s);
    if (ts.isArrowFunction(s) || ts.isFunctionExpression(s)) return ts.isBlock(s.body) ? `(${emit(s)})()` : emit(s.body);
    if (ts.isArrayLiteralExpression(s)) return `[${s.elements.map(source).join(", ")}]`;
    if (ts.isIdentifier(s)) {
      const b = c.lookup(s, ctx)?.b;
      if (b?.kind === "store" || b?.kind === "propsObj") { deep = false; c.noteAt(sf, s, "vue/state-watch", `watching all of ${s.text}: every field it has is read (JSON.stringify) so a change to any of them runs it`); return `(JSON.stringify(${s.text}), ${s.text})`; }
      if (b) return c.ref(b);
    }
    return emit(s);
  };
  const v = c.fresh("value"), prev = c.fresh("prev"), first = c.fresh("first");
  const srcText = source(src);
  const stateSource = ts.isIdentifier(skipParens(ts, src)) && ["state", "model"].includes(c.lookup(skipParens(ts, src), ctx)?.b?.kind);
  if (deep && !stateSource) c.noteAt(sf, call, "vue/state-watch", "deep: March tracks what the source reads; read the nested fields in the source (or JSON.stringify it) to follow them");
  if (once) c.noteAt(sf, call, "vue/state-watch", "once: the converted watch keeps running; stop it from inside with the cleanup effect() returns");
  const cbText = cb ? emit(cb) : "() => {}";
  const arity = cb ? paramCount(ts, sf, cb) : 2;
  const args = [v, "old"].slice(0, arity).join(", ");
  const call2 = cb && ts.isIdentifier(cb) ? `${cbText}(${args})` : `(${cbText})(${args})`;
  // the old value is kept only when the callback takes it
  const keepOld = arity > 1;
  const decl = [keepOld ? `${prev} = untrack(() => ${srcText})` : null, immediate ? null : `${first} = true`].filter(Boolean);
  const lines = [
    ...(decl.length ? [`let ${decl.join(", ")};`] : []),
    `effect(() => {`,
    `  const ${v} = ${srcText};`,
    ...(immediate ? [] : [`  if (${first}) { ${first} = false;${keepOld ? ` ${prev} = ${v};` : ""} return; }`]),
    ...(keepOld ? [`  const old = ${prev};`, `  ${prev} = ${v};`] : []),
    `  untrack(() => ${call2});`,
    `})`,
  ];
  if (statement) return lines.join("\n") + ";";
  return `(() => {\n${lines.join("\n")}\n  return undefined;\n})()`.replace("effect(() => {", "return effect(() => {").replace("\n  return undefined;", "");
}

/** How many parameters a callback takes (a function expression, or a function declared in the same script). */
function paramCount(ts, sf, cb) {
  if (ts.isArrowFunction(cb) || ts.isFunctionExpression(cb)) return cb.parameters.length;
  if (ts.isIdentifier(cb)) {
    for (const s of sf.statements) {
      if (ts.isFunctionDeclaration(s) && s.name?.text === cb.text) return s.parameters.length;
      if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) if (ts.isIdentifier(d.name) && d.name.text === cb.text && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))) return d.initializer.parameters.length;
    }
  }
  return 2;
}

// ─────────────────────────────────────────────────────────────── Options API
/**
 * export default { props, emits, data(), computed: {}, methods: {}, watch: {}, mounted() … } → the same component in
 * <script setup> form (then converted as usual), `this.x` → x.value / props.x / x.
 */
function optionsApi(c, sf) {
  const ts = c.ts;
  let obj = null;
  const head = [];
  for (const s of sf.statements) {
    if (ts.isExportAssignment(s)) {
      let e = s.expression;
      if (ts.isCallExpression(e) && e.arguments[0]) e = e.arguments[0]; // defineComponent({ … })
      if (ts.isObjectLiteralExpression(e)) obj = e;
    } else head.push(s);
  }
  if (!obj) return null;
  // Options API components that are really <script setup>-like (setup() returning bindings) are not handled
  c.rule("vue/options-api");
  c.note(c.parse("", 0) && sf.__base + obj.getStart(sf), "vue/options-api", "Options API: converted to a function component (data → state, computed → derived, methods → functions); check this.* uses");
  const get = (k) => obj.properties.find((p) => p.name?.getText(sf) === k);
  const kinds = new Map(); // name → "data" | "computed" | "method" | "prop"
  const out = [];
  for (const s of head) out.push(s.getText(sf));
  const props = get("props");
  if (props && ts.isPropertyAssignment(props)) { out.push(`const props = defineProps(${props.initializer.getText(sf)});`); for (const n of propNames(ts, sf, props.initializer)) kinds.set(n, "prop"); }
  const emits = get("emits");
  if (emits && ts.isPropertyAssignment(emits)) out.push(`const emit = defineEmits(${emits.initializer.getText(sf)});`);
  else if (/this\.\$emit\(/.test(obj.getText(sf))) out.push("const emit = defineEmits([]);");
  const data = get("data");
  const dataObj = data && (ts.isMethodDeclaration(data) ? data.body?.statements.find((s) => ts.isReturnStatement(s))?.expression : ts.isPropertyAssignment(data) && (ts.isArrowFunction(data.initializer) || ts.isFunctionExpression(data.initializer)) ? (ts.isBlock(data.initializer.body) ? data.initializer.body.statements.find((s) => ts.isReturnStatement(s))?.expression : data.initializer.body) : null);
  const dataEntries = [];
  if (dataObj) { let e = dataObj; while (ts.isParenthesizedExpression(e)) e = e.expression; if (ts.isObjectLiteralExpression(e)) for (const p of e.properties) if (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) { const n = p.name.getText(sf); kinds.set(n, "data"); dataEntries.push([n, ts.isPropertyAssignment(p) ? p.initializer : p.name]); } }
  const computed = get("computed");
  if (computed && ts.isPropertyAssignment(computed) && ts.isObjectLiteralExpression(computed.initializer)) for (const p of computed.initializer.properties) kinds.set(p.name.getText(sf), "computed");
  const methods = get("methods");
  if (methods && ts.isPropertyAssignment(methods) && ts.isObjectLiteralExpression(methods.initializer)) for (const p of methods.initializer.properties) kinds.set(p.name.getText(sf), "method");
  // this.x → the setup form
  const thisRefs = (node) => {
    let text = node.getText(sf);
    const base = node.getStart(sf);
    const edits = [];
    const v = (n) => {
      if (ts.isPropertyAccessExpression(n) && n.expression.kind === ts.SyntaxKind.ThisKeyword) {
        const k = n.name.text, kind = kinds.get(k);
        let rep = null;
        if (kind === "data" || kind === "computed") rep = `${k}.value`;
        else if (kind === "prop") rep = `props.${k}`;
        else if (kind === "method") rep = k;
        else if (k === "$emit") rep = "emit";
        else if (k === "$refs") rep = null;
        else if (k === "$nextTick") rep = "nextTick";
        if (rep) edits.push([n.getStart(sf) - base, n.end - base, rep]);
        else if (k !== "$refs") c.note(sf.__base + n.getStart(sf), "vue/options-api", `this.${k}: no automatic conversion`);
      }
      if (ts.isPropertyAccessExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.expression.kind === ts.SyntaxKind.ThisKeyword && n.expression.name.text === "$refs") {
        edits.push([n.getStart(sf) - base, n.end - base, `${n.name.text}.value`]);
        c.templateRefs.set(n.name.text, n.name.text);
        if (!kinds.has(n.name.text)) { kinds.set(n.name.text, "ref"); refNames.add(n.name.text); }
        return;
      }
      ts.forEachChild(n, v);
    };
    v(node);
    for (const [s, e, r] of edits.sort((a, b) => b[0] - a[0])) text = text.slice(0, s) + r + text.slice(e);
    // the option's indentation goes (its body moves to the top level of the setup code)
    const lineStart = sf.text.lastIndexOf("\n", node.getStart(sf)) + 1;
    const ind = /^[ \t]*/.exec(sf.text.slice(lineStart))[0].length;
    return text.split("\n").map((l, i) => (i ? l.replace(new RegExp(`^[ \\t]{0,${ind}}`), "") : l)).join("\n");
  };
  const refNames = new Set();
  const fnText = (p) => {
    // a method / function property → `function name(…) {…}` text (this.* rewritten)
    if (ts.isMethodDeclaration(p)) return `${p.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword) ? "async " : ""}function ${p.name.getText(sf)}(${p.parameters.map((x) => x.getText(sf)).join(", ")}) ${thisRefs(p.body)}`;
    if (ts.isPropertyAssignment(p)) return `const ${p.name.getText(sf)} = ${thisRefs(p.initializer)};`;
    return "";
  };
  const body = [];
  for (const [n, init] of dataEntries) body.push(`const ${n} = ref(${thisRefs(init)});`);
  if (computed && ts.isPropertyAssignment(computed) && ts.isObjectLiteralExpression(computed.initializer)) for (const p of computed.initializer.properties) {
    if (ts.isMethodDeclaration(p)) body.push(`const ${p.name.getText(sf)} = computed(() => ${thisRefs(p.body)});`);
    else if (ts.isPropertyAssignment(p)) body.push(`const ${p.name.getText(sf)} = computed(${thisRefs(p.initializer)});`);
  }
  if (methods && ts.isPropertyAssignment(methods) && ts.isObjectLiteralExpression(methods.initializer)) for (const p of methods.initializer.properties) body.push(fnText(p));
  const watch = get("watch");
  if (watch && ts.isPropertyAssignment(watch) && ts.isObjectLiteralExpression(watch.initializer)) for (const p of watch.initializer.properties) {
    const key = p.name.getText(sf).replace(/^["']|["']$/g, "");
    const src = kinds.get(key) === "prop" ? `() => props.${key}` : kinds.has(key) ? key : `() => ${key}`;
    if (ts.isMethodDeclaration(p)) body.push(`watch(${src}, (${p.parameters.map((x) => x.getText(sf)).join(", ")}) => ${thisRefs(p.body)});`);
    else if (ts.isPropertyAssignment(p)) body.push(`watch(${src}, ${thisRefs(p.initializer)});`);
  }
  const hooks = { created: null, beforeMount: "onBeforeMount", mounted: "onMounted", beforeUnmount: "onBeforeUnmount", unmounted: "onUnmounted", beforeDestroy: "onBeforeUnmount", destroyed: "onUnmounted", updated: "onUpdated" };
  for (const [k, fn] of Object.entries(hooks)) {
    const p = get(k);
    if (!p || !ts.isMethodDeclaration(p)) continue;
    const b = thisRefs(p.body);
    body.push(fn ? `${fn}(${p.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword) ? "async " : ""}() => ${b});` : b);
  }
  for (const p of obj.properties) {
    const k = p.name?.getText(sf);
    if (!["props", "emits", "data", "computed", "methods", "watch", "name", "components", ...Object.keys(hooks)].includes(k)) c.note(sf.__base + p.getStart(sf), "vue/options-api", `option "${k}": no automatic conversion`);
  }
  for (const r of refNames) body.unshift(`const ${r} = ref(null);`);
  const imports = "import { ref, computed, watch, onMounted, onBeforeMount, onUnmounted, onBeforeUnmount, onUpdated, nextTick } from \"vue\";";
  return [imports, ...out, ...body].join("\n");
}
function propNames(ts, sf, init) {
  if (ts.isArrayLiteralExpression(init)) return init.elements.filter((e) => ts.isStringLiteralLike(e)).map((e) => e.text);
  if (ts.isObjectLiteralExpression(init)) return init.properties.map((p) => p.name?.getText(sf).replace(/^["']|["']$/g, "")).filter(Boolean);
  return [];
}

// ─────────────────────────────────────────────────────────────── template
const BUILTIN_WRAPPERS = new Set(["Transition", "transition", "TransitionGroup", "transition-group", "KeepAlive", "keep-alive", "Suspense", "suspense"]);

/** Vue template AST children → neutral nodes (sfc.js). */
function children(c, list) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const n = list[i];
    if (n.type === 2) { out.push({ t: "text", value: n.content }); continue; }
    if (n.type === 3) continue;
    if (n.type === 5) { out.push({ t: "expr", expr: exprOf(n.content) }); continue; }
    if (n.type !== 1) { c.note(n.loc?.start.offset, "vue/template-interp", "a template node March cannot read: dropped"); continue; }
    const vif = dir(n, "if");
    if (vif) {
      const branches = [{ cond: exprOf(vif.exp), children: [element(c, n, ["if"])] }];
      let j = i + 1;
      for (; j < list.length; j++) {
        const m = list[j];
        if (m.type === 3 || (m.type === 2 && !m.content.trim())) continue;
        if (m.type !== 1) break;
        const elif = dir(m, "else-if"), els = dir(m, "else");
        if (elif) branches.push({ cond: exprOf(elif.exp), children: [element(c, m, ["else-if"])] });
        else if (els) { branches.push({ cond: null, children: [element(c, m, ["else"])] }); j++; break; }
        else break;
      }
      i = j - 1;
      out.push({ t: "if", branches });
      continue;
    }
    out.push(element(c, n, []));
  }
  return out;
}
function dir(n, name) { return n.props.find((p) => p.type === 7 && p.name === name) ?? null; }
const exprOf = (e) => (e ? { text: e.content, start: e.loc.start.offset } : null);

/** An element (after its v-if was taken by the caller). */
function element(c, n, used) {
  const vfor = dir(n, "for");
  if (vfor && !used.includes("for")) {
    const r = vfor.forParseResult;
    const node = { t: "for", children: [element(c, n, [...used, "for"])] };
    if (!r) { c.note(vfor.loc.start.offset, "vue/template-for", "a v-for March could not read"); return node.children[0]; }
    const src = r.source.content.trim();
    if (/^\d+$/.test(src)) node.range = exprOf(r.source); else node.each = exprOf(r.source);
    const val = r.value?.content.trim();
    if (val && isIdent(val)) node.item = { name: val };
    else if (val) node.item = { pattern: patternPaths(c, val) };
    if (r.key && r.index && isIdent(val ?? "")) {
      // (value, key, index) in object: its entries
      node.each = { text: `Object.entries(${r.source.content})`, start: r.source.loc.start.offset };
      node.item = { pattern: [[val, "[1]"], [r.key.content.trim(), "[0]"]] };
      node.index = r.index.content.trim();
      c.note(vfor.loc.start.offset, "vue/template-for", "v-for over an object: the rows are its Object.entries");
    } else if (r.key) node.index = r.key.content.trim();
    const key = n.props.find((p) => p.type === 7 && p.name === "bind" && p.arg?.content === "key");
    if (key) node.key = exprOf(key.exp);
    if (node.range) node.item ??= { name: "n" };
    return node;
  }
  // <template> with a directive (or none): its children
  if (n.tagType === 3) {
    const slot = dir(n, "slot");
    if (slot) c.note(n.loc.start.offset, "vue/template-slot", "a slot template outside a component: dropped");
    return { t: "frag", children: children(c, n.children) };
  }
  if (n.tagType === 2) return slotNode(c, n);
  const attrs = [];
  let kids = n.children;
  const tag0 = n.tag;
  let tag = tag0, component = n.tagType === 1;
  // built-in components
  if (BUILTIN_WRAPPERS.has(tag0)) {
    c.note(n.loc.start.offset, "vue/template-if", `<${tag0}>: its children are kept; ${/ransition/.test(tag0) ? "add transition:fade (or march/motion) to the element" : "March keeps no component cache"}`);
    return { t: "frag", children: children(c, kids) };
  }
  if (tag0 === "Teleport" || tag0 === "teleport") { c.imports.add("march", "Portal"); c.note(n.loc.start.offset, "vue/template-slot", "<Teleport>: <Portal> renders into the page's layer (its `to` is a PortalTarget name, not a selector)"); return { t: "el", tag: "Portal", component: true, attrs: [], children: children(c, kids) }; }
  if (tag0 === "component") {
    const is = n.props.find((p) => p.type === 7 && p.name === "bind" && p.arg?.content === "is");
    c.imports.add("march", "Dynamic");
    tag = "Dynamic"; component = true;
    if (is) attrs.push({ k: "expr", name: "component", expr: exprOf(is.exp) });
  }
  if (tag0 === "RouterLink" || tag0 === "router-link") { c.imports.add("march/router", "Link"); tag = "Link"; component = true; c.rule("vue/lib-router"); }
  if (tag0 === "RouterView" || tag0 === "router-view") { c.imports.add("march/router", "Outlet"); c.rule("vue/lib-router"); return { t: "el", tag: "Outlet", component: true, attrs: [], children: [] }; }
  if (component && tag === tag0) tag = /-/.test(tag0) ? pascal(tag0) : tag0;
  const inputType = n.props.find((p) => p.type === 6 && p.name === "type")?.value?.content;
  for (const p of n.props) {
    if (p.type === 6) {
      if (p.name === "ref") { attrs.push({ k: "ref", name: p.value?.content, start: p.loc.start.offset, component }); continue; }
      let name = p.name;
      if (tag === "Link" && name === "to") name = "href";
      if (component && /-/.test(name) && !/^(data|aria)-/.test(name)) name = camel(name);
      attrs.push({ k: "static", name, value: p.value ? p.value.content : true, start: p.loc.start.offset });
      continue;
    }
    const d = p;
    if (["if", "else-if", "else", "for", "slot", "cloak", "once", "memo", "pre"].includes(d.name)) {
      if (["once", "memo"].includes(d.name)) c.note(d.loc.start.offset, "vue/template-if", `v-${d.name}: dropped (March updates only what changed)`);
      continue;
    }
    if (d.name === "bind") {
      if (!d.arg) { attrs.push({ k: "spread", expr: exprOf(d.exp) }); c.rule("vue/template-bind"); continue; }
      if (!d.arg.isStatic) { c.note(d.loc.start.offset, "vue/template-bind", `a dynamic attribute name (:[${d.arg.content}]): spread an object instead`); continue; }
      let name = d.arg.content;
      if (name === "key" || name === "is" && tag === "Dynamic") continue;
      if (tag === "Link" && name === "to") name = "href";
      if (component && /-/.test(name) && !/^(data|aria)-/.test(name)) name = camel(name);
      if (d.modifiers?.length) c.note(d.loc.start.offset, "vue/template-bind", `:${name}.${d.modifiers.map((m) => m.content ?? m).join(".")}: modifiers dropped`);
      const e = d.exp ? exprOf(d.exp) : { text: camel(name), start: d.loc.start.offset }; // :id shorthand (Vue 3.4)
      attrs.push({ k: "expr", name, expr: e });
      c.rule(name === "class" || name === "style" ? "vue/template-class" : "vue/template-bind");
      continue;
    }
    if (d.name === "on") {
      if (!d.arg) { c.note(d.loc.start.offset, "vue/template-on", "v-on with an object: write one on:x per event"); continue; }
      if (!d.arg.isStatic) { c.note(d.loc.start.offset, "vue/template-on", "a dynamic event name: dropped"); continue; }
      attrs.push({ k: "on", h: { name: d.arg.content, expr: exprOf(d.exp), mods: (d.modifiers ?? []).map((m) => m.content ?? m), form: "vue", start: d.loc.start.offset } });
      c.rule("vue/template-on");
      continue;
    }
    if (d.name === "model") {
      const mods = (d.modifiers ?? []).map((m) => m.content ?? m);
      let what = "value";
      if (component) { const arg = d.arg?.content; attrs.push({ k: "bind", what: arg ? (arg === "modelValue" ? "value" : camel(arg)) : "value", target: exprOf(d.exp), mods, start: d.loc.start.offset }); c.rule("vue/template-model"); continue; }
      if (tag === "input" && inputType === "checkbox") what = n.props.some((x) => (x.type === 6 && x.name === "value") || (x.type === 7 && x.name === "bind" && x.arg?.content === "value")) ? "group" : "checked";
      else if (tag === "input" && inputType === "radio") what = "group";
      attrs.push({ k: "bind", what, target: exprOf(d.exp), mods, start: d.loc.start.offset });
      c.rule("vue/template-model");
      continue;
    }
    if (d.name === "show") { attrs.push({ k: "show", expr: exprOf(d.exp) }); c.rule("vue/template-show"); continue; }
    if (d.name === "html") { kids = []; attrs.push({ k: "html", expr: exprOf(d.exp) }); continue; }
    if (d.name === "text") { kids = [{ type: 5, content: d.exp }]; continue; }
    // a custom directive: v-focus → the local vFocus object's hooks, as an action
    const local = `v${pascal(d.name)}`;
    attrs.push({ k: "directive", name: local, expr: d.exp ? exprOf(d.exp) : null, start: d.loc.start.offset, arg: d.arg?.content });
  }
  const node = { t: "el", tag, component, attrs, children: [], void: VOID.has(tag), inputType };
  const htmlAttr = attrs.find((a) => a.k === "html");
  if (htmlAttr) { node.attrs = attrs.filter((a) => a !== htmlAttr); node.children = [{ t: "html", expr: htmlAttr.expr }]; return node; }
  if (component) {
    // slot content: <template #name="scope"> children become props; the rest is the default slot
    const slots = [];
    const def = [];
    const vslot = dir(n, "slot");
    for (const ch of kids) {
      const s = ch.type === 1 && ch.tagType === 3 ? dir(ch, "slot") : null;
      if (s) slots.push({ name: s.arg?.content ?? "default", params: s.exp ? s.exp.content : null, children: children(c, ch.children), start: s.loc.start.offset });
      else def.push(ch);
    }
    const defNodes = children(c, def);
    if (defNodes.some((x) => x.t !== "text" || x.value.trim())) slots.unshift({ name: "default", params: vslot?.exp ? vslot.exp.content : null, children: defNodes });
    node.slots = slots;
    if (slots.length) c.rule("vue/template-slot");
    return node;
  }
  node.children = children(c, kids);
  return node;
}
function slotNode(c, n) {
  const name = n.props.find((p) => p.type === 6 && p.name === "name")?.value?.content ?? "default";
  const props = [];
  for (const p of n.props) {
    if (p.type === 6 && p.name !== "name") props.push({ name: p.name, value: p.value?.content ?? true });
    if (p.type === 7 && p.name === "bind" && p.arg) props.push({ name: camel(p.arg.content), expr: exprOf(p.exp) });
    if (p.type === 7 && p.name === "bind" && !p.arg) c.note(p.loc.start.offset, "vue/template-slot", "v-bind on a slot: pass the props one by one");
  }
  return { t: "slot", name, props, fallback: children(c, n.children) };
}
/** A destructuring alias (`{ id, name }`) → [local, accessor path]. */
function patternPaths(c, text) {
  const ts = c.ts;
  const sf = ts.createSourceFile("p.ts", `(${text}) => 0`, ts.ScriptTarget.Latest, true);
  const fn = sf.statements[0]?.expression;
  const out = [];
  const walk = (name, path) => {
    if (ts.isIdentifier(name)) { out.push([name.text, path]); return; }
    if (ts.isObjectBindingPattern(name)) for (const el of name.elements) { const key = (el.propertyName ?? el.name).getText(sf); if (el.dotDotDotToken) continue; walk(el.name, `${path}.${key}`); }
    if (ts.isArrayBindingPattern(name)) name.elements.forEach((el, i) => { if (!ts.isOmittedExpression(el)) walk(el.name, `${path}[${i}]`); });
  };
  if (fn && ts.isArrowFunction(fn)) walk(fn.parameters[0].name, "");
  return out;
}
export { dedent };
