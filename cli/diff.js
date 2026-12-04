// A unified diff of two texts (line based; common head and tail skipped, LCS on the rest): what `march fix --dry-run`,
// `march edit --dry-run` and `march migrate --dry-run` print.

/** @returns {string} "" when the texts are equal */
export function unifiedDiff(file, a, b, context = 3) {
  if (a === b) return "";
  const A = a.split("\n"), B = b.split("\n");
  let head = 0;
  while (head < A.length && head < B.length && A[head] === B[head]) head++;
  let tail = 0;
  while (tail < A.length - head && tail < B.length - head && A[A.length - 1 - tail] === B[B.length - 1 - tail]) tail++;
  const a1 = A.slice(head, A.length - tail), b1 = B.slice(head, B.length - tail);
  // LCS table on the changed middle (small in practice: an edit touches a few lines)
  const n = a1.length, m = b1.length;
  const ops = [];
  if (n * m > 4e6) { for (const l of a1) ops.push(["-", l]); for (const l of b1) ops.push(["+", l]); }
  else {
    const t = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a1[i] === b1[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && a1[i] === b1[j]) { ops.push([" ", a1[i]]); i++; j++; }
      else if (i < n && (j === m || t[i + 1][j] >= t[i][j + 1])) { ops.push(["-", a1[i]]); i++; }
      else { ops.push(["+", b1[j]]); j++; }
    }
  }
  const all = [...A.slice(Math.max(0, head - context), head).map((l) => [" ", l]), ...ops, ...A.slice(A.length - tail, A.length - tail + context).map((l) => [" ", l])];
  const start = Math.max(0, head - context);
  const aLen = all.filter((o) => o[0] !== "+").length, bLen = all.filter((o) => o[0] !== "-").length;
  return [`--- a/${file}`, `+++ b/${file}`, `@@ -${start + 1},${aLen} +${start + 1},${bLen} @@`, ...all.map(([k, l]) => `${k}${l}`)].join("\n") + "\n";
}

/** Applies { start, end, text } edits to a text (overlapping edits: the later one is dropped). */
export function applyEdits(text, edits) {
  const sorted = [...edits].sort((x, y) => x.start - y.start || x.end - y.end);
  const kept = [];
  for (const e of sorted) if (!kept.length || e.start >= kept[kept.length - 1].end || (e.start === e.end && e.start === kept[kept.length - 1].start && kept[kept.length - 1].start === kept[kept.length - 1].end)) kept.push(e);
  let out = text;
  for (const e of kept.reverse()) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return { text: out, applied: kept.length, dropped: edits.length - kept.length };
}
