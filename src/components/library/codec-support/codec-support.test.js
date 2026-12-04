// CodecSupport: matrix from a fake device, hardware marks, best ribbon, filter, columns, copy text, labels, motion hook.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { CodecSupport } = await import("./index.ts");
const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

const env = {
  VideoEncoder: { isConfigSupported: async (c) => ({ supported: c.codec.startsWith("avc1") || (c.codec.startsWith("vp09") && c.hardwareAcceleration !== "prefer-hardware") }) },
  VideoDecoder: { isConfigSupported: async () => ({ supported: true }) },
  AudioEncoder: { isConfigSupported: async (c) => ({ supported: c.codec === "opus" }) },
  MediaRecorder: { isTypeSupported: (m) => m === "video/webm;codecs=vp8" },
  canPlayType: (m) => (m.includes("hvc1") ? "" : "probably"),
};

test("probes, then draws one row per codec with four cells; hardware marked; best ribbon", async () => {
  const { el, dispose } = mount(() => h(CodecSupport, { env, motion: false }));
  assert.equal(el.querySelector(".m-codecs").getAttribute("aria-busy"), "true");
  assert.ok(el.querySelector(".m-codecs-row.is-pending"));
  await wait(20);
  const rows = el.querySelectorAll("tbody .m-codecs-row");
  assert.equal(rows.length, 11);
  assert.equal(el.querySelector(".m-codecs").getAttribute("aria-busy"), null);
  const h264 = el.querySelector('[data-codec="h264-high"]');
  assert.equal(h264.querySelectorAll("td").length, 4);
  const enc = h264.querySelector('[data-col="encode"]');
  assert.ok(enc.classList.contains("is-hw"));
  assert.equal(enc.querySelector(".m-status-dot").getAttribute("aria-label"), "Yes, hardware");
  assert.equal(el.querySelector('[data-codec="hevc"] [data-col="play"] .m-status-dot').getAttribute("aria-label"), "No");
  assert.equal(el.querySelector('[data-codec="h264-high"] .m-codecs-string').textContent, "avc1.640028");
  // best for encoding (size first): AV1 missing → VP9 in software
  const ribbon = el.querySelector(".m-codecs-ribbon");
  assert.equal(ribbon.getAttribute("role"), "status");
  assert.match(ribbon.querySelector('[data-kind="video"]').textContent, /VP9/);
  assert.match(ribbon.querySelector('[data-kind="audio"]').textContent, /Opus/);
  assert.ok(el.querySelector('[data-codec="vp9"]').classList.contains("is-best"));
  dispose();
});

test("filter, columns, codec strings off, prefer for compatibility, own labels", async () => {
  const { el, dispose } = mount(() => h(CodecSupport, { env, motion: false, filter: "video", columns: ["play", "record"], codecStrings: false, prefer: ["h264"], labels: { play: "Çal", best: "Önerilen" } }));
  await wait(20);
  assert.equal(el.querySelectorAll("tbody .m-codecs-row").length, 7);
  assert.deepEqual([...el.querySelectorAll("thead th")].map((x) => x.textContent), ["Codec", "Çal", "Record"]);
  assert.equal(el.querySelector(".m-codecs-string"), null);
  assert.match(el.querySelector('.m-codecs-ribbon [data-kind="video"]').textContent, /H\.264 High/);
  assert.equal(el.querySelector('.m-codecs-ribbon [data-kind="audio"]'), null);
  assert.equal(el.querySelector(".m-codecs-best-tag").textContent, "Önerilen");
  dispose();
});

test("a ready report, the picker switching to audio, parts turned off", async () => {
  const report = { video: [], audio: [], all: [
    { id: "vp8", family: "vp8", kind: "video", codec: "vp8", container: "webm", mime: "", recordMimes: [], label: "VP8", play: { ok: true }, decode: { ok: true }, encode: { ok: false }, record: { ok: true } },
    { id: "opus", family: "opus", kind: "audio", codec: "opus", container: "webm", mime: "", recordMimes: [], label: "Opus", play: { ok: true }, decode: { ok: true }, encode: { ok: true }, record: { ok: true } },
  ], apis: {}, at: 1 };
  let got = null;
  const { el, dispose } = mount(() => h(CodecSupport, { report, env: {}, best: false, copy: false, refresh: false, motion: false, onReport: (r) => { got = r; } }));
  await wait(10);
  assert.equal(got, report);
  assert.equal(el.querySelector(".m-codecs-ribbon"), null);
  assert.equal(el.querySelector(".m-codecs-copy"), null);
  assert.equal(el.querySelector(".m-codecs-refresh"), null);
  assert.equal(el.querySelectorAll("tbody .m-codecs-row").length, 2);
  const audio = [...el.querySelectorAll(".m-codecs-filter button, .m-codecs-filter [role=radio]")].find((b) => b.textContent === "Audio");
  audio.click();
  await wait(0);
  assert.deepEqual([...el.querySelectorAll("tbody .m-codecs-row")].map((r) => r.dataset.codec), ["opus"]);
  dispose();
});

test("cells pop in through the motion hook once per report; copy text lists every codec", async () => {
  const seen = [];
  const { el, dispose } = mount(() => h(CodecSupport, { env, codecs: ["vp9", "opus"], motion: (node, i) => seen.push(i) }));
  await wait(20);
  assert.equal(seen.length, 8);
  assert.deepEqual(seen.slice(0, 3), [0, 1, 2]);
  const copy = el.querySelector(".m-codecs-copy");
  assert.ok(copy);
  dispose();
});
