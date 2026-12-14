// A model is an ordered collection of convex prisms. The camera provides
// normalized UV coordinates. Only the upper faces have observed texture.
import { align, apply, clamp } from "./vision.js";
const cross = ([x, y], [a, b], [c, d]) => (a - x) * (d - y) - (b - y) * (c - x);
export function hull(points) {
  const p = points.slice().sort(([x, y], [a, b]) => x - a || y - b);
  const half = (arr) => {
    const out = [];
    for (const pt of arr) {
      while (out.length >= 2 && cross(out.at(-2), out.at(-1), pt) <= 0)
        out.pop();
      out.push(pt);
    }
    out.pop();
    return out;
  };
  return half(p).concat(half(p.reverse()));
}
export function rectangle(x0, y0, x1, y1) {
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
}
const full = () => rectangle(0, 0, 1, 1);
export function silhouette(A) {
  const { l, w, h } = A,
    corners = [l[0], l[w - 1], l[w * (h - 1)], l[w * h - 1]].sort(
      (a, b) => a - b,
    );
  if (corners[3] - corners[0] > 35) return full();
  const pts = [];
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const k = x + y * w;
      if (
        Math.abs(l[k] - corners[1]) > 47 &&
        Math.abs(l[k + 1] - corners[1]) > 36
      )
        pts.push([x, y]);
    }
  return pts.length > w * h * 0.14
    ? hull(region(pts, w, h, null).map(([x, y]) => [x / w, y / h]))
    : full();
}
const percentile = (a, q) => a[Math.floor((a.length - 1) * q)];
// Strongly changed pixels are clustered by density. Attach each mask to
// the closest marker so an unrelated hand or tool cannot expand its hull.
function region(pts, w, h, pin) {
  if (pts.length < 18) return pts;
  const mask = new Uint8Array(w * h),
    used = new Uint8Array(w * h),
    groups = [];
  for (const [x, y] of pts) mask[x + y * w] = 1;
  for (const [x, y] of pts) {
    const i = x + y * w;
    let count = 0;
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++) if (mask[i + a + b * w]) count++;
    if (count >= 9) used[i] = 1;
  }
  for (const [x, y] of pts) {
    const start = x + y * w;
    if (!used[start]) continue;
    const queue = [start],
      points = [];
    used[start] = 0;
    let dist = Infinity;
    for (let i = 0; i < queue.length; i++) {
      const k = queue[i],
        u = k % w,
        v = Math.floor(k / w);
      points.push([u, v]);
      if (pin)
        dist = Math.min(dist, Math.hypot(u - pin[0] * w, v - pin[1] * h));
      for (let a = -2; a <= 2; a++)
        for (let b = -2; b <= 2; b++) {
          const j = k + a + b * w;
          if (used[j]) {
            queue.push(j);
            used[j] = 0;
          }
        }
    }
    if (points.length > 7)
      groups.push({
        points,
        score: points.length / (1 + (pin ? dist / 8 : 0) ** 2),
      });
  }
  groups.sort((a, b) => b.score - a.score);
  return groups[0]?.points || pts;
}
export function estimate(A, B, s) {
  const { w, h } = A,
    t = align(A, B, true);
  const fallback = () => ({
    polys: [silhouette(A)],
    type: "Frame outline",
    matches: t.count,
  });
  if (!t.ok || w !== B.w || h !== B.h) return fallback();
  const pins = s.qty > 1 && s.pins.length === s.qty ? s.pins : [];
  const sets = Array.from({ length: pins.length || 1 }, () => []);
  let n = 0;
  // Robust against one-pixel registration error and small exposure shifts.
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const [u, v] = apply(t, x, y),
        a = Math.round(u),
        b = Math.round(v);
      if (a < 1 || b < 1 || a >= w - 1 || b >= h - 1) continue;
      const i = (x + y * w) * 4,
        j = a + b * w;
      let diff = Infinity;
      for (const d of [0, 1, -1, w, -w, w + 1, w - 1, 1 - w, -1 - w]) {
        const k = (j + d) * 4;
        diff = Math.min(
          diff,
          Math.abs(A.data[i] - B.data[k]) +
            Math.abs(A.data[i + 1] - B.data[k + 1]) +
            Math.abs(A.data[i + 2] - B.data[k + 2]),
        );
        if (diff < 84) break;
      }
      if (diff < 84) continue;
      n++;
      let index = 0,
        best = Infinity;
      for (let m = 0; m < pins.length; m++) {
        const [px, py] = pins[m],
          dist = (px * w - x) ** 2 + (py * h - y) ** 2;
        if (dist < best) {
          index = m;
          best = dist;
        }
      }
      sets[index].push([x, y]);
    }
  if (n > w * h * 0.55 || (n > w * h * 0.09 && t.count < 12) || n < 5)
    return fallback();
  const polys = [];
  for (const [index, points] of sets.entries()) {
    const pts = region(points, w, h, pins[index] || s.pins[0]);
    if (pts.length < 4) continue;
    // Trim sparse outliers, then take the convex envelope of dense changes.
    const X = pts.map((a) => a[0]).sort((a, b) => a - b),
      Y = pts.map((a) => a[1]).sort((a, b) => a - b);
    const lo = pts.length > 70 ? 0.018 : 0;
    const minX = percentile(X, lo),
      maxX = percentile(X, 1 - lo),
      minY = percentile(Y, lo),
      maxY = percentile(Y, 1 - lo);
    const pad = pts.length > 100 ? 2 : 1;
    const corners = pts.filter(
      ([x, y]) => x >= minX && x <= maxX && y >= minY && y <= maxY,
    );
    if (!corners.length) continue;
    const outline = hull(corners);
    if (outline.length < 3) continue;
    polys.push(
      hull(
        outline.flatMap(([x, y]) =>
          rectangle(
            clamp((x - pad) / w),
            clamp((y - pad) / h),
            clamp((x + pad) / w),
            clamp((y + pad) / h),
          ),
        ),
      ),
    );
  }
  return polys.length
    ? { polys, type: "Change contours", matches: t.count }
    : fallback();
}
// Use the separating axis theorem to find the minimum supported elevation
// of each part. Parts that do not overlap can sit side by side.
export function overlaps(a, b) {
  for (const poly of [a, b])
    for (let i = 0; i < poly.length; i++) {
      const [x, y] = poly[i],
        [u, v] = poly[(i + 1) % poly.length];
      const dot = ([px, py]) => (v - y) * px - (u - x) * py;
      const A = a.map(dot),
        B = b.map(dot);
      if (Math.max(...A) <= Math.min(...B) || Math.max(...B) <= Math.min(...A))
        return false;
    }
  return true;
}
export function stack(layers) {
  const placed = [];
  for (const row of layers.slice().reverse()) {
    let floor = 0;
    for (const prev of placed)
      if (row.polys.some((a) => prev.polys.some((b) => overlaps(a, b))))
        floor = Math.max(floor, prev.top);
    row.top = floor + row.depth;
    placed.push(row);
  }
  return placed;
}
