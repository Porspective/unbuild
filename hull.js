import { finishSurface } from "./detail.js";
import { trimRound } from "./round-profile.js";
// Multi-view visual hull. +Y is up, the first camera looks down -Z.
// All positions are fractions of the long side of the input image.
const mid = (a) => a.sort((a, b) => a - b)[a.length >> 1];
const rad = Math.PI / 180;
function largest(field, strides) {
  const work = field.slice(),
    queue = new Int32Array(work.length);
  let kept = new Int32Array();
  for (let i = 0; i < work.length; i++)
    if (work[i]) {
      let n = 1;
      queue[0] = i;
      work[i] = 0;
      for (let j = 0; j < n; j++)
        for (const s of strides) {
          const k = queue[j] + s;
          if (work[k]) {
            work[k] = 0;
            queue[n++] = k;
          }
        }
      if (n > kept.length) kept = queue.slice(0, n);
    }
  field.fill(0);
  for (const j of kept) field[j] = 1;
  return kept;
}
export function segment({ w, h, data }, threshold = 36) {
  const border = [[], [], []],
    mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 2)
    for (let x = 0; x < w; x += 2)
      if ((x < w * 0.13 || x > w * 0.87) && (y < h * 0.13 || y > h * 0.87))
        for (let k = 0; k < 3; k++) border[k].push(data[(y * w + x) * 4 + k]);
  const [r, g, b] = border.map(mid);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x,
        j = 4 * i;
      mask[i] =
        Math.max(
          Math.abs(data[j] - r),
          Math.abs(data[j + 1] - g),
          Math.abs(data[j + 2] - b),
        ) > threshold;
    }
  const pixels = largest(mask, [1, -1, w, -w]);
  // Fill isolated holes without closing through-holes such as handles.
  const clean = mask.slice();
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (
        !mask[i] &&
        mask[i - 1] + mask[i + 1] + mask[i - w] + mask[i + w] >= 3
      )
        clean[i] = 1;
    }
  let left = w,
    right = 0,
    top = h,
    bottom = 0;
  for (const j of pixels) {
    const x = j % w,
      y = Math.floor(j / w);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return {
    w,
    h,
    data,
    mask: clean,
    area: pixels.length / (w * h),
    left,
    right,
    top,
    bottom,
  };
}
// A patch the same color as the background might be a label, screen or
// opening. In sparse captures, only keep an enclosed void if the opposing
// view also shows it. Match within a small window for imperfect centering.
function reconcileHoles(frames) {
  const masks = frames.map((f) => f.mask.slice());
  const n = frames.length,
    size = frames[0].w;
  const exterior = masks.map((mask) => {
    const outside = new Uint8Array(mask.length);
    const queue = [0];
    outside[0] = 1;
    for (let i = 0; i < queue.length; i++) {
      for (const j of [
        queue[i] - 1,
        queue[i] + 1,
        queue[i] - size,
        queue[i] + size,
      ]) {
        if (j >= 0 && j < mask.length && !outside[j] && !mask[j]) {
          outside[j] = 1;
          queue.push(j);
        }
      }
    }
    return outside;
  });
  for (let i = 0; i < n; i++) {
    const opposite = (i + n / 2) % n;
    for (let j = 0; j < masks[i].length; j++) {
      if (masks[i][j] || exterior[i][j]) continue;
      const x = size - 1 - (j % size),
        y = Math.floor(j / size);
      let confirmed = false;
      for (let dy = -6; dy <= 6 && !confirmed; dy += 2)
        for (let dx = -6; dx <= 6; dx += 2) {
          const q = (y + dy) * size + x + dx;
          if (masks[opposite][q] === 0 && !exterior[opposite][q]) {
            confirmed = true;
            break;
          }
        }
      if (!confirmed) frames[i].mask[j] = 1;
    }
  }
}
// Handheld stills do not share the same crop. Match the image height of
// opposite views, then place each cutout on a common square canvas. Keep
// the width/height ratio within each photo. Do not stretch the narrow side.
function alignPhotos(frames) {
  const size = 240,
    half = frames.length / 2;
  const measures = frames.map((f, i) => {
    const width = f.right - f.left + 1,
      height = f.bottom - f.top + 1;
    if (f.area < 0.012 || f.area > 0.94 || Math.min(width, height) < 7)
      throw Error(
        "Check photo " +
          (i + 1) +
          ". I couldn't find a clear outline. Try a contrasting background or adjust the threshold.",
      );
    return {
      height,
      width,
      x: (f.left + f.right + 1) / 2,
      y: (f.top + f.bottom + 1) / 2,
    };
  });
  const meanHeight = mid(measures.map((f) => f.height));
  // A fixed turntable's axis need not pass through the bounding box center.
  // Opposite horizontal extremities should mirror across the same axis.
  if (
    frames.every((f, i) => {
      const a = measures[i],
        b = measures[(i + half) % frames.length];
      return (
        f.w === f.h &&
        f.w === frames[0].w &&
        Math.abs(a.x + b.x - f.w) < 0.025 * f.w &&
        Math.abs(a.width - b.width) < 0.045 * f.w &&
        Math.abs(a.height - b.height) < 0.08 * f.h &&
        Math.abs(a.y - b.y) < 0.08 * f.h &&
        Math.abs(a.height - meanHeight) < 0.17 * meanHeight
      );
    })
  )
    return;
  const scales = measures.map((m, i) => {
    const opposite = measures[(i + half) % frames.length];
    const pair = Math.sqrt(m.height * opposite.height);
    // Preserve modest height differences due to a downward-looking camera.
    return Math.max(0.86, Math.min(1.14, pair / meanHeight)) / m.height;
  });
  const fit =
    (0.87 * size) /
    Math.max(
      ...measures.map((m, i) => scales[i] * Math.max(m.width, m.height)),
    );
  frames.forEach((f, i) => {
    const m = measures[i],
      ratio = fit * scales[i];
    const data = new Uint8ClampedArray(size * size * 4),
      mask = new Uint8Array(size * size);
    let count = 0,
      left = size,
      right = 0,
      top = size,
      bottom = 0;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const u = Math.floor(m.x + (x + 0.5 - size / 2) / ratio),
          v = Math.floor(m.y + (y + 0.5 - size / 2) / ratio);
        if (u < 0 || u >= f.w || v < 0 || v >= f.h) continue;
        const a = v * f.w + u,
          b = y * size + x;
        for (let k = 0; k < 4; k++) data[4 * b + k] = f.data[4 * a + k];
        if (!f.mask[a]) continue;
        mask[b] = 1;
        count++;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    Object.assign(f, {
      sourceMap: [m.x - size / 2 / ratio, m.y - size / 2 / ratio, ratio],
      originalW: f.w,
      originalH: f.h,
      data,
      mask,
      w: size,
      h: size,
      left,
      right,
      top,
      bottom,
      area: count / (size * size),
    });
  });
}
export function prepare(images, { threshold = 36, reverse = false } = {}) {
  if (images.length !== 4 && (images.length < 8 || images.length > 48))
    throw Error(
      "Use four sides or 8 to 48 evenly spaced views of one full turn.",
    );
  const frames = images.map((f, i) => {
    const a = ((reverse ? -1 : 1) * 2 * Math.PI * i) / images.length;
    return {
      ...segment(f, threshold),
      c: Math.cos(a),
      s: Math.sin(a),
      index: i,
    };
  });
  const few = images.length === 4 || images.length === 8;
  if (few) {
    alignPhotos(frames);
    reconcileHoles(frames);
  }
  const { w, h } = frames[0],
    scale = Math.max(w, h);
  if (frames.some((f) => f.w !== w || f.h !== h))
    throw Error("Use the same framing for each view.");
  const views = frames.filter(
    (f) =>
      f.area > 0.022 &&
      f.area < 0.93 &&
      f.right - f.left >= 7 &&
      f.bottom - f.top >= 7,
  );
  if (views.length < (few ? frames.length : Math.max(8, frames.length * 0.8)))
    throw Error(
      "I couldn't separate the object from its background. Use a plain contrasting surface or adjust the outline.",
    );
  let change = 0;
  for (const f of views) {
    const b = views[0];
    let moved = 0;
    for (let i = 0; i < f.mask.length; i += 3)
      if (
        f.mask[i] !== b.mask[i] ||
        (f.mask[i] && Math.abs(f.data[4 * i] - b.data[4 * i]) > 32)
      )
        moved++;
    change = Math.max(change, (3 * moved) / (w * h));
  }
  if (change < 0.009)
    throw Error(
      "These views look the same. Use different sides of the object.",
    );
  // Opposite silhouette midpoints cancel an off-axis protrusion.
  const centers = views.map((f) => (f.left + f.right + 1) / 2);
  const cx =
    views.length === frames.length && views.length % 2 === 0
      ? mid(
          centers
            .slice(0, views.length / 2)
            .map((x, i) => (x + centers[i + views.length / 2]) / 2),
        )
      : mid(centers);
  const cy = mid(views.map((f) => (f.top + f.bottom + 1) / 2));
  const span =
    (Math.max(
      ...views.map((f) =>
        Math.max(cx - f.left, f.right + 1 - cx, cy - f.top, f.bottom + 1 - cy),
      ),
    ) *
      2.16) /
    scale;
  return { frames, views, w, h, cx, cy, scale, span };
}
function carve(scene, N, angle) {
  const { views, w, h, scale, cx, cy, span } = scene;
  const sin = Math.sin(angle * rad),
    cos = Math.cos(angle * rad),
    unit = (span * scale) / N;
  const volume = new Uint8Array(N ** 3);
  const tolerance = Math.floor(views.length / 16);
  const stride = N * N;
  // Orthographic orbit. Each vertical voxel column has a fixed horizontal
  // coordinate in each image, so reuse the projection across all rows.
  const columns = new Int32Array(views.length),
    offsets = new Float64Array(views.length);
  for (let z = 1; z < N - 1; z++)
    for (let x = 1; x < N - 1; x++) {
      const a = (x + 0.5 - N / 2) * unit,
        b = (z + 0.5 - N / 2) * unit;
      for (let k = 0; k < views.length; k++) {
        const f = views[k];
        columns[k] = Math.floor(cx + f.c * a - f.s * b);
        offsets[k] = cy + (f.s * a + f.c * b) * sin;
      }
      for (let y = 1; y < N - 1; y++) {
        let missed = 0;
        const v = (y + 0.5 - N / 2) * unit * cos;
        for (let k = 0; k < views.length; k++) {
          const i = columns[k],
            j = Math.floor(offsets[k] - v);
          if (i < 0 || j < 0 || i >= w || j >= h || !views[k].mask[j * w + i]) {
            if (++missed > tolerance) break;
          }
        }
        if (missed <= tolerance) volume[x + y * N + z * stride] = 1;
      }
    }
  const profile =
    N >= 64 && scene.roundFit !== false
      ? trimRound(scene, volume, N, unit, angle)
      : undefined;
  const occupied = largest(volume, [1, -1, N, -N, stride, -stride]);
  return { volume, occupied, N, angle, profile };
}
// Project the carved solid back into each camera for a silhouette overlap
// diagnostic. This is an in-sample consistency check, not a depth metric.
export function agreement(scene, solid, views = scene.views) {
  const { w, h, scale, cx, cy, span } = scene,
    { N, angle, occupied } = solid;
  const d = Math.max(1, Math.ceil(scale / 54)),
    W = Math.ceil(w / d),
    H = Math.ceil(h / d);
  const sin = Math.sin(angle * rad),
    cos = Math.cos(angle * rad),
    unit = (span * scale) / N;
  let total = 0;
  for (const { s, c, mask } of views) {
    const projected = new Uint8Array(W * H);
    for (const j of occupied) {
      const x = ((j % N) + 0.5 - N / 2) * unit,
        y = ((Math.floor(j / N) % N) + 0.5 - N / 2) * unit,
        z = (Math.floor(j / (N * N)) + 0.5 - N / 2) * unit;
      const u = Math.floor((cx + c * x - s * z) / d),
        v = Math.floor((cy - cos * y + sin * (s * x + c * z)) / d);
      if (u >= 0 && v >= 0 && u < W && v < H) projected[v * W + u] = 1;
    }
    let common = 0,
      union = 0;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const a = projected[y * W + x],
          b =
            mask[
              Math.min(h - 1, Math.floor((y + 0.5) * d)) * w +
                Math.min(w - 1, Math.floor((x + 0.5) * d))
            ];
        common += a & b;
        union += a | b;
      }
    total += common / Math.max(1, union);
  }
  return total / views.length;
}
export function reconstruct(scene, elevation = "auto", N = 132) {
  let angle = Number(elevation);
  if (elevation === "auto") {
    let best = -1;
    for (const candidate of [0, 6, 12, 18, 24, 30]) {
      const low = carve(scene, 48, candidate);
      const score = agreement(scene, low);
      if (score > best) {
        angle = candidate;
        best = score;
      }
    }
  }
  const solid = carve(scene, N, angle);
  if (solid.occupied.length < N ** 3 * 0.003)
    throw Error(
      "Too little of the object lines up. Check each outline and keep the camera at the same height.",
    );
  const overlap = agreement(scene, solid);
  if (overlap < 0.6)
    throw Error(
      "The outlines disagree. Check the order and background. Leave hands out of the shot.",
    );
  return { solid, overlap };
}

// Clean the binary grid before extracting a surface. Where two occupied
// samples touch only at a corner, a single shared vertex could pinch two
// sheets together. Bridge ambiguous diagonals on the side with more support.
// Each pass only adds samples and the outermost grid shell stays empty.
function repair(input, N) {
  const n = N * N,
    steps = [1, -1, N, -N, n, -n],
    offsets = [0, 1, N, N + 1, n, n + 1, n + N, n + N + 1];
  const v = input.slice(),
    faces = [
      [1, N],
      [N, n],
      [n, 1],
    ];
  for (let pass = 0; pass < 2; pass++) {
    const copy = v.slice();
    for (let i = n; i < v.length - n; i++) {
      const count =
        copy[i - 1] +
        copy[i + 1] +
        copy[i - N] +
        copy[i + N] +
        copy[i - n] +
        copy[i + n];
      if (count >= 5) v[i] = 1;
      else if (count < 2) v[i] = 0;
    }
  }
  largest(v, steps);
  // Fill isolated voids. Only the exterior has direct image evidence.
  const air = Uint8Array.from(v, (x) => 1 - x);
  largest(air, steps);
  for (let i = 0; i < v.length; i++) v[i] = 1 - air[i];
  const support = (i) =>
    v[i - 1] + v[i + 1] + v[i - N] + v[i + N] + v[i - n] + v[i + n];
  let dirty = true;
  while (dirty) {
    dirty = false;
    for (let z = 1; z < N - 1; z++)
      for (let y = 1; y < N - 1; y++)
        for (let x = 1; x < N - 1; x++) {
          const i = x + N * y + n * z;
          if (
            v[i] === v[i + 1] &&
            v[i] === v[i + N] &&
            v[i] === v[i + n] &&
            v[i] === v[i + 1 + N] &&
            v[i] === v[i + 1 + n] &&
            v[i] === v[i + N + n] &&
            v[i] === v[i + 1 + N + n]
          )
            continue;
          for (const [b, c] of faces) {
            if (
              v[i] === v[i + b + c] &&
              v[i + b] === v[i + c] &&
              v[i] !== v[i + b]
            ) {
              const u = v[i] ? i + b : i,
                w = v[i] ? i + c : i + b + c;
              v[support(u) >= support(w) ? u : w] = 1;
              dirty = true;
            }
          }
          let count = 0;
          for (const d of offsets) count += v[i + d];
          if (count !== 2 && count !== 6) continue;
          const minor = count === 2 ? 1 : 0;
          for (let k = 0; k < 4; k++)
            if (
              v[i + offsets[k]] === minor &&
              v[i + offsets[7 - k]] === minor
            ) {
              let best = -1,
                score = -1;
              for (const d of offsets)
                if (!v[i + d] && support(i + d) > score) {
                  score = support(i + d);
                  best = i + d;
                }
              v[best] = 1;
              dirty = true;
              break;
            }
        }
  }
  return v;
}

// Surface nets. One vertex per boundary cell, at the mean of its crossing
// edges. Each sign change joins the four incident cells with an outward quad.
export function surface(scene, solid) {
  const { N, angle } = solid,
    n = N * N,
    spacing = scene.span / N,
    v = repair(solid.volume, N);
  const ids = new Int32Array(v.length),
    position = [],
    faces = [];
  const edges = [1, N, n],
    delta = [0, 1, N, N + 1, n, n + 1, n + N, n + N + 1];
  for (let z = 0; z < N - 1; z++)
    for (let y = 0; y < N - 1; y++)
      for (let x = 0; x < N - 1; x++) {
        const i = x + N * y + n * z;
        let bits = 0;
        for (let k = 0; k < 8; k++) bits |= v[i + delta[k]] << k;
        if (!bits || bits === 255) continue;
        const sums = [0, 0, 0];
        let count = 0;
        for (let k = 0; k < 8; k++)
          for (let a = 0; a < 3; a++) {
            if ((k >> a) & 1) continue;
            if (((bits >> k) ^ (bits >> (k + (1 << a)))) & 1) {
              count++;
              for (let b = 0; b < 3; b++)
                sums[b] += a === b ? 0.5 : (k >> b) & 1;
            }
          }
        ids[i] = position.length / 3;
        for (const [axis, value] of [x, y, z].entries())
          position.push((value + 0.5 + sums[axis] / count - N / 2) * spacing);
        for (let a = 0; a < 3; a++)
          if (v[i] !== v[i + edges[a]]) {
            const b = edges[(a + 1) % 3],
              c = edges[(a + 2) % 3];
            const A = ids[i],
              B = ids[i - b],
              C = ids[i - b - c],
              D = ids[i - c];
            if (v[i]) faces.push(A, B, C, A, C, D);
            else faces.push(A, D, C, A, C, B);
          }
      }
  const pos = new Float32Array(position),
    normal = new Float32Array(pos.length),
    rgb = new Uint8Array(pos.length);
  // A small Laplacian step removes pixel staircases while keeping the mesh shared.
  const counts = new Uint16Array(pos.length / 3);
  for (let iter = 0; iter < 13; iter++) {
    normal.fill(0);
    counts.fill(0);
    for (let i = 0; i < faces.length; i += 3)
      for (let k = 0; k < 3; k++) {
        const a = faces[i + k],
          b = faces[i + ((k + 1) % 3)];
        counts[a]++;
        for (let j = 0; j < 3; j++) normal[3 * a + j] += pos[3 * b + j];
      }
    for (let i = 0; i < pos.length; i++)
      pos[i] = 0.49 * pos[i] + (0.51 * normal[i]) / counts[Math.floor(i / 3)];
  }
  normal.fill(0);
  for (let i = 0; i < faces.length; i += 3) {
    const a = 3 * faces[i],
      b = 3 * faces[i + 1],
      c = 3 * faces[i + 2];
    for (let j = 0; j < 3; j++) {
      const u = (j + 1) % 3,
        t = (j + 2) % 3;
      const value =
        (pos[b + u] - pos[a + u]) * (pos[c + t] - pos[a + t]) -
        (pos[b + t] - pos[a + t]) * (pos[c + u] - pos[a + u]);
      normal[a + j] += value;
      normal[b + j] += value;
      normal[c + j] += value;
    }
  }
  for (let i = 0; i < pos.length; i += 3) {
    const magnitude = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1;
    for (let j = 0; j < 3; j++) normal[i + j] /= magnitude;
  }
  paint(scene, angle, pos, normal, rgb, spacing, faces, counts, solid.profile);
  return { pos, normal, rgb, indices: new Uint32Array(faces) };
}
function paint(
  { views, w, h, cx, cy, scale },
  angle,
  p,
  n,
  rgb,
  spacing,
  faces,
  counts,
  profile,
) {
  const sin = Math.sin(angle * rad),
    cos = Math.cos(angle * rad);
  const weight = new Float32Array(p.length / 3),
    color = new Float32Array(p.length);
  // A small per-view depth buffer suppresses colors from occluding surfaces.
  const W = Math.ceil(w / 3),
    depth = new Float32Array(W * Math.ceil(h / 3));
  for (const f of views) {
    depth.fill(-Infinity);
    for (let pass = 0; pass < 2; pass++)
      for (let i = 0; i < p.length; i += 3) {
        const z = f.s * p[i] + f.c * p[i + 2];
        const u = cx + scale * (f.c * p[i] - f.s * p[i + 2]),
          v = cy + scale * (sin * z - cos * p[i + 1]);
        const x = Math.floor(u),
          y = Math.floor(v);
        if (x < 0 || x >= w || y < 0 || y >= h) continue;
        const id = W * Math.floor(y / 3) + Math.floor(x / 3),
          d = cos * z + sin * p[i + 1];
        if (!pass) {
          depth[id] = Math.max(depth[id], d);
          continue;
        }
        const k = y * w + x;
        if (!f.mask[k] || d < depth[id] - spacing * 3) continue;
        const dot = cos * (f.s * n[i] + f.c * n[i + 2]) + sin * n[i + 1];
        if (dot < 0.08) continue;
        const power = Math.pow(dot, 14);
        // Masked bilinear sampling prevents backdrop colors on the rim.
        const left = Math.floor(u - 0.5),
          top = Math.floor(v - 0.5);
        const a = u - 0.5 - left,
          b = v - 0.5 - top;
        for (let dy = 0; dy <= 1; dy++)
          for (let dx = 0; dx <= 1; dx++) {
            const q = (top + dy) * w + left + dx;
            if (!f.mask[q]) continue;
            const gain = power * (dx ? a : 1 - a) * (dy ? b : 1 - b);
            weight[i / 3] += gain;
            for (let j = 0; j < 3; j++)
              color[i + j] += gain * f.data[4 * q + j];
          }
      }
  }
  // At grazing angles a pixel stretches into a stripe. Diffuse neighboring
  // samples only over low-confidence regions. Lock visible detail in place.
  const temp = new Float32Array(color.length);
  for (let i = 0; i < color.length; i += 3) {
    let W = weight[i / 3];
    for (let j = 0; j < 3; j++) color[i + j] = W ? color[i + j] / W : 64;
    weight[i / 3] = Math.min(1, Math.pow(W, 1 / 14) * 2.75 - 0.74);
  }
  for (let pass = 0; pass < 12; pass++) {
    temp.fill(0);
    for (let i = 0; i < faces.length; i += 3)
      for (let j = 0; j < 3; j++) {
        const a = faces[i + j],
          b = faces[i + ((j + 1) % 3)];
        if (weight[a] >= 1) continue;
        for (let k = 0; k < 3; k++) temp[a * 3 + k] += color[b * 3 + k];
      }
    for (let a = 0; a < weight.length; a++) {
      if (weight[a] >= 1) continue;
      const local = Math.max(0.15, weight[a]);
      for (let j = 3 * a; j < 3 * a + 3; j++)
        color[j] = local * color[j] + ((1 - local) * temp[j]) / counts[a];
    }
  }
  if (profile) {
    // Use both side photos as a radial texture prior on the barrel where
    // its vertical tangent hides surface detail from the orbit.
    for (let i = 0; i < p.length; i += 3) {
      const z = scale * p[i + 2],
        dy = scale * p[i + 1] - profile.y;
      if (z < profile.root || z > profile.tip || n[i + 2] > 0.62) continue;
      const mix = Math.min(1, Math.abs(dy / profile.r) ** 2);
      const side = profile.sides.find(
        ({ f }) => f.s * (scale * p[i] - profile.x) >= 0,
      );
      const { f, ledge, root } = side;
      const col =
        ledge[Math.min(ledge.length - 1, Math.floor(Math.max(0, z - root)))];
      const x = Math.floor(cx - z * f.s);
      const y = Math.floor(col.center - dy * 0.56);
      if (!f.mask[x + y * w]) continue;
      for (let k = 0; k < 3; k++)
        color[i + k] += mix * (f.data[4 * (x + y * w) + k] - color[i + k]);
    }
  }
  for (let j = 0; j < color.length; j++) rgb[j] = Math.round(color[j]);
}

export function buildScan(images, options = {}) {
  const { threshold = 36, direction = "auto", elevation = "auto" } = options;
  const scene = prepare(images, {
    threshold,
    reverse: direction === "reverse",
  });
  scene.roundFit = options.roundFit;
  let chosen = elevation;
  if (direction === "auto") {
    let best = -1,
      sign = false;
    // Try both directions. Level shots are mirror ambiguous.
    for (const dir of [false, true]) {
      for (const candidate of elevation === "auto"
        ? [0, 6, 12, 18, 24, 30]
        : [Number(elevation)]) {
        const score = agreement(scene, carve(scene, 44, candidate));
        if (score > best) {
          best = score;
          sign = dir;
          chosen = candidate;
        }
      }
      for (const f of scene.frames) f.s = -f.s;
    }
    if (sign) for (const f of scene.frames) f.s = -f.s;
  }
  const { solid, overlap } = reconstruct(scene, chosen);
  let mesh = surface(scene, solid);
  if (options.detail)
    mesh = finishSurface(mesh, scene, solid.angle, options.originals);
  return {
    mesh,
    round: Boolean(solid.profile),
    angle: solid.angle,
    overlap,
    used: scene.views.length,
    reverse: scene.frames[1].s < 0,
    center: [scene.cx / scene.scale, scene.cy / scene.scale],
  };
}
