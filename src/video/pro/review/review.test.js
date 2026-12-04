import { test } from "node:test";
import assert from "node:assert/strict";
const R = await import("./review.ts");
const C = await import("./collab.ts");

const ann = { id: "ann", name: "Ann Lee", color: "#e11" };
const bob = { id: "bob", name: "Bob", color: "#11e" };
const base = () => R.createReview({ id: "r1", title: "Cut 3", sequenceId: "s", fps: 25, reviewers: [{ ...ann }, { ...bob }] });
const ok = (res) => { assert.equal(res.ok, true, res.error); return res.value; };

test("comments: add, edit, reply, resolve, delete, mentions, bad input", () => {
  let r = base();
  r = ok(R.addComment(r, { id: "c1", author: ann, frame: 50, text: "Colour jumps here @bob", createdAt: 1 }));
  r = ok(R.addComment(r, { id: "c2", author: bob, frame: 10, range: [10, 35], text: "Too long", createdAt: 2 }));
  r = ok(R.addComment(r, { id: "c3", author: bob, frame: 50, text: "agree @ann_lee", createdAt: 3 }));
  assert.deepEqual(r.comments[0].mentions, ["bob"]);
  assert.deepEqual(r.comments[2].mentions, ["ann"]);
  assert.equal(R.addComment(r, { id: "x", author: ann, frame: 1.5, text: "", createdAt: 0 }).error, "bad-frame");
  assert.equal(R.addComment(r, { id: "x", author: ann, frame: 1, range: [5, 5], text: "", createdAt: 0 }).error, "bad-range");
  assert.equal(R.addComment(r, { id: "c1", author: ann, frame: 1, text: "", createdAt: 0 }).error, "duplicate-id");
  r = ok(R.editComment(r, "c1", { text: "fixed? @Ann.Lee", range: [50, 60] }));
  assert.deepEqual(r.comments[0].mentions, ["ann"]);
  assert.deepEqual(r.comments[0].range, [50, 60]);
  r = ok(R.editComment(r, "c1", { range: null }));
  assert.equal(r.comments[0].range, undefined);
  r = ok(R.replyTo(r, "c2", { id: "p1", author: ann, text: "trimmed", createdAt: 4 }));
  r = ok(R.resolveComment(r, "c2"));
  assert.equal(r.comments[1].status, "resolved");
  assert.equal(r.comments[1].replies.length, 1);
  assert.equal(ok(R.deleteComment(r, "c2", "p1")).comments[1].replies.length, 0);
  assert.equal(ok(R.deleteComment(r, "c3")).comments.length, 2);
  assert.equal(R.deleteComment(r, "nope").ok, false);
  // drawings are clamped to 0..1
  r = ok(R.editComment(r, "c1", { drawing: [{ tool: "pen", color: "red", width: 2, points: [[-1, 0.5], [2, 3]] }] }));
  assert.deepEqual(r.comments[0].drawing[0].points, [[0, 0.5], [1, 1]]);

  // filter / sort
  assert.deepEqual(R.sortComments(r.comments, "frame").map((c) => c.id), ["c2", "c1", "c3"]);
  assert.deepEqual(R.sortComments(r.comments, "unresolved").map((c) => c.id), ["c1", "c3", "c2"]);
  assert.deepEqual(R.filterComments(r.comments, { status: "open" }).map((c) => c.id), ["c1", "c3"]);
  assert.deepEqual(R.filterComments(r.comments, { from: 30, to: 40 }).map((c) => c.id), ["c2"]);
  assert.deepEqual(R.filterComments(r.comments, { text: "TRIMMED" }).map((c) => c.id), ["c2"]);
  assert.deepEqual(R.filterComments(r.comments, { mention: "ann" }).map((c) => c.id).sort(), ["c1", "c3"]);

  // markers grouped per frame
  const m = R.commentMarkers(r.comments);
  assert.deepEqual(m.map((x) => [x.frame, x.count, x.open, x.color]), [[10, 1, 0, "#11e"], [50, 2, 2, "#e11"]]);
});

test("decisions derive the review status", () => {
  let r = base();
  assert.equal(r.status, "open");
  r = ok(R.decide(r, ann, "approved", 1));
  assert.equal(r.status, "open");
  r = ok(R.decide(r, bob, "changes", 2));
  assert.equal(r.status, "changes");
  r = ok(R.decide(r, bob, "approved", 3));
  assert.equal(r.status, "approved");
  r = ok(R.decide(r, { id: "cy", name: "Cy" }, null, 4));
  assert.equal(r.reviewers.length, 3);
  assert.equal(r.status, "open");
  assert.equal(R.deriveStatus([]), "open");
  const closed = R.closeReview(r);
  assert.equal(R.decide(closed, ann, "approved", 5).error, "closed");
  assert.equal(R.addComment(closed, { id: "z", author: ann, frame: 1, text: "", createdAt: 0 }).error, "closed");
});

test("RDP simplification and Catmull-Rom smoothing", () => {
  const line = Array.from({ length: 101 }, (_, i) => [i / 100, 0.5 + (i % 2 ? 0.0001 : -0.0001)]);
  assert.equal(R.simplify(line, 0.001).length, 2);
  const corner = [[0, 0], [0.25, 0.001], [0.5, 0], [0.5, 0.5], [0.5, 1]];
  assert.deepEqual(R.simplify(corner, 0.01), [[0, 0], [0.5, 0], [0.5, 1]]);
  // known value: distance of (1,1) from segment (0,0)-(2,0) is 1 → kept at eps 0.99, dropped at 1.01
  assert.equal(R.simplify([[0, 0], [1, 1], [2, 0]], 0.99).length, 3);
  assert.equal(R.simplify([[0, 0], [1, 1], [2, 0]], 1.01).length, 2);
  assert.equal(R.simplify([], 1).length, 0);
  // 100 000 points, no recursion
  const big = Array.from({ length: 100_000 }, (_, i) => [i / 1e5, Math.sin(i / 1000) * 0.5 + 0.5]);
  const s = R.simplify(big, 0.001);
  assert.ok(s.length > 10 && s.length < 2000);

  const cmds = R.smooth([[0, 0], [1, 0], [2, 0]]);
  assert.equal(cmds[0].type, "M");
  assert.equal(cmds.length, 3);
  // collinear points → control points on the line, at 1/6 of the neighbour span
  assert.deepEqual(cmds[1], { type: "C", c1: [1 / 6, 0], c2: [1 - 2 / 6, 0], p: [1, 0] });
  assert.deepEqual(R.smooth([[0, 0], [1, 1]]), [{ type: "M", p: [0, 0] }, { type: "L", p: [1, 1] }]);
  assert.equal(R.pathData(R.smooth([[0, 0], [1, 1]]), 100, 50), "M0 0L100 50");
});

test("review links: random token, hashed password, expiry", async () => {
  const fast = { iterations: 1000 };
  const a = await R.createLink({ reviewId: "r1", now: 0, ttlMs: 1000, password: "s3cret", ...fast });
  const b = await R.createLink({ reviewId: "r1", now: 0, ttlMs: 1000 });
  assert.notEqual(a.token, b.token);
  assert.match(a.token, /^[A-Za-z0-9_-]{43}$/);
  assert.ok(!JSON.stringify(a).includes("s3cret"));
  assert.equal(a.password.alg, "PBKDF2-SHA-256");
  assert.equal((await R.openLink(a, a.token, 10, "s3cret")).ok, true);
  assert.equal((await R.openLink(a, a.token, 10, "wrong")).error, "password");
  assert.equal((await R.openLink(a, a.token, 10)).error, "password");
  assert.equal((await R.openLink(a, "nope", 10, "s3cret")).error, "token");
  assert.equal((await R.openLink(a, a.token, 1000, "s3cret")).error, "expired");
  assert.equal((await R.openLink(R.renewLink(a, 900, 500), a.token, 1000, "s3cret")).ok, true);
  const access = await R.openLink(b, b.token, 1);
  assert.deepEqual(access, { ok: true, canComment: true, canDownload: false });
  // known PBKDF2-SHA-256 vector (RFC 7914 §11: "passwd"/"salt", c=1, 64 bytes)
  const bits = await R.subtlePbkdf2("passwd", new TextEncoder().encode("salt"), 1, 512);
  assert.equal(Buffer.from(bits).toString("hex").slice(0, 16), "55ac046e56e3089f");
  // the hook is used
  let used = 0;
  const hook = async (pw, salt, it, n) => { used++; return R.subtlePbkdf2(pw, salt, it, n); };
  const h = await R.hashPassword("x", { iterations: 10, pbkdf2: hook });
  assert.equal(await R.verifyPassword("x", h, hook), true);
  assert.equal(used, 2);
  assert.equal(await R.verifyPassword("x", { ...h, salt: "%%%" }), false);
});

test("export: CSV (quoted, formula-safe) and review markers onto the sequence", () => {
  let r = base();
  r = ok(R.addComment(r, { id: "c1", author: ann, frame: 60, text: 'say "hi", ok', createdAt: 0 }));
  r = ok(R.addComment(r, { id: "c2", author: bob, frame: 30, range: [30, 55], text: "=HYPERLINK(1)", createdAt: 0 }));
  r = ok(R.resolveComment(r, "c1"));
  const csv = R.exportCsv(r).split("\r\n");
  assert.equal(csv.length, 4);
  assert.ok(csv[1].startsWith('"1","00:00:01:05","30","55","Bob","open","\'=HYPERLINK(1)"'));
  assert.ok(csv[2].includes('"say ""hi"", ok"'));
  const seq = { version: 1, id: "s", name: "Main", fps: 25, width: 1, height: 1, tracks: [], clips: [], buses: [], master: {}, markers: [{ id: "m0", time: 0.5 }] };
  const s1 = R.markersOntoSequence(seq, r);
  assert.deepEqual(s1.markers.map((m) => [m.id, m.time, m.duration, m.kind]), [["m0", 0.5, undefined, undefined], ["review-r1-c2", 1.2, 1, "marker"]]);
  const s2 = R.markersOntoSequence(s1, r, true);
  assert.equal(s2.markers.length, 3);
});

// ── Collaboration ──

const project = () => ({
  id: "p", name: "P", fps: 25, media: [],
  sequences: [{ id: "s", name: "Main", fps: 25, width: 1920, height: 1080, tracks: [
    { id: "v1", kind: "video", clips: [{ id: "a", source: { media: "m" }, start: 0, in: 0, out: 4 }, { id: "b", source: { media: "m" }, start: 4, in: 4, out: 8 }] },
  ] }],
});
const clipOf = (doc, id) => doc.sequences[0].tracks.flatMap((t) => t.clips).find((c) => c.id === id);

test("collab: lamport LWW per path converges in any delivery order, tombstones win over older writes", () => {
  const a = C.createCollab({ actor: "A", base: project() });
  const b = C.createCollab({ actor: "B", base: project() });
  const P = (...x) => ["sequences", "s", "tracks", "v1", "clips", ...x];
  a.apply({ path: P("a", "start"), value: 1 });
  b.apply({ path: P("a", "start"), value: 2 });          // same clock (1): actor B wins the tie
  a.apply({ path: P("c"), value: { source: { media: "m" }, start: 8, in: 0, out: 2 } });
  b.apply({ path: P("b"), del: true });
  a.apply({ path: P("b", "start"), value: 5 });          // A's clock 3 > B's delete at 2 → but the clip is gone
  b.apply([{ path: P("a", "name"), value: "intro" }, { path: ["name"], value: "Renamed" }]);
  const all = [...a.log(), ...b.log()];
  const replicas = [];
  // shuffle deliveries many times, with duplicates
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 30; k++) {
    const r = C.createCollab({ actor: "R" + k, base: project() });
    const order = [...all, ...all.slice(0, 3)].sort(() => rnd() - 0.5);
    for (const op of order) r.receive({ type: "ops", ops: [op] });
    replicas.push(JSON.stringify(r.doc()));
  }
  a.receive({ type: "ops", ops: b.log() });
  b.receive({ type: "ops", ops: a.log() });
  assert.equal(JSON.stringify(a.doc()), JSON.stringify(b.doc()));
  for (const x of replicas) assert.equal(x, JSON.stringify(a.doc()));
  const d = a.doc();
  assert.equal(clipOf(d, "a").start, 2);
  assert.equal(clipOf(d, "a").name, "intro");
  assert.equal(clipOf(d, "b"), undefined);
  assert.equal(clipOf(d, "c").id, "c");
  assert.equal(d.name, "Renamed");
  // a newer re-insert of the parent beats an older child write
  a.apply({ path: P("b"), value: { source: { media: "m" }, start: 20, in: 0, out: 1 } });
  assert.equal(clipOf(a.doc(), "b").start, 20);
  // lamport: B's next op is after everything it saw
  b.receive({ type: "ops", ops: a.log() });
  assert.ok(b.apply({ path: ["name"], value: "x" }).ops[0].clock > a.clock() - 1);
  // bad input is ignored
  const before = JSON.stringify(a.doc());
  a.receive({ type: "ops", ops: [{ actor: "Z", clock: 99, kind: "set", path: ["__proto__", "x"], value: 1 }, null, { foo: 1 }] });
  a.receive("garbage");
  assert.equal(JSON.stringify(a.doc()), before);
  assert.equal({}.x, undefined);
  assert.equal(a.apply({ path: ["constructor"], value: 1 }).error, "bad-path");
});

test("collab: transport, presence timeout, compaction and snapshot", () => {
  let t = 0;
  const bus = [];
  const mk = (actor) => {
    const subs = [];
    const tr = { send: (m) => bus.forEach((x) => x !== tr && x.deliver(m)), onMessage: (fn) => { subs.push(fn); return () => subs.splice(0); }, deliver: (m) => subs.forEach((f) => f(JSON.parse(JSON.stringify(m)))) };
    bus.push(tr);
    return C.createCollab({ actor, base: project(), transport: tr, now: () => t });
  };
  const a = mk("A"), b = mk("B");
  a.apply({ path: ["sequences", "s", "name"], value: "Edit" });
  assert.equal(b.doc().sequences[0].name, "Edit");
  a.setPresence({ name: "Ann", color: "red", sequenceId: "s", playhead: 12.5, selection: ["a"] });
  assert.deepEqual(b.peers().map((p) => [p.actor, p.playhead]), [["A", 12.5]]);
  t = 31_000;
  assert.equal(b.peers().length, 0);

  const doc = JSON.stringify(a.doc());
  assert.equal(a.compact(), 1);
  assert.equal(a.log().length, 0);
  assert.equal(JSON.stringify(a.doc()), doc);
  const snap = a.snapshot();
  const r = C.fromSnapshot(snap, { actor: "A2" });
  assert.equal(JSON.stringify(r.doc()), doc);
  a.dispose();
  b.apply({ path: ["name"], value: "after" });
  assert.equal(a.doc().name, "P");
});

test("collab: locks with lease, renew, release, steal with permission", () => {
  let t = 0;
  const bus = [];
  const mk = (actor, canSteal) => {
    const subs = [];
    const tr = { send: (m) => bus.forEach((x) => x !== tr && x.deliver(m)), onMessage: (fn) => void subs.push(fn), deliver: (m) => subs.forEach((f) => f(m)) };
    bus.push(tr);
    return C.createCollab({ actor, base: project(), transport: tr, now: () => t, lease: 1000, canSteal });
  };
  const a = mk("A"), b = mk("B", (actor, lock) => actor === "B" && lock.owner === "A");
  const seqLock = { kind: "sequence", id: "s" };
  assert.equal(a.acquire(seqLock).ok, true);
  assert.deepEqual(b.acquire(seqLock), { ok: false, owner: "A" });
  // a lock on the sequence blocks B's edits inside it
  assert.equal(b.apply({ path: ["sequences", "s", "tracks", "v1", "clips", "a", "start"], value: 9 }).error, "locked");
  assert.equal(b.apply({ path: ["name"], value: "ok" }).ok, true);
  t = 900;
  assert.equal(a.renew(seqLock), true);
  t = 1500;
  assert.equal(b.lockOf(seqLock).owner, "A");  // renewed until 1900
  t = 2000;
  assert.equal(b.lockOf(seqLock), undefined);  // expired
  assert.equal(a.renew(seqLock), false);
  assert.equal(b.acquire(seqLock).ok, true);
  assert.equal(a.release(seqLock), false);     // not A's
  assert.equal(a.steal(seqLock).error, "denied");
  assert.equal(b.release(seqLock), true);
  assert.equal(a.acquire({ kind: "clip", id: "a" }).ok, true);
  assert.equal(b.steal({ kind: "clip", id: "a" }).ok, true);
  assert.equal(a.lockOf({ kind: "clip", id: "a" }).owner, "B");
  assert.deepEqual(C.locksFor(["sequences", "s", "tracks", "v1", "clips", "a", "in"]), ["sequence:s", "clip:a"]);
  assert.deepEqual(C.locksFor(["ext", "bins", "b1", "name"]), ["bin:b1"]);
});

// the diff reads march/studio projects: flat clips naming their track, nested sequences in `sequences`
const studioProject = () => ({
  version: 1, id: "s", name: "Main", fps: 25, width: 1920, height: 1080, markers: [], buses: [], master: {}, media: [],
  tracks: [{ id: "v1", kind: "video" }],
  clips: [{ id: "a", track: "v1", source: { media: "m" }, start: 0, in: 0, out: 4 }, { id: "b", track: "v1", source: { media: "m" }, start: 4, in: 4, out: 8 }],
  sequences: [],
});

test("diff: clips added/removed/moved/trimmed/changed, effects, markers, summary", () => {
  const a = studioProject();
  const b = structuredClone(a);
  b.clips[0].start = 1;                                       // moved
  b.clips[1].out = 7;                                         // trimmed
  b.clips[1].effects = [{ id: "blur", params: { r: 2 } }];    // effects
  b.clips.push({ id: "n", track: "v1", source: { media: "m" }, start: 9, in: 0, out: 1 }); // added
  b.tracks.push({ id: "v2", kind: "video" });
  b.clips.push({ ...a.clips[0], id: "z", track: "v2", name: "t" });
  b.markers = [{ id: "m1", time: 3 }];
  const ch = C.diff(a, b);
  assert.deepEqual(C.summarize(ch), { added: 4, removed: 0, moved: 1, trimmed: 1, changed: 1 });
  assert.ok(ch.some((c) => c.kind === "changed" && c.what === "effects" && c.id === "b"));
  // moved between tracks
  const c2 = structuredClone(a);
  c2.tracks.push({ id: "v2", kind: "video" });
  c2.clips[1].track = "v2";
  const mv = C.diff(a, c2).find((c) => c.kind === "moved");
  assert.deepEqual([mv.id, mv.fromTrackId, mv.trackId], ["b", "v1", "v2"]);
  // removed + sequence added
  const c3 = structuredClone(a);
  c3.clips = [];
  c3.sequences.push({ version: 1, id: "s2", name: "B", fps: 25, width: 1, height: 1, tracks: [], clips: [], markers: [], buses: [], master: {} });
  assert.deepEqual(C.summarize(C.diff(a, c3)), { added: 1, removed: 2, moved: 0, trimmed: 0, changed: 0 });
  assert.deepEqual(C.diff(a, structuredClone(a)), []);
});
