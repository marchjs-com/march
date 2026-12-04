// march/qr: known vectors from the standard (ISO/IEC 18004 Annex I "01234567" 1-M) and the widely published
// "HELLO WORLD" walkthrough, the format / version information tables, capacity limits for versions 1, 10 and 40,
// the symbol structure, and a round trip through a small reader written here (format bits from both copies, unmask,
// zigzag, de-interleave, Reed–Solomon syndromes = 0, then the segment parsed back to the text) for every version
// and level.
import { test } from "node:test";
import assert from "node:assert/strict";
const { qr, qrPath, qrReedSolomon, qrFormatBits, qrVersionBits, qrAlignment, qrDataCodewords, qrBlocks, qrPenalty } = await import("./index.ts");

const LEVELS = ["L", "M", "Q", "H"];
const ALNUM = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";

// ---- GF(256) for the reader (log tables: a different route than the encoder's shift-and-add) ----
const EXP = new Array(512), LOG = new Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const gmul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
/** Syndromes of a received block (first codeword = highest power): all zero when it is a valid codeword. */
const syndromes = (block, n) => Array.from({ length: n }, (_, i) => block.reduce((acc, c) => gmul(acc, EXP[i]) ^ c, 0));

// ---- a tiny reader ----
function functionMap(size, version) {
  const fn = new Uint8Array(size * size), mark = (x, y) => { if (x >= 0 && y >= 0 && x < size && y < size) fn[y * size + x] = 1; };
  for (const [ox, oy] of [[0, 0], [size - 8, 0], [0, size - 8]]) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) mark(ox + x, oy + y);
  for (let i = 0; i < size; i++) { mark(6, i); mark(i, 6); }
  for (let i = 0; i < 9; i++) { mark(8, i); mark(i, 8); }
  for (let i = 0; i < 8; i++) { mark(size - 1 - i, 8); mark(8, size - 1 - i); }
  const al = qrAlignment(version), n = al.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if ((!i && !j) || (!i && j === n - 1) || (i === n - 1 && !j)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) mark(al[i] + dx, al[j] + dy);
  }
  if (version >= 7) for (let i = 0; i < 18; i++) { mark(size - 11 + (i % 3), (i / 3) | 0); mark((i / 3) | 0, size - 11 + (i % 3)); }
  return fn;
}
const MASKS = [
  (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];
const at = (c, x, y) => c.modules[y * c.size + x];
/** Format bits as read from copy 1 (around the top-left finder) and copy 2 (split between the other two). */
function readFormat(c) {
  const s = c.size, b1 = [], b2 = [];
  for (let i = 0; i < 6; i++) b1[i] = at(c, 8, i);
  b1[6] = at(c, 8, 7); b1[7] = at(c, 8, 8); b1[8] = at(c, 7, 8);
  for (let i = 9; i < 15; i++) b1[i] = at(c, 14 - i, 8);
  for (let i = 0; i < 8; i++) b2[i] = at(c, s - 1 - i, 8);
  for (let i = 8; i < 15; i++) b2[i] = at(c, 8, s - 15 + i);
  const num = (b) => b.reduce((a, v, i) => a | (v << i), 0);
  return [num(b1), num(b2)];
}
function readVersion(c) {
  const s = c.size;
  let a = 0, b = 0;
  for (let i = 0; i < 18; i++) { a |= at(c, s - 11 + (i % 3), (i / 3) | 0) << i; b |= at(c, (i / 3) | 0, s - 11 + (i % 3)) << i; }
  return [a, b];
}
/** Reads the codewords back, checks every block's syndromes and returns the data codewords and the decoded text. */
function read(c) {
  const { size, version } = c, fn = functionMap(size, version);
  const [f1, f2] = readFormat(c);
  assert.equal(f1, f2, "both format copies agree");
  const fmt = (f1 ^ 0x5412) >> 10, level = ["M", "L", "H", "Q"][fmt >> 3], mask = fmt & 7;
  assert.equal(level, c.ecc); assert.equal(mask, c.mask);
  const bits = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - v : v;
      if (!fn[y * size + x]) bits.push(at(c, x, y) ^ (MASKS[mask](x, y) ? 1 : 0));
    }
  }
  const words = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) words.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  const [nb, ec] = qrBlocks(version, c.ecc), total = words.length, dataTotal = qrDataCodewords(version, c.ecc);
  assert.equal(dataTotal + nb * ec, total, "data + error correction = the codewords the symbol holds");
  const short = nb - (total % nb), len = Math.floor(total / nb);
  const blocks = Array.from({ length: nb }, (_, j) => ({ data: [], ecc: [], n: len - ec + (j < short ? 0 : 1) }));
  let k = 0;
  for (let i = 0; i < len - ec + 1; i++) for (const b of blocks) if (i < b.n) b.data.push(words[k++]);
  for (let i = 0; i < ec; i++) for (const b of blocks) b.ecc.push(words[k++]);
  assert.equal(k, total);
  const data = [];
  for (const b of blocks) {
    assert.ok(syndromes([...b.data, ...b.ecc], ec).every((s) => s === 0), `v${version}-${c.ecc}: Reed–Solomon syndromes are zero`);
    data.push(...b.data);
  }
  // the segment
  const db = data.flatMap((w) => [7, 6, 5, 4, 3, 2, 1, 0].map((i) => (w >> i) & 1));
  let p = 0;
  const take = (n) => { let v = 0; for (let i = 0; i < n; i++) v = (v << 1) | db[p++]; return v; };
  const mode = take(4), m = { 1: 0, 2: 1, 4: 2 }[mode];
  const count = take([[10, 12, 14], [9, 11, 13], [8, 16, 16]][m][version < 10 ? 0 : version < 27 ? 1 : 2]);
  let text = "";
  if (m === 2) { const bytes = new Uint8Array(count); for (let i = 0; i < count; i++) bytes[i] = take(8); text = new TextDecoder().decode(bytes); }
  else if (m === 1) for (let i = 0; i < count; i += 2) { if (count - i > 1) { const v = take(11); text += ALNUM[Math.floor(v / 45)] + ALNUM[v % 45]; } else text += ALNUM[take(6)]; }
  else for (let i = 0; i < count; i += 3) { const n = Math.min(3, count - i); text += String(take(n * 3 + 1)).padStart(n, "0"); }
  return { data, text, mode: ["numeric", "alphanumeric", "byte"][m] };
}

// ---- known vectors ----
test("Reed–Solomon: published vectors (HELLO WORLD 1-M, ISO Annex I 01234567 1-M)", () => {
  assert.deepEqual(qrReedSolomon([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17], 10), [196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  assert.deepEqual(qrReedSolomon([0x10, 0x20, 0x0c, 0x56, 0x61, 0x80, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11], 10),
    [0xa5, 0x24, 0xd4, 0xc1, 0xed, 0x36, 0xc7, 0x87, 0x2c, 0x55]);
});

test("qr: data codewords of the published examples", () => {
  const hello = qr("HELLO WORLD", { ecc: "M" });
  assert.equal(hello.version, 1); assert.equal(hello.mode, "alphanumeric");
  assert.deepEqual(read(hello).data, [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17]);
  const iso = qr("01234567", { ecc: "M" });
  assert.equal(iso.mode, "numeric");
  assert.deepEqual(read(iso).data, [0x10, 0x20, 0x0c, 0x56, 0x61, 0x80, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11]);
  // HELLO WORLD 1-Q: 13 data codewords
  assert.deepEqual(read(qr("HELLO WORLD", { ecc: "Q" })).data, [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236]);
  // byte mode: "hello" (lower case is not alphanumeric) = 0100 00000101 then the bytes
  assert.deepEqual(read(qr("hello", { ecc: "H" })).data.slice(0, 7), [0x40, 0x56, 0x86, 0x56, 0xc6, 0xc6, 0xf0]);
});

test("format information: the 32 entries of the standard's table, written in both copies", () => {
  const table = {
    L: ["111011111000100", "111001011110011", "111110110101010", "111100010011101", "110011000101111", "110001100011000", "110110001000001", "110100101110110"],
    M: ["101010000010010", "101000100100101", "101111001111100", "101101101001011", "100010111111001", "100000011001110", "100111110010111", "100101010100000"],
    Q: ["011010101011111", "011000001101000", "011111100110001", "011101000000110", "010010010110100", "010000110000011", "010111011011010", "010101111101101"],
    H: ["001011010001001", "001001110111110", "001110011100111", "001100111010000", "000011101100010", "000001001010101", "000110100001100", "000100000111011"],
  };
  for (const ecc of LEVELS) for (let mask = 0; mask < 8; mask++) {
    const want = parseInt(table[ecc][mask], 2);
    assert.equal(qrFormatBits(ecc, mask), want, `${ecc} mask ${mask}`);
    const c = qr("MARCH", { ecc, mask });
    assert.deepEqual(readFormat(c), [want, want]);
    assert.equal(at(c, 8, c.size - 8), 1, "the dark module");
  }
});

test("version information: the standard's table, both 6×3 blocks", () => {
  const table = [0x07c94, 0x085bc, 0x09a99, 0x0a4d3, 0x0bbf6, 0x0c762, 0x0d847, 0x0e60d, 0x0f928, 0x10b78, 0x1145d, 0x12a17, 0x13532, 0x149a6,
    0x15683, 0x168c9, 0x177ec, 0x18ec4, 0x191e1, 0x1afab, 0x1b08e, 0x1cc1a, 0x1d33f, 0x1ed75, 0x1f250, 0x209d5, 0x216f0, 0x228ba, 0x2379f,
    0x24b0b, 0x2542e, 0x26a64, 0x27541, 0x28c69];
  table.forEach((want, i) => assert.equal(qrVersionBits(i + 7), want, `version ${i + 7}`));
  for (const v of [7, 8, 21, 40]) assert.deepEqual(readVersion(qr("A", { minVersion: v, ecc: "L" })), [table[v - 7], table[v - 7]]);
});

test("alignment pattern centres and block layouts match the standard's tables", () => {
  const known = { 1: [], 2: [6, 18], 6: [6, 34], 7: [6, 22, 38], 14: [6, 26, 46, 66], 15: [6, 26, 48, 70], 22: [6, 26, 50, 74, 98], 32: [6, 34, 60, 86, 112, 138],
    36: [6, 24, 50, 76, 102, 128, 154], 39: [6, 26, 54, 82, 110, 138, 166], 40: [6, 30, 58, 86, 114, 142, 170] };
  for (const [v, list] of Object.entries(known)) assert.deepEqual(qrAlignment(+v), list, `version ${v}`);
  const blocks = { "1-M": [1, 10], "1-H": [1, 17], "5-Q": [4, 18], "5-H": [4, 22], "10-M": [5, 26], "15-L": [6, 22], "27-Q": [34, 30], "40-L": [25, 30], "40-H": [81, 30] };
  for (const [k, want] of Object.entries(blocks)) { const [v, e] = k.split("-"); assert.deepEqual(qrBlocks(+v, e), want, k); }
  // data codewords (ISO table 7)
  const data = { 1: [19, 16, 13, 9], 2: [34, 28, 22, 16], 5: [108, 86, 62, 46], 10: [274, 216, 154, 122], 40: [2956, 2334, 1666, 1276] };
  for (const [v, list] of Object.entries(data)) LEVELS.forEach((e, i) => assert.equal(qrDataCodewords(+v, e), list[i], `${v}-${e}`));
});

test("capacity: the longest text per mode fits exactly at versions 1, 10 and 40; one more does not", () => {
  const cap = {
    1: { L: [41, 25, 17], M: [34, 20, 14], Q: [27, 16, 11], H: [17, 10, 7] },
    10: { L: [652, 395, 271], M: [513, 311, 213], Q: [364, 221, 151], H: [288, 174, 119] },
    40: { L: [7089, 4296, 2953], M: [5596, 3391, 2331], Q: [3993, 2420, 1663], H: [3057, 1852, 1273] },
  };
  const make = [(n) => "7".repeat(n), (n) => "Q".repeat(n), (n) => "q".repeat(n)];
  for (const [v, levels] of Object.entries(cap)) for (const [ecc, lens] of Object.entries(levels)) lens.forEach((n, m) => {
    const c = qr(make[m](n), { ecc, maxVersion: +v });
    assert.equal(c.version, +v, `${v}-${ecc} mode ${m}: ${n} fits`);
    assert.throws(() => qr(make[m](n + 1), { ecc, maxVersion: +v }), RangeError);
  });
  // UTF-8: "ğ" is two bytes
  assert.equal(qr("ğ".repeat(8), { ecc: "L", maxVersion: 1 }).version, 1);
  assert.throws(() => qr("ğ".repeat(9), { ecc: "L", maxVersion: 1 }), RangeError);
});

test("structure: size 17 + 4v, finders with light separators, timing, alignment patterns", () => {
  for (const v of [1, 2, 6, 7, 13, 27, 40]) {
    const c = qr("HADI.APP", { minVersion: v, ecc: "Q" }), s = c.size;
    assert.equal(c.version, v); assert.equal(s, 17 + 4 * v); assert.equal(c.modules.length, s * s);
    assert.ok(c.modules.every((b) => b === 0 || b === 1));
    for (const [ox, oy] of [[0, 0], [s - 7, 0], [0, s - 7]]) {
      for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
        const d = Math.max(Math.abs(x - 3), Math.abs(y - 3));
        assert.equal(at(c, ox + x, oy + y), d === 2 ? 0 : 1, `finder at ${ox},${oy}`);
      }
      // separator: the light ring just outside (inside the symbol)
      for (let i = -1; i <= 7; i++) for (const [x, y] of [[ox - 1, oy + i], [ox + 7, oy + i], [ox + i, oy - 1], [ox + i, oy + 7]]) {
        if (x >= 0 && y >= 0 && x < s && y < s) assert.equal(at(c, x, y), 0, `separator ${x},${y}`);
      }
    }
    for (let i = 8; i < s - 8; i++) { assert.equal(at(c, i, 6), 1 - (i % 2)); assert.equal(at(c, 6, i), 1 - (i % 2)); }
    const al = qrAlignment(v);
    for (const ax of al) for (const ay of al) {
      if ((ax === 6 && ay === 6) || (ax === 6 && ay === s - 7) || (ax === s - 7 && ay === 6)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) assert.equal(at(c, ax + dx, ay + dy), Math.max(Math.abs(dx), Math.abs(dy)) === 1 ? 0 : 1);
    }
  }
});

test("round trip: every version and level, all three modes, read back by an independent reader", () => {
  let seed = 7;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  const ALPH = { numeric: "0123456789", alphanumeric: ALNUM, byte: "abcçdefgğhıijklmnoöprsştuüvyz-_/?=&#ÇĞİÖŞÜ🙂" };
  for (let v = 1; v <= 40; v++) for (const ecc of LEVELS) {
    const mode = ["numeric", "alphanumeric", "byte"][(v + ecc.charCodeAt(0)) % 3];
    const chars = [...ALPH[mode]];
    const text = Array.from({ length: 1 + rnd(12) }, () => chars[rnd(chars.length)]).join("");
    const c = qr(text, { ecc, minVersion: v });
    assert.equal(c.version, v);
    const back = read(c);
    assert.equal(back.text, text, `v${v}-${ecc} ${mode}`);
    assert.equal(back.mode, c.mode);
  }
  // a long URL fills a bigger version with padding and several blocks
  const url = "https://hadi.app/davet/" + "x".repeat(400);
  assert.equal(read(qr(url, { ecc: "H" })).text, url);
  assert.equal(read(qr("", { ecc: "L" })).text, "");
});

test("mask: the lowest penalty of the eight wins; a fixed mask is kept; the penalty rules", () => {
  for (const text of ["HELLO WORLD", "https://hadi.app/i/7Q2", "0123456789012345678901234567890"]) {
    const auto = qr(text, { ecc: "M" });
    const scores = Array.from({ length: 8 }, (_, k) => { const c = qr(text, { ecc: "M", mask: k }); return qrPenalty(c.modules, c.size); });
    assert.equal(auto.mask, scores.indexOf(Math.min(...scores)));
    for (let k = 0; k < 8; k++) assert.equal(read(qr(text, { mask: k })).text, text);
  }
  assert.throws(() => qr("A", { mask: 8 }), RangeError);
  assert.throws(() => qr("A", { ecc: "X" }), RangeError);
  // all light 5×5: N1 10 runs of 5 (30) + N2 16 blocks (48) + N4 50 % off (100)
  assert.equal(qrPenalty(new Uint8Array(25), 5), 178);
  // 7×7 with 1011101 on the top row: N3 40 + N1 60 + N2 90 + N4 70
  const m = new Uint8Array(49);
  [0, 2, 3, 4, 6].forEach((x) => { m[x] = 1; });
  assert.equal(qrPenalty(m, 7), 260);
});

test("qrPath: square runs merge, dots and rounded shapes, margin and filter", () => {
  const c = qr("A", { ecc: "L" });
  const sq = qrPath(c);
  assert.match(sq, /^M4 4h7v1h-7z/, "the first finder row is one run, after a 4-module margin");
  const dark = c.modules.reduce((a, b) => a + b, 0);
  assert.equal((qrPath(c, { shape: "dot" }).match(/M/g) || []).length, dark);
  assert.equal((qrPath(c, { shape: "rounded", margin: 0 }).match(/M/g) || []).length, dark);
  assert.match(qrPath(c, { shape: "rounded", margin: 0 }), /^M0 0\.5a\.5 \.5 0 0 1 \.5-\.5H1V1H0z/, "only the outer corner of the finder is rounded");
  assert.equal(qrPath(c, { margin: 0, filter: () => false }), "");
  // the area covered by squares equals the dark modules
  const area = [...sq.matchAll(/h(\d+)v1/g)].reduce((a, x) => a + +x[1], 0);
  assert.equal(area, dark);
});
