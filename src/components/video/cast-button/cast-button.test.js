import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { CastButton } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));

// a stubbed Remote Playback object: listeners, an availability callback the test can call, prompt / cancel counts
const fakeRemote = (opts = {}) => {
  const l = new Map();
  const r = {
    state: "disconnected", prompts: 0, cancels: 0, cb: null,
    addEventListener: (t, f) => l.set(t, [...(l.get(t) ?? []), f]),
    removeEventListener: (t, f) => l.set(t, (l.get(t) ?? []).filter((x) => x !== f)),
    fire: (t) => { for (const f of l.get(t) ?? []) f({ type: t }); },
    watchAvailability: (cb) => { r.cb = cb; return opts.reject ? Promise.reject(Object.assign(new Error("no"), { name: opts.reject })) : Promise.resolve(7); },
    cancelWatchAvailability: () => { r.cancels++; return Promise.resolve(); },
    prompt: () => { r.prompts++; return Promise.resolve(); },
  };
  return r;
};
const videoWith = (remote) => { const v = document.createElement("video"); if (remote) v.remote = remote; return v; };

test("CastButton: unsupported (no remote, no AirPlay) renders nothing", () => {
  const m = mount(() => h("div", null, h(CastButton, { video: videoWith(null), hideWhenUnavailable: false }), h(CastButton, { player: { element: () => null } })));
  assert.equal(m.el.querySelector("button"), null);
  m.dispose();
});

test("CastButton: Remote Playback: hidden until a screen is found, prompt on press, pressed while connected", async () => {
  const r = fakeRemote(), states = [];
  const v = videoWith(r);
  const m = mount(() => h(CastButton, { player: { element: () => v }, onState: (s) => states.push(s) }));
  assert.equal(m.el.querySelector("button"), null, "no screen yet");
  r.cb(true);
  const b = m.el.querySelector("button.m-cast");
  assert.ok(b);
  assert.equal(b.getAttribute("aria-label"), "Cast");
  assert.equal(b.getAttribute("aria-pressed"), "false");
  b.click();
  assert.equal(r.prompts, 1);
  r.fire("connecting");
  assert.ok(m.el.querySelector("button").classList.contains("m-cast-connecting"));
  r.fire("connect");
  assert.equal(m.el.querySelector("button").getAttribute("aria-pressed"), "true");
  r.fire("disconnect");
  assert.deepEqual(states, ["connecting", "connected", "disconnected"]);
  r.cb(false);
  assert.equal(m.el.querySelector("button"), null, "hidden again");
  await tick();
  m.dispose();
  assert.equal(r.cancels, 1, "watching stops with the owner");
});

test("CastButton: hideWhenUnavailable false shows a disabled button; own label and icon; NotSupportedError counts as available", async () => {
  const v = signal(videoWith(fakeRemote()));
  const m = mount(() => h(CastButton, { video: v, hideWhenUnavailable: false, label: "Send to TV", icon: h("i", { class: "own-icon" }), class: "mine" }));
  const b = m.el.querySelector("button");
  assert.ok(b.disabled && b.classList.contains("mine"));
  assert.equal(b.getAttribute("aria-label"), "Send to TV");
  assert.ok(b.querySelector(".own-icon"));
  v.set(videoWith(fakeRemote({ reject: "NotSupportedError" })));
  await tick(); await tick();
  assert.equal(m.el.querySelector("button").disabled, false);
  m.dispose();
});
