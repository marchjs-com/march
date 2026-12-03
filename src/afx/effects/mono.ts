// Mono / one ear (accessibility): for single-sided hearing, one earbud, or a mono speaker. "mono" sums both channels
// into both ears; "left-only" / "right-only" send that sum to one ear (the other silent, nothing lost); "swap" trades
// the sides; "stereo" leaves them. Balance then leans the result (−1 left … +1 right). A 2×2 gain matrix of native
// nodes; changes glide.
import { defineAudioEffect, glide } from "../effect.ts";
import { channels, release } from "../lfo.ts";
import { clamp } from "../../core/util.ts";

export type MonoMode = "stereo" | "mono" | "left-only" | "right-only" | "swap";
export interface MonoParams { mode: MonoMode; balance: number }

/**
 * The matrix [ll, rl, lr, rr]: out L = ll·L + rl·R, out R = lr·L + rr·R (balance applied). Pure.
 * @tr Kip ve dengenin 2×2 matrisi.
 */
export function monoMatrix(mode: MonoMode, balance = 0): [number, number, number, number] {
  const m: [number, number, number, number] = mode === "mono" ? [0.5, 0.5, 0.5, 0.5]
    : mode === "left-only" ? [0.5, 0.5, 0, 0]
      : mode === "right-only" ? [0, 0, 0.5, 0.5]
        : mode === "swap" ? [0, 1, 1, 0] : [1, 0, 0, 1];
  const b = clamp(balance, -1, 1), gl = b > 0 ? 1 - b : 1, gr = b < 0 ? 1 + b : 1;
  return [m[0] * gl, m[1] * gl, m[2] * gr, m[3] * gr];
}

export const mono = defineAudioEffect<MonoParams>({
  type: "mono",
  label: "Mono / one ear",
  group: "access",
  desc: "Mono, all sound to one ear, swapped sides, and balance.",
  defaults: { mode: "mono", balance: 0 },
  params: {
    mode: { kind: "choice", options: ["stereo", "mono", "left-only", "right-only", "swap"], labels: ["Stereo", "Mono", "Left ear only", "Right ear only", "Swap sides"] },
    balance: { min: -1, max: 1, step: 0.01, centered: true },
  },
  identity: (p) => p.mode === "stereo" && !p.balance,
  create(ctx, p) {
    const input = channels(ctx, 2), split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(2);
    const g = [ctx.createGain(), ctx.createGain(), ctx.createGain(), ctx.createGain()] as const;
    input.connect(split);
    // ll: L→L, rl: R→L, lr: L→R, rr: R→R
    split.connect(g[0], 0); g[0].connect(merge, 0, 0);
    split.connect(g[1], 1); g[1].connect(merge, 0, 0);
    split.connect(g[2], 0); g[2].connect(merge, 0, 1);
    split.connect(g[3], 1); g[3].connect(merge, 0, 1);
    const set = (q: MonoParams, r = 0): void => { monoMatrix(q.mode, q.balance).forEach((v, i) => glide(g[i]!.gain, v, ctx, r)); };
    set(p);
    return { input, output: merge, set, dispose: () => release(input, split, merge, ...g) };
  },
});
