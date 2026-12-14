// Project the exported triangles onto the 48 camera directions not used by the application.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { segment } from "./hull.js";
const dim = 128;
const [name, video = "assets/spin.mp4"] = process.argv.slice(2);
if (!name)
  throw Error(
    "Run node check-spin.mjs Object-scan.glb [72-frame-square-video.mp4]",
  );
const f = fs.readFileSync(name);
const n = f.readUInt32LE(12),
  obj = JSON.parse(f.subarray(20, 20 + n));
const { center, reverse, elevation } = obj.nodes[0].extras;
if (!center) throw Error("Use a GLB exported from the 3D object scanner.");
const vec = (i, type) =>
  new type(
    f.buffer,
    f.byteOffset + 28 + n + obj.bufferViews[i].byteOffset,
    obj.bufferViews[i].byteLength / 4,
  );
const p = vec(0, Float32Array),
  t = vec(3, Uint32Array);
const frames = execFileSync(
  "ffmpeg",
  [
    "-loglevel",
    "error",
    "-i",
    video,
    "-vf",
    "scale=128:128",
    "-pix_fmt",
    "rgba",
    "-f",
    "rawvideo",
    "-",
  ],
  { maxBuffer: 1e7 },
);
if (frames.length !== 72 * 128 * 128 * 4)
  throw Error("Expected 72 square views from a single full turn.");
const score = [];
for (let j = 0; j < 72; j++) {
  if (j % 3 === 0) continue;
  const data = frames.subarray(j * dim * dim * 4, (j + 1) * dim * dim * 4);
  const target = segment({ w: dim, h: dim, data }, 36);
  const theta = ((j * Math.PI) / 36) * (reverse ? -1 : 1),
    el = (elevation * Math.PI) / 180,
    s = Math.sin(theta),
    c = Math.cos(theta);
  const U = [],
    V = [],
    out = new Uint8Array(dim * dim);
  for (let i = 0; i < p.length; i += 3) {
    U.push((center[0] + p[i] * c - p[i + 2] * s) * dim - 0.5);
    V.push(
      (center[1] +
        (p[i] * s + p[i + 2] * c) * Math.sin(el) -
        p[i + 1] * Math.cos(el)) *
        dim -
        0.5,
    );
  }
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i],
      b = t[i + 1],
      k = t[i + 2],
      x = U[a],
      y = V[a],
      dx = U[b] - x,
      dy = V[b] - y,
      ex = U[k] - x,
      ey = V[k] - y,
      det = dx * ey - dy * ex;
    if (!det) continue;
    const left = Math.max(0, Math.ceil(Math.min(x, U[b], U[k]))),
      right = Math.min(127, Math.floor(Math.max(x, U[b], U[k])));
    const top = Math.max(0, Math.ceil(Math.min(y, V[b], V[k]))),
      bottom = Math.min(127, Math.floor(Math.max(y, V[b], V[k])));
    for (let r = top; r <= bottom; r++)
      for (let l = left; l <= right; l++) {
        const u = ((l - x) * ey - (r - y) * ex) / det,
          v = ((r - y) * dx - (l - x) * dy) / det;
        if (u >= 0 && v >= 0 && u + v <= 1) out[dim * r + l] = 1;
      }
  }
  let A = 0,
    B = 0;
  for (let i = 0; i < out.length; i++) {
    A += out[i] & target.mask[i];
    B += out[i] | target.mask[i];
  }
  score.push(A / B);
}
console.log(
  "Held-out views",
  score.length,
  "Mean silhouette IoU (%)",
  ((100 * score.reduce((a, b) => a + b, 0)) / score.length).toFixed(1),
  "Minimum (%)",
  (100 * Math.min(...score)).toFixed(1),
);
