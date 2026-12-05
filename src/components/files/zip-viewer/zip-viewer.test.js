import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { ZipViewer, zipEntries, zipEntryBytes, zipItems } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const until = async (fn, ms = 1500) => { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) throw new Error("timeout"); await tick(5); } };
const key = (el, k) => { const e = new Event("keydown", { bubbles: true, cancelable: true }); Object.assign(e, { key: k }); el.dispatchEvent(e); };

// a small zip writer for the tests: stored and deflate entries, a central directory
async function makeZip(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  let offset = 0;
  const le = (n, w) => { const a = new Uint8Array(w); for (let i = 0; i < w; i++) a[i] = (n >>> (8 * i)) & 255; return a; };
  for (const [name, text, deflate] of files) {
    const raw = enc.encode(text), nm = enc.encode(name);
    const data = deflate ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()) : raw;
    const method = deflate ? 8 : 0, date = ((2026 - 1980) << 9) | (12 << 5) | 5, time = (10 << 11) | (30 << 5);
    const local = [le(0x04034b50, 4), le(20, 2), le(0, 2), le(method, 2), le(time, 2), le(date, 2), le(0, 4), le(data.length, 4), le(raw.length, 4), le(nm.length, 2), le(0, 2), nm, data];
    central.push([le(0x02014b50, 4), le(20, 2), le(20, 2), le(0, 2), le(method, 2), le(time, 2), le(date, 2), le(0, 4), le(data.length, 4), le(raw.length, 4), le(nm.length, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(offset, 4), nm]);
    for (const p of local) { parts.push(p); offset += p.length; }
  }
  const cd = central.flat(), cdSize = cd.reduce((s, p) => s + p.length, 0);
  const end = [le(0x06054b50, 4), le(0, 2), le(0, 2), le(files.length, 2), le(files.length, 2), le(cdSize, 4), le(offset, 4), le(0, 2)];
  const all = [...parts, ...cd, ...end], out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of all) { out.set(p, at); at += p.length; }
  return out;
}

test("zip reader: entries with sizes and dates; stored and deflate entries inflate; implied folders", async () => {
  const zip = await makeZip([["readme.md", "# Hi", false], ["src/app.ts", "export const x = 1;".repeat(20), true]]);
  const list = zipEntries(zip);
  assert.deepEqual(list.map((e) => [e.name, e.method, e.size]), [["readme.md", 0, 4], ["src/app.ts", 8, 380]]);
  assert.ok(list[1].packed < list[1].size, "the deflated entry is smaller");
  assert.equal(list[0].modified.getFullYear(), 2026);
  assert.equal(new TextDecoder().decode(await zipEntryBytes(zip, list[1])), "export const x = 1;".repeat(20));
  assert.deepEqual(zipItems(list).map((i) => [i.id, !!i.folder, i.parent ?? null]).sort(), [["readme.md", false, null], ["src", true, null], ["src/app.ts", false, "src"]]);
  assert.throws(() => zipEntries(new Uint8Array(40)), /not a zip/);
});

test("ZipViewer: summary, folders in a FileExplorer, an opened entry in FilePreview and back", async () => {
  const zip = await makeZip([["readme.md", "# Hello zip", false], ["src/app.ts", "export const x = 1;".repeat(20), true]]);
  const m = mount(() => h(ZipViewer, { src: zip, name: "project.zip" }));
  await until(() => m.el.querySelector(".m-fx-item"));
  assert.ok(m.el.querySelector(".m-zip-sum").textContent.startsWith("2 files, 391 B unpacked"), m.el.querySelector(".m-zip-sum").textContent);
  const labels = () => [...m.el.querySelectorAll(".m-fx-item .m-fx-label")].map((x) => x.textContent);
  assert.deepEqual(labels(), ["src", "readme.md"]);
  key(m.el.querySelectorAll(".m-fx-item")[1], "Enter");
  await until(() => m.el.querySelector(".m-fp-text"));
  assert.ok(m.el.querySelector(".m-fp-text").textContent.includes("# Hello zip"));
  [...m.el.querySelectorAll("button")].find((b) => b.textContent.includes("Back to the archive")).click();
  await until(() => m.el.querySelector(".m-fx-item"));
  m.dispose();
  const bad = mount(() => h(ZipViewer, { src: new Uint8Array(30) }));
  await until(() => bad.el.textContent.includes("not a zip archive"));
  bad.dispose();
});
