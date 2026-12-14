// In-browser visual notebook. All coordinates in the public API are fractions
// of the image unless explicitly described as analysis pixels.
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export function picture(data, w, h) {
  const l = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < l.length; i++, j += 4)
    l[i] = (data[j] + data[j + 1] * 2 + data[j + 2]) >> 2;
  return { data, w, h, l };
}
export function sample(src, w = 240, h = 0, crop = null, smooth = false) {
  const c = document.createElement("canvas");
  const r = (src.videoHeight || src.height) / (src.videoWidth || src.width);
  c.width = w;
  c.height = h || Math.round(w * r);
  const g = c.getContext("2d", { willReadFrequently: true });
  if (smooth) g.imageSmoothingQuality = "high";
  if (crop)
    g.drawImage(
      src,
      crop.x * src.videoWidth,
      crop.y * src.videoHeight,
      crop.w * src.videoWidth,
      crop.h * src.videoHeight,
      0,
      0,
      c.width,
      c.height,
    );
  else g.drawImage(src, 0, 0, c.width, c.height);
  return picture(
    g.getImageData(0, 0, c.width, c.height).data,
    c.width,
    c.height,
  );
}
const identity = { a: 1, b: 0, x: 0, y: 0, ok: false, count: 0 };
export function apply(t, x, y) {
  return [x * t.a - y * t.b + t.x, x * t.b + y * t.a + t.y];
}
const median = (arr) => arr.sort((a, b) => a - b)[arr.length >> 1] ?? 0;
// Find textured, spatially distributed points. A locally distinct runner-up
// and geometric agreement are both needed to lock onto the work surface.
function features({ l, w, h }) {
  let out = [];
  const size = Math.max(14, Math.round(Math.max(w, h) / 11));
  for (let y = 7; y < h - 7; y += size)
    for (let x = 7; x < w - 7; x += size) {
      let max = 0,
        point;
      for (let j = y; j < Math.min(h - 7, y + size); j += 2)
        for (let i = x; i < Math.min(w - 7, x + size); i += 2) {
          let k = j * w + i,
            sx = 0,
            sy = 0,
            xy = 0;
          for (const off of [-w - 1, w + 1, w - 1, 1 - w, 0]) {
            const dx = l[k + off - 1] - l[k + off + 1],
              dy = l[k + off - w] - l[k + off + w];
            sx += dx * dx;
            sy += dy * dy;
            xy += dx * dy;
          }
          const strength = (sx * sy - xy * xy) / (sx + sy + 1);
          if (strength > max) {
            max = strength;
            point = [i, j];
          }
        }
      if (max > 450) out.push(point);
    }
  return out;
}
function matcher(A, B, offsets, x, y, range, step, w, h) {
  const l = A.l,
    r = B.l,
    idx = x + w * y,
    anchor = l[idx];
  let best = 1e7,
    second = 1e7,
    u = 0,
    v = 0;
  function probe(a, b) {
    let i = b * w + a,
      d = 0;
    const delta = clamp(r[i] - anchor, -18, 18);
    for (const j of offsets) {
      d += Math.min(65, Math.abs(l[idx + j] - r[i + j] + delta));
      if (d >= second) return;
    }
    if (d < best) {
      if (Math.abs(a - u) + Math.abs(b - v) > 4) second = best;
      best = d;
      u = a;
      v = b;
    } else if (d < second && Math.abs(a - u) + Math.abs(b - v) > 4) second = d;
  }
  for (let b = y - range; b <= y + range; b += step)
    if (b >= 6 && b < h - 6)
      for (let a = x - range; a <= x + range; a += step)
        if (a >= 6 && a < w - 6) probe(a, b);
  const x0 = u,
    y0 = v;
  if (step > 1)
    for (let b = Math.max(6, y0 - 2); b <= Math.min(h - 7, y0 + 2); b++)
      for (let a = Math.max(6, x0 - 2); a <= Math.min(w - 7, x0 + 2); a++)
        probe(a, b);
  if (best / offsets.length < 22 && best < second * 0.88) return [x, y, u, v];
}
// Fit a bounded similarity transform from A to B. Full perspective, large
// camera changes and out-of-plane rotations must be handled by the operator.
export function align(A, B, wide = false) {
  const { w, h } = A;
  if (w !== B.w || h !== B.h) return { ...identity };
  const points = features(A),
    pairs = [],
    offsets = [];
  for (let y = -5; y <= 5; y += 2)
    for (let x = -5; x <= 5; x += 2) offsets.push(y * w + x);
  for (const [x, y] of points) {
    const m = matcher(A, B, offsets, x, y, wide ? 26 : 10, 2, w, h);
    if (m) pairs.push(m);
  }
  let best = [];
  for (let i = 0; i < pairs.length; i++)
    for (let j = i + 1; j < pairs.length; j++) {
      const [x, y, u, v] = pairs[i],
        [p, q, r, s] = pairs[j];
      const dx = p - x,
        dy = q - y,
        du = r - u,
        dv = s - v,
        d = dx * dx + dy * dy;
      if (d < (0.18 * Math.max(w, h)) ** 2) continue;
      const a = (dx * du + dy * dv) / d,
        b = (dx * dv - dy * du) / d;
      if (Math.abs(b) > 0.18 || a < 0.84 || a > 1.16) continue;
      const tx = u - x * a + y * b,
        ty = v - y * a - x * b;
      const inliers = pairs.filter(
        ([x, y, u, v]) =>
          (x * a - y * b + tx - u) ** 2 + (x * b + y * a + ty - v) ** 2 < 4.6,
      );
      if (inliers.length > best.length) best = inliers;
      if (best.length > pairs.length * 0.83) break;
    }
  if (best.length < Math.max(6, points.length * 0.14)) return { ...identity };
  let X = 0,
    Y = 0,
    U = 0,
    V = 0,
    n = best.length;
  for (const [x, y, u, v] of best) {
    X += x / n;
    Y += y / n;
    U += u / n;
    V += v / n;
  }
  let aa = 0,
    bb = 0,
    d = 0,
    minX = w,
    minY = h,
    maxX = 0,
    maxY = 0;
  for (const [x, y, u, v] of best) {
    aa += (x - X) * (u - U) + (y - Y) * (v - V);
    bb += (x - X) * (v - V) - (y - Y) * (u - U);
    d += (x - X) ** 2 + (y - Y) ** 2;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  if (maxX - minX < w * 0.34 || maxY - minY < h * 0.27) return { ...identity };
  const a = aa / d,
    b = bb / d;
  return {
    a,
    b,
    x: U - a * X + b * Y,
    y: V - b * X - a * Y,
    ok: true,
    count: n,
  };
}
function color(A, i, B, j) {
  const a = A.data,
    b = B.data;
  return (
    (Math.abs(a[i] - b[j]) +
      Math.abs(a[i + 1] - b[j + 1]) +
      Math.abs(a[i + 2] - b[j + 2])) /
    3
  );
}
// Coarse motion score used only to pick reviewable stills. Group adjacent
// calm samples and reject brief excursions back to the same scene.
export function motion(A, B) {
  const { w, h, l } = A;
  if (B.w !== w || B.h !== h) return 1;
  let count = 0,
    total = 0;
  for (let i = 0; i < l.length; i += 2) {
    if (Math.abs(l[i] - B.l[i]) > 18 || color(A, i * 4, B, i * 4) > 24) count++;
    total++;
  }
  return count / total;
}
export function settled(frames, sensitivity = 1) {
  if (frames.length < 2) return frames.map((_, i) => i);
  const d = frames.map((f, i) => (i ? motion(frames[i - 1], f) : 0));
  const calm = clamp(median(d.slice(1)) * 0.45, 0.004, 0.009);
  // When a small step is bracketed by still frames it can fall below
  // the general hand-motion threshold. Split on an isolated local spike.
  const boundary = d.map(
    (x, i) =>
      x > calm ||
      (x > 0.0007 / sensitivity &&
        x > 4 * Math.max(d[i - 1] || 0, d[i + 1] || 0)),
  );
  let runs = [];
  for (let i = 1; i < d.length; ) {
    if (boundary[i]) {
      i++;
      continue;
    }
    const start = i - 1;
    while (i < d.length && !boundary[i]) i++;
    const end = i - 1;
    let index = Math.floor((start + end) / 2);

    if (end - start >= 2 || frames.length < 12)
      runs.push({ index, start, end });
  }
  if (!runs.length) return [];
  let picks = [];
  for (const r of runs) {
    const prev = picks.at(-1);
    if (
      prev &&
      motion(frames[prev.index], frames[r.index]) < 0.00065 / sensitivity
    )
      continue;
    const prior = picks.at(-2);
    if (
      prior &&
      motion(frames[prior.index], frames[r.index]) < 0.00065 / sensitivity &&
      prev.end - prev.start <= 4
    ) {
      picks.pop();
      continue;
    }
    picks.push(r);
  }
  return picks.map((x) => x.index);
}
// Measure persistent visual changes in reference coordinates. Keep separate
// local islands so multiple detached fasteners can be reviewed individually.
export function changes(A, B) {
  const { w, h } = A;
  const t = align(A, B, true);
  const bins = new Float32Array(w * h);
  let total = 0;
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const [u, v] = apply(t, x, y),
        a = Math.round(u),
        b = Math.round(v);
      if (a < 1 || a >= w - 1 || b < 1 || b >= h - 1) continue;
      const k = x + y * w,
        j = a + b * w;
      let d = color(A, k * 4, B, j * 4);
      if (d < 26) continue;
      for (const offset of [-1, 1, -w, w])
        d = Math.min(d, color(A, k * 4, B, 4 * (j + offset)) * 1.1);
      if (d > 26) {
        bins[k] = d;
        total++;
      }
    }
  const seen = new Uint8Array(w * h),
    islands = [];
  for (let k = 0; k < bins.length; k++) {
    if (!bins[k] || seen[k]) continue;
    const q = [k];
    seen[k] = 1;
    let x0 = w,
      y0 = h,
      x1 = 0,
      y1 = 0,
      s = 0,
      X = 0,
      Y = 0;
    for (let i = 0; i < q.length; i++) {
      const p = q[i],
        x = p % w,
        y = Math.floor(p / w);
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
      s += bins[p];
      X += bins[p] * x;
      Y += bins[p] * y;
      for (let j = -2; j <= 2; j++)
        for (let a = -2; a <= 2; a++) {
          const n = p + j * w + a;
          if (bins[n] && !seen[n]) {
            q.push(n);
            seen[n] = 1;
          }
        }
    }
    if (q.length >= 4 && s > 155)
      islands.push({
        x0,
        y0,
        x1,
        y1,
        s,
        n: q.length,
        p: [X / s / w, Y / s / h],
      });
  }
  islands.sort((a, b) => b.s - a.s);
  const top = islands[0],
    area = total / w / h;
  if (!top || area > 0.46 || (!t.ok && area > 0.14))
    return {
      pins: [],
      area,
      locked: t.ok,
      kind: top ? "View change" : "Check frame",
    };
  if (t.ok && area > 0.095) {
    const many = repeated(B, bins, t);
    if (many.length)
      return { pins: many, area, locked: true, kind: "Repeated parts" };
  }
  let keep = islands.filter((b) => b.s > top.s * 0.24).slice(0, 12);
  const small = keep.every(
    (r) => r.x1 - r.x0 < w * 0.085 && r.y1 - r.y0 < h * 0.105,
  );
  if (!small && keep.length > 1 && keep.some((r) => r.n > 70))
    keep = keep.filter((b) => b.n > 45);
  // The centroid of a hollow part often falls inside its cutout.
  // Project it onto an actual patch of changed material.
  const pins = keep.map((b) => {
    const X = b.p[0] * w,
      Y = b.p[1] * h;
    if (small || bins[Math.round(Y) * w + Math.round(X)]) return b.p;
    let best = Infinity,
      p = b.p;
    for (let y = b.y0; y <= b.y1; y += 2)
      for (let x = b.x0; x <= b.x1; x += 2) {
        if (!bins[x + w * y]) continue;
        let count = 0;
        for (let u = -6; u <= 6; u += 2)
          for (let v = -6; v <= 6; v += 2)
            if (bins[x + u + (y + v) * w]) count++;
        const score = Math.hypot(x - X, y - Y) + (49 - count) * 0.77;
        if (score < best) {
          best = score;
          p = [x / w, y / h];
        }
      }
    return p;
  });
  const compact =
    small &&
    keep.length >= 2 &&
    keep.every((r) => {
      const a = r.x1 - r.x0 + 1,
        b = r.y1 - r.y0 + 1;
      return (
        Math.min(a, b) / Math.max(a, b) > 0.55 &&
        r.n / a / b > 0.28 &&
        r.n > 6 &&
        r.n < top.n * 2
      );
    });
  if (compact) return { pins, area, locked: t.ok, kind: "Possible fasteners" };
  return {
    pins,
    area,
    locked: t.ok,
    kind: small
      ? "Small part"
      : area > 0.17
        ? "Cover or assembly"
        : keep.length > 1
          ? "Part group"
          : "Component",
  };
}
// Compare live pixels with both the recorded empty state and the target.
// Agreement is visual evidence only. No automatic completion.
export function compare(
  goal,
  empty,
  live,
  pins,
  base = align(goal, empty, true),
) {
  const tr = align(goal, live, true);
  if (!tr.ok) return { tr, state: "unlocked", spots: [] };
  if (!base.ok) return { tr, state: "unclear", spots: [] };
  const { w, h } = goal;
  const at = (m, x, y) => {
    const u = Math.round(x * m.a - y * m.b + m.x),
      v = Math.round(x * m.b + y * m.a + m.y);
    return u < 0 || u >= w || v < 0 || v >= h ? null : (u + v * w) * 4;
  };
  const spots = pins.map(([u, v]) => {
    const radius = Math.max(5, Math.round(w * 0.047));
    let a = 0,
      b = 0,
      n = 0;
    for (
      let y = Math.max(0, Math.round(v * h) - radius);
      y < Math.min(h, v * h + radius);
      y++
    )
      for (
        let x = Math.max(0, Math.round(u * w) - radius);
        x < Math.min(w, u * w + radius);
        x++
      ) {
        const i = (x + y * w) * 4,
          j = at(base, x, y),
          k = at(tr, x, y);
        if (j === null || k === null || color(goal, i, empty, j) < 38) continue;
        a += color(goal, i, live, k);
        b += color(empty, j, live, k);
        n++;
      }
    if (n < 7 || Math.min(a, b) / n > 39) return "unclear";
    return a < b * 0.62 ? "similar" : b < a * 0.62 ? "different" : "unclear";
  });
  return {
    tr,
    spots,
    state: spots.includes("different")
      ? "different"
      : spots.length && spots.every((x) => x === "similar")
        ? "similar"
        : "unclear",
  };
}

// Search an image for other instances of a user-selected part. Translation
// only. Compare local contrast as well as absolute brightness, then suppress
// overlapping detections. Always return the user's seed first.
export function similar(A, point, r = 9) {
  const { w, h, l } = A,
    x = Math.round(point[0] * w),
    y = Math.round(point[1] * h);
  if (x < r || x >= w - r || y < r || y >= h - r) return [point];
  const offsets = [];
  for (let j = -r; j <= r; j += 2)
    for (let i = -r; i <= r; i += 2)
      if (i * i + j * j <= r * r) offsets.push(i + j * w);
  const seed = x + y * w,
    N = offsets.length;
  const mean = offsets.reduce((a, t) => a + l[seed + t], 0) / N;
  const sigma = Math.sqrt(
    offsets.reduce((a, t) => a + (l[seed + t] - mean) ** 2, 0) / N,
  );
  if (sigma < 13) return [point];
  const limit = N * clamp(sigma * 0.62, 12, 29),
    options = [];
  for (let j = r; j < h - r; j++)
    for (let i = r; i < w - r; i++) {
      const k = i + j * w;
      let difference = 0;
      for (let t = 0; t < N; t++) {
        const u = offsets[t];
        difference += Math.abs(l[seed + u] - l[k + u]);
        if (difference > limit) break;
      }
      if (difference <= limit) {
        let a = 0,
          b = 0,
          c = 0;
        for (const u of offsets) {
          const v = l[k + u];
          a += v;
          b += v * v;
          c += v * (l[seed + u] - mean);
        }
        const spread = Math.sqrt(b / N - (a / N) ** 2),
          corr = c / N / (sigma * spread);
        if (spread > sigma * 0.62 && spread < sigma * 1.6 && corr > 0.72)
          options.push([i, j, difference]);
      }
    }
  const spots = [point];
  for (const [i, j] of options.sort((a, b) => a[2] - b[2])) {
    if (spots.every(([u, v]) => Math.hypot(u * w - i, v * h - j) > r * 1.7))
      spots.push([i / w, j / h]);
    if (spots.length >= 40) break;
  }
  return spots;
}

// Look for a repeated pattern exposed by a single broad removal. Find
// high-contrast centers with approximate half-turn symmetry, then require
// the same texture at separated sites within the changed part of the image.
function repeated(B, bins, t) {
  const { l, w, h } = B,
    sites = [],
    r = Math.round(Math.min(w, h) * 0.047);
  if (r < 6) return [];
  const d = t.a * t.a + t.b * t.b;
  const origin = (x, y) => [
    ((x - t.x) * t.a + (y - t.y) * t.b) / d,
    ((y - t.y) * t.a - (x - t.x) * t.b) / d,
  ];
  const affected = (x, y) => {
    const [a, b] = origin(x, y);
    if (a < r || b < r || a > w - r || b > h - r) return false;
    let count = 0;
    for (let j = -r; j <= r; j += 3)
      for (let i = -r; i <= r; i += 3)
        if (bins[Math.round(b + j) * w + Math.round(a + i)]) count++;
    return count > r * r * 0.18;
  };
  for (let y = r; y < h - r; y++)
    for (let x = r; x < w - r; x++) {
      if (!affected(x, y)) continue;
      const k = y * w + x;
      let cost = 0,
        s = 0,
        q = 0,
        n = 0;
      for (let j = 0; j <= r; j += 2)
        for (let i = -r; i <= r; i += 2) {
          const off = j * w + i,
            u = l[k + off],
            v = l[k - off];
          cost += Math.abs(u - v);
          s += u + v;
          q += u * u + v * v;
          n += 2;
        }
      const contrast = Math.sqrt(q / n - (s / n) ** 2);
      if (contrast > 34 && (cost * 2) / n < contrast * 0.65)
        sites.push([x, y, contrast - (cost * 3) / n]);
    }
  let optimum = [],
    quality = -Infinity;
  const tried = [];
  for (const [x, y] of sites.sort((a, b) => b[2] - a[2])) {
    if (tried.some(([a, b]) => Math.hypot(x - a, y - b) < r)) continue;
    tried.push([x, y]);
    if (tried.length > 18) break;
    const points = similar(B, [x / w, y / h], r)
      .map(([u, v]) => [u * w, v * h])
      .filter(([a, b]) => affected(a, b));
    if (points.length < 5 || points.length > 32) continue;
    const nn = points.map(([u, v], i) =>
      Math.min(
        ...points.map(([a, b], j) =>
          i === j ? Infinity : Math.hypot(a - u, b - v),
        ),
      ),
    );
    const pitch = median(nn.slice());
    if (
      pitch < r * 2.3 ||
      nn.filter((a) => Math.abs(a - pitch) < pitch * 0.13).length <
        points.length * 0.9
    )
      continue;
    // Keep the same offset for each site so pins preserve their spacing.
    let best = -Infinity,
      dx = 0,
      dy = 0;
    const rad = Math.floor(pitch * 0.4);
    for (let v = -rad; v <= rad; v++)
      for (let u = -rad; u <= rad; u++) {
        let loss = 0,
          spread = 0,
          n = 0;
        for (const [a, b] of points.slice(0, 5)) {
          const X = Math.round(a + u),
            Y = Math.round(b + v);
          if (X < rad || Y < rad || X >= w - rad || Y >= h - rad) continue;
          let cost = 0,
            s = 0,
            q = 0,
            m = 0;
          for (let j = 0; j <= rad; j += 2)
            for (let i = -rad; i <= rad; i += 2) {
              const k = Y * w + X,
                r = l[k + j * w + i],
                z = l[k - j * w - i];
              s += r + z;
              q += r * r + z * z;
              cost += Math.abs(r - z);
              m += 2;
            }
          spread += Math.sqrt(q / m - (s / m) ** 2);
          loss += (cost * 2) / m;
          n++;
        }
        const score = (spread - loss) / n - Math.hypot(u, v) * 0.08;
        if (score > best) {
          best = score;
          dx = u;
          dy = v;
        }
      }
    const xy = points
      .map(([a, b]) => origin(a + dx, b + dy))
      .map(([a, b]) => [a / w, b / h]);
    if (xy.some(([a, b]) => a < 0 || b < 0 || a > 1 || b > 1)) continue;
    if (
      Math.max(...xy.map((a) => a[0])) - Math.min(...xy.map((a) => a[0])) <
        0.16 ||
      Math.max(...xy.map((a) => a[1])) - Math.min(...xy.map((a) => a[1])) < 0.16
    )
      continue;
    const score = xy.length * 3 + best;
    if (score > quality) {
      quality = score;
      optimum = xy;
    }
  }
  return optimum.sort((a, b) => a[1] - b[1]);
}

// Group stable samples by persistent regional change. A small offset search
// discounts camera jitter. Count dense patches instead of isolated edge noise.
export function regionalChange(A, B) {
  const { w, h } = A;
  const x0 = Math.ceil(w * 0.07),
    y0 = Math.ceil(h * 0.06),
    tile = 8;
  let count = 0,
    peak = 0;
  for (let y = y0; y < h - y0; y += tile)
    for (let x = x0; x < w - x0; x += tile) {
      let changed = 0;
      for (let b = y; b < Math.min(y + tile, h - y0); b++)
        for (let a = x; a < Math.min(x + tile, w - x0); a++) {
          const i = b * w + a;
          let best = 1e6;
          for (let v = -1; v <= 1 && best > 90; v++)
            for (let u = -1; u <= 1; u++) {
              const j = i + v * w + u;
              let d = 0;
              for (let q = 0; q < 3; q++)
                d += Math.abs(A.data[4 * i + q] - B.data[4 * j + q]);
              best = Math.min(best, d);
            }
          if (best > 90) changed++;
        }
      if (changed > 12) count += changed;
      peak = Math.max(peak, changed);
    }
  return { count, peak };
}
export function majorFrames(frames, choices) {
  if (!choices.length) return [];
  // Estimate the persistent background from the full timeline. A cut to
  // a title card or a close-up changes both margins of a fixed camera.
  const { w, h } = frames[0],
    border = [];
  for (let y = 2; y < h - 2; y += 3)
    for (let x = 1; x < w; x += 3)
      if (x < w * 0.065 || x > w * 0.935 || y < 4 || y > h - 5)
        border.push(y * w + x);
  const reference = border.map((j) => median(frames.map((f) => f.l[j])));
  const outside = frames.map(
    (f) =>
      border.reduce(
        (sum, j, k) => sum + (Math.abs(f.l[j] - reference[k]) > 40 ? 1 : 0),
        0,
      ) / border.length,
  );
  const edgeLimit = clamp(median(outside.slice()) * 2.6 + 0.11, 0.19, 0.49);
  const anchored =
    outside.filter((x) => x < 0.15).length > frames.length * 0.35;
  const eligible = (i) =>
    (!anchored || outside[i] < edgeLimit) && features(frames[i]).length >= 5;
  let candidates = choices.filter(eligible);
  if (!candidates.length) return choices;
  if (candidates[0] > 5) {
    const end = candidates[0];
    for (let i = 0; i < end - 2; i++) {
      if (
        !eligible(i) ||
        !eligible(i + 1) ||
        motion(frames[i], frames[i + 1]) > 0.042
      )
        continue;
      candidates.unshift(i);
      break;
    }
  }
  if (candidates.length < 2) return choices;
  const keep = [candidates[0]];
  for (let k = 1; k < candidates.length; k++) {
    const i = candidates[k],
      prev = frames[candidates[k - 1]],
      f = frames[i];
    const a = regionalChange(prev, f),
      b = regionalChange(f, prev);
    if (
      candidates.length >= 4 &&
      k >= candidates.length - 2 &&
      Math.max(a.count, b.count) > frames[i].w * frames[i].h * 0.19 &&
      !align(prev, f, true).ok
    )
      continue;
    if (Math.max(a.peak, b.peak) < 18 || Math.max(a.count, b.count) < 44)
      continue;
    const last = frames[keep.at(-1)];
    const baseline = Math.max(
      regionalChange(last, f).count,
      regionalChange(f, last).count,
    );
    if (baseline < Math.max(40, Math.floor(f.w * f.h * 0.0038))) continue;
    // If an inserted graphic interrupts an otherwise consistent view, skip
    // the interruption but keep the subsequent persistent change.
    let skip = false;
    if (baseline > f.w * f.h * 0.13) {
      for (const next of candidates.slice(k + 1, k + 5)) {
        const later = frames[next],
          residual = Math.max(
            regionalChange(last, later).count,
            regionalChange(later, last).count,
          );
        if (residual < baseline * 0.47) {
          skip = true;
          break;
        }
      }
    }
    if (skip) continue;
    if (candidates[k + 1] != null) {
      const later = frames[candidates[k + 1]];
      if (
        Math.max(
          regionalChange(last, later).count,
          regionalChange(later, last).count,
        ) <
        baseline * 0.24
      )
        continue;
    }
    keep.push(i);
  }
  return keep.length >= 2 ? removeInserts(frames, keep) : choices;
}

// Detect a graphic or occluder by comparing the same pixel in three
// moments. A true removal usually resembles one of the two endpoints.
// Require a geometric lock between those endpoints before excluding a view.
export function removeInserts(frames, indices) {
  if (indices.length < 3) return indices;
  const selected = [indices[0]];
  for (let i = 1; i < indices.length - 1; i++) {
    const a = frames[indices[i - 1]],
      b = frames[indices[i]];
    let lowest = 1,
      found = false;
    for (let j = i + 1; j < Math.min(indices.length, i + 6); j++) {
      const c = frames[indices[j]];
      if (!align(a, c, true).ok) continue;
      let n = 0;
      for (let k = 0; k < b.l.length; k++) {
        if (Math.abs(b.l[k] - a.l[k]) > 28 && Math.abs(b.l[k] - c.l[k]) > 28)
          n++;
      }
      found = true;
      lowest = Math.min(lowest, n / b.l.length);
      if (lowest < 0.1) break;
    }
    if (!found || lowest < 0.14) selected.push(indices[i]);
  }
  selected.push(indices.at(-1));
  return selected;
}
