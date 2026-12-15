// Repeated colors at the frame perimeter can be separate regions of
// a desk, wall or patterned mat. Fit a small palette across time so the
// background doesn't alternate between two masks on successive frames.
export function cleanBackdrop(images, threshold = 36) {
  const palette = [];
  let total = 0;
  const sampled = Math.ceil(images.length / 8);
  const delta = (r, g, b, c) =>
    Math.max(Math.abs(r - c[0]), Math.abs(g - c[1]), Math.abs(b - c[2]));
  for (let i = 0; i < images.length; i += 8) {
    const { w, h, data } = images[i];
    for (let y = 0; y < h; y += 3)
      for (let x = 0; x < w; x += 3) {
        if (x > w * 0.04 && x < w * 0.96 && y > h * 0.04 && y < h * 0.96)
          continue;
        const j = (y * w + x) * 4,
          r = data[j],
          g = data[j + 1],
          b = data[j + 2];
        total++;
        const c = palette.find((v) => delta(r, g, b, v) < 22);
        if (!c) {
          if (palette.length < 64) palette.push([r, g, b, 1, new Set([i])]);
          continue;
        }
        c[4].add(i);
        c[3]++;
        c[0] += (r - c[0]) / c[3];
        c[1] += (g - c[1]) / c[3];
        c[2] += (b - c[2]) / c[3];
      }
  }
  palette.sort((a, b) => b[3] - a[3]);
  const modes = palette
    .slice(0, 4)
    .filter((c) => c[3] / total > 0.07 && c[4].size >= sampled * 0.55);
  if (
    modes.length < 2 ||
    modes.reduce((n, c) => n + c[3], 0) < total * 0.77 ||
    !modes.some((c) => delta(...c.slice(0, 3), modes[0]) > threshold)
  )
    return images;
  // Only replace colors which repeatedly appear on the perimeter. Retain
  // the original images for review. Fall back if the subject disappears.
  // Pick a uniform matte that rarely overlaps subject colors. This
  // leaves a margin around the threshold after compression or alignment.
  const mattes = [
    [94, 183, 174],
    [114, 159, 212],
    [204, 164, 105],
    [179, 187, 201],
    modes[0],
  ];
  const losses = mattes.map(() => 0);
  for (let i = 0; i < images.length; i += 8) {
    const data = images[i].data;
    for (let j = 0; j < data.length; j += 52) {
      const r = data[j],
        g = data[j + 1],
        b = data[j + 2];
      if (modes.some((c) => delta(r, g, b, c) <= threshold)) continue;
      mattes.forEach((c, k) => {
        if (delta(r, g, b, c) <= threshold + 26) losses[k]++;
      });
    }
  }
  const matte = mattes[losses.indexOf(Math.min(...losses))];
  const result = [];
  let usable = 0;
  for (const { w, h, data } of images) {
    const out = new Uint8ClampedArray(data);
    let left = 0;
    for (let j = 0; j < data.length; j += 4) {
      const r = data[j],
        g = data[j + 1],
        b = data[j + 2];
      if (modes.some((c) => delta(r, g, b, c) <= threshold)) {
        out[j] = matte[0];
        out[j + 1] = matte[1];
        out[j + 2] = matte[2];
      } else left++;
    }
    if (left > 0.035 * w * h && left < 0.74 * w * h) usable++;
    result.push({ w, h, data: out });
  }
  return usable > images.length * 0.8 ? result : images;
}
