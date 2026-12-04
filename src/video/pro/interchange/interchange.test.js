import { test } from "node:test";
import assert from "node:assert/strict";
const EDL = await import("./edl.ts");
const FX = await import("./fcpxml.ts");
const OT = await import("./otio.ts");
const SC = await import("./sidecar.ts");
const X = await import("./xml.ts");
const C = await import("./common.ts");
const R = await import("../remap.ts");

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);
const F = (f, fps) => f / fps;

/** A project at `fps` (march/studio model): V1 with three clips (one at half speed, one with a dissolve in), linked audio, V2 above, a nest. */
function project(fps) {
  const f = (n) => F(n, fps);
  return {
    version: 1, id: "s1", name: "Main", fps, width: 1920, height: 1080, ext: { note: "x" },
    media: [
      { id: "m1", src: "file:///media/Interview_A.mov", kind: "video", duration: f(3000), name: "Interview_A.mov" },
      { id: "m2", src: "file:///media/broll-02.mp4", kind: "video", duration: f(2000), name: "broll-02.mp4" },
      { id: "m3", src: "file:///media/music.wav", kind: "audio", duration: f(5000), name: "music.wav" },
    ],
    markers: [
      { id: "k1", time: f(0), label: "Intro", kind: "chapter" },
      { id: "k2", time: f(110), label: "Story", kind: "chapter", color: "blue" },
      { id: "k3", time: f(57), label: "fix color", kind: "marker" },
    ],
    buses: [], master: {},
    tracks: [{ id: "v1", kind: "video", name: "V1" }, { id: "v2", kind: "video" }, { id: "a1", kind: "audio" }, { id: "a2", kind: "audio" }],
    clips: [
      { id: "c1", track: "v1", source: { media: "m1" }, start: f(0), in: f(100), out: f(200), link: "L1", name: "Interview_A.mov" },
      { id: "c2", track: "v1", source: { media: "m2" }, start: f(100), in: f(50), out: f(110), speed: 0.5, name: "broll-02.mp4" },
      { id: "c3", track: "v1", source: { media: "m1" }, start: f(220), in: f(400), out: f(460), name: "Interview_A.mov", ext: { transitionIn: { id: "dissolve", duration: f(10) } } },
      { id: "n1", track: "v2", source: { sequence: "s2" }, start: f(30), in: f(0), out: f(48) },
      { id: "c1a", track: "a1", source: { media: "m1" }, start: f(0), in: f(100), out: f(200), link: "L1" },
      { id: "mu", track: "a2", source: { media: "m3" }, start: f(10), in: f(0), out: f(250), name: "music.wav" },
    ],
    sequences: [
      {
        version: 1, id: "s2", name: "Lower third", fps, width: 1920, height: 1080, markers: [], buses: [], master: {},
        tracks: [{ id: "g1", kind: "video" }],
        clips: [{ id: "t1", track: "g1", source: { kind: "title", text: "Ada" }, start: 0, in: 0, out: f(48) }],
      },
    ],
  };
}

const sig = (c) => [c.start, c.in, c.out, c.speed ?? 1];
const seqOf = (p, sid) => C.allSequences(p).find((s) => s.id === sid);
const byId = (p, sid, id) => seqOf(p, sid).clips.find((c) => c.id === id);
const onTrack = (s, t) => s.clips.filter((c) => c.track === t).sort((a, b) => a.start - b.start);
const sameClip = (a, b) => { const x = sig(a), y = sig(b); x.forEach((v, i) => near(v, y[i], 1e-9)); };
const marks = (s) => s.markers.map((m) => [m.id, m.time, m.kind, m.color]);
const MARKS = (fps) => [["k1", 0, "chapter", undefined], ["k3", F(57, fps), "marker", undefined], ["k2", F(110, fps), "chapter", "blue"]];

for (const fps of [24, 25, 29.97]) {
  test(`FCPXML round trip at ${fps}: clips, speed, nest, markers, transitions, linked audio`, () => {
    const p = project(fps);
    const xml = FX.writeFcpxml(p);
    assert.match(xml, /<fcpxml version="1.10">/);
    if (fps === 29.97) assert.match(xml, /frameDuration="1001\/30000s"/);
    const r = FX.readFcpxml(xml);
    assert.ok(r.ok, r.error);
    assert.deepEqual(r.warnings, []);
    const q = r.project;
    assert.equal(q.id, "s1");
    assert.deepEqual(q.ext, { note: "x" });
    assert.equal(q.fps, fps);
    assert.equal(q.sequences.length, 1);
    for (const c of p.clips) {
      const d = byId(q, "s1", c.id);
      assert.ok(d, `clip ${c.id}`);
      sameClip(c, d);
      assert.equal(d.track, c.track, `${c.id} on ${c.track}`);
      assert.deepEqual(d.source, c.source);
    }
    assert.equal(byId(q, "s1", "c1a").link, byId(q, "s1", "c1").link);
    assert.deepEqual(C.transitionOf(byId(q, "s1", "c3"), "in"), { id: "dissolve", duration: F(10, fps) });
    assert.deepEqual(byId(q, "s2", "t1").source, { kind: "title", text: "Ada" });
    assert.deepEqual(marks(q), MARKS(fps));
  });

  test(`OTIO round trip at ${fps}`, () => {
    const p = project(fps);
    const json = OT.writeOtio(p);
    const o = JSON.parse(json);
    assert.equal(o.OTIO_SCHEMA, "Timeline.1");
    assert.equal(o.tracks.OTIO_SCHEMA, "Stack.1");
    const v1 = o.tracks.children[0];
    assert.deepEqual(v1.children.map((x) => x.OTIO_SCHEMA), ["Clip.2", "Clip.2", "Transition.1", "Clip.2"]);
    assert.equal(v1.children[1].effects[0].time_scalar, 0.5);
    assert.equal(o.tracks.children[1].children[1].OTIO_SCHEMA, "Stack.1");
    const r = OT.readOtio(json);
    assert.ok(r.ok, r.error);
    assert.deepEqual(r.warnings, []);
    const q = r.project;
    for (const c of p.clips) { const d = byId(q, "s1", c.id); assert.ok(d, c.id); sameClip(c, d); assert.deepEqual(d.source, c.source); }
    assert.deepEqual(C.transitionOf(byId(q, "s1", "c3"), "in"), { id: "dissolve", duration: F(10, fps) });
    assert.deepEqual(byId(q, "s2", "t1").source, { kind: "title", text: "Ada" });
    assert.deepEqual(marks(q), MARKS(fps));
    assert.deepEqual(q.media.map((m) => m.id).sort(), ["m1", "m2", "m3"]);
  });

  test(`EDL round trip at ${fps}`, () => {
    const p = project(fps);
    const edl = EDL.writeEdl(p);
    assert.match(edl, fps === 29.97 ? /FCM: DROP FRAME/ : /FCM: NON-DROP FRAME/);
    const r = EDL.readEdl(edl, { fps, media: p.media });
    assert.ok(r.ok, r.error);
    assert.deepEqual(r.warnings, []);
    const s = r.project;
    const v = onTrack(s, "v1");
    const orig = onTrack(p, "v1");
    assert.equal(v.length, 3);
    v.forEach((c, i) => { sameClip(orig[i], c); assert.equal(c.source.media, orig[i].source.media); });
    assert.equal(C.transitionOf(v[2], "in").id, "dissolve");
    near(C.transitionOf(v[2], "in").duration, F(10, fps), 1e-9);
    const a = onTrack(s, "a1");
    assert.equal(a[0].link, v[0].link, "B channel event became a linked pair");
    sameClip(onTrack(p, "a2")[0], onTrack(s, "a2")[0]);
    assert.deepEqual(s.markers.map((m) => [m.time, m.label]), [[0, "Intro"], [F(57, fps), "fix color"], [F(110, fps), "Story"]]);
  });
}

test("EDL text: columns, reel names, B channel, dissolve, M2, comments, LOC", () => {
  const edl = EDL.writeEdl(project(25));
  const lines = edl.split("\n");
  assert.equal(lines[0], "TITLE: Main");
  assert.equal(lines[3], "001  INTERVIE B     C        00:00:04:00 00:00:08:00 01:00:00:00 01:00:04:00");
  assert.ok(lines.includes("M2   BROLL_02       012.5                00:00:02:00"));
  assert.ok(lines.includes("* FROM CLIP NAME: broll-02.mp4"));
  assert.ok(lines.includes("004  BROLL_02 V     C        00:00:04:10 00:00:04:10 01:00:08:20 01:00:08:20"));
  assert.ok(lines.includes("004  INTERVIE V     D    010 00:00:16:00 00:00:18:10 01:00:08:20 01:00:11:05"));
  assert.ok(lines.includes("*LOC: 01:00:02:07 RED     fix color"));
  assert.equal(EDL.reelName("my clip (final).mov"), "MY_CLIP_");
  assert.equal(EDL.reelName("..."), "AX");
});

test("EDL: drop-frame timecodes at 29.97", () => {
  const p = project(29.97);
  const c1 = p.clips[0];
  p.tracks = [p.tracks[0]];
  p.clips = [{ ...c1, link: undefined, start: F(1800, 29.97), in: 0, out: F(1800, 29.97) }];
  const edl = EDL.writeEdl(p, { start: 0 });
  assert.match(edl, / 00:00:00;00 00:01:00;02 00:01:00;02 00:02:00;04/);
  const r = EDL.readEdl(edl, { start: 0, media: p.media });
  assert.equal(r.project.fps, 29.97);
  near(r.project.clips[0].start, F(1800, 29.97), 1e-9);
});

test("EDL: reads a hand-written CMX 3600 list with a dissolve, M2 and junk", () => {
  const text = [
    "TITLE: PROMO CUT 3",
    "FCM: NON-DROP FRAME",
    "",
    "001  A001C003 V     C        14:22:10:00 14:22:14:00 01:00:00:00 01:00:04:00",
    "* FROM CLIP NAME: A001C003_220101.mov",
    "002  A001C003 V     C        14:22:14:00 14:22:14:00 01:00:04:00 01:00:04:00",
    "002  B002C011 V     D    024 09:01:00:00 09:01:05:00 01:00:04:00 01:00:09:00",
    "* FROM CLIP NAME: B002C011_220102.mov",
    "003  B002C011 V     C        09:01:20:00 09:01:22:00 01:00:09:00 01:00:11:00",
    "M2   B002C011       048.0                09:01:20:00",
    "003  NONSENSE LINE",
    "004  BL       AA    C        00:00:00:00 00:00:01:00 01:00:11:00 01:00:12:00",
    "SPLIT: VIDEO DELAY= 00:00:00:05",
  ].join("\r\n");
  const r = EDL.readEdl(text, { fps: 24 });
  assert.ok(r.ok);
  const s = r.project;
  assert.equal(s.name, "PROMO CUT 3");
  const v = onTrack(s, s.tracks[0].id);
  assert.equal(v.length, 3);
  assert.deepEqual(v.map((c) => c.start), [0, 4, 9]);
  assert.equal(C.transitionOf(v[1], "in").id, "dissolve");
  assert.equal(C.transitionOf(v[1], "in").duration, 1);
  assert.equal(v[2].speed, 2);
  near(v[2].out - v[2].in, 4);
  assert.equal(r.project.media.length, 2);
  assert.equal(r.project.media[0].name, "A001C003_220101.mov");
  assert.equal(r.warnings.filter((w) => /not understood/.test(w)).length, 2);
  assert.ok(r.warnings.some((w) => /media not found/.test(w)));
  // The resolver hook decides which media a reel is.
  const r2 = EDL.readEdl(text, { fps: 24, resolve: (h) => h.reel === "A001C003" ? { id: "cam", src: "a.mov", kind: "video", duration: 99999 } : undefined });
  assert.equal(onTrack(r2.project, r2.project.tracks[0].id)[0].source.media, "cam");
  assert.equal(EDL.readEdl("hello", {}).ok, false);
});

test("FCPXML: reads a hand-written file with a connected clip, a gap and a timeMap", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE fcpxml>
<fcpxml version="1.10">
  <resources>
    <format id="r1" frameDuration="1001/30000s" width="1920" height="1080"/>
    <asset id="r2" name="Beach" start="3600s" duration="600600/30000s" hasVideo="1" hasAudio="1" format="r1">
      <media-rep kind="original-media" src="file:///Volumes/Media/Beach.mov"/>
    </asset>
    <asset id="r3" name="Gull" start="0s" duration="300300/30000s" hasVideo="1" format="r1">
      <media-rep kind="original-media" src="file:///Volumes/Media/Gull.mov"/>
    </asset>
  </resources>
  <library>
    <event name="Holiday">
      <project name="Holiday edit">
        <sequence format="r1" duration="270270/30000s" tcStart="0s" tcFormat="DF">
          <spine>
            <asset-clip ref="r2" offset="0s" name="Beach" start="108108108/30000s" duration="90090/30000s">
              <asset-clip ref="r3" lane="1" offset="108111111/30000s" name="Gull" start="0s" duration="30030/30000s"/>
              <marker start="108111111/30000s" duration="1001/30000s" value="Wave"/>
            </asset-clip>
            <gap name="Gap" offset="90090/30000s" start="0s" duration="60060/30000s"/>
            <asset-clip ref="r2" offset="150150/30000s" name="Beach slow" start="0s" duration="120120/30000s">
              <timeMap>
                <timept time="0s" value="3600s" interp="linear"/>
                <timept time="120120/30000s" value="3600s" interp="linear"/>
              </timeMap>
            </asset-clip>
            <asset-clip ref="r2" offset="270270/30000s" name="Ramp" start="0s" duration="60060/30000s">
              <timeMap>
                <timept time="0s" value="3600s" interp="smooth2"/>
                <timept time="30030/30000s" value="3601001/1000s" interp="smooth2"/>
                <timept time="60060/30000s" value="3605005/1000s" interp="smooth2"/>
              </timeMap>
            </asset-clip>
          </spine>
        </sequence>
      </project>
    </event>
  </library>
</fcpxml>`;
  const r = FX.readFcpxml(xml);
  assert.ok(r.ok, r.error);
  const q = r.project;
  const s = q;
  assert.equal(s.name, "Holiday edit");
  assert.equal(s.fps, 29.97);
  const v1 = onTrack(s, "v1");
  assert.equal(v1.length, 3);
  near(v1[0].in, F(108, 29.97), 1e-9);
  near(v1[0].start, 0);
  near(v1[1].start, F(150, 29.97), 1e-9);
  // A flat timeMap is a freeze: zero speed falls back to 1 with in = out.
  near(v1[1].in, 0);
  const ramp = v1[2];
  assert.ok(R.remapOf(ramp), "three-point smooth timeMap becomes a remap curve");
  // 1.001 s is 30 frames of 30000/1001: it lands on our 29.97 grid.
  near(R.sourceAt(R.remapOf(ramp), F(30, 29.97)), F(30, 29.97), 1e-9);
  const v2 = onTrack(s, "v2");
  assert.equal(v2.length, 1);
  near(v2[0].start, F(3, 29.97), 1e-9, "connected clip: 111111/30000 - 108108/30000 = 3 frames into the parent");
  assert.equal(v2[0].name, "Gull");
  near(s.markers[0].time, F(3, 29.97), 1e-9);
  const audio = onTrack(s, s.tracks.find((t) => t.kind === "audio").id);
  assert.equal(audio.length, 3, "Beach has sound: each Beach clip brings linked audio");
  assert.equal(audio[0].link, v1[0].link);
  assert.equal(q.media.find((m) => m.name === "Beach").src, "file:///Volumes/Media/Beach.mov");
});

test("OTIO: reads a hand-written timeline with a nested stack, Clip.1 and missing media", () => {
  const RT = (v, rate = 24) => ({ OTIO_SCHEMA: "RationalTime.1", rate, value: v });
  const TR = (s, d) => ({ OTIO_SCHEMA: "TimeRange.1", start_time: RT(s), duration: RT(d) });
  const doc = {
    OTIO_SCHEMA: "Timeline.1", name: "Short film", global_start_time: RT(86400),
    tracks: { OTIO_SCHEMA: "Stack.1", name: "tracks", children: [
      { OTIO_SCHEMA: "Track.1", name: "Video 1", kind: "Video", children: [
        { OTIO_SCHEMA: "Clip.1", name: "shot_010", source_range: TR(1001, 48), media_reference: { OTIO_SCHEMA: "ExternalReference.1", target_url: "shots/shot_010.exr", available_range: TR(1001, 100) } },
        { OTIO_SCHEMA: "Gap.1", source_range: TR(0, 24) },
        { OTIO_SCHEMA: "Stack.1", name: "comp", source_range: TR(12, 24), children: [
          { OTIO_SCHEMA: "Track.1", kind: "Video", children: [
            { OTIO_SCHEMA: "Clip.2", name: "bg", source_range: TR(0, 48), media_references: { DEFAULT_MEDIA: { OTIO_SCHEMA: "MissingReference.1" } }, active_media_reference_key: "DEFAULT_MEDIA" },
          ] },
        ], markers: [] },
        { OTIO_SCHEMA: "Transition.1", transition_type: "SMPTE_Dissolve", in_offset: RT(6), out_offset: RT(6) },
        { OTIO_SCHEMA: "Clip.2", name: "shot_020", source_range: TR(0, 24), effects: [{ OTIO_SCHEMA: "LinearTimeWarp.1", time_scalar: -1 }],
          media_references: { hi: { OTIO_SCHEMA: "ExternalReference.1", target_url: "shots/shot_020.mov" } }, active_media_reference_key: "hi",
          markers: [{ OTIO_SCHEMA: "Marker.2", name: "note", marked_range: TR(12, 0), color: "GREEN" }] },
      ] },
      { OTIO_SCHEMA: "Track.1", name: "Audio 1", kind: "Audio", children: [{ OTIO_SCHEMA: "Effect.1" }] },
    ] },
  };
  const r = OT.readOtio(JSON.stringify(doc));
  assert.ok(r.ok, r.error);
  const q = r.project;
  assert.equal(q.sequences.length, 1);
  const main = q;
  assert.equal(main.name, "Short film");
  assert.equal(main.fps, 24);
  const v = onTrack(main, main.tracks[0].id);
  assert.deepEqual(v.map((c) => [c.start, c.in, c.out]), [[0, 1001 / 24, 1049 / 24], [3, 0.5, 1.5], [4, -1, 0]]);
  assert.deepEqual(v[1].source, { sequence: q.sequences[0].id });
  assert.equal(q.sequences[0].name, "comp");
  assert.equal(C.signedSpeed(v[2]), -1, "a time scalar of -1 plays backwards (a falling curve)");
  assert.deepEqual(C.transitionOf(v[2], "in"), { id: "dissolve", duration: 0.5 });
  assert.deepEqual(main.markers.map((m) => [m.time, m.label, m.color]), [[4.5, "note", "green"]]);
  assert.ok(r.warnings.some((w) => /media not found: bg/.test(w)));
  assert.ok(r.warnings.some((w) => /Effect.1 is not supported/.test(w)));
  assert.equal(OT.readOtio("{").ok, false);
  assert.equal(OT.readOtio('{"OTIO_SCHEMA":"Clip.2"}').ok, false);
  const polluted = OT.readOtio(JSON.stringify({ ...doc, metadata: { march: { project: { id: "x", ext: { __proto__: { bad: 1 }, constructor: { prototype: { bad: 1 } } } } } } }).replace('"ext":{}', '"ext":{"__proto__":{"bad":1}}'));
  assert.ok(polluted.ok);
  assert.equal({}.bad, undefined);
});

test("remapped clips survive FCPXML and OTIO", () => {
  const p = project(25);
  const c2 = p.clips[1];
  const ramped = R.speedRamp({ ...c2, speed: 1, out: F(130, 25) }, F(110, 25), F(130, 25), 0.25);
  p.clips[1] = ramped;
  p.clips[2] = { ...p.clips[2], start: R.endOf(ramped) + 1 };
  for (const [w, rd] of [[FX.writeFcpxml, FX.readFcpxml], [OT.writeOtio, OT.readOtio]]) {
    const r = rd(w(p));
    assert.ok(r.ok, r.error);
    const d = byId(r.project, "s1", "c2");
    const a = R.remapOf(ramped), b = R.remapOf(d);
    assert.ok(b);
    assert.equal(b.keys.length, a.keys.length);
    a.keys.forEach((k, i) => { near(b.keys[i].at, k.at, 1e-8); near(b.keys[i].src, k.src, 1e-8); });
    near(R.lengthOf(d), R.lengthOf(ramped), 1e-8);
  }
});

test("XML: parses the basics and refuses hostile input", () => {
  const ok = X.parseXml(`<?xml version="1.0"?><!-- c --><a x="1 &amp; 2" y='&#x41;'><b>t&lt;x&gt;<![CDATA[<raw>]]></b><c/></a>`);
  assert.ok(ok.ok);
  assert.equal(ok.root.attrs.x, "1 & 2");
  assert.equal(ok.root.attrs.y, "A");
  assert.equal(X.textOf(ok.root), "t<x><raw>");
  assert.equal(Object.getPrototypeOf(ok.root.attrs), null);
  const laughs = `<?xml version="1.0"?><!DOCTYPE lolz [<!ENTITY lol "lol"><!ENTITY lol2 "&lol;&lol;&lol;&lol;&lol;">]><lolz>&lol2;</lolz>`;
  assert.deepEqual(X.parseXml(laughs).ok, false);
  assert.match(X.parseXml(laughs).error, /entity/);
  assert.equal(X.parseXml(`<!DOCTYPE a SYSTEM "file:///etc/passwd"><a/>`).ok, true, "an external id alone is never fetched");
  assert.equal(X.parseXml(`<!DOCTYPE a [<!ELEMENT a ANY>]><a/>`).ok, false);
  assert.equal(X.parseXml(`<a>&xxe;</a>`).ok, false);
  assert.equal(X.parseXml(`<a>fish & chips</a>`).ok, false);
  const deep = "<a>".repeat(100000) + "</a>".repeat(100000);
  const d = X.parseXml(deep);
  assert.equal(d.ok, false);
  assert.match(d.error, /too deep/);
  assert.match(X.parseXml("<a>" + "x".repeat(2000) + "</a>", { maxSize: 1000 }).error, /too large/);
  assert.match(X.parseXml("<r>" + "<b/>".repeat(2000) + "</r>", { maxNodes: 1000 }).error, /too many/);
  for (const bad of ["<a>", "<a></b>", "<a x=1/>", "<a/><b/>", "", "text", "<a x='1' x='2'/>"]) assert.equal(X.parseXml(bad).ok, false, bad);
  assert.equal(FX.readFcpxml(laughs).ok, false);
  assert.equal(FX.readFcpxml("<notfcp/>").ok, false);
  const s = X.stringifyXml(X.el("a", { v: `"<&>'` }, [X.el("b", {}, ["x & y"])]), { declaration: false });
  assert.equal(s, `<a v="&quot;&lt;&amp;&gt;&apos;">\n    <b>x &amp; y</b>\n</a>\n`);
  assert.deepEqual(X.parseXml(s).root.attrs, Object.assign(Object.create(null), { v: `"<&>'` }));
});

test("rational times and rates", () => {
  assert.equal(FX.rationalTime(F(3, 29.97), 29.97), "3003/30000s");
  assert.equal(FX.rationalTime(4, 25), "4s");
  assert.equal(FX.rationalTime(F(3, 25), 25), "3/25s");
  assert.equal(FX.rationalTime(F(1, 23.976), 23.976), "1001/24000s");
  assert.equal(FX.parseRationalTime("3003/30000s"), 0.1001);
  assert.equal(FX.parseRationalTime("1.5s"), 1.5);
  assert.equal(FX.parseRationalTime("abc"), undefined);
  assert.deepEqual(C.rateOf(29.97), { num: 30000, den: 1001 });
  assert.deepEqual(C.rateOf(25), { num: 25, den: 1 });
  assert.equal(C.fpsOf({ num: 24000, den: 1001 }), 23.976);
});

test("sidecar: chapter VTT and description list", () => {
  const seq = project(25);
  seq.markers.push({ id: "k4", time: 75.4, label: "Outro\nand thanks", kind: "chapter" }, { id: "k5", time: 3725, label: "Bonus", kind: "chapter" });
  const ch = SC.chaptersOf(seq, 3800);
  assert.equal(SC.chaptersVtt(ch), [
    "WEBVTT", "",
    "1", "00:00:00.000 --> 00:00:04.400", "Intro", "",
    "2", "00:00:04.400 --> 00:01:15.400", "Story", "",
    "3", "00:01:15.400 --> 01:02:05.000", "Outro and thanks", "",
    "4", "01:02:05.000 --> 01:03:20.000", "Bonus", "",
  ].join("\n"));
  assert.equal(SC.chapterList(ch), "0:00 Intro\n0:04 Story\n1:15 Outro and thanks\n1:02:05 Bonus");
  assert.equal(SC.chapterList(ch.slice(1)), "0:00 Intro\n0:04 Story\n1:15 Outro and thanks\n1:02:05 Bonus");
  assert.equal(SC.chapterList(ch.slice(1), "Start").split("\n")[0], "0:00 Start");
  assert.deepEqual(SC.chapterIssues(ch), ['"Intro" is shorter than 10 s']);
  assert.equal(SC.chapterList([]), "");
});

test("sidecar: sprite plan and its VTT", () => {
  const plan = SC.spritePlan({ duration: 25, every: 10, columns: 2, width: 160, height: 90 });
  assert.deepEqual(plan.tiles.map((t) => [t.time, t.x, t.y]), [[0, 0, 0], [10, 160, 0], [20, 0, 90]]);
  assert.deepEqual([plan.width, plan.height, plan.rows], [320, 180, 2]);
  assert.equal(SC.spriteVtt(plan, "thumbs.jpg"), [
    "WEBVTT", "",
    "00:00:00.000 --> 00:00:10.000", "thumbs.jpg#xywh=0,0,160,90", "",
    "00:00:10.000 --> 00:00:20.000", "thumbs.jpg#xywh=160,0,160,90", "",
    "00:00:20.000 --> 00:00:25.000", "thumbs.jpg#xywh=0,90,160,90", "",
  ].join("\n"));
});

test("sidecar: poster pick and captions", () => {
  assert.equal(SC.pickPoster(100, 25), 10);
  const t = SC.pickPoster(100, 25, (time) => ({ sharpness: time > 60 && time < 65 ? 1 : 0.2, brightness: 0.5 }));
  assert.ok(t > 60 && t < 65, String(t));
  assert.equal(SC.pickPoster(100, 25, () => undefined), 10);
  const cues = SC.toCues({ ...project(25), tracks: [{ id: "cc", kind: "text" }], clips: [
    { id: "b", track: "cc", source: { kind: "caption", text: "Second <line>\r\n\r\nhere" }, start: 2.5, in: 0, out: 1.25 },
    { id: "a", track: "cc", source: { kind: "caption", text: "Hello --> world" }, start: 1, in: 0, out: 1.5 },
    { id: "e", track: "cc", source: { kind: "caption", text: "" }, start: 9, in: 0, out: 1 },
  ] }, "cc");
  assert.equal(SC.writeSrt(cues), "1\n00:00:01,000 --> 00:00:02,500\nHello → world\n\n2\n00:00:02,500 --> 00:00:03,750\nSecond <line>\nhere\n");
  assert.equal(SC.writeVtt(cues), "WEBVTT\n\n00:00:01.000 --> 00:00:02.500\nHello --&gt; world\n\n00:00:02.500 --> 00:00:03.750\nSecond &lt;line&gt;\nhere\n");
});
