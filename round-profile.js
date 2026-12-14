// A visual hull turns a circular protrusion into a shelf when seen from
// four sides. Look for a shoulder on BOTH side silhouettes and independent
// support for a circular face in the first photo before trimming the shelf.
// Pixel-space geometry throughout. +z points toward the first view.
function sideProfile(f, cx) {
  const columns = [];
  for (let x = f.left; x <= f.right; x++) {
    let top = f.h,
      bottom = -1;
    for (let y = f.top; y <= f.bottom; y++)
      if (f.mask[y * f.w + x]) {
        top = Math.min(top, y);
        bottom = y;
      }
    columns.push({
      size: bottom - top + 1,
      center: (top + bottom + 1) / 2,
      z: (cx - x - 0.5) * f.s,
    });
  }
  if (f.s > 0) columns.reverse();
  const full = Math.max(...columns.map((c) => c.size));
  const start = columns.findLastIndex((c) => c.size >= full * 0.82);
  const ledge = columns.slice(start + 1);
  if (
    start < columns.length * 0.25 ||
    ledge.length < Math.max(7, columns.length * 0.16)
  )
    return;
  const mid = ledge.slice(
    Math.floor(ledge.length * 0.25),
    Math.ceil(ledge.length * 0.75),
  );
  const mean = (k) => mid.reduce((sum, c) => sum + c[k], 0) / mid.length;
  const width = mean("size");
  if (
    width < full * 0.25 ||
    width > full * 0.76 ||
    mid.some((c) => Math.abs(c.size / width - 1) > 0.15)
  )
    return;
  return {
    root: ledge[0].z - 0.5,
    tip: ledge.at(-1).z + 0.5,
    r: width / 2,
    center: mean("center"),
    ledge,
    f,
  };
}

// Score projected ellipses over a restricted band of plausible radii.
// Cap each gradient's vote so straight, high-contrast edges can't win
// by crossing a few rays. Require support across the whole perimeter.
function faceFit(f, center, radius, cos) {
  const rays = Array.from({ length: 48 }, (_, i) => [
    Math.cos((i * Math.PI) / 24),
    cos * Math.sin((i * Math.PI) / 24),
  ]);
  const step = Math.max(0.75, radius * 0.04);
  let best;
  for (let y = center - radius * 0.13; y <= center + radius * 0.13; y += step)
    for (let x = f.left + radius * 0.8; x < f.right - radius * 0.8; x += step)
      for (let r = radius * 0.7; r < radius * 1.09; r += step) {
        let score = 0,
          votes = 0;
        for (const [dx, dy] of rays) {
          const u = x + dx * r,
            v = y + dy * r;
          const a = Math.floor(u - dx * step) + Math.floor(v - dy * step) * f.w;
          const b = Math.floor(u + dx * step) + Math.floor(v + dy * step) * f.w;
          if (!f.mask[a] || !f.mask[b]) continue;
          let diff = 0;
          for (let c = 0; c < 3; c++)
            diff = Math.max(
              diff,
              Math.abs(f.data[4 * a + c] - f.data[4 * b + c]),
            );
          score += Math.min(60, diff);
          if (diff > 22) votes++;
        }
        if (votes >= 32 && (!best || score > best.score))
          best = { x, y, r, score, votes };
      }
  return best;
}
export function roundProfile({ frames, views, cx, cy }, angle) {
  if (frames.length % 4 || frames.length !== views.length) return;
  const a = sideProfile(frames[frames.length / 4], cx),
    b = sideProfile(frames[(3 * frames.length) / 4], cx);
  if (!a || !b) return;
  const r = (a.r + b.r) / 2,
    tip = (a.tip + b.tip) / 2,
    root = (a.root + b.root) / 2;
  if (
    r < 8 ||
    Math.abs(a.r - b.r) > 0.12 * r ||
    Math.abs(a.tip - b.tip) + Math.abs(a.root - b.root) > 0.22 * r
  )
    return;
  const tilt = (angle * Math.PI) / 180,
    cos = Math.cos(tilt),
    sin = Math.sin(tilt);
  const center = (a.center + b.center) / 2;
  const fit = faceFit(frames[0], center + tip * sin, r, cos);
  if (!fit) return;
  const x = fit.x - cx,
    y = (cy - center) / cos;
  if (Math.abs(a.center - b.center - (a.f.s - b.f.s) * sin * x) > 0.18 * r)
    return;
  const sample = (p, z) =>
    p.ledge[Math.max(0, Math.min(p.ledge.length - 1, Math.floor(z - p.root)))];
  const radius = (z) =>
    Math.min(1.14 * r, (sample(a, z).size + sample(b, z).size) * 0.25);
  return { x, y, r, root, tip, radius, sides: [a, b] };
}
export function trimRound(scene, volume, N, unit, angle) {
  const fit = roundProfile(scene, angle);
  if (!fit) return;
  const { x, y, root, radius } = fit;
  for (let k = 1; k < N - 1; k++) {
    const z = (k + 0.5 - N / 2) * unit;
    if (z <= root) continue;
    const limit = radius(z) ** 2;
    for (let j = 1; j < N - 1; j++) {
      const dy = (j + 0.5 - N / 2) * unit - y;
      for (let i = 1; i < N - 1; i++) {
        const dx = (i + 0.5 - N / 2) * unit - x;
        if (dx * dx + dy * dy > limit) volume[i + j * N + k * N * N] = 0;
      }
    }
  }
  return fit;
}
