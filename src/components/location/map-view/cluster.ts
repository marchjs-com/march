// Point clustering of MapView: greedy grid clustering per zoom. Points closer than `radius` screen px at a zoom join one
// cluster centred on their mean; the first point (input order) seeds each cluster, so the result is stable while the
// points stay the same. Positions are unit-square Web Mercator (geo.ts mercator).

/** A point to cluster: its id and unit-square position. */
export interface ClusterPoint { id: string; x: number; y: number }
/** A group of points shown as one bubble (or one point alone). */
export interface Cluster<T extends ClusterPoint = ClusterPoint> {
  /** Stable while the same points form it: "m:<id>" for one point, "c:<first id>:<count>" for a group. */
  key: string;
  x: number;
  y: number;
  members: T[];
}

/** Cluster points at a zoom: those within `radius` px (default 48) of a seed join it. */
export function clusterPoints<T extends ClusterPoint>(points: readonly T[], zoom: number, radius = 48, tileSize = 256): Cluster<T>[] {
  const w = tileSize * 2 ** zoom, cell = Math.max(1, radius);
  const grid = new Map<string, number[]>();
  const px = points.map((p) => [p.x * w, p.y * w] as const);
  px.forEach(([x, y], i) => { const k = `${Math.floor(x / cell)},${Math.floor(y / cell)}`; const l = grid.get(k); if (l) l.push(i); else grid.set(k, [i]); });
  const used = new Uint8Array(points.length);
  const out: Cluster<T>[] = [];
  for (let i = 0; i < points.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const [x0, y0] = px[i]!, cx0 = Math.floor(x0 / cell), cy0 = Math.floor(y0 / cell);
    const members = [points[i]!];
    for (let gx = cx0 - 1; gx <= cx0 + 1; gx++) for (let gy = cy0 - 1; gy <= cy0 + 1; gy++) {
      for (const j of grid.get(`${gx},${gy}`) ?? []) {
        if (used[j]) continue;
        const [x, y] = px[j]!;
        if ((x - x0) ** 2 + (y - y0) ** 2 <= radius * radius) { used[j] = 1; members.push(points[j]!); }
      }
    }
    let sx = 0, sy = 0;
    for (const m of members) { sx += m.x; sy += m.y; }
    out.push({ key: members.length === 1 ? `m:${members[0]!.id}` : `c:${members[0]!.id}:${members.length}`, x: sx / members.length, y: sy / members.length, members });
  }
  return out;
}
