// march/designer/core — the core of the UI designer, headless (no screens): a .tsx file as a JSX tree with exact source ranges, and the
// edits a visual designer makes to it, written as clean text changes (comments, formatting and hand-written code
// around them stay as they are). The designer's screens (UiDesigner and its parts) are in
// march/components/composite/ui-designer; MarchIDE uses both for the design view of a .tsx file.
//   const doc = parseJsx(source)                       → roots, every element, the default export's name
//   setAttr(source, node, "variant", "ghost")          → { source, at }
//   insert(source, node, "inside", "<Button>Kaydet</Button>")
//   const d = createDesignDoc({ path, text, set })     → selection, edits as undo steps, copy / paste
export { parseJsx, nodeAt, nodeAtOffset, readMark, pathOf, atPath, attrOf, literalOf, isTextOnly, textOf } from "./jsx.ts";
export type { JsxDoc, JsxNode, JsxAttr } from "./jsx.ts";
export { setAttr, setText, insert, remove, duplicate, move, wrap, unwrap, codeOf, ensureImport, knownNames, attrCode, jsxText, indentUnit, reindent, within, reread } from "./edit.ts";
export type { EditResult, Place } from "./edit.ts";
export { createDesignDoc } from "./doc.ts";
export { literalValue, type LiteralResult } from "./literal.ts";
export type { DesignDoc, DesignFile } from "./doc.ts";
export { propsFromTable, codeOfItem, importsOfItem, searchPalette, isContainerTag } from "./props.ts";
export type { PaletteItem, PropInfo } from "./props.ts";
