import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testing/dom.ts";
installDom({ url: "http://localhost/" });
const { locale } = await import("../core/i18n.ts");
locale.set("en");
const { cameraStream, screenStream, policyAllows, statusMessage, deviceTilt, mediaSupport } = await import("./core.ts");
const { recorder, replayBuffer, recordType } = await import("./record.ts");
const { cameraFilters } = await import("./filters.ts");

const fakeTrack = (settings = {}, caps = {}) => {
  const t = { stopped: false, constraints: [], stop() { this.stopped = true; }, getSettings: () => settings, getCapabilities: () => caps,
    applyConstraints(c) { this.constraints.push(c); return Promise.resolve(); }, addEventListener() {} };
  return t;
};
const fakeStream = (track) => ({ getTracks: () => [track], getVideoTracks: () => [track], getAudioTracks: () => [] });
const withMedia = (md, fn) => {
  const nav = globalThis.navigator, had = Object.getOwnPropertyDescriptor(nav, "mediaDevices");
  Object.defineProperty(nav, "mediaDevices", { value: md, configurable: true });
  return Promise.resolve(fn()).finally(() => { if (had) Object.defineProperty(nav, "mediaDevices", had); else delete nav.mediaDevices; });
};

test("capture: policy, messages and support never throw", () => {
  assert.equal(policyAllows("camera"), true);
  assert.match(statusMessage("blocked", "camera"), /Permissions-Policy/);
  assert.match(statusMessage("denied", "screen"), /screen sharing/);
  assert.equal(statusMessage("live"), "");
  assert.equal(typeof mediaSupport().camera, "boolean");
  assert.ok(cameraFilters().length >= 6 && cameraFilters()[0].id === "none");
});

test("cameraStream: unsupported, blocked, denied and live with caps", async () => {
  await withMedia(undefined, async () => { const c = cameraStream(); assert.equal(await c.start(), "unsupported"); assert.match(c.message(), /no camera/); });
  const d = globalThis.document, had = Object.getOwnPropertyDescriptor(d, "permissionsPolicy");
  Object.defineProperty(d, "permissionsPolicy", { value: { allowsFeature: (f) => f !== "camera" }, configurable: true });
  assert.equal(await cameraStream().start(), "blocked");
  if (had) Object.defineProperty(d, "permissionsPolicy", had); else delete d.permissionsPolicy;
  await withMedia({ getUserMedia: () => Promise.reject(Object.assign(new Error("no"), { name: "NotAllowedError" })) }, async () => {
    assert.equal(await cameraStream().start(), "denied");
  });
  const track = fakeTrack({ facingMode: "environment" }, { zoom: { min: 1, max: 5, step: 0.1 }, torch: true });
  let asked;
  await withMedia({ getUserMedia: (c) => { asked = c; return Promise.resolve(fakeStream(track)); }, enumerateDevices: () => Promise.resolve([]) }, async () => {
    const c = cameraStream({ facing: "environment" });
    assert.equal(await c.start(), "live");
    assert.equal(asked.video.facingMode, "environment");
    assert.equal(c.facing(), "environment");
    assert.deepEqual(c.caps().zoom, { min: 1, max: 5, step: 0.1 });
    assert.equal(await c.zoom(2), true);
    assert.equal(await c.torch(true), true);
    assert.equal(await c.focusAt(0.5, 0.5), false, "no focus capability");
    assert.deepEqual(track.constraints.map((x) => x.advanced[0]), [{ zoom: 2 }, { torch: true }]);
    c.stop();
    assert.equal(track.stopped, true);
    assert.equal(c.status(), "idle");
  });
});

test("screenStream: own tab detected from preferCurrentTab + browser surface", async () => {
  const track = fakeTrack({ displaySurface: "browser" });
  await withMedia({ getDisplayMedia: () => Promise.resolve(fakeStream(track)) }, async () => {
    const s = screenStream({ preferCurrentTab: true });
    assert.equal(await s.start(), "live");
    assert.equal(s.surface(), "browser");
    assert.equal(s.ownTab(), true);
  });
});

test("deviceTilt: reads deviceorientation as roll / pitch", async () => {
  globalThis.DeviceOrientationEvent ??= class {};
  const tilt = deviceTilt();
  assert.equal(await tilt.start(), "live");
  globalThis.dispatchEvent(Object.assign(new globalThis.Event("deviceorientation"), { alpha: 10, beta: 90, gamma: -4 }));
  assert.equal(tilt.roll(), -4);
  assert.equal(tilt.pitch(), 0);
  assert.equal(tilt.heading(), 350, "a compass heading: clockwise from north");
  globalThis.dispatchEvent(Object.assign(new globalThis.Event("deviceorientation"), { alpha: 10, beta: 90, gamma: 0, webkitCompassHeading: 42 }));
  assert.equal(tilt.heading(), 42, "iOS gives its own");
  tilt.stop();
});

test("recorder and replay buffer: unsupported without MediaRecorder; chunks into a Blob", async () => {
  const stream = fakeStream(fakeTrack());
  assert.equal(recorder(stream).supported, false);
  class MR {
    static isTypeSupported(t) { return t === "video/webm"; }
    constructor(s, o) { this.opts = o; this.state = "inactive"; }
    start() { this.state = "recording"; }
    pause() { this.state = "paused"; } resume() { this.state = "recording"; }
    stop() { this.state = "inactive"; this.ondataavailable({ data: new Blob(["abc"]) }); this.onstop(); }
  }
  globalThis.MediaRecorder = MR;
  try {
    assert.equal(recordType(stream), "video/webm");
    assert.equal(recordType(false), "video/webm");
    const r = recorder(stream);
    r.start(); assert.equal(r.state(), "recording");
    r.pause(); assert.equal(r.state(), "paused");
    r.resume();
    const blob = await r.stop();
    assert.equal(blob.size, 3);
    assert.equal(r.state(), "inactive");
    const rb = replayBuffer(stream, { seconds: 30 });
    assert.equal(rb.supported, true);
    rb.start();
    await new Promise((res) => setTimeout(res, 300));
    const clip = await rb.save();
    assert.ok(clip && clip.blob.size === 3 && clip.offset === 0);
    rb.stop();
    assert.equal(rb.active(), false);
  } finally { delete globalThis.MediaRecorder; }
});

test("compositor: scenes, go() with cut and fade, update, preview without a 2D context", async () => {
  const { compositor } = await import("./compose.ts");
  const mix = compositor({ width: 320, height: 180 });
  mix.setScenes([{ id: "a", layers: [{ id: "t", text: "Hi" }] }, { id: "b", layers: [{ id: "c", x: 0.5, shape: "circle" }] }]);
  assert.equal(mix.scene(), "a");
  await mix.go("b", { transition: "cut" });
  assert.equal(mix.scene(), "b");
  const p = mix.go("a", { transition: "fade", duration: 30 });
  assert.equal(mix.scene(), "a");
  mix.update("b", "c", { x: 0.1 });
  assert.equal(mix.scenes()[1].layers[0].x, 0.1);
  mix.stop();
  await p;
  assert.equal(mix.switching(), false, "stop() ends a running transition");
});
