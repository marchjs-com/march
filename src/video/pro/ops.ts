// The pro edits as named march/studio operations (march/video/pro/ops): three-point edits, trim mode, nesting. With
// them installed, `studio.do("insertEdit", …)` is one undo step and one co-editing operation like the core's own
// edits. `installPro()` registers them and the "remap" time map once, however many editors use them.
//
// Pseudocode:
//   READ prop ops (edit.ts EDIT_OPS, trim.ts TRIM_OPS, nest.ts)
//   STORE registry (studio registerOp, model registerTimeMap) — counted, removed with the last user
//   EMIT remover
import type { Project } from "./model.ts";
import { registerOp } from "../../studio/core.ts";
import { EDIT_OPS } from "./edit.ts";
import { TRIM_OPS } from "./trim.ts";
import { nest, compound, expand } from "./nest.ts";
import { installRemap } from "./remap.ts";

/** Every pro operation by name: `studio(p, { ops: PRO_OPS })`, or `installPro()` for every studio. */
export const PRO_OPS = {
  ...EDIT_OPS,
  ...TRIM_OPS,
  nest: (p: Project, ids: readonly string[], o?: { name?: string | undefined }): Project => nest(p, ids, o)?.project ?? p,
  compound: (p: Project, ids: readonly string[], name?: string): Project => compound(p, ids, name)?.project ?? p,
  expand,
};

let users = 0;
let off: (() => void)[] = [];

/** Registers PRO_OPS with every studio and the remap time map; returns a remover (the last remover unregisters). */
export function installPro(): () => void {
  if (users++ === 0) off = [...Object.entries(PRO_OPS).map(([name, fn]) => registerOp(name, fn as (p: Project, ...a: never[]) => Project)), installRemap()];
  let done = false;
  return () => {
    if (done) return;
    done = true;
    if (--users === 0) { for (const f of off) f(); off = []; }
  };
}
