// March's diff engine (march/diff): one home for comparing texts and values. DiffViewer and MergeResolver draw it.
//   diffLines(a, b, opts)      Myers line diff (linear space, bounded cost); diffAsync() works in slices
//   diffWords(a, b, opts)      what changed inside a line (word or character pieces)
//   hunks(lines, context)      changes grouped with context lines; fold() hides long unchanged runs
//   formatPatch / parsePatch / applyPatch   unified patches
//   diffJson / jsonTree        structural JSON diff (key order ignored, arrays by index or by an id key)
//   merge3 / resolveMerge      three-way merge: clean runs and conflicts
export {
  splitLines, keyOf, match, matchSteps, walk, diffArrays, diffLines, diffAsync, stats, tokens, diffWords, hunks, fold,
  type LineKind, type DiffLine, type DiffOptions, type AsyncDiffOptions, type Matching, type DiffItem, type Segment,
  type Granularity, type Hunk, type ViewItem,
} from "./core.ts";
export { formatPatch, parsePatch, applyPatch, type Patch, type PatchHunk } from "./patch.ts";
export { diffJson, jsonTree, formatPath, type JsonChange, type JsonNode, type JsonPath, type JsonDiffOptions } from "./json.ts";
export { merge3, resolveMerge, resolveConflict, type MergeResult, type MergeChunk, type CleanChunk, type ConflictChunk, type Resolution } from "./merge.ts";
