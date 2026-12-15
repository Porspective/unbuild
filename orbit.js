import { segment } from "./hull.js";

const median = (list) => [...list].sort((x, y) => x - y)[list.length >> 1];
export function outline(image, threshold) {
  const f = segment(image, threshold);
  const x = (f.left + f.right + 1) / 2,
    y = (f.top + f.bottom + 1) / 2;
  return {
    ...f,
    x,
    y,
    width: f.right - f.left + 1,
    height: f.bottom - f.top + 1,
  };
}
// Compare foreground pixels in centered coordinates. Preserve width changes
// so a view of a narrow side still differs from a broad face.
export function distance(a, b) {
  let sum = 0,
    union = 0;
  const step = Math.max(1, Math.round(Math.max(a.w, a.h) / 96));
  const dx = Math.round(b.x - a.x),
    dy = Math.round(b.y - a.y);
  for (let y = 0; y < a.h; y += step)
    for (let x = 0; x < a.w; x += step) {
      const i = y * a.w + x,
        j = (y + dy) * b.w + x + dx;
      const A = a.mask[i],
        B = x + dx >= 0 && x + dx < b.w && b.mask[j];
      if (!A && !B) continue;
      union++;
      if (!A || !B) {
        sum++;
        continue;
      }
      const diff = Math.max(
        Math.abs(a.data[i * 4] - b.data[j * 4]),
        Math.abs(a.data[i * 4 + 1] - b.data[j * 4 + 1]),
        Math.abs(a.data[i * 4 + 2] - b.data[j * 4 + 2]),
      );
      sum += Math.min(1, Math.max(0, diff - 7) / 105);
    }
  return sum / Math.max(1, union);
}
export function inspectOrbit(images, threshold = 36, prepared = null) {
  if (images.length !== 49)
    throw Error("Expected a full set of 49 video samples.");
  const all = prepared ?? images.map((i) => outline(i, threshold)),
    n = all.length - 1;
  const first = all[0];
  if (all.some((a) => a.w !== first.w || a.h !== first.h))
    throw Error("Keep your phone in the same orientation throughout the turn.");
  if (
    all.filter(
      (a) => a.area < 0.019 || a.area > 0.91 || Math.min(a.width, a.height) < 8,
    ).length >
    n * 0.1
  )
    throw Error(
      "I couldn't separate the object from its background. Move closer, use a plain contrasting surface or adjust the outline threshold.",
    );
  const diffs = all.slice(1).map((a, i) => distance(a, all[i]));
  const typical = median(diffs);
  const thresholdStill = Math.min(0.032, Math.max(0.012, typical * 0.22));
  const change = all.map((a) => distance(first, a));
  const span = median(change);
  const close = change[n];
  const moving = diffs.filter((d) => d > thresholdStill);
  if (moving.length < 15 || span < 0.052)
    throw Error(
      "Too few different angles. Record one complete turn at a steady speed.",
    );
  // Adjacent angles should resemble each other more closely than distant
  // views. Large jumps and edits violate the single-orbit camera model.
  if ((typical > 0.22 && typical > span * 0.78) || Math.max(...diffs) > 0.86)
    throw Error(
      "This looks like an edited or changing scene. Choose one continuous turn of an intact object. For disassembly footage, use Analyze a teardown.",
    );
  if (close > Math.max(0.14, typical * 2.2) && close > span * 0.62)
    throw Error(
      "The last view doesn't match the first. Finish the turn where you started, or trim to one full turn.",
    );
  if (Math.max(...diffs) > Math.max(0.45, median(moving) * 4.2))
    throw Error(
      "The view jumps during the turn. Trim out any cuts and keep the object in frame.",
    );
  // Remove a stationary lead-in or a pause, while preserving the time base
  // for smooth turns. A centered, stationary object should not accrue angle.
  const active = diffs.map(
    (d, i) =>
      d > thresholdStill ||
      (i > 0 &&
        i < n - 1 &&
        diffs[i - 1] > thresholdStill &&
        diffs[i + 1] > thresholdStill),
  );
  const ids = active
    .map((moving, i) => (moving ? i : -1))
    .filter((i) => i >= 0);
  if (ids.length < 24)
    throw Error(
      "There are gaps in the turn. Record a slower orbit or pick four stills.",
    );
  let selected = Array.from(
    { length: 24 },
    (_, i) => ids[Math.round((i * ids.length) / 24)],
  );
  // Align a second candidate by cumulative visual change only when opposite
  // silhouette widths support it. Texture can move faster than a silhouette.
  const error = (seq) =>
    median(
      seq
        .slice(0, 12)
        .map(
          (v, i) =>
            Math.abs(all[v].width - all[seq[i + 12]].width) /
            Math.max(1, all[v].width),
        ),
    );
  const uniform = error(selected);
  if (uniform > 0.06) {
    const cumulative = [0];
    for (const id of ids)
      cumulative.push(
        cumulative.at(-1) +
          Math.min(typical * 2.7, Math.max(typical * 0.32, diffs[id])),
      );
    for (const mix of [0.5, 0.8, 1]) {
      const ticks = cumulative.map(
        (c, i) =>
          24 * (((1 - mix) * i) / ids.length + (mix * c) / cumulative.at(-1)),
      );
      const alt = selected
        .map((_, j) =>
          ids.reduce(
            (best, v, k) =>
              Math.abs(ticks[k] - j) < Math.abs(ticks[best] - j) ? k : best,
            0,
          ),
        )
        .map((k) => ids[k]);
      if (
        new Set(alt).size === 24 &&
        error(alt) < Math.min(uniform * 0.63, error(selected))
      )
        selected = alt;
    }
  }
  const views = selected.map((i) => all[i]);
  const symmetry = median(
    views.slice(1, 12).map((a, i) => distance(a, views[23 - i])),
  );
  const repeat = median(
    views.slice(0, 12).map((a, i) => distance(a, views[i + 12])),
  );
  if (symmetry < span * 0.32 && symmetry < repeat * 0.45)
    throw Error(
      "It looks like the camera went out and back. Keep moving in one direction around the object.",
    );
  if (repeat < span * 0.24 && repeat < symmetry * 0.48)
    throw Error(
      "The same views repeat halfway through. Trim to one turn or pick four sides if the object is symmetric.",
    );
  if (error(selected) > 0.195)
    throw Error(
      "Opposite sides don't line up. Trim to one even turn, keep the same distance or pick four stills.",
    );
  return { selected, views, paused: n - ids.length };
}

// Bounding-box centers move even on a perfectly fixed turntable. Fit the
// dominant periodic terms of that path, then remove the irregular residual.
// Avoid shrinking a protruding part by centering each photo independently.
export function stabilization(views) {
  const n = views.length;
  const fit = (key, bands) => {
    const series = views.map((v) => v[key]);
    const avg = series.reduce((a, b) => a + b, 0) / n;
    const smooth = series.map(() => avg);
    for (const band of bands)
      for (const wave of [Math.sin, Math.cos]) {
        const basis = series.map((_, i) => wave((2 * Math.PI * band * i) / n));
        const weight =
          (2 * series.reduce((sum, v, i) => sum + v * basis[i], 0)) / n;
        for (let i = 0; i < n; i++) smooth[i] += weight * basis[i];
      }
    return smooth.map((pred, i) => pred - series[i]);
  };
  const dx = fit("x", [1, 3, 5]),
    dy = fit("y", [1, 2]);
  const noise = median(views.map((_, i) => Math.hypot(dx[i], dy[i])));
  const size = median(views.map((v) => Math.max(v.width, v.height)));
  const active = noise > Math.max(2.25, 0.028 * size);
  if (noise > size * 0.21)
    throw Error(
      "The object moves too far across the frame. Keep it centered on a plain background.",
    );
  return {
    active,
    offsets: views.map((_, i) =>
      active ? [Math.round(dx[i]), Math.round(dy[i])] : [0, 0],
    ),
  };
}
export function alignedFrames(views, urls) {
  const { active, offsets } = stabilization(views);
  if (!active) return { urls, active, offsets };
  const c = document.createElement("canvas"),
    ctx = c.getContext("2d");
  c.width = views[0].w;
  c.height = views[0].h;
  const temp = document.createElement("canvas"),
    input = temp.getContext("2d");
  temp.width = c.width;
  temp.height = c.height;
  const aligned = views.map(({ data, w, h, left, top, right, bottom }, i) => {
    const [dx, dy] = offsets[i];
    const image = input.createImageData(w, h);
    image.data.set(data);
    input.putImageData(image, 0, 0);
    ctx.fillStyle = "rgb(" + [data[0], data[1], data[2]].join(",") + ")";
    ctx.fillRect(0, 0, w, h);
    offsets[i] = [
      Math.min(w - 1 - right, Math.max(-left, dx)),
      Math.min(h - 1 - bottom, Math.max(-top, dy)),
    ];
    ctx.drawImage(temp, ...offsets[i]);
    return c.toDataURL("image/jpeg", 0.92);
  });
  return { urls: aligned, active, offsets };
}
