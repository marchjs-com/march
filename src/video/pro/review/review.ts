// Review links (march/video/pro/review): frame-accurate comments with drawings, replies, reviewer decisions, timeline
// markers, share-link tokens (random token, PBKDF2 password hash only) and export to CSV or sequence markers.
// Pure functions over a plain JSON Review; the network and storage are the app's.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop review|comment|decision
//   DERIVE review status (all reviewer decisions: any changes → changes, all approved → approved)
//   DERIVE stroke (Ramer–Douglas–Peucker simplify, Catmull-Rom → cubic commands)
//   DERIVE timeline markers (comments grouped per frame)
//   DERIVE link token (crypto random) + password hash (PBKDF2 hook, never the plain password)
//   CHECK access (token expiry, password, canComment|canDownload)
//   EMIT new review (pure; storage and transport are the app's)
import type { Marker, Project } from "../model.ts";

export interface Author {
  id: string;
  name: string;
  color?: string | undefined;
}

export type Point = [number, number];

/** One drawn mark; points are normalized to the frame (0..1 on both axes). */
export interface Stroke {
  tool: "pen" | "arrow" | "rect" | "ellipse" | "text";
  color: string;
  width: number;
  points: Point[];
  text?: string | undefined;
}

export interface Reply {
  id: string;
  author: Author;
  text: string;
  createdAt: number;
  mentions: string[];
}

export interface Comment {
  id: string;
  author: Author;
  /** Exact frame index the comment is pinned to. */
  frame: number;
  /** Optional frame range [start, end] (inclusive start, exclusive end). */
  range?: [number, number] | undefined;
  text: string;
  drawing?: Stroke[] | undefined;
  replies: Reply[];
  status: "open" | "resolved";
  createdAt: number;
  /** Reviewer ids mentioned with @name. */
  mentions: string[];
}

export type Decision = "approved" | "changes";

export interface Reviewer extends Author {
  decision?: Decision | undefined;
  decidedAt?: number | undefined;
}

export type ReviewStatus = "open" | "approved" | "changes" | "closed";

export interface Review {
  id: string;
  title: string;
  sequenceId: string;
  version: number;
  fps: number;
  status: ReviewStatus;
  comments: Comment[];
  reviewers: Reviewer[];
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const MAX_TEXT = 10_000;
const MAX_POINTS = 10_000;
const MAX_STROKES = 200;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const okFrame = (f: unknown): f is number => typeof f === "number" && Number.isInteger(f) && f >= 0;

/** A new, open review with no comments. */
export const createReview = (init: {
  id: string; title: string; sequenceId: string; fps: number; version?: number | undefined; reviewers?: Reviewer[] | undefined;
}): Review => ({
  id: init.id, title: init.title, sequenceId: init.sequenceId, fps: init.fps, version: init.version ?? 1,
  status: "open", comments: [], reviewers: init.reviewers ?? [],
});

/** Reviewer ids mentioned as `@name` (names compared case-insensitively, spaces as `_` or `.` allowed). */
export const parseMentions = (text: string, people: readonly Author[]): string[] => {
  const out: string[] = [];
  const re = /@([\p{L}\p{N}_.-]+)/gu;
  const norm = (s: string): string => s.toLowerCase().replace(/[\s_.-]+/g, "");
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const tag = norm(m[1] ?? "");
    const p = people.find((x) => norm(x.name) === tag || norm(x.id) === tag);
    if (p && !out.includes(p.id)) out.push(p.id);
  }
  return out;
};

const cleanStrokes = (d: readonly Stroke[] | undefined): Stroke[] | undefined => {
  if (!d) return undefined;
  return d.slice(0, MAX_STROKES).map((s) => {
    const st: Stroke = {
      tool: s.tool, color: String(s.color), width: Math.max(0, Number(s.width) || 0),
      points: s.points.slice(0, MAX_POINTS).map(([x, y]) => [clamp01(x), clamp01(y)] as Point),
    };
    if (s.text !== undefined) st.text = String(s.text).slice(0, MAX_TEXT);
    return st;
  });
};

const mapComment = (r: Review, id: string, fn: (c: Comment) => Comment): Result<Review> => {
  const i = r.comments.findIndex((c) => c.id === id);
  if (i < 0) return { ok: false, error: "no-comment" };
  const comments = r.comments.slice();
  comments[i] = fn(r.comments[i]!);
  return { ok: true, value: { ...r, comments } };
};

/** Adds a comment pinned to a frame (and optionally a range and a drawing). */
export const addComment = (r: Review, input: {
  id: string; author: Author; frame: number; text: string; createdAt: number;
  range?: [number, number] | undefined; drawing?: Stroke[] | undefined;
}): Result<Review> => {
  if (r.status === "closed") return { ok: false, error: "closed" };
  if (!okFrame(input.frame)) return { ok: false, error: "bad-frame" };
  if (input.range && !(okFrame(input.range[0]) && okFrame(input.range[1]) && input.range[1] > input.range[0]))
    return { ok: false, error: "bad-range" };
  if (r.comments.some((c) => c.id === input.id)) return { ok: false, error: "duplicate-id" };
  const text = String(input.text).slice(0, MAX_TEXT);
  const c: Comment = {
    id: input.id, author: input.author, frame: input.frame, text, replies: [], status: "open",
    createdAt: input.createdAt, mentions: parseMentions(text, r.reviewers),
  };
  if (input.range) c.range = [input.range[0], input.range[1]];
  const drawing = cleanStrokes(input.drawing);
  if (drawing) c.drawing = drawing;
  return { ok: true, value: { ...r, comments: [...r.comments, c] } };
};

/** Edits a comment's text, frame, range or drawing (`range: null` / `drawing: null` remove them). */
export const editComment = (r: Review, id: string, patch: {
  text?: string | undefined; frame?: number | undefined;
  range?: [number, number] | null | undefined; drawing?: Stroke[] | null | undefined;
}): Result<Review> => {
  if (patch.frame !== undefined && !okFrame(patch.frame)) return { ok: false, error: "bad-frame" };
  return mapComment(r, id, (c) => {
    const n: Comment = { ...c };
    if (patch.text !== undefined) {
      n.text = String(patch.text).slice(0, MAX_TEXT);
      n.mentions = parseMentions(n.text, r.reviewers);
    }
    if (patch.frame !== undefined) n.frame = patch.frame;
    if (patch.range === null) delete n.range;
    else if (patch.range) n.range = [patch.range[0], patch.range[1]];
    if (patch.drawing === null) delete n.drawing;
    else if (patch.drawing) n.drawing = cleanStrokes(patch.drawing);
    return n;
  });
};

/** Marks a comment resolved (or reopens it). */
export const resolveComment = (r: Review, id: string, resolved = true): Result<Review> =>
  mapComment(r, id, (c) => ({ ...c, status: resolved ? "resolved" : "open" }));

/** Adds a reply to a comment (a reply reopens nothing; resolve state is explicit). */
export const replyTo = (r: Review, id: string, reply: { id: string; author: Author; text: string; createdAt: number }): Result<Review> => {
  if (r.status === "closed") return { ok: false, error: "closed" };
  const text = String(reply.text).slice(0, MAX_TEXT);
  return mapComment(r, id, (c) => ({
    ...c,
    replies: [...c.replies, { id: reply.id, author: reply.author, text, createdAt: reply.createdAt, mentions: parseMentions(text, r.reviewers) }],
  }));
};

/** Removes a comment (or, with `replyId`, one reply). */
export const deleteComment = (r: Review, id: string, replyId?: string): Result<Review> => {
  if (replyId !== undefined) return mapComment(r, id, (c) => ({ ...c, replies: c.replies.filter((x) => x.id !== replyId) }));
  if (!r.comments.some((c) => c.id === id)) return { ok: false, error: "no-comment" };
  return { ok: true, value: { ...r, comments: r.comments.filter((c) => c.id !== id) } };
};

/** Review status from all decisions: closed stays closed; any "changes" → changes; everyone approved → approved. */
export const deriveStatus = (reviewers: readonly Reviewer[], current: ReviewStatus = "open"): ReviewStatus => {
  if (current === "closed") return "closed";
  if (reviewers.some((x) => x.decision === "changes")) return "changes";
  if (reviewers.length > 0 && reviewers.every((x) => x.decision === "approved")) return "approved";
  return "open";
};

/** A reviewer approves or requests changes (`null` withdraws); unknown reviewers are added. */
export const decide = (r: Review, reviewer: Author, decision: Decision | null, at: number): Result<Review> => {
  if (r.status === "closed") return { ok: false, error: "closed" };
  const i = r.reviewers.findIndex((x) => x.id === reviewer.id);
  const base: Reviewer = i >= 0 ? r.reviewers[i]! : { ...reviewer };
  const next: Reviewer = { ...base };
  if (decision) { next.decision = decision; next.decidedAt = at; } else { delete next.decision; delete next.decidedAt; }
  const reviewers = i >= 0 ? r.reviewers.map((x, j) => (j === i ? next : x)) : [...r.reviewers, next];
  return { ok: true, value: { ...r, reviewers, status: deriveStatus(reviewers) } };
};

/** Closes the review (no more comments or decisions). */
export const closeReview = (r: Review): Review => ({ ...r, status: "closed" });

export interface CommentFilter {
  status?: "open" | "resolved" | undefined;
  author?: string | undefined;
  /** Frames [from, to): a comment matches when its frame or range touches them. */
  from?: number | undefined;
  to?: number | undefined;
  text?: string | undefined;
  mention?: string | undefined;
}

/** Comments matching a filter. */
export const filterComments = (cs: readonly Comment[], f: CommentFilter): Comment[] => {
  const q = f.text?.toLowerCase();
  return cs.filter((c) => {
    if (f.status && c.status !== f.status) return false;
    if (f.author && c.author.id !== f.author) return false;
    if (f.mention && !c.mentions.includes(f.mention)) return false;
    const s = c.range ? c.range[0] : c.frame, e = c.range ? c.range[1] : c.frame + 1;
    if (f.from !== undefined && e <= f.from) return false;
    if (f.to !== undefined && s >= f.to) return false;
    if (q && !c.text.toLowerCase().includes(q) && !c.replies.some((x) => x.text.toLowerCase().includes(q))) return false;
    return true;
  });
};

/** Sorted copy: by frame (then time), by creation time, or unresolved first (then frame). */
export const sortComments = (cs: readonly Comment[], by: "frame" | "created" | "unresolved" = "frame"): Comment[] => {
  const byFrame = (a: Comment, b: Comment): number => a.frame - b.frame || a.createdAt - b.createdAt;
  const cmp = by === "created" ? (a: Comment, b: Comment) => a.createdAt - b.createdAt || a.frame - b.frame
    : by === "unresolved" ? (a: Comment, b: Comment) => (a.status === b.status ? 0 : a.status === "open" ? -1 : 1) || byFrame(a, b)
    : byFrame;
  return [...cs].sort(cmp);
};

export interface CommentMarker {
  frame: number;
  count: number;
  /** Color of the first open comment's author (else the first comment's), or the fallback. */
  color: string;
  open: number;
  ids: string[];
}

/** Timeline markers: comments grouped per frame, sorted by frame. */
export const commentMarkers = (cs: readonly Comment[], fallback = "#f5a623"): CommentMarker[] => {
  const by = new Map<number, Comment[]>();
  for (const c of cs) { const l = by.get(c.frame); if (l) l.push(c); else by.set(c.frame, [c]); }
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([frame, l]) => {
    const pick = l.find((c) => c.status === "open") ?? l[0]!;
    return { frame, count: l.length, color: pick.author.color ?? fallback, open: l.filter((c) => c.status === "open").length, ids: l.map((c) => c.id) };
  });
};

// ── Strokes ────────────────────────────────────────────────────────────────────────────────────────────────────────

const segDist2 = (p: Point, a: Point, b: Point): number => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = a[0] + t * dx - p[0], y = a[1] + t * dy - p[1];
  return x * x + y * y;
};

/** Ramer–Douglas–Peucker simplification (iterative, no recursion); keeps the end points. */
export const simplify = (pts: readonly Point[], epsilon: number): Point[] => {
  const n = pts.length;
  if (n < 3) return pts.map((p) => [p[0], p[1]] as Point);
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const e2 = epsilon * epsilon;
  const stack: number[] = [0, n - 1];
  while (stack.length) {
    const b = stack.pop()!, a = stack.pop()!;
    let max = -1, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = segDist2(pts[i]!, pts[a]!, pts[b]!);
      if (d > max) { max = d; idx = i; }
    }
    if (idx >= 0 && max > e2) { keep[idx] = 1; stack.push(a, idx, idx, b); }
  }
  const out: Point[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push([pts[i]![0], pts[i]![1]]);
  return out;
};

export type PathCommand =
  | { type: "M"; p: Point }
  | { type: "L"; p: Point }
  | { type: "C"; c1: Point; c2: Point; p: Point };

/** Smooth path through the points: uniform Catmull-Rom converted to cubic Bézier commands (`tension` 0..1). */
export const smooth = (pts: readonly Point[], tension = 1): PathCommand[] => {
  const n = pts.length;
  if (!n) return [];
  const out: PathCommand[] = [{ type: "M", p: [pts[0]![0], pts[0]![1]] }];
  if (n === 2) out.push({ type: "L", p: [pts[1]![0], pts[1]![1]] });
  if (n < 3) return out;
  const k = tension / 6;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!, p1 = pts[i]!, p2 = pts[i + 1]!, p3 = pts[i + 2] ?? p2;
    out.push({
      type: "C",
      c1: [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k],
      c2: [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k],
      p: [p2[0], p2[1]],
    });
  }
  return out;
};

/** Path commands scaled to a w×h frame as SVG path data (for a <path d>; no markup is built here). */
export const pathData = (cmds: readonly PathCommand[], w: number, h: number): string => {
  const f = (p: Point): string => `${+(p[0] * w).toFixed(2)} ${+(p[1] * h).toFixed(2)}`;
  return cmds.map((c) => (c.type === "C" ? `C${f(c.c1)} ${f(c.c2)} ${f(c.p)}` : `${c.type}${f(c.p)}`)).join("");
};

// ── Review links ───────────────────────────────────────────────────────────────────────────────────────────────────

export interface PasswordHash {
  alg: "PBKDF2-SHA-256";
  iterations: number;
  /** base64url */
  salt: string;
  /** base64url */
  hash: string;
}

export interface ReviewLink {
  token: string;
  reviewId: string;
  expiresAt: number;
  canComment: boolean;
  canDownload: boolean;
  /** Hash only; a plain password is never stored. */
  password?: PasswordHash | undefined;
}

/** Derives `bits` from a password and salt (the app may pass its own; default: SubtleCrypto PBKDF2-SHA-256). */
export type Pbkdf2 = (password: string, salt: Uint8Array, iterations: number, bits: number) => Promise<Uint8Array>;

const b64url = (b: Uint8Array): string => {
  let s = "";
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]!);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64url = (s: string): Uint8Array => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

/** Random bytes from `crypto.getRandomValues` (throws where there is no CSPRNG: never a Math.random fallback). */
export const randomBytes = (n: number): Uint8Array => {
  const c = globalThis.crypto;
  if (!c?.getRandomValues) throw new Error("crypto.getRandomValues unsupported");
  return c.getRandomValues(new Uint8Array(n));
};

/** Default PBKDF2 through SubtleCrypto. */
export const subtlePbkdf2: Pbkdf2 = async (password, salt, iterations, bits) => {
  const s = globalThis.crypto?.subtle;
  if (!s) throw new Error("SubtleCrypto unsupported");
  const key = await s.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const out = await s.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations }, key, bits);
  return new Uint8Array(out);
};

/** Hashes a password for a review link (random 16-byte salt). */
export const hashPassword = async (password: string, opts: { iterations?: number | undefined; pbkdf2?: Pbkdf2 | undefined } = {}): Promise<PasswordHash> => {
  const iterations = opts.iterations ?? 210_000;
  const salt = randomBytes(16);
  const hash = await (opts.pbkdf2 ?? subtlePbkdf2)(password, salt, iterations, 256);
  return { alg: "PBKDF2-SHA-256", iterations, salt: b64url(salt), hash: b64url(hash) };
};

const sameBytes = (a: Uint8Array, b: Uint8Array): boolean => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i]! ^ b[i]!;
  return d === 0;
};

/** Checks a password against a stored hash (constant-time compare). */
export const verifyPassword = async (password: string, h: PasswordHash, pbkdf2: Pbkdf2 = subtlePbkdf2): Promise<boolean> => {
  if (!h || h.alg !== "PBKDF2-SHA-256" || !(h.iterations > 0 && h.iterations <= 10_000_000)) return false;
  let salt: Uint8Array, want: Uint8Array;
  try { salt = unb64url(h.salt); want = unb64url(h.hash); } catch { return false; }
  return sameBytes(await pbkdf2(password, salt, h.iterations, want.length * 8), want);
};

/** A new share link: 32 random bytes as a base64url token; an optional password is stored as its hash. */
export const createLink = async (opts: {
  reviewId: string; now: number; ttlMs: number; canComment?: boolean | undefined; canDownload?: boolean | undefined;
  password?: string | undefined; iterations?: number | undefined; pbkdf2?: Pbkdf2 | undefined;
}): Promise<ReviewLink> => {
  const link: ReviewLink = {
    token: b64url(randomBytes(32)), reviewId: opts.reviewId, expiresAt: opts.now + opts.ttlMs,
    canComment: opts.canComment ?? true, canDownload: opts.canDownload ?? false,
  };
  if (opts.password) link.password = await hashPassword(opts.password, { iterations: opts.iterations, pbkdf2: opts.pbkdf2 });
  return link;
};

export type LinkAccess = { ok: true; canComment: boolean; canDownload: boolean } | { ok: false; error: "expired" | "password" | "token" };

/** Opens a link: the token must match, not be expired, and the password (if any) must verify. */
export const openLink = async (link: ReviewLink, token: string, now: number, password?: string, pbkdf2?: Pbkdf2): Promise<LinkAccess> => {
  const enc = new TextEncoder();
  if (!sameBytes(enc.encode(String(token)), enc.encode(link.token))) return { ok: false, error: "token" };
  if (now >= link.expiresAt) return { ok: false, error: "expired" };
  if (link.password && (password === undefined || !(await verifyPassword(password, link.password, pbkdf2)))) return { ok: false, error: "password" };
  return { ok: true, canComment: link.canComment, canDownload: link.canDownload };
};

/** Extends a link's expiry (never shortens below now). */
export const renewLink = (link: ReviewLink, now: number, ttlMs: number): ReviewLink => ({ ...link, expiresAt: Math.max(link.expiresAt, now + ttlMs) });

// ── Export ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** SMPTE-like non-drop timecode of a frame (HH:MM:SS:FF). */
const tc = (frame: number, fps: number): string => {
  const r = Math.max(1, Math.round(fps));
  const ff = frame % r, s = Math.floor(frame / r);
  const p = (v: number): string => String(v).padStart(2, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}:${p(ff)}`;
};

/** One CSV cell: quoted, and spreadsheet formulas neutralised (a leading = + - @ tab or CR gets a quote mark). */
const cell = (v: unknown): string => {
  let s = v === undefined || v === null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

/** Comments (and replies, as indented rows) as CSV, sorted by frame. */
export const exportCsv = (r: Review): string => {
  const rows = [["#", "Timecode", "Frame", "End frame", "Author", "Status", "Text", "Replies", "Created"].map(cell).join(",")];
  sortComments(r.comments).forEach((c, i) => {
    rows.push([i + 1, tc(c.frame, r.fps), c.frame, c.range?.[1] ?? "", c.author.name, c.status, c.text, c.replies.length,
      new Date(c.createdAt).toISOString()].map(cell).join(","));
    for (const x of c.replies) rows.push(["", "", "", "", x.author.name, "reply", x.text, "", new Date(x.createdAt).toISOString()].map(cell).join(","));
  });
  return rows.join("\r\n") + "\r\n";
};

/** Comments as markers (time = frame / fps; a range becomes a duration). Resolved ones only with `all`. */
export const toMarkers = (r: Review, all = false): Marker[] =>
  sortComments(r.comments).filter((c) => all || c.status === "open").map((c) => {
    const m: Marker = { id: `review-${r.id}-${c.id}`, time: c.frame / r.fps, label: `${c.author.name}: ${c.text}`.slice(0, 200), kind: "marker" };
    if (c.author.color) m.color = c.author.color;
    if (c.range) m.duration = (c.range[1] - c.range[0]) / r.fps;
    return m;
  });

/** Writes the review's markers onto its project, replacing the ones an earlier export of this review wrote. */
export const markersOntoSequence = (s: Project, r: Review, all = false): Project => {
  const prefix = `review-${r.id}-`;
  const kept = (s.markers ?? []).filter((m) => !m.id.startsWith(prefix));
  return { ...s, markers: [...kept, ...toMarkers({ ...r, fps: r.fps || s.fps }, all)].sort((a, b) => a.time - b.time) };
};
