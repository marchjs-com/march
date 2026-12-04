// Source-preserving rewriting on a TypeScript syntax tree: a node's new text is its original text with each child's
// new text spliced in, so formatting and comments stay where they were and only the rules' targets change. A rule
// returns a string for the nodes it rewrites (calling `emit` for the parts inside) and undefined for the rest.

/**
 * @param {any} ts the typescript module
 * @param {any} sf a SourceFile (created with setParentNodes = true)
 * @param {(node: any, emit: (n: any) => string) => string | undefined} rule
 */
export function rewriter(ts, sf, rule) {
  const text = sf.text;
  const emit = (node) => {
    const r = rule(node, emit);
    return r !== undefined ? r : splice(node);
  };
  /** The node's text with every child rewritten. */
  const splice = (node, from = node === sf ? 0 : node.getStart(sf), to = node.end) => {
    let out = "", pos = from;
    ts.forEachChild(node, (child) => {
      const cs = child.getStart(sf);
      if (cs < pos || child.end > to) return;
      out += text.slice(pos, cs) + emit(child);
      pos = child.end;
    });
    return out + text.slice(pos, to);
  };
  const src = (n) => text.slice(n.getStart(sf), n.end);
  const line = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
  return { emit, splice, src, line };
}

/** Names bound by a binding name (identifier or destructuring pattern). */
export function boundNames(ts, name, out = []) {
  if (!name) return out;
  if (ts.isIdentifier(name)) out.push(name.text);
  else if (ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name)) for (const el of name.elements) if (!ts.isOmittedExpression(el)) boundNames(ts, el.name, out);
  return out;
}

/** Names a scope node declares itself (parameters, its block's let/const/var/function/class, loop and catch variables). */
export function declaredIn(ts, node) {
  const out = [];
  const fromStatements = (stmts) => {
    for (const s of stmts) {
      if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) boundNames(ts, d.name, out);
      else if ((ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s)) && s.name) out.push(s.name.text);
    }
  };
  if (ts.isFunctionLike(node)) {
    for (const p of node.parameters ?? []) boundNames(ts, p.name, out);
    if (node.name && (ts.isFunctionExpression(node))) out.push(node.name.text);
    if (node.body && ts.isBlock(node.body)) fromStatements(node.body.statements);
  } else if (ts.isBlock(node) || ts.isSourceFile(node) || ts.isModuleBlock(node) || ts.isCaseClause(node) || ts.isDefaultClause(node)) {
    fromStatements(node.statements);
  } else if ((ts.isForStatement(node) || ts.isForInStatement(node) || ts.isForOfStatement(node)) && node.initializer && ts.isVariableDeclarationList(node.initializer)) {
    for (const d of node.initializer.declarations) boundNames(ts, d.name, out);
  } else if (ts.isCatchClause(node) && node.variableDeclaration) boundNames(ts, node.variableDeclaration.name, out);
  return out;
}

/** Is this identifier a reference to a variable (not a property name, a declaration name, a type or a JSX tag)? */
export function isReference(ts, id) {
  const p = id.parent;
  if (!p) return false;
  if ((ts.isPropertyAccessExpression(p) || ts.isPropertyAccessChain?.(p)) && p.name === id) return false;
  if (ts.isQualifiedName(p)) return false;
  if ((ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p) || ts.isPropertySignature(p) || ts.isMethodSignature(p) || ts.isGetAccessor(p) || ts.isSetAccessor(p) || ts.isEnumMember(p)) && p.name === id) return false;
  if ((ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isFunctionDeclaration(p) || ts.isFunctionExpression(p) || ts.isClassDeclaration(p) || ts.isClassExpression(p) || ts.isInterfaceDeclaration(p) || ts.isTypeAliasDeclaration(p) || ts.isEnumDeclaration(p)) && p.name === id) return false;
  if (ts.isBindingElement(p) && (p.name === id || p.propertyName === id)) return false;
  if (ts.isImportSpecifier(p) || ts.isImportClause(p) || ts.isNamespaceImport(p) || ts.isExportSpecifier(p)) return false;
  if (ts.isJsxAttribute(p) || ts.isJsxOpeningElement(p) || ts.isJsxSelfClosingElement(p) || ts.isJsxClosingElement(p)) return false;
  if (ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p)) return false;
  if (ts.isExpressionWithTypeArguments(p) && ts.isHeritageClause(p.parent)) return false;
  return !inType(ts, id);
}

/** Is the node inside a type (annotation, interface, type alias)? */
export function inType(ts, node) {
  for (let n = node.parent; n; n = n.parent) {
    if (ts.isTypeNode(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n)) return true;
    if (ts.isStatement(n) || ts.isFunctionLike(n) || ts.isSourceFile(n) || ts.isJsxExpression(n)) return false;
  }
  return false;
}

export const capitalized = (s) => /^[A-Z]/.test(s);
export function uniqueName(base, taken) {
  let n = base, i = 2;
  while (taken.has(n)) n = `${base}${i++}`;
  taken.add(n);
  return n;
}
