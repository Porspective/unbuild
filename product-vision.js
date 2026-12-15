import { byId } from "./cad-search.js";
// Compare local contrast patterns. A match needs distinct image regions
// voting for the same translation, rotation and scale.
import { sample } from "./vision.js";
import { load } from "./common.js";
import { keyboard, laptop } from "./catalog.js";
const scales = [330, 224, 156];
const pairs = [];
let seed = 2026;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
for (let i = 0; i < 256; i++)
  pairs.push(
    Array.from({ length: 4 }, () => Math.round((rand() + rand() - 1) * 13)),
  );
function points(src, width) {
  const { l, w, h } = sample(src, width, 0, null, true);
  const gray = new Float32Array(l.length);
  for (let i = w + 1; i < l.length - w - 1; i++)
    gray[i] = (4 * l[i] + l[i - 1] + l[i + 1] + l[i - w] + l[i + w]) / 8;
  const list = [];
  for (let y = 15; y < h - 15; y += 2)
    for (let x = 15; x < w - 15; x += 2) {
      let xx = 0,
        xy = 0,
        yy = 0;
      for (let r = -2; r <= 2; r += 2)
        for (let c = -2; c <= 2; c += 2) {
          const j = (y + r) * w + x + c,
            u = gray[j + 1] - gray[j - 1],
            v = gray[j + w] - gray[j - w];
          xx += u * u;
          yy += v * v;
          xy += u * v;
        }
      const strength = (xx * yy - xy * xy) / (xx + yy + 1);
      if (strength > 550) list.push({ x, y, strength });
    }
  list.sort((a, b) => b.strength - a.strength);
  const seen = new Uint8Array(l.length),
    out = [];
  for (const { x, y } of list) {
    const i = y * w + x;
    if (seen[i]) continue;
    for (let d = -6; d <= 6; d++) seen.fill(1, i + d * w - 6, i + d * w + 7);
    const bits = new Uint32Array(8);
    for (let k = 0; k < pairs.length; k++) {
      const [a, b, c, d] = pairs[k];
      if (gray[i + a + b * w] < gray[i + c + d * w])
        bits[k >> 5] |= 1 << k % 32;
    }
    out.push({ x: x / w, y: y / w, bits, w });
    if (out.length === 110) break;
  }
  return out;
}
function distance(a, b) {
  let total = 0;
  for (let i = 0; i < 8; i++) {
    let v = a[i] ^ b[i];
    v -= (v >>> 1) & 0x55555555;
    v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
    total += (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
  }
  return total;
}
function consensus(query, refs) {
  const votes = [];
  for (const a of query) {
    let best = 73,
      next = 100,
      match;
    for (const b of refs) {
      const d = distance(a.bits, b.bits);
      if (d < best) {
        next = best;
        best = d;
        match = b;
      } else if (d < next) next = d;
    }
    if (match && best < next * 0.87) votes.push({ a, b: match, best });
  }
  const ranked = votes.sort((a, b) => a.best - b.best).slice(0, 55);
  let score = 0;
  for (let i = 0; i < ranked.length; i++) {
    const { a, b } = ranked[i];
    for (const { a: c, b: d } of ranked.slice(i + 1)) {
      const x = c.x - a.x,
        y = c.y - a.y,
        den = x * x + y * y;
      if (den < 0.015) continue;
      const u = ((d.x - b.x) * x + (d.y - b.y) * y) / den,
        v = ((d.y - b.y) * x - (d.x - b.x) * y) / den;
      if (u * u + v * v < 0.12 || u * u + v * v > 8) continue;
      const cells = new Set();
      for (const { a: q, b: r } of ranked) {
        const dx = q.x - a.x,
          dy = q.y - a.y;
        if (
          Math.abs(r.x - b.x - u * dx + v * dy) < 0.022 &&
          Math.abs(r.y - b.y - u * dy - v * dx) < 0.022
        )
          cells.add(Math.floor(r.x * 14) + 20 * Math.floor(r.y * 14));
      }
      score = Math.max(score, cells.size);
    }
  }
  return score;
}
// The index contains local contrast measurements only. Never send user frames.
async function photoIndex() {
  if (location.protocol === "file:") return [];
  const data = new Uint32Array(
    await (await fetch("assets/cad/points.bin")).arrayBuffer(),
  );
  const extra = [];
  for (let i = 0; i < data.length; ) {
    const item = byId(String(data[i++])),
      n = data[i++],
      ref = [];
    if (!item || n > 330 || i + 9 * n > data.length) throw Error();
    for (let j = 0; j < n; j++) {
      const xy = data[i++];
      ref.push({
        x: (xy & 65535) / 4096,
        y: (xy >>> 16) / 4096,
        bits: data.subarray(i, i + 8),
      });
      i += 8;
    }
    if (n >= 7) extra.push({ item, ref });
  }
  return extra;
}
let library;
export const features = (image) => scales.flatMap((w) => points(image, w));
export async function visualMatch(src) {
  if (!library)
    library = Promise.all(
      [
        ...[524, 525, 499, 496].map((n) => [
          keyboard,
          "assets/products/k" + n + ".jpg",
        ]),
        ...[0, 1, 2, 5].map((n) => [
          laptop,
          "assets/pavilion/pav" + n + ".jpg",
        ]),
      ].map(async ([item, url]) => ({
        item,
        ref: features(await load(globalThis.productImages?.[url] ?? url)),
      })),
    )
      .then(async (rows) => rows.concat(await photoIndex().catch(() => [])))
      .catch((e) => {
        library = null;
        throw e;
      });
  const query = features(src),
    results = (await library)
      .map(({ item, ref }) => ({ item, score: consensus(query, ref) }))
      .sort((a, b) => b.score - a.score);
  const best = results[0],
    other = results.find((r) => r.item !== best.item);
  // White enclosures often have identical fasteners and cutouts. Require
  // stronger geometric agreement on that set, even against a weak runner-up.
  const minimum = best.item.pid ? 18 : 7;
  return best.score >= minimum && best.score >= other.score * 1.6 ? best : null;
}
let engine;
export async function readLabel(canvas) {
  if (!engine)
    engine = (async () => {
      if (!window.Tesseract)
        await new Promise((ok, no) => {
          const lib = document.createElement("script");
          lib.src = "vendor/labels/tesseract.min.js";
          lib.onload = ok;
          lib.onerror = no;
          document.head.append(lib);
        });
      const path = new URL("vendor/labels/", document.baseURI).href;
      const reader = await window.Tesseract.createWorker("eng", 1, {
        workerPath: path + "worker.min.js",
        workerBlobURL: false,
        corePath: path + "tesseract-core-lstm.js",
        langPath: path.slice(0, -1),
        errorHandler: () => {},
      });
      await reader.setParameters({ tessedit_pageseg_mode: "11" });
      return reader;
    })().catch((e) => {
      engine = null;
      throw e;
    });
  const worker = await engine;
  return (await worker.recognize(canvas)).data.text;
}
