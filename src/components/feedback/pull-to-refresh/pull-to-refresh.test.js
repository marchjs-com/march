import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { mProps } = await import("../../../props/index.ts");
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { PullToRefresh } = await import("./index.ts");
await import("./pull.ts"); // the moving part, loaded when an area mounts: in the module cache, it is wired a tick later
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const ev = (type, x, y, t = 0) => { const e = new globalThis.Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { clientX: x, clientY: y, button: 0, pointerId: 1, timeStamp: t }); return e; };

test("PullToRefresh: pull past the threshold runs the async refresh, spins, then settles", async () => {
  const phases = [];
  let resolve, calls = 0;
  const m = mount(() => h(PullToRefresh, { threshold: 40, onPhase: (p) => phases.push(p), onRefresh: () => { calls++; return new Promise((r) => { resolve = r; }); } }, h("p", null, "feed")));
  const root = m.el.querySelector(".m-ptr");
  await tick();
  const item = root.querySelector("p");
  item.dispatchEvent(ev("pointerdown", 10, 0));
  item.dispatchEvent(ev("pointermove", 10, 30));
  assert.ok(root.classList.contains("is-pulling"));
  item.dispatchEvent(ev("pointermove", 10, 140));
  assert.equal(phases.at(-1), "ready");
  assert.equal(root.querySelector("[role=status]").textContent, "Release to refresh");
  item.dispatchEvent(ev("pointerup", 10, 140));
  assert.equal(calls, 1);
  assert.equal(root.getAttribute("aria-busy"), "true");
  assert.equal(root.querySelector("[role=status]").textContent, "Refreshing…");
  resolve();
  await tick(); await tick();
  assert.equal(phases.at(-1), "idle");
  assert.equal(root.getAttribute("aria-busy"), null);
  m.dispose();
});

test("PullToRefresh: a short pull springs back without refreshing; the click after a pull is swallowed", async () => {
  let calls = 0, clicks = 0;
  const m = mount(() => h(PullToRefresh, { threshold: 80, onRefresh: () => { calls++; } }, h("button", { onClick: () => clicks++ }, "row")));
  const root = m.el.querySelector(".m-ptr");
  await tick();
  const row = root.querySelector(".m-ptr-content button");
  row.dispatchEvent(ev("pointerdown", 10, 0));
  row.dispatchEvent(ev("pointermove", 10, 40));
  row.dispatchEvent(ev("pointerup", 10, 40));
  row.click();
  assert.equal(calls, 0);
  assert.equal(clicks, 0);
  row.click();
  assert.equal(clicks, 1);
  m.dispose();
});

test("PullToRefresh: keyboard button refreshes; disabled ignores pulls", async () => {
  let calls = 0;
  const m = mount(() => [h(PullToRefresh, { onRefresh: () => { calls++; } }, "a"), h(PullToRefresh, { disabled: true, onRefresh: () => { calls++; } }, "b")]);
  const [a, b] = m.el.querySelectorAll(".m-ptr");
  await tick();
  const kbd = a.querySelector(".m-ptr-kbd");
  assert.equal(kbd.textContent, "Refresh");
  kbd.click();
  await tick();
  assert.equal(calls, 1);
  await tick(); await tick();
  b.dispatchEvent(ev("pointerdown", 0, 0));
  b.dispatchEvent(ev("pointermove", 0, 300));
  b.dispatchEvent(ev("pointerup", 0, 300));
  assert.equal(calls, 1);
  assert.ok(b.querySelector(".m-ptr-kbd").disabled);
  m.dispose();
});

test("PullToRefresh: variants draw their own indicator; the arrow flips at the threshold; a haptic when ready", async () => {
  const { setHapticDriver } = await import("../../../behaviors/haptic/index.ts");
  const buzz = [];
  setHapticDriver((k) => buzz.push(k));
  const m = mount(() => ["spinner", "arrow", "dots", "blob", "ring", "nope"].map((variant) => h(PullToRefresh, { variant, threshold: 40, settle: false, onRefresh: () => {} }, h("p", null, variant))));
  await tick();
  const [spinner, arrow, dots, blob, ring, unknown] = m.el.querySelectorAll(".m-ptr");
  assert.ok(spinner.querySelector(".m-ptr-ind .m-ptr-spin"));
  assert.ok(unknown.querySelector(".m-ptr-ind .m-ptr-spin") && unknown.querySelector(".m-ptr-ind").className === "m-ptr-ind", "an unknown variant is the spinner");
  assert.ok(arrow.querySelector(".m-ptr-ind.is-arrow .m-ptr-arrow-glyph svg"));
  assert.equal(dots.querySelectorAll(".m-ptr-ind.is-dots .m-ptr-dot").length, 3);
  assert.ok(blob.querySelector(".m-ptr-ind.is-blob"));
  assert.ok(ring.querySelector(".m-ptr-ind.is-ring svg .m-ptr-ring-arc"));
  const p = arrow.querySelector("p"), glyph = arrow.querySelector(".m-ptr-arrow-glyph");
  p.dispatchEvent(ev("pointerdown", 10, 0));
  p.dispatchEvent(ev("pointermove", 10, 30));
  assert.equal(glyph.style.getPropertyValue("transform") || "", "");
  p.dispatchEvent(ev("pointermove", 10, 140));
  assert.equal(glyph.style.getPropertyValue("transform"), "rotate(180deg)", "points up past the threshold");
  assert.deepEqual(buzz, ["light"]);
  p.dispatchEvent(ev("pointermove", 10, 40));
  assert.equal(glyph.style.getPropertyValue("transform"), "rotate(0deg)");
  p.dispatchEvent(ev("pointerup", 10, 40));
  // ring and dots follow the pull
  const q = ring.querySelector("p"), arc = ring.querySelector(".m-ptr-ring-arc");
  q.dispatchEvent(ev("pointerdown", 10, 0)); q.dispatchEvent(ev("pointermove", 10, 10)); q.dispatchEvent(ev("pointermove", 10, 40));
  assert.equal(Number(arc.style.getPropertyValue("stroke-dashoffset")) < 1, true);
  q.dispatchEvent(ev("pointerup", 10, 40));
  const r = dots.querySelector("p"), d0 = dots.querySelector(".m-ptr-dot");
  r.dispatchEvent(ev("pointerdown", 10, 0)); r.dispatchEvent(ev("pointermove", 10, 10)); r.dispatchEvent(ev("pointermove", 10, 60));
  assert.equal(d0.style.getPropertyValue("opacity"), "1");
  r.dispatchEvent(ev("pointerup", 10, 60));
  const b = blob.querySelector("p"), bi = blob.querySelector(".m-ptr-ind");
  b.dispatchEvent(ev("pointerdown", 10, 0)); b.dispatchEvent(ev("pointermove", 10, 10)); b.dispatchEvent(ev("pointermove", 10, 200));
  assert.match(bi.style.getPropertyValue("transform"), /scale\([\d.]+, [\d.]+\)/, "the blob stretches");
  b.dispatchEvent(ev("pointerup", 10, 200));
  await tick(); await tick();
  setHapticDriver(null);
  m.dispose();
});

test("PullToRefresh: own labels, icon and colour; an own indicator; no indicator, no button, no settle", async () => {
  const seen = [];
  const m = mount(() => [
    mProps(h(PullToRefresh, { threshold: 40, onRefresh: () => {}, labels: { release: "Let go", refresh: "Reload" }, icon: h("i", { class: "mine" }) }, h("p", null, "a")), { color: "brand-orange" }),
    h(PullToRefresh, { onRefresh: () => {}, indicator: (p) => { seen.push(p); return h("b", { class: "own" }, p); } }, "b"),
    h(PullToRefresh, { threshold: 40, onRefresh: () => {}, indicator: false, refreshButton: false, settle: false }, h("p", null, "c")),
  ]);
  const [a, b, c] = m.el.querySelectorAll(".m-ptr");
  await tick();
  assert.equal(a.querySelector(".m-ptr-kbd").textContent, "Reload");
  assert.ok(a.querySelector(".m-ptr-spin .mine"));
  assert.equal(a.querySelector(".m-ptr-spin svg"), null);
  assert.equal(a.querySelector(".m-ptr-ind").closest("[data-m-color]")?.getAttribute("data-m-color"), "brand-orange", "the indicator is in the colour scope (m:color on the root)");
  const p = a.querySelector("p");
  p.dispatchEvent(ev("pointerdown", 10, 0));
  p.dispatchEvent(ev("pointermove", 10, 140));
  assert.equal(a.querySelector("[role=status]").textContent, "Let go");
  p.dispatchEvent(ev("pointerup", 10, 140));
  await tick(); await tick();
  assert.ok(b.querySelector(".m-ptr-ind.is-own .own"));
  assert.equal(b.querySelector(".m-ptr-spin"), null);
  b.querySelector(".m-ptr-kbd").click();
  await null; await null; // the run starts once the loaded part answers (a microtask)
  assert.equal(b.querySelector(".own").textContent, "refreshing");
  await tick(); await tick();
  assert.deepEqual(seen, ["idle", "refreshing", "idle"]);
  assert.equal(c.querySelector(".m-ptr-ind"), null);
  assert.equal(c.querySelector(".m-ptr-kbd"), null);
  const q = c.querySelector("p");
  q.dispatchEvent(ev("pointerdown", 10, 0));
  q.dispatchEvent(ev("pointermove", 10, 140));
  q.dispatchEvent(ev("pointerup", 10, 140));
  await tick(); await tick();
  assert.equal(c.getAttribute("aria-busy"), null, "refreshed and settled without an indicator");
  m.dispose();
});
