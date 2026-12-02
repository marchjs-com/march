// The shapes of the code editor's data: suggestion rows and answers, definitions, signatures, marks, gutter marks,
// edits, fixes, renames, shortcut rows and key names (SourceEditor's language callbacks and props; AppUI's plugins).
import type { MaybeFn } from "../../../ui/util.ts";

/** One row of the suggestion list. */
export interface CodeSuggestion {
  /** What the row shows (and what is inserted when `insert` is not given). */
  label: string;
  /** A short note beside it: the type, what it does. */
  hint?: string;
  /** The text that replaces the word being written (default: `label`). */
  insert?: string;
  /** Move the caret back this many characters after the insert (into the quotes of `variant=""`). */
  back?: number;
  /** Ask for suggestions again right after the insert (the values of the prop just written). */
  again?: boolean;
  /** Where the row comes from ("march", "ts", "js"…): the `sources` chips under the list filter by it. */
  source?: string;
  /** A line written at the top of the text with the pick, when the text does not have it yet (the row's import). */
  head?: string;
  /** A heading the row is listed under ("Methods", "Properties"); rows of a group follow one another. */
  group?: string;
  /** Its definition, shown under the list while the row is picked out (else `describe` is asked). */
  doc?: CodeDoc;
  /**
   * Rows with a higher priority come first, before the source and the fit (a row of the type the place expects: true
   * and false after `const ok: boolean =`). With nothing typed yet, rows with a priority open the list by themselves.
   */
  priority?: number;
}
/** A row's definition, shown under the list for the row picked out: its kind, its signature, what it does. */
export interface CodeDoc {
  kind?: string | undefined; signature?: string | undefined; doc?: string | undefined;
  /** Its parts under the text (a component's props: name and type, then what it does), one row each. */
  list?: readonly { label: string; doc?: string | undefined }[] | undefined;
}
/** A parameter of a signature: its text ("data: any[]") and what it is. */
export interface CodeParam { label: string; doc?: string | undefined }
/**
 * Inside a call's parentheses: the signatures (overloads) — `prefix` ("table(" with the name), the parameters joined by
 * `separator`, `suffix` ("): void") — the one that fits (`active`), the argument the caret is at (`arg`) and where the
 * call's arguments start (`start`).
 */
export interface CodeSignature {
  items: readonly { prefix: string; params: readonly CodeParam[]; separator: string; suffix: string; doc?: string | undefined }[];
  active: number; arg: number; start: number;
}
/** A chip under the suggestion list: rows whose `source` is `value` ("all": every row). */
export interface CodeSource { value: string; label: string }
/** What `complete` returns: the rows and the range of the text they replace. */
export interface CodeCompletion {
  from: number; to?: number; items: readonly CodeSuggestion[];
  /** Every row, whatever source chip is chosen (and no chips): a member list. */
  all?: boolean;
  /** Where the caret is, as a language service sees it: in code, a string, a comment or the text between tags. */
  where?: "code" | "string" | "comment" | "text";
  /** The list opens at once (after a space, in an empty value) and stays open while the word is typed, narrowing as
   * it goes (a tag's props, a prop's values), also with suggest="ghost". */
  open?: boolean;
}
/** Where the caret is when suggestions are asked for. */
export interface CodeCompleteContext {
  value: string;
  caret: number;
  /** The text before the caret. */
  before: string;
  /** Asked by Ctrl + Space (or after a pick with `again`): suggest even with nothing typed. */
  forced: boolean;
  /** The character just typed ("" when asked by a key). */
  typed: string;
}
/** A marked range of the text: "flash" lights up once, "error" and "warning" stay underlined (red, amber). */
export interface CodeMark { from: number; to: number; kind?: "flash" | "error" | "warning"; /** Shown as the mark's tooltip (the problem). */ title?: string }
/**
 * A mark in the gutter beside a line's number (1-based): its `kind` becomes a class (`is-<kind>`). Drawn ones:
 * "breakpoint" (a red dot), "conditional" (amber), "log" (a diamond), "off" (a hollow dot); any other kind is yours to style.
 */
export interface CodeLineMark { line: number; kind?: string; /** The mark's tooltip. */ title?: string }
/** The lit line (a debugger's paused line): its number and kind (class `is-<kind>`, default "current"). */
export interface CodeActiveLine { line: number; kind?: string }
/** A row of the shortcuts menu: the keys ("Ctrl+S", "Alt+↑") and what they do. */
export interface CodeShortcut { keys: string; label: MaybeFn<string>; group?: MaybeFn<string | undefined> }
/** The editor's own keys (each can be turned off with `keys={{ comment: false }}`). */
export type CodeCommand = "indent" | "outdent" | "newline" | "comment" | "moveUp" | "moveDown" | "copyUp" | "copyDown" | "deleteLine" | "suggest" | "save" | "release"
  | "find" | "replace" | "goToLine" | "definition" | "rename" | "format" | "zoom" | "undo";
/** A range of the text. */
export interface CodeRange { from: number; to: number }
/** An edit of the text: [from, to) becomes `text` (places in the text before any edit). */
export interface CodeEdit { from: number; to: number; text: string }
/** A quick fix (Ctrl+.): what it does and its edits. */
export interface CodeFix { title: string; edits: readonly CodeEdit[] }
/** What `rename` answers: the name's range at the caret and every place it is written (or why it cannot be renamed). */
export type CodeRename = { from: number; to: number; locations: readonly CodeRange[] } | { error: string };
