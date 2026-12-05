import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { SpeedDial, arcPoint } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });
const ACTIONS = [{ id: "photo", label: "Photo", icon: "P" }, { id: "note", label: "Note", icon: "N" }, { id: "del", label: "Delete", icon: "D", danger: true, disabled: true }];

test("SpeedDial: arcPoint spreads actions over the arc", () => {
  assert.deepEqual(arcPoint(0, 3, 100, 90, 90), { x: 0, y: -100 });
  assert.deepEqual(arcPoint(2, 3, 100, 90, 90), { x: -100, y: -0 });
  assert.deepEqual(arcPoint(0, 1, 100, 90, 0), { x: 71, y: -71 });
});

test("SpeedDial: a menu button that opens, picks, closes; Escape gives focus back", async () => {
  setReducedMotion(true);
  const picked = [];
  const acts = ACTIONS.map((a) => ({ ...a, onSelect: () => picked.push(a.id) }));
  const m = mount(() => h(SpeedDial, { actions: acts }));
  const trigger = m.el.querySelector(".m-dial-trigger"), list = m.el.querySelector(".m-dial-list");
  assert.equal(trigger.getAttribute("aria-label"), "Actions");
  assert.equal(trigger.getAttribute("aria-haspopup"), "menu");
  assert.equal(trigger.getAttribute("aria-controls"), list.id);
  assert.equal(list.getAttribute("role"), "menu");
  assert.equal(list.hidden, true);
  trigger.click(); await tick();
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  assert.equal(list.hidden, false);
  const btns = list.querySelectorAll(".m-dial-btn");
  assert.equal(btns[0].getAttribute("role"), "menuitem");
  assert.equal(btns[0].getAttribute("aria-label"), "Photo");
  assert.ok(btns[2].disabled);
  assert.ok(list.querySelectorAll(".m-dial-item")[2].classList.contains("is-danger"));
  btns[1].click(); await tick();
  assert.deepEqual(picked, ["note"]);
  assert.equal(list.hidden, true, "closes after a pick");
  trigger.dispatchEvent(key("ArrowUp")); await tick();
  assert.equal(list.hidden, false, "arrow keys open it");
  document.dispatchEvent(key("Escape")); await tick();
  assert.equal(list.hidden, true);
  assert.equal(document.activeElement, trigger);
  m.dispose();
  setReducedMotion(null);
});

test("SpeedDial: bind:open, directions, placement, labels, scrim, radial places, own motion", async () => {
  const open = signal(false), runs = [];
  const m = mount(() => [
    h(SpeedDial, { actions: ACTIONS, open, setOpen: (v) => open.set(v), direction: "radial", placement: "bottom-end", scrim: true, showLabels: false, label: "Yeni", closeOnSelect: false,
      motion: (el, i, on) => { runs.push(`${i}${on ? "+" : "-"}`); } }),
    h(SpeedDial, { actions: ACTIONS, direction: "end", showLabels: "hover", motion: false }),
  ]);
  const [a, b] = m.el.querySelectorAll(".m-dial");
  assert.ok(a.classList.contains("m-dial-radial") && a.classList.contains("m-dial-at-bottom-end") && a.classList.contains("is-bare"));
  assert.ok(b.classList.contains("m-dial-end") && b.classList.contains("is-hover-labels"));
  assert.equal(a.querySelector(".m-dial-trigger").getAttribute("aria-label"), "Yeni");
  open.set(true); await tick();
  assert.ok(a.querySelector(".m-dial-scrim").classList.contains("is-shown"));
  const items = a.querySelectorAll(".m-dial-item");
  assert.equal(items[0].style.getPropertyValue("--m-dial-y"), "-84px", "the first action straight up");
  assert.deepEqual(runs, ["0+", "1+", "2+"]);
  a.querySelector(".m-dial-scrim").click(); await tick();
  assert.equal(open(), false, "the scrim closes it");
  assert.deepEqual(runs.slice(3), ["0-", "1-", "2-"]);
  m.dispose();
});
