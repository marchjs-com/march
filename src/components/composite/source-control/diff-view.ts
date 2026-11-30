// SourceControl › inline diff (hunks with a stage / unstage / discard action each) and the merge-conflict resolver
// (accept ours, theirs or both per conflict, or edit by hand in the file).
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { hunks, splitLines, type Hunk } from "../../../git/diff.ts";
import { Button } from "../../actions/button/index.ts";
import { cx } from "../../../ui/util.ts";

export interface HunkAction { label: string; icon?: unknown; run: (index: number) => void }

/** Unified hunks of old → new with line numbers; each hunk header carries the given actions. */
export function DiffHunks(p: { oldText: string; newText: string; actions?: readonly HunkAction[]; context?: number; binary?: boolean; labels?: { binary?: string; same?: string } }): Element {
  if (p.binary) return h("div", { class: "m-scm-diff-note" }, p.labels?.binary ?? t`Binary file: no text diff`);
  const hs: Hunk[] = hunks(p.oldText, p.newText, p.context ?? 3);
  if (!hs.length) return h("div", { class: "m-scm-diff-note" }, p.labels?.same ?? t`No changes in the text (mode or line endings only)`);
  return h("div", { class: "m-scm-diff", role: "group" },
    ...hs.map((hk, i) => h("section", { class: "m-scm-hunk" },
      h("header", { class: "m-scm-hunk-head" },
        h("code", null, `@@ -${hk.oldStart},${hk.oldLines} +${hk.newStart},${hk.newLines} @@`),
        h("span", { class: "m-scm-hunk-actions" }, ...(p.actions ?? []).map((a) =>
          Button({ size: "sm", variant: "ghost", icon: a.icon as never, onClick: () => a.run(i), children: a.label })))),
      h("div", { class: "m-scm-lines" }, ...hk.lines.map((l) => h("div", { class: `m-scm-line m-scm-line-${l.op === "+" ? "add" : l.op === "-" ? "del" : "ctx"}` },
        h("span", { class: "m-scm-ln" }, l.a !== undefined && l.op !== "+" ? String(l.a + 1) : ""),
        h("span", { class: "m-scm-ln" }, l.b !== undefined && l.op !== "-" ? String(l.b + 1) : ""),
        h("span", { class: "m-scm-sign", "aria-hidden": "true" }, l.op === " " ? "" : l.op),
        h("span", { class: "m-scm-code" }, l.text.replace(/\n$/, "") || " ")))))));
}

export interface ConflictBlock { ours: string[]; theirs: string[]; oursLabel: string; theirsLabel: string }
export type ConflictPart = string[] | ConflictBlock;

/** Splits a file with conflict markers into plain runs and conflict blocks. */
export function parseConflicts(src: string): ConflictPart[] {
  const out: ConflictPart[] = [];
  let plain: string[] = [], cur: ConflictBlock | null = null, side: "ours" | "theirs" | "base" = "ours";
  for (const line of splitLines(src)) {
    if (!cur && line.startsWith("<<<<<<<")) { if (plain.length) out.push(plain); plain = []; cur = { ours: [], theirs: [], oursLabel: line.slice(8).trim(), theirsLabel: "" }; side = "ours"; continue; }
    if (cur && line.startsWith("|||||||")) { side = "base"; continue; }
    if (cur && line.startsWith("=======")) { side = "theirs"; continue; }
    if (cur && line.startsWith(">>>>>>>")) { cur.theirsLabel = line.slice(8).trim(); out.push(cur); cur = null; continue; }
    if (cur) { if (side !== "base") cur[side].push(line); } else plain.push(line);
  }
  if (cur) { plain.push(`<<<<<<< ${cur.oursLabel}\n`, ...cur.ours, "=======\n", ...cur.theirs); }
  if (plain.length) out.push(plain);
  return out;
}
export type Choice = "ours" | "theirs" | "both" | "both-reverse";
/** The text with one conflict block (by its index among the blocks) resolved. */
export function resolveBlock(src: string, index: number, choice: Choice): string {
  let n = -1;
  return parseConflicts(src).map((part) => {
    if (Array.isArray(part)) return part.join("");
    n++;
    if (n !== index) return `<<<<<<< ${part.oursLabel}\n${part.ours.join("")}=======\n${part.theirs.join("")}>>>>>>> ${part.theirsLabel}\n`;
    const lines = choice === "ours" ? part.ours : choice === "theirs" ? part.theirs : choice === "both" ? [...part.ours, ...part.theirs] : [...part.theirs, ...part.ours];
    return lines.join("");
  }).join("");
}

/** Each conflict of a file with "Accept ours / theirs / both" buttons; `onResolve(text)` gets the file's new text. */
export function ConflictView(p: { text: string; onResolve: (text: string) => void; labels?: { ours?: string; theirs?: string; both?: string; current?: string; incoming?: string } }): Element {
  const parts = parseConflicts(p.text);
  let block = -1;
  const lines = (ls: string[], cls: string) => h("div", { class: `m-scm-lines ${cls}` }, ...ls.map((l) => h("div", { class: "m-scm-line" }, h("span", { class: "m-scm-code" }, l.replace(/\n$/, "") || " "))));
  return h("div", { class: "m-scm-conflicts" }, ...parts.map((part) => {
    if (Array.isArray(part)) {
      // only a few lines of context around the conflicts
      const ctx = part.length > 6 ? [...part.slice(0, 2), "⋯\n", ...part.slice(-2)] : part;
      return lines(ctx, "m-scm-ctx");
    }
    const i = ++block;
    return h("section", { class: "m-scm-conflict", "aria-label": t`Conflict ${i + 1}` },
      h("header", { class: "m-scm-conflict-head" },
        Button({ size: "sm", variant: "secondary", onClick: () => p.onResolve(resolveBlock(p.text, i, "ours")), children: p.labels?.ours ?? t`Keep current` }),
        Button({ size: "sm", variant: "secondary", onClick: () => p.onResolve(resolveBlock(p.text, i, "theirs")), children: p.labels?.theirs ?? t`Take incoming` }),
        Button({ size: "sm", variant: "ghost", onClick: () => p.onResolve(resolveBlock(p.text, i, "both")), children: p.labels?.both ?? t`Keep both` })),
      h("div", { class: "m-scm-side m-scm-ours" }, h("small", null, `${p.labels?.current ?? t`Current`} · ${part.oursLabel}`), lines(part.ours, "")),
      h("div", { class: "m-scm-side m-scm-theirs" }, h("small", null, `${p.labels?.incoming ?? t`Incoming`} · ${part.theirsLabel}`), lines(part.theirs, "")));
  }));
}

export interface BlameRow { line: number; text: string; oid: string; author: { name: string; timestamp: number }; summary: string }
/** Each line with the commit that last changed it; consecutive lines of one commit share one gutter label. Clicking a
 *  label calls `onCommit(oid)`. */
export function BlameView(p: { lines: readonly BlameRow[]; onCommit?: (oid: string) => void }): Element {
  const hues = new Map<string, number>();
  const hue = (oid: string) => hues.get(oid) ?? (hues.set(oid, (hues.size % 8) + 1), hues.size);
  return h("div", { class: "m-scm-blame m-scm-lines", role: "table", "aria-label": t`Blame` }, ...p.lines.map((l, i) => {
    const first = i === 0 || p.lines[i - 1]!.oid !== l.oid;
    return h("div", { class: cx("m-scm-blame-row", first && "m-scm-blame-first"), role: "row", style: { "--m-scm-hue": `var(--m-cat-${hue(l.oid)})` } },
      h("span", { class: "m-scm-blame-who", role: "cell" }, first
        ? h("button", { type: "button", class: "m-scm-blame-link", title: `${l.oid.slice(0, 10)} · ${l.summary}`, onClick: () => p.onCommit?.(l.oid) },
          h("span", { class: "m-scm-blame-sum" }, l.summary), h("span", { class: "m-scm-blame-meta" }, `${l.author.name} · ${new Date(l.author.timestamp * 1000).toLocaleDateString()}`))
        : ""),
      h("span", { class: "m-scm-ln", role: "cell" }, String(l.line)),
      h("span", { class: "m-scm-code", role: "cell" }, l.text || " "));
  }));
}
