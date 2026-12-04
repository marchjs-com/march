import { test } from "node:test";
import assert from "node:assert/strict";
const C = await import("./index.ts");
const { effect } = await import("../core/reactive.ts");

const tick = () => new Promise((r) => setTimeout(r, 0));

test("collab: replicas converge in any order; parents written later hide older child writes", () => {
  const a = C.createCollab({ actor: "A", base: { cells: {}, title: "T" } });
  const b = C.createCollab({ actor: "B", base: { cells: {}, title: "T" } });
  a.apply({ path: ["cells", "A1"], value: { v: 1 } });
  b.apply({ path: ["cells", "A1"], value: { v: 2 } });     // same clock: B wins the tie
  a.apply({ path: ["cells", "B1", "v"], value: 5 });        // creates cells.B1 on the way
  b.apply({ path: ["title"], value: "Bütçe" });
  const all = [...a.log(), ...b.log()];
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 20; k++) {
    const r = C.createCollab({ actor: `R${k}`, base: { cells: {}, title: "T" } });
    for (const op of [...all, ...all].sort(() => rnd() - 0.5)) r.receive({ type: "ops", ops: [op] });
    assert.deepEqual(r.doc(), { cells: { A1: { v: 2 }, B1: { v: 5 } }, title: "Bütçe" });
  }
  // a delete of the parent written after the child edit wins; a later child edit after it does not resurrect fields
  a.receive({ type: "ops", ops: b.log() });
  a.apply({ path: ["cells", "B1"], del: true });
  assert.equal(a.get(["cells", "B1"]), undefined);
  // bad messages are ignored
  a.receive({ type: "ops", ops: [{ actor: "Z", clock: 9, kind: "set", path: ["__proto__", "x"], value: 1 }] });
  a.receive(null);
  assert.equal({}.x, undefined);
  assert.equal(a.apply({ path: ["constructor"], value: 1 }).error, "bad-path");
});

test("collab: doc() is reactive; subscribe reports the origin", () => {
  const a = C.createCollab({ actor: "A", base: { n: 0 } });
  const seen = [], origins = [];
  const stop = effect(() => { seen.push(a.doc().n); });
  const off = a.subscribe((_d, _ops, origin) => origins.push(origin));
  a.apply({ path: ["n"], value: 1 });
  a.receive({ type: "ops", ops: [{ actor: "Z", clock: 50, kind: "set", path: ["n"], value: 2 }] });
  assert.deepEqual(seen, [0, 1, 2]);
  assert.deepEqual(origins, ["local", "remote"]);
  stop(); off();
});

test("collab: undo takes back only your own change, and keeps what someone wrote since", async () => {
  const room = C.memoryRoom();
  const a = C.createCollab({ actor: "A", base: { cells: {} }, transport: room.join() });
  const b = C.createCollab({ actor: "B", base: { cells: {} }, transport: room.join() });
  a.apply([{ path: ["cells", "A1"], value: "a" }, { path: ["cells", "A2"], value: "a" }], { label: "Paste" });
  await tick();
  b.apply({ path: ["cells", "A2"], value: "b" });
  await tick();
  assert.equal(a.canUndo(), true);
  assert.deepEqual(a.history.past(), ["Paste"]);
  await a.undo();
  await tick();
  assert.deepEqual(a.doc().cells, { A2: "b" }, "A1 undone, B's later A2 kept");
  assert.deepEqual(b.doc().cells, { A2: "b" });
  await a.redo();
  await tick();
  assert.deepEqual(b.doc().cells, { A1: "a", A2: "b" });
  assert.equal(b.canUndo(), true);
  a.dispose(); b.dispose();
});

test("collab: a late joiner gets the document and the others' presence (hello); leave removes a peer", async () => {
  const room = C.memoryRoom();
  const reported = new Map();
  const presence = { setPeer: (id, s, meta) => reported.set(id, meta), removePeer: (id) => reported.delete(id) };
  const a = C.createCollab({ actor: "A", name: "Ada", color: "cat-2", base: { blocks: {} }, transport: room.join() });
  a.apply({ path: ["blocks", "b1"], value: { text: "Merhaba", order: C.orderKey() } });
  a.setPresence({ cursor: { x: 10, y: 20 }, selection: ["b1"] });
  await tick();
  const b = C.createCollab({ actor: "B", name: "Can", base: { blocks: {} }, transport: room.join(), presence });
  await tick(); await tick();
  assert.equal(b.doc().blocks.b1.text, "Merhaba");
  assert.deepEqual(b.peers().map((p) => [p.actor, p.name, p.selection]), [["A", "Ada", ["b1"]]]);
  assert.deepEqual(C.cursorsOf(b.peers()), [{ id: "A", name: "Ada", color: "cat-2", x: 10, y: 20, selection: ["b1"] }]);
  assert.deepEqual(reported.get("A"), { name: "Ada", color: "cat-2" });
  assert.deepEqual(a.peers().map((p) => p.name), ["Can"]);
  a.dispose();
  await tick();
  assert.equal(b.peers().length, 0);
  assert.equal(reported.size, 0);
  // offline: held messages arrive when the member is back
  const c = C.createCollab({ actor: "C", base: { blocks: {} }, transport: room.join() });
  const ct = room.join();
  const d = C.createCollab({ actor: "D", base: { blocks: {} }, transport: ct });
  room.hold(ct, true);
  c.apply({ path: ["blocks", "x"], value: { text: "1" } });
  await tick();
  assert.equal(d.doc().blocks.x, undefined);
  room.hold(ct, false);
  assert.equal(d.doc().blocks.x.text, "1");
  b.dispose(); c.dispose(); d.dispose();
});

test("collab: orderKey always fits between two keys; ordered and listChanges", () => {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const keys = [C.orderKey()];
  for (let i = 0; i < 400; i++) {
    const at = Math.floor(rnd() * (keys.length + 1));
    const k = C.orderKey(keys[at - 1], keys[at]);
    if (keys[at - 1]) assert.ok(k > keys[at - 1], `${k} > ${keys[at - 1]}`);
    if (keys[at]) assert.ok(k < keys[at], `${k} < ${keys[at]}`);
    assert.doesNotMatch(k, /0$/);
    keys.splice(at, 0, k);
  }
  assert.ok(keys.every((k) => k.length < 16), "keys stay short");
  assert.throws(() => C.orderKey("b", "a"));
  assert.deepEqual(C.orderKeys(3, "a", "b").length, 3);
  const list = C.ordered({ x: { order: "m" }, y: { order: "c" }, z: { order: "m" } });
  assert.deepEqual(list.map((x) => x.id), ["y", "x", "z"]);
  const before = [{ id: "a", text: "1", order: "c" }, { id: "b", text: "2", order: "m" }];
  const after = [{ id: "b", text: "2!", order: "m" }, { id: "c", text: "3", order: "t" }];
  assert.deepEqual(C.listChanges(["blocks"], before, after), [
    { path: ["blocks", "b", "text"], value: "2!" },
    { path: ["blocks", "c"], value: { id: "c", text: "3", order: "t" } },
    { path: ["blocks", "a"], del: true },
  ]);
});

test("collab: locks guard the paths locksFor names; leases run out", () => {
  let t = 0;
  const room = [];
  const mk = (actor) => {
    const subs = [];
    const tr = { send: (m) => room.forEach((x) => x !== tr && x.deliver(m)), onMessage: (fn) => void subs.push(fn), deliver: (m) => subs.forEach((f) => f(m)) };
    room.push(tr);
    return C.createCollab({ actor, base: { blocks: {} }, transport: tr, now: () => t, lease: 1000, locksFor: (p) => (p[0] === "blocks" && p[1] ? [`block:${p[1]}`] : []) });
  };
  const a = mk("A"), b = mk("B");
  assert.equal(a.acquire({ kind: "block", id: "b1" }).ok, true);
  assert.equal(b.apply({ path: ["blocks", "b1", "text"], value: "x" }).error, "locked");
  assert.equal(b.apply({ path: ["blocks", "b2", "text"], value: "x" }).ok, true);
  t = 1500;
  assert.equal(b.apply({ path: ["blocks", "b1", "text"], value: "x" }).ok, true);
});

test("collab: socket transport queues until open and parses JSON", () => {
  const sent = [], ls = {};
  const ws = { readyState: 0, send: (d) => sent.push(d), addEventListener: (t, f) => { ls[t] = f; }, removeEventListener: () => {} };
  const tr = C.socketTransport(ws);
  const got = [];
  tr.onMessage((m) => got.push(m));
  tr.send({ type: "hello", actor: "A" });
  assert.equal(sent.length, 0);
  ws.readyState = 1; ls.open({});
  assert.deepEqual(sent, ['{"type":"hello","actor":"A"}']);
  ls.message({ data: '{"type":"leave","actor":"B"}' });
  ls.message({ data: "not json" });
  assert.deepEqual(got, [{ type: "leave", actor: "B" }]);
});
