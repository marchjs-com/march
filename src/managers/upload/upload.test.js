// UploadManager: concurrency, progress / speed / eta, pause and resume (multipart goes on from its next part), cancel,
// retry with backoff, totals, clear, manager events.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../testing/dom.ts";

installDom();
const { uploads, configureUploads, disposeUploads } = await import("./index.ts");
const { onManager } = await import("../manager.ts");
const { memoryAdapter } = await import("../../media-lib/storage.ts");
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 4000) => { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) throw new Error("timed out"); await tick(5); } };
const file = (n, name = "f.bin") => new File([new Uint8Array(n)], name, { type: "image/png" });

test("queue: concurrency, progress, speed, totals, done, events", async () => {
  const adapter = memoryAdapter({ speed: 1_000_000, latency: 1 });
  configureUploads({ adapter, concurrency: 2 });
  const topics = [];
  const off = onManager("upload:*", (m) => topics.push(m.type));
  const q = uploads();
  const ts = [q.upload(file(200_000, "a.png")), q.upload(file(200_000, "b.png")), q.upload(file(200_000, "c.png"))];
  assert.equal(ts[0].kind, "image");
  assert.match(ts[0].key, /^uploads\/.+-a\.png$/);
  await tick(1);
  assert.deepEqual(ts.map((t) => t.state()), ["uploading", "uploading", "queued"], "two at a time");
  await until(() => ts[0].progress() > 0.3);
  assert.ok(ts[0].loaded() > 0 && ts[0].loaded() < 200_000);
  await until(() => ts[0].speed() > 0);
  assert.ok(Number.isFinite(ts[0].eta()));
  const objs = await Promise.all(ts.map((t) => t.done));
  assert.equal(objs[2].size, 200_000);
  assert.deepEqual(ts.map((t) => t.state()), ["done", "done", "done"]);
  const tot = q.totals();
  assert.equal(tot.done, 3); assert.equal(tot.progress, 1); assert.equal(tot.eta, 0);
  for (const k of ["queue", "start", "progress", "done"]) assert.ok(topics.includes(k), k);
  q.clear();
  assert.equal(q.tasks().length, 0);
  off();
  disposeUploads();
});

test("pause / resume: a multipart upload goes on from its next part", async () => {
  const adapter = memoryAdapter({ speed: 2_000_000, latency: 1 });
  configureUploads({ adapter, partSize: 100_000 });
  const t = uploads().upload(file(400_000));
  await until(() => t.loaded() > 150_000);
  t.pause();
  assert.equal(t.state(), "paused");
  const kept = t.loaded();
  await tick(30);
  t.resume();
  await until(() => t.state() === "uploading");
  assert.ok(t.loaded() >= 100_000 && t.loaded() <= kept, "the stored parts are not sent again");
  await t.done;
  assert.equal(adapter.objects().get(t.key).blob.size, 400_000);
  disposeUploads();
});

test("retry with backoff, then error; retry() starts again; cancel rejects done", async () => {
  let fails = 2;
  const adapter = memoryAdapter({ speed: 0, latency: 1, fail: () => fails-- > 0 });
  configureUploads({ adapter, retries: 1, backoff: 5 });
  const t = uploads().upload(file(1000));
  await assert.rejects(t.done, /simulated/);
  assert.equal(t.state(), "error");
  assert.equal(t.attempts(), 2);
  t.retry();
  assert.equal(t.state(), "uploading");
  await t.done;
  assert.equal(t.state(), "done");

  const slow = memoryAdapter({ speed: 100_000, latency: 1 });
  const c = uploads().upload(file(100_000), { to: slow, key: "k" });
  await tick(20);
  c.cancel();
  await assert.rejects(c.done, { name: "AbortError" });
  assert.equal(c.state(), "canceled");
  assert.equal(slow.objects().has("k"), false);
  disposeUploads();
});

test("without an adapter upload() says what is missing", () => {
  configureUploads({ adapter: null });
  assert.throws(() => uploads().upload(file(1)), /no storage adapter/);
  disposeUploads();
});
