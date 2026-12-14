// Choose frames for human review. Even a clean pair of frames is not evidence
// of how many parts came off, or whether the action was a removal.
import { align, apply, motion, settled, majorFrames, clamp } from "./vision.js";
const median = (a) => a.sort((x, y) => x - y)[a.length >> 1] || 0;
export function intervals(seconds) {
  return Math.min(
    640,
    Math.max(
      10,
      Math.min(48, Math.ceil(seconds * 16)),
      Math.min(320, Math.ceil(seconds * 3)),
      Math.ceil(seconds * 1.4),
    ),
  );
}

// Only trim broad, paired dark bands. Measure across time to ignore
// occasional titles. Keep a thin margin so boundary pixels aren't clipped.
export function bands(probes) {
  const { w, h } = probes[0];
  function inset(rows) {
    const size = rows ? h : w,
      span = rows ? w : h;
    function edge(back) {
      for (let i = 0; i < Math.floor(size * 0.41); i++) {
        const p = back ? size - i - 1 : i;
        const dark = probes.map((f) => {
          let n = 0;
          for (let k = 0; k < span; k++)
            if (f.l[rows ? p * w + k : k * w + p] < 20) n++;
          return n / span;
        });
        if (median(dark) < 0.78) return i;
      }
      return 0;
    }
    const a = edge(false),
      b = edge(true);
    return Math.min(a, b) > size * 0.05 && Math.abs(a - b) < size * 0.04
      ? (Math.min(a, b) - 1) / size
      : 0;
  }
  const x = inset(false),
    y = inset(true);
  if (!x && !y) return null;
  return { x, y, w: 1 - 2 * x, h: 1 - 2 * y };
}

// Compare only overlapping scene content. Absorb global brightness changes
// and allow an extra pixel of uncertainty at high-contrast edges.
function translation({ w, h, l }, B) {
  // A sparse signed gradient image is invariant to an additive exposure
  // shift. A bounded search avoids matching a repeating pattern far away.
  const r = Math.min(18, Math.floor(Math.min(w, h) * 0.19)),
    points = [];
  for (let y = r + 1; y < h - r - 1; y += 3)
    for (let x = r + 1; x < w - r - 1; x += 3) {
      const i = y * w + x,
        a = l[i + 1] - l[i - 1],
        b = l[i + w] - l[i - w];
      if (Math.abs(a) + Math.abs(b) > 24) points.push([i, a, b]);
    }
  if (points.length < 14) return null;
  const v = B.l;
  let low = Infinity,
    best;
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++) {
      const k = y * w + x;
      let s = 0;
      for (const [i, a, b] of points) {
        const j = i + k;
        s += Math.min(
          100,
          Math.abs(v[j + 1] - v[j - 1] - a) + Math.abs(v[j + w] - v[j - w] - b),
        );
        if (s >= low) break;
      }
      if (s < low) {
        low = s;
        best = { a: 1, b: 0, x, y };
      }
    }
  return low / points.length < 43 ? best : null;
}
function compensated(A, B) {
  const t = translation(A, B) || align(A, B, true);
  if (t.ok === false) return null;
  const { l, w, h } = A,
    other = B.l,
    shifts = [];
  for (let y = 4; y < h - 4; y += 5)
    for (let x = 4; x < w - 4; x += 5) {
      const [a, b] = apply(t, x, y),
        u = Math.round(a),
        v = Math.round(b);
      if (u > 0 && v > 0 && u < w - 1 && v < h - 1)
        shifts.push(other[v * w + u] - l[y * w + x]);
    }
  const delta = median(shifts);
  let changed = 0,
    seen = 0,
    peak = 0,
    recolored = 0;
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const u = Math.round(x * t.a - y * t.b + t.x),
        v = Math.round(y * t.a + x * t.b + t.y);
      if (u < 2 || v < 2 || u >= w - 2 || v >= h - 2) continue;
      const j = v * w + u,
        value = l[y * w + x] + delta;
      seen++;
      // Cuts between different surfaces can have almost identical luma.
      const p = 4 * (y * w + x),
        q = 4 * j;
      if (Math.abs(A.data[p] - A.data[p + 2] - B.data[q] + B.data[q + 2]) > 65)
        recolored++;
      if (Math.abs(other[j] - value) < 32) continue;
      // An isolated screw can fit within the uncertainty window. Preserve
      // a strong, consistent contrast shift over its whole neighbourhood.
      let sum = 0;
      for (let row = -w; row <= w; row += w)
        for (let k = row - 1; k <= row + 1; k++)
          sum += other[j + k] - l[y * w + x + k] - delta;
      peak = Math.max(peak, Math.abs(sum));
      const lo = Math.min(
        other[j],
        other[j - 1],
        other[j + 1],
        other[j - w],
        other[j + w],
        other[j - w - 1],
        other[j - w + 1],
        other[j + w - 1],
        other[j + w + 1],
      );
      const hi = Math.max(
        other[j],
        other[j - 1],
        other[j + 1],
        other[j - w],
        other[j + w],
        other[j - w - 1],
        other[j - w + 1],
        other[j + w - 1],
        other[j + w + 1],
      );
      if (value < lo - 30 || value > hi + 30) changed++;
    }
  if (recolored > seen * 0.28) return 1;
  return Math.max(peak > 485 ? 0.01 : 0, changed / Math.max(seen, 1));
}

function detail({ w, h, l }) {
  let n = 0;
  for (let y = 1; y < h; y += 2)
    for (let x = 1; x < w; x += 2) {
      const j = y * w + x;
      n += Math.min(90, Math.abs(l[j] - l[j - 1]) + Math.abs(l[j] - l[j - w]));
    }
  return (n * 4) / (w * h);
}
function movingPicks(frames, seconds, d, group, distances) {
  const sharp = frames.map(detail),
    typical = median(sharp.slice()) || 1;
  // Divide the timeline near strong scene boundaries. Within each window
  // prefer a textured view that is quiet on BOTH sides of the chosen frame.
  const last = frames.length - 1,
    count = clamp(Math.ceil(seconds / (group ? 12 : 4)), 3, group ? 16 : 32);
  const gap = last / count;
  const edges = [0];
  for (let k = 1; k < count; k++) {
    let best = Math.round(k * gap);
    for (let i = Math.ceil((k - 0.28) * gap); i < (k + 0.28) * gap; i++)
      if (d[i] > Math.max(0.28, d[best])) best = i;
    edges.push(best);
  }
  edges.push(last + 1);
  const out = [];
  for (let k = 0; k < count; k++) {
    let best = -1,
      score = -Infinity;
    for (let i = edges[k]; i < edges[k + 1]; i++) {
      if (sharp[i] < Math.max(0.6, typical * 0.22) || distances?.[i] > 38)
        continue;
      const instability = Math.max(d[i] ?? 0, d[i + 1] ?? 0);
      const s =
        Math.min(sharp[i] / typical, 1.6) /
        (1 + 7 * instability + (distances?.[i] || 0) * 0.04);
      if (s > score) {
        score = s;
        best = i;
      }
    }
    if (
      best >= 0 &&
      (!out.length || motion(frames[out.at(-1)], frames[best]) > 0.003)
    )
      out.push(best);
  }
  return out;
}

// Within a calm interval, try to hand the part detector the closest
// camera position to the last accepted still. Never warp the source image.
function closestView(frames, previous, first, end) {
  let best = Math.floor((first + end - 1) / 2),
    cost = Infinity;
  if (previous == null) return best;
  const a = frames[previous];
  for (let i = first; i < end; i += Math.ceil((end - first) / 8)) {
    const b = frames[i],
      t = translation(a, b);
    if (!t) continue;
    const value =
      Math.hypot(t.x, t.y) + Math.abs(i - (first + end - 1) / 2) * 0.2;
    if (value < cost) {
      cost = value;
      best = i;
    }
  }
  return best;
}

export function selectFrames(frames, seconds, group = false, mode = "auto") {
  const raw = settled(frames).filter((i) => detail(frames[i]) > 0.35);
  const last = frames.length - 1;
  const d = frames.map((f, i) => (i ? motion(frames[i - 1], f) : 0));
  const gaps = [...raw, last].map((i, k) => i - (k ? raw[k - 1] : 0));
  const sparse =
    raw.length < 2 ||
    Math.max(...gaps) > 0.67 * last ||
    (raw.length < 6 && d.filter((x) => x > 0.09).length > last * 0.54);
  if (mode === "steady" || (mode === "auto" && !sparse)) {
    // A long pause in time-lapse footage can contain a tiny but deliberate
    // change. Preserve it when most samples are still.
    const groupCuts =
      group && d.filter((x) => x < 0.001).length < frames.length * 0.85;
    return {
      indices: groupCuts ? majorFrames(frames, raw) : raw,
      method: "steady",
    };
  }
  if (
    Math.max(...d) < 0.004 ||
    !frames.some((f) => motion(frames[0], f) > 0.005)
  )
    return { indices: raw, method: "steady" };
  if (mode === "auto" && frames.length <= 160 && raw.length < 2) {
    const scores = frames.map((f, i) =>
      i ? compensated(frames[i - 1], f) : 0,
    );
    const stable = scores.filter((x) => x != null && x < 0.001);
    if (stable.length > 0.64 * frames.length) {
      const indices = [];
      let start = 0;
      const cutoff = Math.max(0.002, median(stable) * 7);
      for (let i = 1; i <= frames.length; i++) {
        if (scores[i] != null && scores[i] < cutoff) continue;
        if (i - start >= 3) {
          const prev = indices.at(-1);
          const pick = closestView(frames, prev, start, i);
          if (
            prev == null ||
            (compensated(frames[prev], frames[pick]) ?? 1) >= cutoff
          )
            indices.push(pick);
        }
        start = i;
      }
      return { indices, method: "compensated" };
    }
  }
  return { indices: movingPicks(frames, seconds, d, group), method: "review" };
}

// Compare the periphery in a coarse spatial grid. A hand over the product
// should not veto a shot. Chroma distinguishes different tables even as
// automatic exposure moves all channels together.
function background({ w, h, data }) {
  const v = [];
  for (let j = 0; j < 6; j++)
    for (let i = 0; i < 8; i++) {
      if (i > 0 && i < 7 && j > 0 && j < 5) continue;
      let r = 0,
        g = 0,
        b = 0,
        n = 0;
      for (let y = Math.floor((j * h) / 6); y < ((j + 1) * h) / 6; y += 2)
        for (let x = Math.floor((i * w) / 8); x < ((i + 1) * w) / 8; x += 2) {
          const k = 4 * (y * w + x);
          r += data[k];
          g += data[k + 1];
          b += data[k + 2];
          n++;
        }
      v.push([(r - g) / n, (b - g) / n, (r + 2 * g + b) / (4 * n)]);
    }
  return v;
}
export function matchView(frames, anchor, seconds, group) {
  const ref = background(anchor);
  const distances = frames.map((f) => {
    const edge = background(f);
    return median(
      edge.map(([r, b, l], i) => {
        const [R, B, L] = ref[i];
        return Math.hypot(r - R, b - B, (l - L) * 0.48);
      }),
    );
  });
  const d = frames.map((f, i) => (i ? motion(frames[i - 1], f) : 0));
  return movingPicks(frames, seconds, d, group, distances);
}
