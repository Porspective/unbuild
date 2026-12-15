// One midpoint per shared edge. The new vertices have independent color
// samples while the surface, winding and scale stay fixed.
export function refine(mesh) {
  const { pos, normal, rgb, indices } = mesh;
  const base = pos.length / 3;
  const capacity = base + indices.length / 2;
  const p = new Float32Array(capacity * 3),
    n = new Float32Array(capacity * 3),
    c = new Uint8Array(capacity * 3);
  p.set(pos);
  n.set(normal);
  c.set(rgb);
  const edges = new Map(),
    out = new Uint32Array(indices.length * 4);
  let count = base;
  function midpoint(a, b) {
    const key = Math.min(a, b) * base + Math.max(a, b);
    const old = edges.get(key);
    if (old !== undefined) return old;
    const v = count++;
    edges.set(key, v);
    for (let k = 0; k < 3; k++) {
      p[3 * v + k] = (pos[3 * a + k] + pos[3 * b + k]) / 2;
      n[3 * v + k] = normal[3 * a + k] + normal[3 * b + k];
      c[3 * v + k] = (rgb[3 * a + k] + rgb[3 * b + k] + 1) >> 1;
    }
    const l = Math.hypot(n[3 * v], n[3 * v + 1], n[3 * v + 2]) || 1;
    for (let k = 0; k < 3; k++) n[3 * v + k] /= l;
    return v;
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      d = indices[i + 2];
    const ab = midpoint(a, b),
      bd = midpoint(b, d),
      da = midpoint(d, a);
    out.set([a, ab, da, ab, b, bd, da, bd, d, ab, bd, da], 4 * i);
  }
  if (count !== capacity) return mesh;
  return { pos: p, normal: n, rgb: c, indices: out };
}

// Project detail from near-normal views on top of the initial color fit.
// Check occlusion and mask margins before trusting original pixels. Low
// confidence regions (including unseen undersides) keep the initial fit.
export function finishSurface(mesh, scene, angle, originals = []) {
  const { w, h, cx, cy, scale, views } = scene;
  const result = mesh.indices.length <= 480000 ? refine(mesh) : mesh;
  const { pos: p, normal: n, rgb } = result;
  const t = (angle * Math.PI) / 180,
    co = Math.cos(t),
    si = Math.sin(t);
  const color = new Float32Array(p.length),
    weight = new Float32Array(p.length / 3);
  const depth = new Float32Array(w * h),
    project = new Float32Array(p.length);
  for (const f of views) {
    const src = originals[f.index] || f;
    const { data } = src;
    const [ox, oy, r] = src === f ? [0, 0, 1] : f.sourceMap || [0, 0, 1];
    const sx = src.w / (f.originalW || w),
      sy = src.h / (f.originalH || h);
    depth.fill(-Infinity);
    for (let i = 0; i < p.length; i += 3) {
      const z = p[i] * f.s + p[i + 2] * f.c;
      const u = cx + scale * (p[i] * f.c - p[i + 2] * f.s),
        v = cy + scale * (si * z - co * p[i + 1]);
      const q = Math.floor(u) + w * Math.floor(v),
        d = scale * (co * z + si * p[i + 1]);
      project[i] = u;
      project[i + 1] = v;
      project[i + 2] = d;
      if (d > depth[q]) depth[q] = d;
    }
    for (let i = 0; i < p.length; i += 3) {
      const dot = co * (f.s * n[i] + f.c * n[i + 2]) + si * n[i + 1];
      if (dot < 0.54) continue;
      const u = project[i],
        v = project[i + 1],
        q = Math.floor(u) + w * Math.floor(v);
      if (
        u < 1 ||
        v < 1 ||
        u >= w - 1 ||
        v >= h - 1 ||
        !f.mask[q] ||
        !f.mask[q - 1] ||
        !f.mask[q + 1] ||
        !f.mask[q - w] ||
        !f.mask[q + w] ||
        depth[q] - project[i + 2] > 1.8
      )
        continue;
      const x = src === f ? u - 0.5 : (u / r + ox - (src.dx || 0)) * sx - 0.5;
      const y = src === f ? v - 0.5 : (v / r + oy - (src.dy || 0)) * sy - 0.5;
      if (x < 0 || x >= src.w - 1 || y < 0 || y >= src.h - 1) continue;
      const a = x | 0,
        b = y | 0,
        fx = x - a,
        fy = y - b;
      const j = 4 * (b * src.w + a),
        k = j + 4 * src.w;
      const gain = Math.pow(dot, 34) * (src === f ? 0.38 : 1);
      weight[i / 3] += gain;
      for (let ch = 0; ch < 3; ch++) {
        const lo = data[j + ch] * (1 - fx) + data[j + ch + 4] * fx;
        const hi = data[k + ch] * (1 - fx) + data[k + ch + 4] * fx;
        color[i + ch] += gain * ((1 - fy) * lo + fy * hi);
      }
    }
  }
  for (let i = 0; i < p.length; i += 3) {
    const wt = weight[i / 3];
    if (wt < 0.0001) continue;
    const amount = Math.min(0.96, wt / (wt + 0.023));
    for (let k = i; k < i + 3; k++)
      rgb[k] = Math.round(rgb[k] * (1 - amount) + (amount * color[k]) / wt);
  }
  return result;
}
