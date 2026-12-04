// FCPXML 1.10-style interchange (march/video/pro/interchange/fcpxml): write a project as resources (formats, assets
// with media-rep, effects, nested sequences as media) and a library/event/project/sequence/spine; read such files
// back. The first video track is the primary storyline; other tracks are connected clips on lanes (visual above: 1,
// 2…; audio: -1, -2…). Times are rational strings on the frame grid ("3003/30000s"). Speed and remap curves are
// timeMaps. Our ids and fields ride along in <metadata><md key="com.marchjs.*"> so a round trip is lossless.
//
// Pseudocode:
//   READ prop project (+ nested sequences)
//   DERIVE resources (format per rate and size, asset per media, effect per transition / generator, media per nest)
//   DERIVE spine (primary clips + gaps up to the end) and connected clips (lane, offset in the parent's time)
//   FORMAT time (frames → num/dens)
//   PARSE xml (xml.ts: safe, limited) → resources map, projects, spines, lanes, timeMaps, markers, transitions
//   EXTEND media lookup (resolver hook)
//   EMIT project
import { type Clip, type ClipSource, type Marker, type MediaRef, type Project, type Track, emptyProject, newId } from "../model.ts";
import { isDropFrame } from "../timecode.ts";
import {
  type ImportOptions, type ImportResult, type Rate, type RemapKey, MAX_SIZE, allSequences, cleanObj, clipFrom, clipRecord,
  curveOf, endOf, fpsOf, gridFrame, isVisual, lengthOf, mediaById, mediaTable, rateOf, remapOf, tidy, transitionOf, withTransition,
} from "./common.ts";
import { type XmlElement, child, el, elements, parseXml, stringifyXml, textOf } from "./xml.ts";

const gcd = (a: number, b: number): number => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };

/** A time as an FCPXML rational string: frames of `rate` when on the grid ("3003/30000s"), else exact to 1 ns. */
export function rationalTime(t: number, fps: number, rate: Rate = rateOf(fps)): string {
  const f = gridFrame(t, fps);
  let num: number, den: number;
  if (f !== undefined) { num = f * rate.den; den = rate.num; }
  else { num = Math.round(t * 1e9); den = 1e9; const g = gcd(num, den); num /= g; den /= g; }
  if (num % den === 0) return `${num / den}s`;
  return `${num}/${den}s`;
}

/** Seconds of an FCPXML time ("3003/30000s", "4s", "1.5s"); undefined when malformed. */
export function parseRationalTime(s: string | undefined): number | undefined {
  if (!s) return undefined;
  const m = /^\s*(-?\d+(?:\.\d+)?)(?:\/(\d+))?s\s*$/.exec(s);
  if (!m) return undefined;
  const den = m[2] ? parseInt(m[2], 10) : 1;
  return den ? parseFloat(m[1]!) / den : undefined;
}

export interface FcpxmlWriteOptions {
  /** Called for what the format cannot hold. */
  onWarn?: ((message: string) => void) | undefined;
}

const MD = "com.marchjs.";
const mdEl = (data: Record<string, unknown>) =>
  el("metadata", {}, Object.keys(data).filter((k) => data[k] !== undefined).map((k) => el("md", { key: MD + k, value: JSON.stringify(data[k]) })));

const mediaKey = (c: Clip): string | undefined => (c.source && "media" in c.source ? String(c.source.media) : !c.source && c.src ? `src:${c.src}` : undefined);
const isText = (c: Clip): boolean => !mediaKey(c) && (c.text !== undefined || (!!c.source && "kind" in c.source && c.source.kind === "text"));

/** Writes a project (and its nested sequences) as FCPXML 1.10. */
export function writeFcpxml(p: Project, opts: FcpxmlWriteOptions = {}): string {
  const warn = opts.onWarn ?? (() => {});
  let rid = 0;
  const nextId = () => `r${++rid}`;
  const resources: XmlElement[] = [];
  const formats = new Map<string, string>();
  const formatOf = (fps: number, w: number, h: number) => {
    const key = `${fps}|${w}|${h}`;
    let id = formats.get(key);
    if (!id) {
      id = nextId();
      formats.set(key, id);
      resources.push(el("format", { id, frameDuration: rationalTime(1 / fps, fps), width: w, height: h }));
    }
    return id;
  };
  const seqs = allSequences(p);
  const pfmt = formatOf(p.fps, p.width, p.height);
  // Media of the bins plus clips that only name a file.
  const media = new Map<string, MediaRef>(mediaById(p));
  for (const s of seqs) for (const c of s.clips) if (!c.source && c.src && !media.has(`src:${c.src}`)) media.set(`src:${c.src}`, { id: `src:${c.src}`, src: c.src, kind: s.tracks.find((t) => t.id === c.track)?.kind === "audio" ? "audio" : "video", duration: c.sourceDuration ?? c.out });
  const assets = new Map<string, string>();
  for (const m of media.values()) {
    const id = nextId();
    assets.set(m.id, id);
    const fmt = m.kind === "audio" ? undefined : m.fps && m.width && m.height ? formatOf(m.fps, m.width, m.height) : pfmt;
    resources.push(el("asset", {
      id, name: m.name ?? m.src.replace(/^.*[\\/]/, ""), start: "0s", duration: rationalTime(m.duration ?? 0, m.fps ?? p.fps),
      hasVideo: m.kind === "audio" ? "0" : "1", hasAudio: m.kind === "image" ? "0" : "1", format: fmt,
    }, [el("media-rep", { kind: "original-media", src: m.src }), ...(m.id.startsWith("src:") ? [] : [mdEl({ media: m })])]));
  }
  const effects = new Map<string, string>();
  const effectOf = (key: string, name: string, uid: string) => {
    let id = effects.get(key);
    if (!id) { id = nextId(); effects.set(key, id); resources.push(el("effect", { id, name, uid })); }
    return id;
  };
  const nestIds = new Map<string, string>();
  for (const s of seqs.slice(1)) nestIds.set(s.id, nextId());

  function sequenceEl(seq: Project): XmlElement {
    const fps = seq.fps, rate = rateOf(fps);
    const T = (t: number) => rationalTime(t, fps, rate);
    const prim = seq.tracks.find((t) => t.kind === "video") ?? seq.tracks.find((t) => isVisual(t.kind)) ?? seq.tracks[0];
    const lanes = new Map<string, number>();
    let up = 0, down = 0;
    for (const t of seq.tracks) lanes.set(t.id, t === prim ? 0 : isVisual(t.kind) ? ++up : -++down);
    const on = (t: Track) => seq.clips.filter((c) => c.track === t.id);
    // Audio linked to a picture clip with the same source and timing travels inside that clip.
    const embedded = new Map<Clip, Clip>();
    const used = new Set<Clip>();
    const same = (a: Clip, b: Clip) => mediaKey(a) === mediaKey(b) && a.start === b.start && a.in === b.in && a.out === b.out && (a.speed ?? 1) === (b.speed ?? 1) && !remapOf(a) && !remapOf(b);
    for (const v of seq.tracks.filter((t) => isVisual(t.kind))) for (const c of on(v)) {
      if (!c.link || !mediaKey(c)) continue;
      const hit = seq.clips.find((x) => x.link === c.link && !used.has(x) && seq.tracks.find((t) => t.id === x.track)?.kind === "audio" && same(c, x));
      if (hit) { embedded.set(c, hit); used.add(hit); }
    }
    interface Item { t0: number; dur: number; start: number; el: XmlElement; tail: XmlElement[]; anchored: XmlElement[]; marks: XmlElement[] }
    const spine: XmlElement[] = [];
    const items: Item[] = [];
    const clipEl = (c: Clip, track: Track, lane: number | undefined, offset: number, primary: boolean) => {
      const r = remapOf(c);
      const timed = !!r || (c.speed ?? 1) !== 1;
      const start = timed ? 0 : c.in;
      const tail: XmlElement[] = [];
      if (timed) {
        const cv = curveOf(c);
        tail.push(el("timeMap", {}, cv.keys.map((k) => el("timept", { time: T(k.at), value: T(k.src), interp: cv.curve === "smooth" ? "smooth2" : "linear" }))));
      }
      const info: Record<string, unknown> = { clip: clipRecord(c, primary) };
      const partner = embedded.get(c);
      if (partner) info["audio"] = clipRecord(partner);
      const key = mediaKey(c);
      let name: string, ref: string | undefined, srcEnable: string | undefined;
      const children: XmlElement[] = [];
      if (key) {
        ref = assets.get(key);
        if (!ref) warn(`clip ${c.id}: media ${key} not in the project`);
        const kind = media.get(key)?.kind;
        srcEnable = track.kind === "audio" ? (kind === "audio" ? undefined : "audio") : !partner && kind !== "image" && kind !== "audio" ? "video" : undefined;
        name = "asset-clip";
      } else if (c.source && "sequence" in c.source) {
        ref = nestIds.get(String(c.source.sequence));
        if (!ref) warn(`clip ${c.id}: sequence ${String(c.source.sequence)} not in the project`);
        name = "ref-clip";
      } else if (isText(c)) {
        ref = effectOf("text", "Basic Title", "march.generator.text");
        children.push(el("text", {}, [c.text ?? String((c.source as { text?: unknown } | undefined)?.text ?? "")]));
        name = "title";
      } else {
        const kind = c.source && "kind" in c.source ? String(c.source.kind) : "generator";
        ref = effectOf(`g:${kind}`, kind, `march.generator.${kind}`);
        name = "video";
      }
      tail.push(mdEl(info));
      const e = el(name, { ref, lane, offset: T(offset), name: c.name, start: T(start), duration: T(lengthOf(c)), srcEnable }, children);
      return { el: e, start, tail };
    };
    const transitionEl = (id: string, duration: number, offset: number) => {
      const name = /dissolve|cross/i.test(id) ? "Cross Dissolve" : id;
      return el("transition", { name, offset: T(offset), duration: T(duration) }, [el("filter-video", { ref: effectOf(`t:${id}`, name, `march.transition.${id}`), name })]);
    };
    let cursor = 0;
    const markEnd = Math.max(0, ...seq.markers.map((m) => m.time + (m.duration ?? 0) + 1 / fps));
    const end = Math.max(0, ...seq.clips.map(endOf), markEnd);
    const gap = (t0: number, dur: number) => {
      const g = el("gap", { name: "Gap", offset: T(t0), start: "0s", duration: T(dur) });
      items.push({ t0, dur, start: 0, el: g, tail: [], anchored: [], marks: [] });
      spine.push(g);
    };
    if (prim) {
      for (const c of on(prim).sort((a, b) => a.start - b.start)) {
        if (c.start > cursor + 1e-9) gap(cursor, c.start - cursor);
        else if (c.start < cursor - 1e-9) warn(`clip ${c.id} overlaps the one before it on the primary storyline`);
        const x = clipEl(c, prim, undefined, c.start, true);
        const tin = transitionOf(c, "in"), tout = transitionOf(c, "out");
        if (tin) spine.push(transitionEl(tin.id, tin.duration, c.start));
        spine.push(x.el);
        items.push({ t0: c.start, dur: lengthOf(c), start: x.start, el: x.el, tail: x.tail, anchored: [], marks: [] });
        if (tout) spine.push(transitionEl(tout.id, tout.duration, endOf(c) - tout.duration));
        cursor = Math.max(cursor, endOf(c));
      }
    }
    if (end > cursor + 1e-9 || !items.length) gap(cursor, Math.max(end - cursor, 1 / fps));
    const host = (t: number): Item => items.find((it) => t >= it.t0 - 1e-9 && t < it.t0 + it.dur - 1e-9) ?? items[items.length - 1]!;
    for (const t of seq.tracks) {
      if (t === prim) continue;
      for (const c of on(t)) {
        if (used.has(c)) continue;
        const it = host(c.start);
        const x = clipEl(c, t, lanes.get(t.id), it.start + (c.start - it.t0), false);
        x.el.children.push(...x.tail);
        it.anchored.push(x.el);
      }
    }
    for (const m of seq.markers) {
      const it = host(m.time);
      const attrs = { start: T(it.start + (m.time - it.t0)), duration: T(m.duration ?? 1 / fps), value: m.label ?? "" };
      it.marks.push(m.kind === "chapter" ? el("chapter-marker", { ...attrs, posterOffset: "0s" }) : el("marker", attrs));
    }
    for (const it of items) {
      const meta = it.tail.pop();
      it.el.children.push(...it.tail, ...it.anchored, ...it.marks);
      if (meta) it.el.children.push(meta);
    }
    const { tracks: _t, clips: _c, markers: _m, media: _me, sequences: _s, ...rest } = seq;
    const info = { project: rest, tracks: seq.tracks.map((t) => ({ ...t, lane: lanes.get(t.id) })), markers: seq.markers.map((m) => tidy({ id: m.id, time: m.time, color: m.color, kind: m.kind })) };
    return el("sequence", {
      format: formatOf(fps, seq.width, seq.height), duration: T(end), tcStart: "0s", tcFormat: isDropFrame(fps) ? "DF" : "NDF",
    }, [el("spine", {}, spine), mdEl(info)]);
  }

  for (const s of seqs.slice(1)) resources.push(el("media", { id: nestIds.get(s.id), name: s.name ?? s.id }, [sequenceEl(s)]));
  const project = el("project", { name: p.name ?? "Sequence" }, [sequenceEl(p)]);
  const root = el("fcpxml", { version: "1.10" }, [el("resources", {}, resources), el("library", {}, [el("event", { name: p.name ?? "Project" }, [project])])]);
  return stringifyXml(root, { doctype: "fcpxml" });
}

export interface FcpxmlReadOptions extends ImportOptions {
  maxDepth?: number | undefined;
}

const CLIPS = new Set(["asset-clip", "ref-clip", "video", "audio", "title", "clip", "sync-clip", "mc-clip", "gap", "spine"]);

function readMd(e: XmlElement): Record<string, unknown> {
  const out = Object.create(null) as Record<string, unknown>;
  const meta = child(e, "metadata");
  if (!meta) return out;
  for (const m of elements(meta, "md")) {
    const k = m.attrs["key"] ?? "";
    if (!k.startsWith(MD)) continue;
    try {
      const v = cleanObj({ v: JSON.parse(m.attrs["value"] ?? "") })?.["v"];
      if (v !== undefined) out[k.slice(MD.length)] = v;
    } catch { /* foreign or broken metadata is ignored */ }
  }
  return out;
}

const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
const obj = (v: unknown): Record<string, unknown> | undefined => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined);
const objs = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.map(obj).filter((x): x is Record<string, unknown> => !!x) : []);

/** Reads FCPXML into a project: the first project is the main sequence; nested media sequences and other projects go to `sequences`. */
export function readFcpxml(text: string, opts: FcpxmlReadOptions = {}): ImportResult {
  const parsed = parseXml(text, { maxSize: opts.maxSize ?? MAX_SIZE, maxDepth: opts.maxDepth ?? 64 });
  if (!parsed.ok) return parsed;
  const root = parsed.root;
  if (root.name !== "fcpxml") return { ok: false, error: "not an FCPXML document" };
  const warnings: string[] = [];
  const res = new Map<string, XmlElement>();
  for (const r of elements(root, "resources")) for (const x of elements(r)) if (x.attrs["id"]) res.set(x.attrs["id"], x);
  const media = mediaTable(opts, warnings);
  const assetMedia = new Map<string, { id: string; start: number; hasVideo: boolean; hasAudio: boolean }>();
  const assetOf = (id: string | undefined) => {
    if (!id) return undefined;
    const hit = assetMedia.get(id);
    if (hit) return hit;
    const a = res.get(id);
    if (!a || a.name !== "asset") return undefined;
    const md = obj(readMd(a)["media"]);
    const src = child(a, "media-rep")?.attrs["src"] ?? a.attrs["src"];
    const hasVideo = a.attrs["hasVideo"] === "1", hasAudio = a.attrs["hasAudio"] === "1";
    const extra = { ...(md ?? {}), kind: str(md?.["kind"]) ?? (hasVideo ? "video" : hasAudio ? "audio" : "image") } as Partial<MediaRef>;
    const v = { id: media.get({ id: str(md?.["id"]), name: a.attrs["name"], src, duration: parseRationalTime(a.attrs["duration"]) ?? 0 }, extra), start: parseRationalTime(a.attrs["start"]) ?? 0, hasVideo, hasAudio };
    assetMedia.set(id, v);
    return v;
  };
  const sequences: Project[] = [];
  const nestedSeq = new Map<string, string>();
  const inProgress = new Set<string>();

  function readSequence(sx: XmlElement, name: string, depth: number): Project {
    const fmt = res.get(sx.attrs["format"] ?? "");
    const fd = fmt?.attrs["frameDuration"];
    let rate: Rate = { num: 25, den: 1 };
    const m = fd ? /^(\d+)(?:\/(\d+))?s$/.exec(fd) : null;
    if (m && parseInt(m[1]!, 10) > 0) rate = { num: m[2] ? parseInt(m[2], 10) : 1, den: parseInt(m[1]!, 10) };
    else warnings.push(`sequence ${name}: no frame rate, 25 assumed`);
    const g = gcd(rate.num, rate.den);
    rate = { num: rate.num / g, den: rate.den / g };
    if (rate.den !== 1 && rate.den !== 1001) { const r2 = rateOf(rate.num / rate.den); if (r2.den === 1001) rate = r2; }
    const fps = fpsOf(rate), exact = rate.num / rate.den;
    const md = readMd(sx);
    const pinfo = obj(md["project"]);
    const tinfo = objs(md["tracks"]);
    const minfo = objs(md["markers"]);
    const tcStart = parseRationalTime(sx.attrs["tcStart"]) ?? 0;
    // Times from the file: back onto our frame grid when they sit on the file's grid.
    const S = (x: number): number => { const f = gridFrame(x, exact); return f !== undefined ? f / fps : x; };
    const tracks: Track[] = [];
    const byId = new Map<string, Track>();
    const clipsOf = new Map<string, Clip[]>();
    const laneTrack = new Map<number, string>();
    for (const t of tinfo) {
      const id = str(t["id"]);
      if (!id || byId.has(id)) continue;
      const { lane, ...rest } = t;
      const tr = { ...rest, id, kind: str(t["kind"]) ?? "video" } as Track;
      tracks.push(tr); byId.set(id, tr); clipsOf.set(id, []);
      if (typeof lane === "number") laneTrack.set(lane, id);
    }
    const overlaps = (id: string, c: Clip) => (clipsOf.get(id) ?? []).some((x) => x.start < endOf(c) - 1e-9 && c.start < endOf(x) - 1e-9);
    const place = (kind: "video" | "audio", c: Clip, explicit: string | undefined, lane: number): Clip => {
      let id = explicit && byId.has(explicit) ? explicit : undefined;
      if (!id && explicit) { tracks.push({ id: explicit, kind }); byId.set(explicit, tracks[tracks.length - 1]!); clipsOf.set(explicit, []); id = explicit; }
      if (!id) {
        const cand = laneTrack.get(lane);
        if (cand && (byId.get(cand)!.kind === "audio") === (kind === "audio") && !overlaps(cand, c)) id = cand;
      }
      if (!id) {
        const list = tracks.filter((x) => (x.kind === "audio") === (kind === "audio"));
        for (let idx = kind === "video" ? Math.max(0, lane) : lane < 0 ? -lane - 1 : 0; ; idx++) {
          const x = list[idx];
          if (!x) {
            let n = list.length + 1, nid = `${kind[0]}${n}`;
            while (byId.has(nid)) nid = `${kind[0]}${++n}`;
            tracks.push({ id: nid, kind }); byId.set(nid, tracks[tracks.length - 1]!); clipsOf.set(nid, []);
            id = nid;
            break;
          }
          if (!overlaps(x.id, c)) { id = x.id; break; }
        }
      }
      const placed = { ...c, track: id };
      clipsOf.get(id)!.push(placed);
      return placed;
    };
    const markers: Marker[] = [];
    let count = 0;

    // Walk one container (spine, storyline, or the anchored children of a clip). `base(t)` maps the container's local
    // time to the timeline; `lane` is the container's lane.
    interface Job { node: XmlElement; base: (t: number) => number; lane: number; depth: number }
    const jobs: Job[] = [];
    const spineX = child(sx, "spine");
    if (spineX) jobs.push({ node: spineX, base: (t) => t - tcStart, lane: 0, depth: 0 });
    const primary: { el: XmlElement; clip: string | undefined; t0: number }[] = [];
    while (jobs.length) {
      const job = jobs.shift()!;
      if (job.depth > 32) { warnings.push("storylines nested too deep"); continue; }
      const isSpine = job.node.name === "spine";
      let run = 0;
      for (const x of elements(job.node)) {
        if (++count > 200000) break;
        if (x.name === "marker" || x.name === "chapter-marker") {
          if (isSpine) continue;
          const time = S(job.base(parseRationalTime(x.attrs["start"]) ?? 0));
          const mk: Marker = { id: newId("m"), time, label: x.attrs["value"] ?? "" };
          if (x.name === "chapter-marker") mk.kind = "chapter";
          const d = parseRationalTime(x.attrs["duration"]);
          if (d !== undefined && Math.abs(d - 1 / exact) > 1e-6) mk.duration = S(d);
          const hit = minfo.find((i) => typeof i["time"] === "number" && Math.abs((i["time"] as number) - time) < 0.5 / fps);
          if (hit) {
            if (str(hit["id"])) mk.id = str(hit["id"])!;
            if (str(hit["color"])) mk.color = str(hit["color"])!;
            const k = str(hit["kind"]);
            if (k === "marker" || k === "beat" || k === "cue" || k === "chapter") mk.kind = k;
          }
          markers.push(mk);
          continue;
        }
        if (x.name === "transition") {
          if (isSpine && job.lane === 0) primary.push({ el: x, clip: undefined, t0: S(job.base(parseRationalTime(x.attrs["offset"]) ?? run)) });
          continue;
        }
        if (!CLIPS.has(x.name)) continue;
        if (!isSpine && x.attrs["lane"] === undefined && x.name !== "spine") continue;
        const off = parseRationalTime(x.attrs["offset"]) ?? run;
        const dur = parseRationalTime(x.attrs["duration"]) ?? 0;
        const st = parseRationalTime(x.attrs["start"]) ?? 0;
        run = off + dur;
        const lane = x.attrs["lane"] !== undefined ? parseInt(x.attrs["lane"], 10) || 0 : job.lane;
        const t0 = job.base(off);
        if (x.name === "spine") {
          // A secondary storyline: its children's offsets count from its first child's.
          const firstOff = parseRationalTime(elements(x).find((y) => CLIPS.has(y.name))?.attrs["offset"]) ?? 0;
          jobs.push({ node: x, base: (t) => t0 + (t - firstOff), lane, depth: job.depth + 1 });
          continue;
        }
        const id = readClip(x, S(t0), st, dur, lane, depth);
        if (isSpine && job.lane === 0) primary.push({ el: x, clip: id, t0: S(t0) });
        jobs.push({ node: x, base: (t) => t0 + (t - st), lane, depth: job.depth + 1 });
      }
    }
    function setClip(id: string, f: (c: Clip) => Clip): void {
      for (const list of clipsOf.values()) { const i = list.findIndex((c) => c.id === id); if (i >= 0) { list[i] = f(list[i]!); return; } }
    }
    // Transitions: into the next clip when it starts where the transition does, else out of the one before.
    primary.forEach((it, i) => {
      if (it.el.name !== "transition") return;
      const fx = res.get(child(it.el, "filter-video")?.attrs["ref"] ?? "");
      const uid = fx?.attrs["uid"] ?? "";
      const nm = it.el.attrs["name"] ?? fx?.attrs["name"] ?? "";
      const id = uid.startsWith("march.transition.") ? uid.slice(17) : /dissolve/i.test(nm) ? "dissolve" : /wipe/i.test(nm) ? "wipe" : nm.toLowerCase().replace(/\W+/g, "-") || "dissolve";
      const t = { id, duration: S(parseRationalTime(it.el.attrs["duration"]) ?? 0) };
      const next = primary.slice(i + 1).find((y) => y.clip);
      const prev = primary.slice(0, i).reverse().find((y) => y.clip);
      if (next?.clip && Math.abs(next.t0 - it.t0) < 0.5 / fps) setClip(next.clip, (c) => withTransition(c, "in", t));
      else if (prev?.clip) setClip(prev.clip, (c) => withTransition(c, "out", t));
      else if (next?.clip) setClip(next.clip, (c) => withTransition(c, "in", t));
      else warnings.push("a transition with no clip next to it was dropped");
    });

    function readClip(x: XmlElement, start: number, st: number, dur: number, lane: number, depth: number): string | undefined {
      if (x.name === "gap") return undefined;
      const md = readMd(x);
      const rec = obj(md["clip"]);
      let source: ClipSource | undefined;
      let kind: "video" | "audio" = lane < 0 ? "audio" : "video";
      let asset: ReturnType<typeof assetOf>;
      let srcStart = 0;
      const extra: Record<string, unknown> = {};
      if (x.name === "asset-clip" || x.name === "audio" || x.name === "clip" || (x.name === "video" && res.get(x.attrs["ref"] ?? "")?.name === "asset")) {
        const ref = x.name === "clip" ? (child(x, "video") ?? child(x, "audio"))?.attrs["ref"] : x.attrs["ref"];
        asset = assetOf(ref);
        if (!asset) { warnings.push(`clip ${x.attrs["name"] ?? ""}: unknown asset ${ref ?? ""}`); return undefined; }
        source = { media: asset.id };
        const s = media.src(asset.id);
        if (s) extra["src"] = s;
        srcStart = asset.start;
        kind = x.name === "audio" || x.attrs["srcEnable"] === "audio" || (!asset.hasVideo && asset.hasAudio) ? "audio" : "video";
      } else if (x.name === "ref-clip") {
        const sid = nestedSequence(x.attrs["ref"], depth);
        if (!sid) { warnings.push(`nested sequence ${x.attrs["ref"] ?? ""} not readable`); return undefined; }
        source = { sequence: sid };
      } else if (x.name === "title") {
        extra["text"] = textOf(child(x, "text") ?? x).trim();
      } else if (x.name === "video") {
        source = { kind: res.get(x.attrs["ref"] ?? "")?.attrs["name"] ?? "generator" };
      } else {
        warnings.push(`${x.name} is not supported; left out`);
        return undefined;
      }
      const tm = child(x, "timeMap");
      const pts = tm ? elements(tm, "timept").map((p) => ({ at: S((parseRationalTime(p.attrs["time"]) ?? 0) - st), src: S((parseRationalTime(p.attrs["value"]) ?? 0) - srcStart), linear: p.attrs["interp"] === "linear" })) : [];
      const keys: RemapKey[] = pts.map(({ at, src }) => ({ at, src }));
      const base = rec ?? tidy({ ...extra, source, name: x.attrs["name"] });
      const c = clipFrom(base, { id: newId("c"), track: "", start, in: S(st - srcStart), out: S(st - srcStart + dur) },
        keys.length >= 2 ? { keys, linear: pts.every((p) => p.linear) } : undefined);
      const placed = place(kind, c, str(rec?.["track"]), lane);
      // Picture clips of media with sound bring their audio along on an audio track.
      if (kind === "video" && asset?.hasAudio && asset.hasVideo && x.attrs["srcEnable"] !== "video") {
        const ai = obj(md["audio"]);
        const link = placed.link ?? newId("l");
        if (!placed.link) setClip(placed.id, (v) => ({ ...v, link }));
        const a = clipFrom(ai ?? tidy({ source, src: extra["src"], name: placed.name, link }), { id: newId("c"), track: "", start: placed.start, in: placed.in, out: placed.out, speed: placed.speed });
        place("audio", a, str(ai?.["track"]), lane <= 0 ? -1 : -lane - 1);
      }
      return placed.id;
    }

    const out = emptyProject(tidy({
      ...(pinfo ?? {}), id: str(pinfo?.["id"]) ?? newId("p"), name: str(pinfo?.["name"]) ?? name, fps,
      width: parseInt(fmt?.attrs["width"] ?? "", 10) || 1920, height: parseInt(fmt?.attrs["height"] ?? "", 10) || 1080,
      tracks, clips: tracks.flatMap((t) => clipsOf.get(t.id) ?? []).sort((a, b) => a.start - b.start), markers: markers.sort((a, b) => a.time - b.time),
    }) as Partial<Project>);
    return out;
  }

  function nestedSequence(ref: string | undefined, depth: number): string | undefined {
    if (!ref) return undefined;
    const done = nestedSeq.get(ref);
    if (done) return done;
    const mx = res.get(ref);
    const sx = mx?.name === "media" ? child(mx, "sequence") : undefined;
    if (!sx || inProgress.has(ref) || depth >= 16) return undefined;
    inProgress.add(ref);
    const s = readSequence(sx, mx!.attrs["name"] ?? "Nested", depth + 1);
    inProgress.delete(ref);
    nestedSeq.set(ref, s.id);
    sequences.push(s);
    return s.id;
  }

  // Projects anywhere under the library / events (a few levels deep).
  const found: XmlElement[] = [];
  const look: { e: XmlElement; d: number }[] = [{ e: root, d: 0 }];
  let eventName: string | undefined;
  while (look.length) {
    const { e, d } = look.shift()!;
    for (const x of elements(e)) {
      if (x.name === "project") found.push(x);
      else if ((x.name === "library" || x.name === "event") && d < 3) { if (x.name === "event") eventName ??= x.attrs["name"]; look.push({ e: x, d: d + 1 }); }
    }
  }
  const tops: Project[] = [];
  for (const pr of found) {
    const sx = child(pr, "sequence");
    if (!sx) { warnings.push(`project ${pr.attrs["name"] ?? ""} has no sequence`); continue; }
    tops.push(readSequence(sx, pr.attrs["name"] ?? "Sequence", 0));
  }
  // Nested sequences nobody used yet (a media resource with a sequence) still come along.
  for (const [id, x] of res) if (x.name === "media" && child(x, "sequence")) nestedSequence(id, 0);
  const main = tops[0];
  if (!main) return { ok: false, error: "no project in the file" };
  if (!main.name && eventName) main.name = eventName;
  const others = [...tops.slice(1), ...sequences];
  const project: Project = { ...main, media: media.list() };
  if (others.length) project.sequences = others;
  return { ok: true, project, warnings };
}
