import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { ProfilePicker } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));
const profiles = [
  { id: "a", name: "Ada", color: "brand-orange" },
  { id: "k", name: "Kiddo", kids: true },
  { id: "l", name: "Lin", locked: true, maxRating: "16+" },
];
const typeCode = (code) => {
  const boxes = document.querySelectorAll(".m-profile-pin .m-otp-box");
  [...code].forEach((c, i) => { boxes[i].value = c; boxes[i].dispatchEvent(new Event("input", { bubbles: true })); });
};

test("ProfilePicker: heading, tiles, kids ring + tag, lock mark; a press picks", async () => {
  const picked = [];
  const m = mount(() => h(ProfilePicker, { profiles, motion: false, onPick: (p) => picked.push(p.id) }));
  assert.equal(m.el.querySelector(".m-profiles-title").textContent, "Who's watching?");
  const tiles = m.el.querySelectorAll(".m-profile-tile");
  assert.equal(tiles.length, 3);
  assert.ok(tiles[1].querySelector(".m-profile-ring"));
  assert.equal(tiles[1].querySelector(".m-profile-kids").textContent.trim(), "Kids");
  assert.ok(tiles[2].querySelector(".m-profile-lock"));
  assert.equal(tiles[2].getAttribute("aria-label"), "Lin, PIN locked");
  tiles[0].click();
  assert.deepEqual(picked, ["a"]);
  m.dispose();
});

test("ProfilePicker: arrows move across the avatars, one tab stop", () => {
  const m = mount(() => h(ProfilePicker, { profiles, motion: false }));
  const tiles = [...m.el.querySelectorAll(".m-profile-tile")];
  assert.deepEqual(tiles.map((t) => t.getAttribute("tabindex")), ["0", "-1", "-1"]);
  tiles[0].focus();
  tiles[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  assert.equal(document.activeElement, tiles[1]);
  assert.deepEqual(tiles.map((t) => t.getAttribute("tabindex")), ["-1", "0", "-1"]);
  tiles[1].dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
  assert.equal(document.activeElement, tiles[2]);
  m.dispose();
});

test("ProfilePicker: a locked profile asks for its PIN; wrong is announced, right picks", async () => {
  const picked = [], tried = [];
  const m = mount(() => h(ProfilePicker, { profiles, motion: false, onPick: (p) => picked.push(p.id),
    verifyPin: async (p, code) => { tried.push(code); return code === "1234"; } }));
  m.el.querySelectorAll(".m-profile-tile")[2].click();
  assert.ok(document.querySelector(".m-profile-pin"), "the PIN dialog is open");
  assert.equal(document.querySelectorAll(".m-profile-pin .m-otp-box").length, 4);
  typeCode("9999");
  await tick(); await tick();
  assert.equal(document.querySelector(".m-profile-pin-error").textContent, "Wrong PIN. Try again.");
  assert.deepEqual(picked, []);
  typeCode("1234");
  await tick(); await tick();
  assert.deepEqual(tried, ["9999", "1234"]);
  assert.deepEqual(picked, ["l"]);
  assert.equal(document.querySelector(".m-profile-pin"), null, "closed");
  m.dispose();
});

test("ProfilePicker: manage mode (bound) edits; own labels; parts off; add tile", () => {
  const manage = signal(false), edits = [], picks = [];
  let added = 0;
  const m = mount(() => h(ProfilePicker, { profiles, manage, setManage: (v) => manage.set(v), motion: false, kidsTag: false, kidsRing: false, lockMark: false,
    heading: "Kim izliyor?", class: "mine", size: "xl", onEdit: (p) => edits.push(p.id), onPick: (p) => picks.push(p.id), onAdd: () => added++,
    labels: { manage: "Profilleri yönet", done: "Bitti", add: "Ekle" } }));
  const root = m.el.querySelector(".m-profiles");
  assert.ok(root.classList.contains("mine") && root.classList.contains("m-profiles-xl"));
  assert.equal(m.el.querySelector(".m-profiles-title").textContent, "Kim izliyor?");
  assert.equal(m.el.querySelector(".m-profile-ring"), null);
  assert.equal(m.el.querySelector(".m-profile-kids"), null);
  assert.equal(m.el.querySelector(".m-profile-lock"), null);
  const btn = m.el.querySelector(".m-profiles-manage");
  assert.equal(btn.textContent.trim(), "Profilleri yönet");
  btn.click();
  assert.equal(manage(), true);
  assert.equal(btn.textContent.trim(), "Bitti");
  assert.equal(m.el.querySelectorAll(".m-profile-edit").length, 3);
  m.el.querySelectorAll(".m-profile-tile")[2].click();
  assert.deepEqual(edits, ["l"]);
  assert.deepEqual(picks, []);
  assert.equal(m.el.querySelector(".m-profile-max").textContent, "Up to 16+");
  const add = m.el.querySelector(".m-profile-add");
  assert.equal(add.textContent.trim(), "Ekle");
  add.click();
  assert.equal(added, 1);
  m.dispose();
  const m2 = mount(() => h(ProfilePicker, { profiles, heading: false, manageButton: false }));
  assert.equal(m2.el.querySelector(".m-profiles-title"), null);
  assert.equal(m2.el.querySelector(".m-profiles").getAttribute("aria-label"), "Who's watching?");
  assert.equal(m2.el.querySelector(".m-profiles-manage"), null);
  m2.dispose();
});
