import { test } from "node:test";
import assert from "node:assert/strict";
const {
  diffLines, diffAsync, diffArrays, diffWords, hunks, fold, stats, splitLines, formatPatch, parsePatch, applyPatch,
  diffJson, jsonTree, formatPath, merge3, resolveMerge,
} = await import("./index.ts");

const sig = (lines) => lines.map((l) => ({ same: " ", add: "+", del: "-" })[l.kind] + l.text).join("|");
// rebuild both sides from a diff: the old side and the new side must come back exactly
const sides = (lines) => [lines.filter((l) => l.kind !== "add").map((l) => l.old ?? l.text), lines.filter((l) => l.kind !== "del").map((l) => l.text)];

test("diffLines: the classic example, minimal and in order", () => {
  const lines = diffLines("A\nB\nC\nA\nB\nB\nA", "C\nB\nA\nB\nA\nC");
  assert.equal(lines.filter((l) => l.kind !== "same").length, 5, "edit distance 5");
  assert.deepEqual(sides(lines), [splitLines("A\nB\nC\nA\nB\nB\nA"), splitLines("C\nB\nA\nB\nA\nC")]);
  // line numbers on each side count up from 1
  assert.deepEqual(lines.filter((l) => l.a != null).map((l) => l.a), [1, 2, 3, 4, 5, 6, 7]);
});

test("diffLines: equal, empty, all new, all gone; removed lines come before added ones", () => {
  assert.equal(sig(diffLines("a\nb", "a\nb")), " a| b");
  assert.equal(sig(diffLines("", "x\ny")), "+x|+y");
  assert.equal(sig(diffLines("x\ny\n", "")), "-x|-y");
  assert.equal(sig(diffLines("a\nold\nz", "a\nnew\nz")), " a|-old|+new| z");
  assert.equal(sig(diffLines("a\r\nb\r\n", "a\nb")), " a| b", "CRLF and a final newline do not count");
});

test("diffLines: ignore whitespace / case keep the line, with its old text", () => {
  const lines = diffLines("let  x = 1\nFOO", "let x=1\nfoo", { ignoreWhitespace: true, ignoreCase: true });
  assert.equal(sig(lines), " let x=1| foo");
  assert.equal(lines[0].old, "let  x = 1");
});

test("diffLines: random texts always rebuild both sides (and match the LCS length)", () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const lcs = (a, b) => { const d = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0)); for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = a[i - 1] === b[j - 1] ? d[i - 1][j - 1] + 1 : Math.max(d[i - 1][j], d[i][j - 1]); return d[a.length][b.length]; };
  for (let n = 0; n < 200; n++) {
    const a = Array.from({ length: Math.floor(rnd() * 30) }, () => "abcde"[Math.floor(rnd() * 5)]);
    const b = Array.from({ length: Math.floor(rnd() * 30) }, () => "abcde"[Math.floor(rnd() * 5)]);
    const lines = diffLines(a, b);
    assert.deepEqual(sides(lines), [a, b]);
    assert.equal(lines.filter((l) => l.kind === "same").length, lcs(a, b), `minimal for ${a.join("")} / ${b.join("")}`);
  }
});

test("diffLines: a cost limit gives a region up as removed + added, still correct", () => {
  const a = Array.from({ length: 300 }, (_, i) => `a${i}`), b = Array.from({ length: 300 }, (_, i) => (i % 2 ? `a${i}` : `b${i}`));
  const lines = diffLines(a, b, { maxCost: 3 });
  assert.deepEqual(sides(lines), [a, b]);
});

test("diffAsync: same result in slices, can be stopped", async () => {
  const a = Array.from({ length: 600 },(_, i) => `line ${i % 97} ${i % 13}`), b = a.map((s, i) => (i % 50 ? s : `${s}!`));
  const sync = diffLines(a, b), slow = await diffAsync(a, b, { slice: 0 });
  assert.deepEqual(slow, sync);
  const ctl = new AbortController(); ctl.abort();
  await assert.rejects(diffAsync(a, b, { slice: 0, signal: ctl.signal }), /Abort/);
});

test("diffWords: word and character pieces, similarity", () => {
  const w = diffWords("const total = price * 2;", "const total = price * 3;");
  assert.deepEqual(w.a.filter((s) => s.changed).map((s) => s.text), ["2"]);
  assert.deepEqual(w.b.filter((s) => s.changed).map((s) => s.text), ["3"]);
  assert.ok(w.similarity > 0.9);
  const c = diffWords("şeker", "şekerli", { granularity: "char" });
  assert.deepEqual(c.b, [{ text: "şeker", changed: false }, { text: "li", changed: true }]);
  assert.ok(diffWords("abc", "xyz").similarity < 0.1);
  assert.deepEqual(diffArrays(["x"], ["X"], { ignoreCase: true }).map((d) => d.kind), ["same"]);
});

test("hunks and fold: context, joined runs, unified ranges, gaps", () => {
  const a = Array.from({ length: 30 }, (_, i) => `l${i + 1}`);
  const b = a.slice(); b[4] = "five"; b[7] = "eight"; b[25] = "twenty-six";
  const lines = diffLines(a, b);
  const hs = hunks(lines, 3);
  assert.equal(hs.length, 2, "changes 3 lines apart join; the far one is its own hunk");
  assert.deepEqual([hs[0].aStart, hs[0].aLen, hs[0].bStart, hs[0].bLen], [2, 10, 2, 10]);
  assert.deepEqual([hs[1].added, hs[1].removed], [1, 1]);
  assert.deepEqual(stats(lines), { added: 3, removed: 3 });
  const items = fold(lines, 3);
  const gaps = items.filter((x) => x.t === "gap");
  // one long hidden run; the single far lines at both ends are shown, not folded
  assert.deepEqual(gaps, [{ t: "gap", from: 13, to: 24 }]);
  assert.equal(items[0].t, "line");
  const opened = fold(lines, 3, new Set([13]));
  assert.equal(opened.filter((x) => x.t === "gap").length, 0);
  assert.equal(opened.length, lines.length);
});

test("patch: format, parse, apply round trip; a moved file still applies", () => {
  const a = "one\ntwo\nthree\nfour\nfive\nsix\nseven\n", b = "one\n2\nthree\nfour\nfive\nsix\nseven\neight\n";
  const p = formatPatch(a, b, { from: "a/sayilar.txt", to: "b/sayilar.txt", context: 1 });
  assert.match(p, /^--- a\/sayilar\.txt\n\+\+\+ b\/sayilar\.txt\n@@ -1,3 \+1,3 @@\n one\n-two\n\+2\n three\n@@ -7 \+7,2 @@\n seven\n\+eight\n$/);
  const [file] = parsePatch(p);
  assert.equal(file.to, "b/sayilar.txt");
  assert.equal(file.hunks.length, 2);
  assert.equal(applyPatch(a, p), b);
  assert.equal(applyPatch(`zero\n${a}`, p), `zero\n${b}`, "found one line lower");
  assert.equal(applyPatch("nothing alike\n", p), null);
  assert.equal(formatPatch("same\n", "same\n"), "");
});

test("diffJson: key order ignored, paths, arrays by index and by id", () => {
  const a = { name: "March", port: 80, tags: ["ui", "fast"], db: { host: "a", pool: 4 } };
  const b = { db: { pool: 8, host: "a" }, port: 80, name: "March", tags: ["ui", "small", "fast"], tls: true };
  const ch = diffJson(a, b);
  assert.deepEqual(ch.map((c) => `${c.kind} ${formatPath(c.path)}`), ["change $.db.pool", "change $.tags[1]", "add $.tags[2]", "add $.tls"]);
  assert.deepEqual(diffJson({ x: 1, y: 2 }, { y: 2, x: 1 }), []);
  const users = (xs) => xs.map(([id, name]) => ({ id, name }));
  const byId = diffJson(users([[1, "Ada"], [2, "Alan"]]), users([[3, "Grace"], [1, "Ada"], [2, "Alan T."]]), { arrayKey: "id" });
  assert.deepEqual(byId.map((c) => `${c.kind} ${formatPath(c.path)}`), ["add $[0]", "change $[2].name"]);
  const tree = jsonTree(a, b);
  assert.equal(tree.changes, 4);
  assert.equal(tree.children.find((c) => c.key === "name").kind, "same");
  assert.equal(diffJson(1, "1")[0].kind, "change");
  assert.equal(formatPath(["a b", 0, "c"]), '$["a b"][0].c');
});

test("merge3: one-sided changes merge, equal changes once, different ones conflict", () => {
  const base = "a\nb\nc\nd\ne\n";
  const ours = "a\nB\nc\nd\ne\n", theirs = "a\nb\nc\nd\nE\n";
  const clean = merge3(base, ours, theirs);
  assert.equal(clean.conflicts, 0);
  assert.equal(clean.text, "a\nB\nc\nd\nE\n");
  const both = merge3(base, "a\nX\nc\nd\ne\n", "a\nX\nc\nd\ne\nf\n");
  assert.equal(both.text, "a\nX\nc\nd\ne\nf\n");
  const m = merge3(base, "a\nours\nc\nd\ne\n", "a\ntheirs\nc\nd\ne\n", { labels: { ours: "Ece", theirs: "Mert" } });
  assert.equal(m.conflicts, 1);
  assert.equal(m.text, "a\n<<<<<<< Ece\nours\n=======\ntheirs\n>>>>>>> Mert\nc\nd\ne\n");
  const c = m.chunks.find((x) => x.kind === "conflict");
  assert.deepEqual([c.base, c.ours, c.theirs, c.baseStart], [["b"], ["ours"], ["theirs"], 2]);
  assert.equal(resolveMerge(m, ["theirs"]), "a\ntheirs\nc\nd\ne\n");
  assert.equal(resolveMerge(m, ["both"]), "a\nours\ntheirs\nc\nd\ne\n");
  assert.equal(resolveMerge(m, [{ text: "elle\n" }]), "a\nelle\nc\nd\ne\n");
  // insertions at the same place on both sides conflict too
  assert.equal(merge3("x\n", "x\n1\n", "x\n2\n").conflicts, 1);
});
