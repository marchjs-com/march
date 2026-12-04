// OpenTimelineIO JSON (march/video/pro/interchange/otio): write a project as Timeline.1 → Stack.1 → Track.1 with
// Clip.2 (media_references + active_media_reference_key), Gap.1, Transition.1, LinearTimeWarp.1 for speed and
// Marker.2; nested sequences become nested Stacks. Our ids and fields round-trip under `metadata.march`. Reading
// accepts Clip.1 and Clip.2, External / Missing / Generator references, nested Stacks → nested sequences.
//
// Pseudocode:
//   READ prop project (+ nested sequences)
//   DERIVE track items (gaps between clips, transitions beside the clip they belong to, stacks for nests)
//   FORMAT time (RationalTime { rate: fps, value: frames })
//   VALIDATE size; PARSE json; SANITIZE metadata (no prototype keys, depth limit)
//   DERIVE sequences from stacks (depth limited), clips from items in order
//   EXTEND media lookup (resolver hook)
//   EMIT project
import { type Clip, type ClipSource, type Marker, type MediaRef, type Project, type Track, emptyProject, newId } from "../model.ts";
import {
  type ImportOptions, type ImportResult, type TransitionRef, MAX_SIZE, allSequences, cleanObj, clipFrom, clipRecord,
  gridFrame, lengthOf, mediaById, mediaTable, remapOf, signedSpeed, tidy, transitionOf, withTransition,
} from "./common.ts";

/** Our record of a clip, with its remap curve (OTIO has no schema for one). */
function record(c: Clip): J {
  const r = clipRecord(c, true);
  const m = remapOf(c);
  if (m) { r["remapKeys"] = m.keys; if (m.curve) r["remapCurve"] = m.curve; }
  return r;
}

type J = Record<string, unknown>;

const RT = (t: number, fps: number): J => ({ OTIO_SCHEMA: "RationalTime.1", rate: fps, value: gridFrame(t, fps) ?? t * fps });
const TR = (start: number, dur: number, fps: number): J => ({ OTIO_SCHEMA: "TimeRange.1", start_time: RT(start, fps), duration: RT(dur, fps) });
const COLORS = ["PINK", "RED", "ORANGE", "YELLOW", "GREEN", "CYAN", "BLUE", "PURPLE", "MAGENTA", "BLACK", "WHITE"];

export interface OtioWriteOptions {
  /** JSON indentation (default 2; 0 for one line). */
  indent?: number | undefined;
  /** Timeline start time in seconds (global_start_time, default 0). */
  start?: number | undefined;
}

/** Writes a project (and the sequences it nests) as an OpenTimelineIO timeline. */
export function writeOtio(p: Project, opts: OtioWriteOptions = {}): string {
  const media = mediaById(p);
  const seqs = new Map(allSequences(p).map((s) => [s.id, s]));
  const markerOf = (m: Marker, fps: number): J => {
    const c = (m.color ?? "").toUpperCase();
    return {
      OTIO_SCHEMA: "Marker.2", name: m.label ?? "", marked_range: TR(m.time, m.duration ?? 0, fps), color: COLORS.includes(c) ? c : "RED", comment: "",
      metadata: { march: tidy({ id: m.id, kind: m.kind, color: m.color }) },
    };
  };
  const refOf = (c: Clip, fps: number): J => {
    const mid = c.source && "media" in c.source ? String(c.source.media) : undefined;
    const m = mid ? media.get(mid) : undefined;
    if (m) {
      return {
        OTIO_SCHEMA: "ExternalReference.1", name: m.name ?? m.id, target_url: m.src, available_range: m.duration !== undefined ? TR(0, m.duration, m.fps ?? fps) : null,
        available_image_bounds: null, metadata: { march: { media: m } },
      };
    }
    if (!c.source && c.src) return { OTIO_SCHEMA: "ExternalReference.1", name: c.name ?? "", target_url: c.src, available_range: c.sourceDuration !== undefined ? TR(0, c.sourceDuration, fps) : null, available_image_bounds: null, metadata: {} };
    if (mid) return { OTIO_SCHEMA: "MissingReference.1", name: mid, available_range: null, metadata: {} };
    const src = c.source as { kind?: string; [k: string]: unknown } | undefined;
    const { kind, ...rest } = src ?? {};
    const k = kind ?? (c.text !== undefined ? "text" : "generator");
    return { OTIO_SCHEMA: "GeneratorReference.1", name: k, generator_kind: k, parameters: c.text !== undefined ? { ...rest, text: c.text } : rest, available_range: null, metadata: {} };
  };
  const transition = (t: TransitionRef, into: boolean, fps: number): J => ({
    OTIO_SCHEMA: "Transition.1", name: t.id, transition_type: /dissolve|cross/i.test(t.id) ? "SMPTE_Dissolve" : "Custom_Transition",
    in_offset: RT(into ? 0 : t.duration, fps), out_offset: RT(into ? t.duration : 0, fps), metadata: { march: { transition: t } },
  });
  const warp = (c: Clip): J[] => {
    const sp = signedSpeed(c);
    return Math.abs(sp - 1) > 1e-12 ? [{ OTIO_SCHEMA: "LinearTimeWarp.1", name: "", effect_name: "LinearTimeWarp", time_scalar: sp, metadata: {} }] : [];
  };
  // The in point OTIO sees: where playback starts in the source (the out point when running backwards).
  const entry = (c: Clip) => (signedSpeed(c) < 0 ? c.out : c.in);
  const stack = (s: Project, depth: number, item?: { clip: Clip; fps: number }): J => {
    const { tracks: _t, clips: _c, markers: _m, media: _me, sequences: _s, ...rest } = s;
    return {
      OTIO_SCHEMA: "Stack.1", name: s.name ?? "", source_range: item ? TR(entry(item.clip), lengthOf(item.clip), item.fps) : null,
      effects: item ? warp(item.clip) : [], markers: s.markers.map((m) => markerOf(m, s.fps)),
      metadata: { march: tidy({ sequence: rest, clip: item ? record(item.clip) : undefined }) },
      children: depth > 16 ? [] : s.tracks.map((t) => track(t, s, depth)),
    };
  };
  const track = (t: Track, s: Project, depth: number): J => {
    const fps = s.fps;
    const children: J[] = [];
    let cursor = 0;
    for (const c of s.clips.filter((x) => x.track === t.id).sort((a, b) => a.start - b.start)) {
      if (c.start > cursor + 1e-9) children.push({ OTIO_SCHEMA: "Gap.1", name: "", source_range: TR(0, c.start - cursor, fps), effects: [], markers: [], metadata: {} });
      const tin = transitionOf(c, "in"), tout = transitionOf(c, "out");
      if (tin) children.push(transition(tin, true, fps));
      const len = lengthOf(c);
      const nested = c.source && "sequence" in c.source ? seqs.get(String(c.source.sequence)) : undefined;
      if (nested) children.push(stack(nested, depth + 1, { clip: c, fps }));
      else children.push({
        OTIO_SCHEMA: "Clip.2", name: c.name ?? "", source_range: TR(entry(c), len, fps), effects: warp(c), markers: [], enabled: !c.muted,
        media_references: { DEFAULT_MEDIA: refOf(c, fps) }, active_media_reference_key: "DEFAULT_MEDIA",
        metadata: { march: record(c) },
      });
      if (tout) children.push(transition(tout, false, fps));
      cursor = Math.max(cursor, c.start + len);
    }
    return {
      OTIO_SCHEMA: "Track.1", name: t.name ?? t.id, kind: t.kind === "audio" ? "Audio" : "Video", source_range: null, effects: [], markers: [],
      metadata: { march: t }, children,
    };
  };
  return JSON.stringify({
    OTIO_SCHEMA: "Timeline.1", name: p.name ?? "", global_start_time: RT(opts.start ?? 0, p.fps), metadata: {}, tracks: stack(p, 0),
  }, null, opts.indent ?? 2);
}

export interface OtioReadOptions extends ImportOptions {
  /** Frame rate when the file gives none (default 24). */
  fps?: number | undefined;
  width?: number | undefined;
  height?: number | undefined;
}

const o = (v: unknown): J | undefined => (v && typeof v === "object" && !Array.isArray(v) ? (v as J) : undefined);
const arr = (v: unknown): J[] => (Array.isArray(v) ? v.map(o).filter((x): x is J => !!x) : []);
const schema = (v: J | undefined): string => (typeof v?.["OTIO_SCHEMA"] === "string" ? (v["OTIO_SCHEMA"] as string).split(".")[0]! : "");
const s_ = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
const march = (v: J | undefined): J | undefined => cleanObj(o(o(v?.["metadata"])?.["march"]));

/** Reads an OpenTimelineIO timeline into a project (nested stacks become nested sequences). */
export function readOtio(text: string, opts: OtioReadOptions = {}): ImportResult {
  if (typeof text !== "string") return { ok: false, error: "not text" };
  if (text.length > (opts.maxSize ?? MAX_SIZE)) return { ok: false, error: "file too large" };
  let root: J | undefined;
  try { root = o(JSON.parse(text)); } catch (e) { return { ok: false, error: `not JSON: ${(e as Error).message}` }; }
  if (schema(root) === "SerializableCollection") root = arr(root!["children"]).find((x) => schema(x) === "Timeline");
  if (!root || schema(root) !== "Timeline") return { ok: false, error: "not an OpenTimelineIO timeline" };
  const top = o(root["tracks"]);
  if (!top || schema(top) !== "Stack") return { ok: false, error: "timeline has no track stack" };
  const warnings: string[] = [];
  const media = mediaTable(opts, warnings);
  const sequences: Project[] = [];
  let budget = 200000;
  const firstRate = (): number | undefined => {
    const todo: J[] = [top];
    for (let n = 0; todo.length && n < 10000; n++) {
      const x = todo.shift()!;
      const r = o(o(x["source_range"])?.["duration"])?.["rate"];
      if (typeof r === "number" && r > 0) return r;
      todo.push(...arr(x["children"]));
    }
    return undefined;
  };
  const topFps = o(march(top)?.["sequence"])?.["fps"];
  const rootFps = (typeof topFps === "number" && topFps > 0 ? topFps : undefined) ?? firstRate() ?? (o(root["global_start_time"])?.["rate"] as number | undefined) ?? opts.fps ?? 24;

  function readStack(st: J, depth: number, inherit: number): Project {
    const info = o(march(st)?.["sequence"]);
    const fps = typeof info?.["fps"] === "number" && info["fps"] > 0 ? (info["fps"] as number) : inherit;
    const T = (rt: unknown): number => {
      const r = o(rt);
      const v = Number(r?.["value"]), rate = Number(r?.["rate"]);
      if (!Number.isFinite(v) || !(rate > 0)) return 0;
      const t = v / rate;
      const f = gridFrame(t, fps);
      return f !== undefined ? f / fps : t;
    };
    const range = (r: unknown) => ({ start: T(o(r)?.["start_time"]), dur: T(o(r)?.["duration"]) });
    const markers: Marker[] = [];
    const addMarker = (m: J, map: (t: number) => number) => {
      const mi = march(m);
      const r = range(m["marked_range"]);
      const mk: Marker = { id: s_(mi?.["id"]) ?? newId("m"), time: map(r.start), label: s_(m["name"]) ?? "" };
      if (r.dur > 0) mk.duration = r.dur;
      const color = s_(mi?.["color"]) ?? (s_(m["color"]) && m["color"] !== "RED" ? (m["color"] as string).toLowerCase() : undefined);
      if (color) mk.color = color;
      const k = s_(mi?.["kind"]);
      if (k === "marker" || k === "chapter" || k === "beat" || k === "cue") mk.kind = k;
      markers.push(mk);
    };
    for (const m of arr(st["markers"])) addMarker(m, (t) => t);
    const tracks: Track[] = [];
    const clips: Clip[] = [];
    const used = new Set<string>();
    let nv = 0, na = 0;
    for (const tj of arr(st["children"])) {
      if (--budget < 0) break;
      if (schema(tj) !== "Track") { warnings.push(`${String(tj["OTIO_SCHEMA"])} in a stack is not a track; left out`); continue; }
      const ti = march(tj);
      const audio = tj["kind"] === "Audio";
      let id = s_(ti?.["id"]) ?? (audio ? `a${++na}` : `v${++nv}`);
      while (used.has(id)) id = `${id}_`;
      used.add(id);
      const tr = { ...(ti ?? {}), id, kind: s_(ti?.["kind"]) ?? (audio ? "audio" : "video") } as Track;
      if (!ti && s_(tj["name"])) tr.name = tj["name"] as string;
      for (const m of arr(tj["markers"])) addMarker(m, (t) => t);
      let cursor = 0;
      const items = arr(tj["children"]);
      const made: (number | undefined)[] = [];
      for (const it of items) {
        if (--budget < 0) { made.push(undefined); continue; }
        const sc = schema(it);
        if (sc === "Transition") { made.push(undefined); continue; }
        const sr = it["source_range"] ? range(it["source_range"]) : undefined;
        if (sc === "Gap") { cursor += sr?.dur ?? 0; made.push(undefined); continue; }
        const mi = march(it);
        const rec = sc === "Stack" ? o(mi?.["clip"]) : mi;
        const ws = arr(it["effects"]).find((e) => schema(e) === "LinearTimeWarp");
        const scalar = ws && typeof ws["time_scalar"] === "number" ? (ws["time_scalar"] as number) : 1;
        const base: J = {};
        let avail: { start: number; dur: number } | undefined;
        if (sc === "Stack") {
          if (depth >= 16) { warnings.push("stacks nested too deep"); made.push(undefined); continue; }
          const nested = readStack(it, depth + 1, fps);
          sequences.push(nested);
          base["source"] = { sequence: nested.id };
        } else if (sc === "Clip") {
          const refs = o(it["media_references"]);
          const ref = refs ? o(refs[s_(it["active_media_reference_key"]) ?? "DEFAULT_MEDIA"]) ?? o(Object.values(refs)[0]) : o(it["media_reference"]);
          const rs = schema(ref);
          avail = ref?.["available_range"] ? range(ref["available_range"]) : undefined;
          if (rs === "GeneratorReference") {
            const { text, ...params } = cleanObj(ref!["parameters"]) ?? {};
            const kind = s_(ref!["generator_kind"]) ?? "generator";
            if (kind === "text" && typeof text === "string") base["text"] = text;
            else base["source"] = { ...params, ...(text !== undefined ? { text } : {}), kind } as ClipSource;
          } else {
            const mm = o(march(ref)?.["media"]);
            let src = rs === "ExternalReference" ? s_(ref!["target_url"]) : rs === "ImageSequenceReference" ? s_(ref!["target_url_base"]) : undefined;
            if (rs === "ImageSequenceReference") warnings.push("image sequence read as a single file reference");
            if (src === "") src = undefined;
            const extra = { ...(mm ?? {}), kind: s_(mm?.["kind"]) ?? (audio ? "audio" : "video") } as Partial<MediaRef>;
            const mid = media.get({ id: s_(mm?.["id"]), name: s_(ref?.["name"]) || s_(it["name"]), src, duration: avail ? avail.start + avail.dur : undefined }, extra);
            base["source"] = { media: mid };
            const s = media.src(mid);
            if (s) base["src"] = s;
          }
          if (s_(it["name"])) base["name"] = it["name"];
          if (it["enabled"] === false) base["muted"] = true;
        } else { warnings.push(`${String(it["OTIO_SCHEMA"])} is not supported; left out`); made.push(undefined); continue; }
        const r = sr ?? avail ?? { start: 0, dur: 0 };
        const span = r.dur * Math.abs(scalar);
        // A backwards clip starts at its out point.
        const inT = scalar < 0 ? r.start - span : r.start;
        const c = clipFrom(rec ?? base, { id: newId("c"), track: id, start: cursor, in: inT, out: inT + span, speed: scalar || 1 }, remapFromRecord(rec));
        const placed = { ...c, track: id };
        for (const m of arr(it["markers"])) addMarker(m, (t) => placed.start + (t - r.start) / Math.abs(scalar || 1));
        cursor += r.dur;
        made.push(clips.push(placed) - 1);
      }
      // Transitions: out of the clip before when they end at the cut, else into the clip after.
      items.forEach((it, i) => {
        if (schema(it) !== "Transition") return;
        const io = T(it["in_offset"]), oo = T(it["out_offset"]);
        const saved = o(march(it)?.["transition"]);
        const t: TransitionRef = saved && typeof saved["id"] === "string" ? { ...saved, id: saved["id"] as string, duration: io + oo }
          : { id: it["transition_type"] === "SMPTE_Dissolve" ? "dissolve" : s_(it["name"]) || "dissolve", duration: io + oo };
        const prev = made[i - 1], next = made[i + 1];
        const set = (k: number, edge: "in" | "out") => { clips[k] = withTransition(clips[k]!, edge, t); };
        if (prev !== undefined && oo === 0 && io > 0) set(prev, "out");
        else if (next !== undefined) set(next, "in");
        else if (prev !== undefined) set(prev, "out");
        else warnings.push("a transition with no clip next to it was dropped");
      });
      tracks.push(tr);
    }
    return emptyProject(tidy({
      ...(info ?? {}), id: s_(info?.["id"]) ?? newId("p"), name: s_(info?.["name"]) ?? s_(st["name"]) ?? "Sequence", fps,
      width: typeof info?.["width"] === "number" ? (info["width"] as number) : opts.width ?? 1920,
      height: typeof info?.["height"] === "number" ? (info["height"] as number) : opts.height ?? 1080,
      tracks, clips: clips.sort((a, b) => a.start - b.start), markers: markers.sort((a, b) => a.time - b.time),
    }) as Partial<Project>);
  }

  // OTIO has no curve schema: a remap curve rides in our record as remapKeys / remapCurve.
  function remapFromRecord(rec: J | undefined) {
    const keys = rec?.["remapKeys"];
    if (!Array.isArray(keys)) return undefined;
    const k = keys.map(o).filter((x): x is J => !!x && typeof x["at"] === "number" && typeof x["src"] === "number").map((x) => ({ at: x["at"] as number, src: x["src"] as number }));
    return k.length >= 2 ? { keys: k, linear: rec?.["remapCurve"] !== "smooth" } : undefined;
  }

  const main = readStack(top, 0, rootFps);
  if (!o(march(top)?.["sequence"]) && s_(root["name"])) main.name = root["name"] as string;
  const project: Project = { ...main, media: media.list() };
  if (sequences.length) project.sequences = sequences;
  if (budget < 0) warnings.push("file too complex; the rest was left out");
  return { ok: true, project, warnings };
}
