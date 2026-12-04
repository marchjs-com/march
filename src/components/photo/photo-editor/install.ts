// Installs the core's tool sets and render hooks into an editor, and wires the shared services tools ask for
// (brush presets, patterns, filters from march/image, the airbrush clock).
import { untrack } from "../../../core/reactive.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { onCleanup, getOwner } from "../../../core/reactive.ts";
import { installPaintTools, installVectorTools, installStyles, BUILTIN_BRUSHES, builtinPatterns, getTool } from "../../../image/doc/index.ts";
import { installSelectTools } from "../../../image/doc/tools/select-tools.ts";
import { installTransformTools } from "../../../image/doc/transform/tools.ts";
import type { Editor } from "./editor.ts";
import { installFilterCommands } from "./filters.ts";

let installed = false;

/** Register the built-in tools once (they are global like the op registry) and connect this editor's services. */
export function installTools(ed: Editor): () => void {
  if (!installed) {
    installed = true;
    installSelectTools();
    installPaintTools();
    installVectorTools();
    installStyles();
    installTransformTools();
  }
  ed.shared.brushPresets ??= BUILTIN_BRUSHES;
  ed.shared.patterns ??= builtinPatterns();
  // airbrush build-up while the pointer rests: the tool's tick on the motion clock, subscribed only while the active
  // tool has one (an idle editor, or a test, keeps no frame loop alive)
  type Ticking = ReturnType<typeof getTool> & { tick?: (ctx: unknown, dt: number) => void };
  let stop: (() => void) | null = null;
  const sync = (): void => {
    const ticks = !!(getTool(untrack(ed.tool)) as Ticking | undefined)?.tick;
    if (ticks && !stop) stop = onFrame((_t, dt) => {
      const tl = getTool(untrack(ed.tool)) as Ticking | undefined;
      const ctx = tl?.tick ? ed.toolContext() : null;
      if (ctx) tl!.tick!(ctx, dt);
    });
    else if (!ticks && stop) { stop(); stop = null; }
  };
  const off = ed.on("tool", sync);
  sync();
  const dispose = (): void => { off(); stop?.(); stop = null; };
  if (getOwner()) onCleanup(dispose);
  return dispose;
}

/** The engine's ops, loaded on demand (each is its own CDN entry); the Filter and Adjustments menus fill as they arrive. */
const OP_MODULES = (): Promise<unknown>[] => [
  import("../../../image/ops/exposure.ts"), import("../../../image/ops/brightness.ts"), import("../../../image/ops/contrast.ts"),
  import("../../../image/ops/highlights.ts"), import("../../../image/ops/shadows.ts"), import("../../../image/ops/whites.ts"),
  import("../../../image/ops/blacks.ts"), import("../../../image/ops/temperature.ts"), import("../../../image/ops/tint.ts"),
  import("../../../image/ops/vibrance.ts"), import("../../../image/ops/saturation.ts"), import("../../../image/ops/hue.ts"),
];

/** Load the ops and build their commands. */
export async function installFilters(ed: Editor): Promise<void> {
  installFilterCommands(ed);
  await Promise.allSettled(OP_MODULES());
  (ed.shared.refreshFilters as (() => void) | undefined)?.();
}
