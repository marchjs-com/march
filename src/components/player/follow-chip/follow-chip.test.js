import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are Turkish: pin the language (a machine in another language would show English)
const { locale: testLocale } = await import("../../../core/i18n.ts");
testLocale.set("tr");
const { h, render, signal } = await import("../../../index.ts");
const { FollowChip, scrollFollower } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("FollowChip: shows while show is true, says Back to now in Turkish, presses call onClick", () => {
  const show = signal(false), dir = signal("down");
  let n = 0;
  const m = mount(() => h(FollowChip, { show, direction: dir, onClick: () => n++, motion: false }));
  const root = m.el.querySelector(".m-follow-chip");
  assert.ok(root.classList.contains("is-bottom"));
  assert.equal(root.querySelector(".m-chip2"), null);
  show.set(true);
  const chip = root.querySelector(".m-chip2 button");
  assert.ok(chip.textContent.includes("Şimdiye dön"));
  chip.click();
  assert.equal(n, 1);
  m.dispose();
});

test("FollowChip: own label, no icon, placement", () => {
  const m = mount(() => h(FollowChip, { show: true, label: "Canlıya dön", icon: false, placement: "top", motion: false }));
  const root = m.el.querySelector(".m-follow-chip");
  assert.ok(root.classList.contains("is-top"));
  assert.ok(root.textContent.includes("Canlıya dön"));
  assert.equal(root.querySelector("svg"), null);
  m.dispose();
});

test("scrollFollower: the reader's wheel pauses following; back() follows again", () => {
  let f;
  const m = mount(() => { const vp = h("div", { class: "vp" }); f = scrollFollower(vp, { quiet: () => true }); return vp; });
  const vp = m.el.querySelector(".vp");
  assert.equal(f.following(), true);
  vp.dispatchEvent(new Event("wheel"));
  assert.equal(f.following(), false);
  f.back();
  assert.equal(f.following(), true);
  f.pause();
  assert.equal(f.following(), false);
  m.dispose();
});
