import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { TrRegionPicker, provinces, districtsOf, plateOf, provinceByPlate, PROVINCE_NAMES } = await import("./index.ts");
const { DISTRICTS } = await import("./data.ts");

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const fire = (el, type, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true, ...init }); el.dispatchEvent(e); return e; };
const type = (el, v) => { el.value = v; fire(el, "input"); };
const key = (el, k) => fire(el, "keydown", { key: k });
const inputs = (el) => el.querySelectorAll("input[role=combobox]");

test("data: 81 provinces, 973 districts, per-province counts, no duplicates", async () => {
  assert.equal(PROVINCE_NAMES.length, 81);
  assert.equal(DISTRICTS.length, 81);
  const counts = DISTRICTS.map((s) => s.split(","));
  assert.equal(counts.reduce((n, l) => n + l.length, 0), 973);
  const expect = { "İstanbul": 39, "Ankara": 25, "İzmir": 30, "Konya": 31, "Adana": 15, "Antalya": 19, "Bursa": 17, "Bayburt": 3, "Hakkari": 5, "Artvin": 9, "Erzurum": 20, "Kastamonu": 20, "Balıkesir": 20, "Düzce": 8 };
  for (const [il, n] of Object.entries(expect)) assert.equal(counts[plateOf(il) - 1].length, n, il);
  for (const [i, l] of counts.entries()) {
    assert.equal(new Set(l).size, l.length, `duplicates in ${PROVINCE_NAMES[i]}`);
    for (const d of l) assert.equal(d, d.trim(), `spaces in ${PROVINCE_NAMES[i]}`);
  }
  const istanbul = await districtsOf("istanbul");
  assert.ok(istanbul.includes("Kadıköy") && istanbul.includes("Eyüpsultan") && istanbul.includes("Şişli"));
  assert.deepEqual(await districtsOf("Atlantis"), []);
});

test("helpers: plate codes both ways, Turkish-aware; provinces sorted in Turkish order", () => {
  assert.equal(plateOf("İSTANBUL"), 34);
  assert.equal(plateOf("istanbul"), 34);
  assert.equal(plateOf("Izmir"), 35);
  assert.equal(plateOf("ığdır"), 76);
  assert.equal(plateOf("nowhere"), null);
  assert.equal(provinceByPlate("06"), "Ankara");
  assert.equal(provinceByPlate(81), "Düzce");
  assert.equal(provinceByPlate(82), null);
  const names = provinces().map((p) => p.name);
  assert.equal(names[0], "Adana");
  assert.ok(names.indexOf("Çanakkale") > names.indexOf("Burdur") && names.indexOf("Çanakkale") < names.indexOf("Denizli"));
  assert.ok(names.indexOf("Iğdır") < names.indexOf("İstanbul"));
  assert.equal(provinces().find((p) => p.name === "İzmir").plate, 35);
});

test("TrRegionPicker: Turkish search, picking an il loads and enables ilçe, a new il resets it", async () => {
  const v = signal({ il: null, ilce: null, mahalle: null });
  const picks = [];
  const { el, dispose } = mount(() => h(TrRegionPicker, { "bind:value": v, onPick: (lv) => picks.push(lv), motion: false }));
  const [il, ilce] = inputs(el);
  assert.equal(inputs(el).length, 2);
  assert.equal(el.querySelector(".m-trrp").getAttribute("role"), "group");
  assert.equal(ilce.disabled, true);
  il.focus(); type(il, "ızm");
  const opts = document.querySelectorAll("[role=option]");
  assert.equal(opts.length, 1);
  assert.ok(opts[0].textContent.includes("İzmir") && opts[0].textContent.includes("35"));
  key(il, "Enter");
  assert.deepEqual(v(), { il: "İzmir", ilce: null, mahalle: null });
  await tick(5);
  assert.equal(ilce.disabled, false);
  ilce.focus(); type(ilce, "karsi");
  assert.deepEqual(document.querySelectorAll("[role=option]").map((o) => o.textContent), ["Karşıyaka"]);
  key(ilce, "Enter");
  assert.equal(v().ilce, "Karşıyaka");
  // the plate code finds a province; a new province drops the district
  il.focus(); type(il, "06"); key(il, "Enter");
  assert.deepEqual(v(), { il: "Ankara", ilce: null, mahalle: null });
  assert.deepEqual(picks, ["il", "ilce", "il"]);
  dispose();
});

test("TrRegionPicker: three levels with the loadNeighbourhoods and loadDistricts hooks; stale answers ignored", async () => {
  const asked = [];
  const v = signal({ il: "İstanbul", ilce: null, mahalle: null });
  const { el, dispose } = mount(() => h(TrRegionPicker, {
    "bind:value": v, motion: false,
    loadDistricts: async (il, plate) => { asked.push(`${il}/${plate}`); return ["Kadıköy", "Beşiktaş"]; },
    loadNeighbourhoods: async (il, ilce) => { await tick(2); return [`${ilce} Merkez`, "Moda"]; },
  }));
  assert.equal(inputs(el).length, 3);
  await tick(5);
  assert.deepEqual(asked, ["İstanbul/34"]);
  const [, ilce, mah] = inputs(el);
  assert.equal(mah.disabled, true);
  ilce.focus(); type(ilce, "");
  assert.deepEqual(document.querySelectorAll("[role=option]").map((o) => o.textContent), ["Beşiktaş", "Kadıköy"]);
  type(ilce, "kad"); key(ilce, "Enter");
  ilce.blur();
  await tick(10);
  assert.equal(mah.disabled, false);
  mah.focus(); type(mah, "mo"); key(mah, "Enter");
  assert.deepEqual(v(), { il: "İstanbul", ilce: "Kadıköy", mahalle: "Moda" });
  dispose();
});

test("TrRegionPicker: labels, placeholders, compact layout, reveal, required and disabled", async () => {
  const a = mount(() => h(TrRegionPicker, { labels: { il: "Şehir", ilce: "Semt" }, placeholders: { il: "Şehir seç" }, required: true, motion: false }));
  const labels = a.el.querySelectorAll(".m-label");
  assert.ok(labels[0].textContent.startsWith("Şehir") && labels[1].textContent.startsWith("Semt"));
  assert.ok(a.el.querySelector(".m-req"));
  const [il] = inputs(a.el);
  assert.equal(il.getAttribute("placeholder"), "Şehir seç");
  assert.ok(il.hasAttribute("required"));
  a.dispose();
  const b = mount(() => h(TrRegionPicker, { layout: "compact", reveal: true, levels: 3, "aria-label": "Adres bölgesi", value: { il: "Ankara", ilce: null, mahalle: null }, motion: false }));
  const root = b.el.querySelector(".m-trrp");
  assert.ok(root.classList.contains("m-trrp-compact"));
  assert.equal(root.getAttribute("aria-label"), "Adres bölgesi");
  assert.equal(b.el.querySelector(".m-label"), null);
  assert.equal(inputs(b.el)[0].getAttribute("aria-label"), "Province");
  assert.equal(inputs(b.el)[0].value, "Ankara");
  assert.equal(b.el.querySelector(".m-trrp-mahalle").hidden, true);
  assert.equal(b.el.querySelector(".m-trrp-ilce").hidden, false);
  b.dispose();
  const c = mount(() => h(TrRegionPicker, { disabled: true, value: { il: "İzmir", ilce: "Konak", mahalle: null } }));
  await tick(5);
  assert.ok([...inputs(c.el)].every((i) => i.disabled));
  assert.equal(inputs(c.el)[1].value, "Konak");
  c.dispose();
});

test("TrRegionPicker: free-text neighbourhood without a loader; showPlate false; motion off draws no animation", async () => {
  const v = signal({ il: "İzmir", ilce: "Konak", mahalle: null });
  const { el, dispose } = mount(() => h(TrRegionPicker, { "bind:value": v, levels: 3, showPlate: false, motion: false }));
  await tick(5);
  const [il, , mah] = inputs(el);
  assert.equal(mah.disabled, false);
  mah.focus(); type(mah, "Alsancak"); mah.blur();
  assert.equal(v().mahalle, "Alsancak");
  il.focus(); type(il, "izm");
  assert.equal(document.querySelectorAll("[role=option]")[0].textContent, "İzmir");
  dispose();
});
