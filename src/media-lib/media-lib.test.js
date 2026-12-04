// march/media-lib: probe from header bytes, dhash / hamming, cdnUrl, the memory library (folders, tags, search,
// duplicates, remove), the memory adapter (progress, multipart resume, abort).
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testing/dom.ts";

installDom();
const { createMediaLibrary, probe, dhash, hamming, peaksOf, groupDuplicates, normFolder } = await import("./index.ts");
const { memoryAdapter, cdnUrl, presignedAdapter } = await import("./storage.ts");

// a PNG header of w × h (enough for probe)
const png = (w, h, name = "a.png", extra = 0) => {
  const b = new Uint8Array(33 + extra);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const v = new DataView(b.buffer); v.setUint32(16, w); v.setUint32(20, h);
  for (let i = 33; i < b.length; i++) b[i] = i % 251;
  return new File([b], name, { type: "image/png" });
};
// a mono 8-bit WAV of `sec` seconds at 8 kHz
const wav = (sec, name = "s.wav") => {
  const n = Math.round(8000 * sec), b = new Uint8Array(44 + n), v = new DataView(b.buffer);
  const s = (at, x) => { for (let i = 0; i < x.length; i++) b[at + i] = x.charCodeAt(i); };
  s(0, "RIFF"); v.setUint32(4, 36 + n, true); s(8, "WAVE"); s(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); s(36, "data"); v.setUint32(40, n, true);
  return new File([b], name, { type: "audio/wav" });
};
// RGBA pixels of a horizontal gradient (optionally a darker band)
const pixels = (w, h, band = -1) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, g = Math.round((1 - x / w) * 255) * (y === band ? 0.2 : 1); data[i] = data[i + 1] = data[i + 2] = g; data[i + 3] = 255; }
  return { data, width: w, height: h };
};

test("probe: sizes from image headers, length from a WAV, kind from the type or the bytes", async () => {
  assert.deepEqual(await probe(png(640, 480)), { kind: "image", type: "image/png", width: 640, height: 480 });
  const s = await probe(wav(1.5));
  assert.equal(s.kind, "audio");
  assert.equal(s.duration, 1.5);
  const untyped = await probe(new Blob([await png(2, 3).arrayBuffer()]));
  assert.equal(untyped.type, "image/png");
  assert.equal(untyped.width, 2);
  assert.equal((await probe(new Blob(["hello"], { type: "text/plain" }))).kind, null);
});

test("dhash: 16 hex chars; a resized copy is near, a different picture far", async () => {
  const a = await dhash(pixels(90, 80)), b = await dhash(pixels(180, 160)), c = await dhash(pixels(90, 80, 3));
  assert.match(a, /^[0-9a-f]{16}$/);
  assert.ok(hamming(a, b) <= 6, `resized: ${hamming(a, b)}`);
  const flat = await dhash({ data: new Uint8ClampedArray(90 * 80 * 4).fill(128), width: 90, height: 80 });
  assert.ok(hamming(a, flat) > 6);
  assert.equal(hamming("ff", "00"), 8);
  assert.equal(hamming("ab", "abc"), 64);
  void c;
  const groups = groupDuplicates([{ id: 1, hash: a }, { id: 2, hash: b }, { id: 3, hash: flat }, { id: 4 }]);
  assert.deepEqual(groups.map((g) => g.map((x) => x.id)), [[1, 2]]);
});

test("peaksOf: loudest sample per slice, normalised", () => {
  const d = new Float32Array([0, 0.5, -0.25, 0.1, 0, -0.1]);
  const p = peaksOf({ numberOfChannels: 1, length: 6, getChannelData: () => d }, 3);
  assert.deepEqual([...p].map((x) => +x.toFixed(2)), [1, 0.5, 0.2]);
});

test("cdnUrl: encoded segments, no climbing out, sorted transforms", () => {
  assert.equal(cdnUrl("https://cdn.x/", "a/b c/../ç.jpg", { w: 640, format: "webp", q: null, fit: "" }), "https://cdn.x/a/b%20c/%C3%A7.jpg?format=webp&w=640");
  assert.equal(cdnUrl("https://cdn.x", "/x.png"), "https://cdn.x/x.png");
  assert.equal(normFolder("Trips//2026/"), "/Trips/2026");
  assert.equal(normFolder(""), "/");
});

test("library (memory): add, folders, tags, Turkish search, duplicates, move, rename, remove", async () => {
  const lib = createMediaLibrary({ store: "memory", name: "t1" });
  const a = await lib.add(png(800, 600, "Deniz kıyısı.png", 100), { folder: "/Gezi/2026", tags: ["deniz"] });
  assert.equal(a.kind, "image");
  assert.equal(a.width, 800);
  assert.equal(a.folder, "/Gezi/2026");
  const s = await lib.add(wav(0.5, "Şarkı.wav"), { tags: ["müzik"] });
  assert.equal(s.kind, "audio");
  assert.match(s.hash, /^[0-9a-f]{16}$/);
  await lib.add(wav(0.5, "kopya.wav"));
  assert.deepEqual(lib.folders(), ["/", "/Gezi", "/Gezi/2026"]);
  assert.deepEqual(lib.tags(), ["deniz", "müzik"]);
  assert.deepEqual(lib.search("sarki").map((x) => x.name), ["Şarkı.wav"], "folded: ş = s, ı = i");
  assert.deepEqual(lib.search("DENİZ").map((x) => x.id), [a.id]);
  assert.equal(lib.search("", { kind: "audio" }).length, 2);
  assert.equal(lib.search("", { folder: "/Gezi" }).length, 0);
  assert.equal(lib.search("", { folder: "/Gezi", deep: true }).length, 1);
  assert.equal(lib.duplicates().length, 1, "the two identical sounds");
  assert.ok((await lib.blob(a.id)) instanceof Blob);
  const url = await lib.url(a.id);
  assert.ok(url.startsWith("blob:"));
  assert.equal(await lib.url(a.id), url, "one URL per asset");

  await lib.tag([a.id], ["yaz"], ["deniz"]);
  assert.deepEqual(lib.get(a.id).tags, ["yaz"]);
  await lib.addFolder("/Arşiv");
  await lib.renameFolder("/Gezi", "/Seyahat");
  assert.equal(lib.get(a.id).folder, "/Seyahat/2026");
  assert.ok(lib.folders().includes("/Arşiv"));
  await lib.move([a.id], "/Arşiv");
  await lib.removeFolder("/Arşiv");
  assert.equal(lib.get(a.id).folder, "/");
  await lib.update(a.id, { starred: true, name: "Kapak.png" });
  assert.equal(lib.search("", { starred: true })[0].name, "Kapak.png");
  await lib.remove(a.id);
  assert.equal(lib.get(a.id), undefined);
  assert.equal(await lib.blob(a.id), null);
  lib.dispose();
});

test("library: sync uploads through the upload manager to the storage", async () => {
  const store = memoryAdapter({ speed: 0, latency: 1 });
  const lib = createMediaLibrary({ store: "memory", name: "t2", storage: store });
  const a = await lib.add(png(10, 10, "x.png"));
  await lib.sync();
  assert.equal(lib.get(a.id).remote.key, `media/${a.id}/x.png`);
  assert.equal(store.objects().size, 1);
  lib.dispose();
  const { disposeUploads } = await import("../managers/upload/index.ts");
  disposeUploads();
});

test("memoryAdapter: progress, multipart resume after an abort, get, list, delete", async () => {
  const s = memoryAdapter({ speed: 2_000_000, latency: 1 });
  const body = new Blob([new Uint8Array(300_000).fill(7)], { type: "application/octet-stream" });
  const seen = [];
  await s.put("one", body, { onProgress: (p) => seen.push(p.loaded) });
  assert.equal(seen.at(-1), 300_000);
  assert.ok(seen.length > 2, "several progress steps");

  const ctrl = new AbortController();
  let state = null;
  const first = s.put("big", body, { partSize: 100_000, signal: ctrl.signal, onPart: (st) => { state = st; if (st.parts.length === 1) ctrl.abort(); } });
  await assert.rejects(first, { name: "AbortError" });
  assert.equal(state.parts.length, 1);
  const after = [];
  const obj = await s.put("big", body, { partSize: 100_000, resume: state, onProgress: (p) => after.push(p.loaded) });
  assert.equal(after[0], 100_000, "resumes after the stored part");
  assert.equal(obj.size, 300_000);
  assert.equal((await s.get("big")).size, 300_000);
  assert.deepEqual((await s.list()).map((o) => o.key), ["big", "one"]);
  await s.delete("one");
  assert.equal((await s.list()).length, 1);
});

test("presignedAdapter: signs, PUTs with headers, multipart through the app's callbacks", async () => {
  const calls = [];
  const prev = globalThis.XMLHttpRequest;
  globalThis.XMLHttpRequest = class {
    upload = {}; status = 200; response = null;
    open(m, u) { this.m = m; this.u = u; this.h = {}; }
    setRequestHeader(k, v) { this.h[k] = v; }
    getResponseHeader(n) { return n === "ETag" ? `"e-${this.u}"` : null; }
    send(body) { calls.push({ m: this.m, u: this.u, h: this.h, size: body?.size ?? 0 }); queueMicrotask(() => { this.upload.onprogress?.({ loaded: body?.size ?? 0, total: body?.size ?? 0, lengthComputable: true }); this.onload(); }); }
    abort() { this.onabort?.(); }
  };
  try {
    const done = [];
    const a = presignedAdapter({
      sign: async (key, r) => ({ url: `https://b/${key}?m=${r.method}${r.part ? `&p=${r.part}` : ""}`, headers: { "x-sig": "1" } }),
      createMultipart: async () => ({ uploadId: "u1" }),
      complete: async (key, o) => { done.push(o); },
      multipartFrom: 10, partSize: 6, publicBase: "https://cdn.b",
    });
    const small = await a.put("s.txt", new Blob(["abc"], { type: "text/plain" }));
    assert.equal(calls[0].m, "PUT");
    assert.equal(calls[0].h["Content-Type"], "text/plain");
    assert.equal(calls[0].h["x-sig"], "1");
    assert.equal(small.url, "https://cdn.b/s.txt");
    await a.put("big.bin", new Blob(["0123456789abcdef"]));
    assert.deepEqual(calls.slice(1).map((c) => c.u), ["https://b/big.bin?m=PUT&p=1", "https://b/big.bin?m=PUT&p=2", "https://b/big.bin?m=PUT&p=3"]);
    assert.deepEqual(done[0].parts.map((p) => p.part), [1, 2, 3]);
    assert.equal(a.publicUrl("x y.jpg", { w: 100 }), "https://cdn.b/x%20y.jpg?w=100");
    assert.equal(await a.signedUrl("k"), "https://b/k?m=GET");
  } finally { globalThis.XMLHttpRequest = prev; }
});
