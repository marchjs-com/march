import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { DeviceStatus, signalBars } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("signalBars: offline 0, 2G 1, 3G 2, 4G 3, Wi-Fi and wired 4", () => {
  assert.equal(signalBars({ type: "wifi" }, false), 0);
  assert.equal(signalBars({ effectiveType: "slow-2g" }), 1);
  assert.equal(signalBars({ type: "cellular", effectiveType: "3g" }), 2);
  assert.equal(signalBars({ effectiveType: "4g" }), 3);
  assert.equal(signalBars({ type: "ethernet" }), 4);
});

test("DeviceStatus: own values draw the bars, the name, data saver and the battery; one spoken line", async () => {
  const net = signal({ type: "cellular", effectiveType: "3g", saveData: true }), online = signal(true);
  const m = mount(() => h(DeviceStatus, { battery: { level: 0.82, charging: true }, get network() { return net(); }, get online() { return online(); } }));
  await tick();
  assert.equal(m.el.querySelectorAll(".m-dstat-bar.is-on").length, 2);
  assert.equal(m.el.querySelector(".m-dstat-name").textContent, "3G");
  assert.ok(m.el.querySelector(".m-dstat-save"));
  assert.ok(m.el.querySelector(".m-battery"), "BatteryGauge draws the battery");
  assert.equal(m.el.querySelector("[role=status]").textContent, "3G, Battery 82%, Charging");
  online.set(false);
  await tick();
  assert.equal(m.el.querySelectorAll(".m-dstat-bar.is-on").length, 0);
  assert.ok(m.el.querySelector(".m-dstat-bars").classList.contains("is-off"));
  assert.equal(m.el.querySelector(".m-dstat-name").textContent, "Offline");
  m.dispose();
});

test("DeviceStatus: an unknown battery says so; detail lists speed and latency; show only the network", async () => {
  const m = mount(() => h(DeviceStatus, { battery: null, variant: "detail", network: { type: "wifi", downlink: 24, rtt: 50 }, online: true }));
  await tick();
  const text = m.el.querySelector(".m-dstat-list").textContent;
  assert.ok(text.includes("Wi-Fi") && text.includes("≈ 24 Mbit/s") && text.includes("50 ms") && text.includes("Unknown"));
  assert.ok(m.el.querySelector(".m-dstat-bat.is-unknown"));
  m.dispose();
  const n = mount(() => h(DeviceStatus, { show: ["network"], network: { type: "ethernet" }, online: true }));
  await tick();
  assert.equal(n.el.querySelector(".m-dstat-bat"), null);
  assert.equal(n.el.querySelector(".m-dstat-name").textContent, "Wired");
  n.dispose();
});
