// Spatial: 3D placement with an HRTF PannerNode (best on headphones), no room: azimuth (0 ahead, 90 right, ±180
// behind), elevation, distance (inverse roll-off from 1 m). Motion "orbit" circles the source around the head at
// `rate` turns per second (negative: the other way), starting from the azimuth: two LFOs 90° apart drive positionX/Z.
// The listener sits at the origin facing −Z (the Web Audio default).
import { defineAudioEffect, glide } from "../effect.ts";
import { lfo, release, channels } from "../lfo.ts";

/** Listener-relative position of azimuth / elevation (degrees) and distance (m). @tr Azimut / yükseklik / mesafeden konum. */
export function toCartesian(azimuth: number, elevation: number, distance: number): { x: number; y: number; z: number } {
  const az = (azimuth * Math.PI) / 180, el = (elevation * Math.PI) / 180, flat = distance * Math.cos(el);
  return { x: flat * Math.sin(az), y: distance * Math.sin(el), z: -flat * Math.cos(az) };
}

type Motion = "fixed" | "orbit";

export const spatial = defineAudioEffect({
  type: "spatial",
  label: "3D position",
  group: "space",
  desc: "Places the sound around the listener's head, or sends it circling (binaural, for headphones).",
  defaults: { azimuth: 45, elevation: 0, distance: 1.5, motion: "fixed" as Motion, rate: 0.1 },
  params: {
    azimuth: { min: -180, max: 180, step: 1, unit: "°", centered: true },
    elevation: { min: -90, max: 90, step: 1, unit: "°", centered: true },
    distance: { min: 0.2, max: 20, step: 0.1, unit: "m", log: true },
    motion: { kind: "choice", options: ["fixed", "orbit"], labels: ["Fixed", "Orbit"], label: "Binaural motion" },
    rate: { min: -2, max: 2, step: 0.01, unit: "Hz", centered: true, label: "Orbit speed" },
  },
  create(ctx, p) {
    const input = channels(ctx, 1), panner = ctx.createPanner();
    panner.panningModel = "HRTF"; panner.distanceModel = "inverse"; panner.refDistance = 1; panner.rolloffFactor = 1;
    input.connect(panner);
    // x = r·sin(θ), z = −r·cos(θ) with θ = azimuth + 2π·rate·t: a sine LFO and a −cosine one (phase +90°)
    const sx = ctx.createGain(), sz = ctx.createGain();
    let az0 = p.azimuth, orbiting = false;
    let ox = lfo(ctx, "sine", az0, p.rate), oz = lfo(ctx, "sine", az0 + 90, p.rate);
    const hook = (): void => { ox.connect(sx); oz.connect(sz); };
    sx.connect(panner.positionX); sz.connect(panner.positionZ); hook();
    const set = (q: typeof p, r = 0): void => {
      const orbit = q.motion === "orbit" && q.rate !== 0;
      const pos = toCartesian(q.azimuth, q.elevation, q.distance), flat = q.distance * Math.cos((q.elevation * Math.PI) / 180);
      if (orbit && (q.azimuth !== az0 || (!orbiting && ctx.currentTime > 0))) {
        // (re)start the circle from the azimuth: new oscillators with the start angle as their phase
        release(ox, oz);
        az0 = q.azimuth; ox = lfo(ctx, "sine", az0, q.rate); oz = lfo(ctx, "sine", az0 + 90, q.rate); hook();
      }
      orbiting = orbit;
      glide(ox.frequency, q.rate, ctx, r); glide(oz.frequency, q.rate, ctx, r);
      glide(sx.gain, orbit ? flat : 0, ctx, r); glide(sz.gain, orbit ? -flat : 0, ctx, r);
      glide(panner.positionX, orbit ? 0 : pos.x, ctx, r);
      glide(panner.positionY, pos.y, ctx, r);
      glide(panner.positionZ, orbit ? 0 : pos.z, ctx, r);
    };
    set(p, 0);
    return { input, output: panner, set, dispose: () => release(ox, oz, sx, sz, input, panner) };
  },
});
