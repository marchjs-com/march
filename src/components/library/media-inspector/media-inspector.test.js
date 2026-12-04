// MediaInspector + mediaStats: the numbers of a (fake) video, the tiles, the ranges bar, the overlay key, the
// Debugger section.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";

const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal, t } = await import("../../../index.ts");
const { MediaInspector, mediaPanel, mediaStats, describeType, formatBitrate } = await import("./index.ts");
const { Debugger } = await import("../../composite/debugger/index.ts");
const { hotkeys } = await import("../../../managers/hotkey/index.ts");
const tick = () => new Promise((r) => setTimeout(r, 0));

// a <video> with the numbers a playing one reports
function fakeVideo(o = {}) {
  const v = document.createElement("video");
  const st = { videoWidth: 1280, videoHeight: 720, clientWidth: 640, clientHeight: 360, duration: 30, currentTime: 4, paused: false, playbackRate: 1.5,
    networkState: 2, readyState: 4, volume: 0.5, muted: false, currentSrc: "blob:http://localhost/clip", srcObject: null, ranges: [[0, 12]], total: 120, dropped: 3, ...o };
  for (const k of Object.keys(st)) if (k !== "ranges" && k !== "total" && k !== "dropped") Object.defineProperty(v, k, { get: () => st[k], configurable: true });
  Object.defineProperty(v, "buffered", { get: () => ({ length: st.ranges.length, start: (i) => st.ranges[i][0], end: (i) => st.ranges[i][1] }) });
  v.getVideoPlaybackQuality = () => ({ totalVideoFrames: st.total, droppedVideoFrames: st.dropped });
  return { v, st };
}
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("describeType: container and codec names from a MIME type or a file name", () => {
  assert.deepEqual(describeType('video/webm; codecs="vp9, opus"'), { container: "WebM", codec: "VP9 · Opus" });
  assert.deepEqual(describeType('video/mp4; codecs="avc1.640028, mp4a.40.2"'), { container: "MP4", codec: "H.264 · AAC-LC" });
  assert.deepEqual(describeType("video/mp4;codecs=av01.0.05M.08"), { container: "MP4", codec: "AV1" });
  assert.deepEqual(describeType("https://x.test/a/clip.m3u8?t=1"), { container: "HLS", codec: "" });
  assert.match(formatBitrate(2_400_000), /^2[.,]40 Mb\/s$/);
  assert.equal(formatBitrate(640_000), "640 kb/s");
});

test("mediaStats: resolution, codec, bitrate from the size, buffer ahead, dropped per sample, stalls; history rings; dispose", async () => {
  const { v, st } = fakeVideo();
  const s = mediaStats(v, { type: "video/webm;codecs=vp8,opus", bytes: 3_000_000, history: 5 });
  assert.equal(s.element(), v);
  assert.equal(s.resolution(), "1280×720");
  assert.equal(s.rendered(), "640×360");
  assert.equal(s.codec(), "VP8 · Opus");
  assert.equal(s.container(), "WebM");
  assert.equal(s.bitrate(), 800_000, "3 MB over 30 s");
  assert.equal(s.bitrateSource(), "size");
  assert.equal(s.bufferAhead(), 8);
  assert.deepEqual(s.buffered(), [[0, 12]]);
  assert.equal(s.networkState(), "loading");
  assert.equal(s.readyState(), "enough-data");
  assert.equal(s.audioLatency(), null, "not routed through Web Audio");
  st.dropped = 7; st.total = 150;
  v.dispatchEvent(new Event("waiting"));
  s.sample();
  assert.equal(s.stalls(), 1);
  assert.equal(s.droppedFrames(), 7);
  assert.deepEqual(s.history.dropped().slice(-2), [0, 4], "dropped during the last interval");
  assert.equal(s.history.buffer().length, 5);
  const snap = s.snapshot();
  assert.equal(JSON.parse(JSON.stringify(snap)).width, 1280);
  s.dispose();
});

test("mediaStats: a player's element is followed; the audio latency of its AudioContext", async () => {
  const a = fakeVideo().v, b = fakeVideo({ videoWidth: 640, videoHeight: 480 }).v;
  const el = signal(null);
  const player = { element: () => el() };
  const s = mediaStats(player, { audioContext: { baseLatency: 0.01, outputLatency: 0.02 } });
  assert.equal(s.element(), null);
  el.set(a); await tick();
  assert.equal(s.element(), a);
  assert.ok(Math.abs(s.audioLatency() - 0.03) < 1e-9);
  el.set(b); await tick();
  assert.equal(s.resolution(), "640×480", "moved to the new element");
  s.dispose();
});

test("MediaInspector: header chip, tiles in the given order with your labels, ranges bar, copy; graphs can be turned off", async () => {
  const { v } = fakeVideo();
  const { el, dispose } = mount(() => h(MediaInspector, { media: v, sampler: { type: "video/mp4;codecs=avc1,mp4a.40.2", bytes: 1_500_000 },
    fields: ["fps", "resolution", "bitrate", "volume"], labels: { resolution: "Boyut" }, motion: false }));
  await tick();
  assert.match(el.querySelector(".m-minsp-codec").textContent, /H\.264 · AAC-LC · MP4/);
  assert.equal(el.querySelector(".m-minsp-res").textContent, "1280×720");
  assert.deepEqual([...el.querySelectorAll(".m-minsp-tile")].map((t) => t.getAttribute("data-field")), ["fps", "resolution", "bitrate", "volume"]);
  assert.match(el.querySelector(".is-resolution").textContent, /Boyut/);
  assert.match(el.querySelector(".is-volume").textContent, /50%/);
  assert.match(el.querySelector(".is-bitrate").textContent, /estimate|tahmin/, "the bitrate says it is an estimate");
  assert.equal(el.querySelectorAll(".m-minsp-range").length, 1);
  assert.match(el.querySelector(".m-minsp-ranges").getAttribute("aria-label"), /0:00–0:12/);
  assert.ok(el.querySelector(".m-minsp-copy"));
  assert.equal(el.querySelectorAll(".m-minsp-graph").length, 4, "four graphs by default");
  dispose();
  const b = mount(() => h(MediaInspector, { media: v, graphs: false, ranges: false, copy: false, header: false }));
  assert.equal(b.el.querySelector(".m-minsp-graph"), null);
  assert.equal(b.el.querySelector(".m-minsp-ranges"), null);
  assert.equal(b.el.querySelector(".m-minsp-head-row"), null);
  b.dispose();
});

test("MediaInspector overlay: Shift+I hides and shows it, the close button hides it; onOpenChange", async () => {
  const { v } = fakeVideo();
  const seen = [];
  const { el, dispose } = mount(() => h(MediaInspector, { media: v, variant: "overlay", onOpenChange: (o) => seen.push(o) }));
  const root = el.querySelector(".m-minsp");
  assert.ok(root.classList.contains("is-overlay"));
  assert.ok(!root.hidden);
  hotkeys.trigger("shift+i");
  assert.ok(root.hasAttribute("hidden"));
  hotkeys.trigger("shift+i");
  assert.ok(!root.hasAttribute("hidden"));
  root.querySelector(".m-minsp-close").click();
  assert.ok(root.hasAttribute("hidden"));
  assert.deepEqual(seen, [false, true, false]);
  dispose();
});

test("mediaPanel: a Media section of the Debugger", async () => {
  const { v } = fakeVideo();
  const { el, dispose } = mount(() => h(Debugger, { panels: [mediaPanel(v, { graphs: false })], sections: ["media", "output"] }));
  const sec = el.querySelector(".m-dbg-sec.is-media");
  assert.ok(sec);
  assert.equal(sec.querySelector(".m-dbg-title").textContent, t("Media"));
  assert.ok(sec.querySelector(".m-minsp.m-minsp-in-debugger .m-minsp-tile"));
  assert.equal(el.querySelector(".m-dbg-sec.is-watch"), null);
  dispose();
});
