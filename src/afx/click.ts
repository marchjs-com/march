// Metronome clicks as plain samples, pure (no Web Audio): the metronome effect (march/afx/effects/metronome) mixes them
// into a sound, the Metronome component (march/studio) plays them on its own. One click sound for both.

/** Click sounds. @tr Tık sesleri. */
export type ClickSound = "beep" | "wood" | "click";

/** The samples of one click (accented: higher and louder). Pure. @tr Bir tıklamanın örnekleri. */
export function clickSamples(sound: ClickSound, accent: boolean, sampleRate: number): Float32Array<ArrayBuffer> {
  const sr = sampleRate, n = Math.round(sr * 0.05), x = new Float32Array(n), a = accent ? 1 : 0.6;
  let s = 12345;
  for (let i = 0; i < n; i++) {
    const t = i / sr, att = Math.min(1, t / 0.0008);
    if (sound === "beep") x[i] = a * att * Math.exp(-t / 0.012) * Math.sin(2 * Math.PI * (accent ? 1760 : 1320) * t);
    else if (sound === "wood") {
      const f = accent ? 1250 : 950;
      x[i] = a * att * Math.exp(-t / 0.007) * (0.7 * Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2.6 * t));
    } else {
      s = (s * 1664525 + 1013904223) >>> 0;
      x[i] = a * att * Math.exp(-t / 0.0025) * ((s / 2 ** 32) * 2 - 1 + (accent ? 0.5 * Math.sin(2 * Math.PI * 3000 * t) : 0));
    }
  }
  return x;
}
