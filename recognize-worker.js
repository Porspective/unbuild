"use strict";
importScripts("vendor/recognition/ort.wasm.min.js");
let model;
async function init() {
  const [bytes, r] = await Promise.all([
    fetch("vendor/recognition/dino.onnx").then((r) => r.arrayBuffer()),
    fetch("vendor/recognition/simd.bin"),
  ]);
  if (!r.ok) throw Error("Runtime unavailable");
  const bin = await new Response(
    r.body.pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
  const url = URL.createObjectURL(
    new Blob([bin], { type: "application/wasm" }),
  );
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { "ort-wasm-simd.wasm": url };
  try {
    return await ort.InferenceSession.create(bytes, {
      executionProviders: ["wasm"],
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
const edge = 224,
  area = edge * edge,
  canvas = new OffscreenCanvas(edge, edge);
const g = canvas.getContext("2d", { willReadFrequently: true });
async function describe(bitmap) {
  const w = bitmap.width,
    h = bitmap.height;
  const scale = Math.min(edge / w, edge / h);
  g.fillStyle = "#808080";
  g.fillRect(0, 0, edge, edge);
  g.imageSmoothingQuality = "high";
  g.drawImage(
    bitmap,
    (edge - w * scale) / 2,
    (edge - h * scale) / 2,
    w * scale,
    h * scale,
  );
  const data = g.getImageData(0, 0, edge, edge).data,
    input = new Float32Array(area * 3);
  for (let i = 0; i < area; i++) {
    input[i] = (data[i * 4] / 255 - 0.485) / 0.229;
    input[area + i] = (data[i * 4 + 1] / 255 - 0.456) / 0.224;
    input[area * 2 + i] = (data[i * 4 + 2] / 255 - 0.406) / 0.225;
  }
  const session = await (model ??= init());
  const r = await session.run({
    [session.inputNames[0]]: new ort.Tensor("float32", input, [
      1,
      3,
      edge,
      edge,
    ]),
  });
  const v = r[session.outputNames[0]].data.slice(0, 384);
  const norm = Math.hypot(...v);
  if (!norm || v.length !== 384) throw Error("Bad feature vector");
  return v.map((val) => val / norm);
}
self.onmessage = async ({ data: { bitmap, id } }) => {
  try {
    const v = await describe(bitmap);
    self.postMessage({ id, stage: "focus" });
    const isolated = await subject(bitmap)
      .then((c) => (c ? describe(c) : null))
      .catch(() => null);
    self.postMessage(
      { id, v, isolated },
      isolated ? [v.buffer, isolated.buffer] : [v.buffer],
    );
  } catch (e) {
    self.postMessage({ id, error: e.message });
  } finally {
    bitmap.close();
  }
};

// Compare the product independently of the whole scene. A soft matte keeps
// edges and holes intact. If the saliency map is flat, keep the scene alone.
let segmenter;
async function subject(image) {
  const size = 320,
    n = size * size;
  const maskCanvas = new OffscreenCanvas(size, size),
    ctx = maskCanvas.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, size, size);
  const pixels = ctx.getImageData(0, 0, size, size),
    values = new Float32Array(n * 3);
  const mean = [0.485, 0.456, 0.406],
    std = [0.229, 0.224, 0.225];
  for (let c = 0; c < 3; c++)
    for (let i = 0; i < n; i++)
      values[c * n + i] = (pixels.data[4 * i + c] / 255 - mean[c]) / std[c];
  const engine = await (segmenter ??= fetch("vendor/recognition/u2netp.onnx")
    .then((r) => {
      if (!r.ok) throw Error();
      return r.arrayBuffer();
    })
    .then((buffer) =>
      ort.InferenceSession.create(buffer, { executionProviders: ["wasm"] }),
    ));
  const maps = await engine.run({
    [engine.inputNames[0]]: new ort.Tensor("float32", values, [
      1,
      3,
      size,
      size,
    ]),
  });
  const mask = maps[engine.outputNames[0]].data;
  let left = size,
    top = size,
    right = -1,
    bottom = -1,
    count = 0;
  for (let i = 0; i < n; i++) {
    const alpha = Math.max(0, Math.min(1, (mask[i] - 0.13) * 1.4));
    pixels.data[4 * i + 3] = Math.round(alpha * 255);
    if (alpha <= 0.51) continue;
    const x = i % size,
      y = Math.floor(i / size);
    left = Math.min(x, left);
    right = Math.max(x, right);
    top = Math.min(y, top);
    bottom = Math.max(y, bottom);
    count++;
  }
  if (count < n * 0.025 || count > n * 0.978) return null;
  ctx.putImageData(pixels, 0, 0);
  const w = image.width,
    h = image.height;
  const pad =
    (Math.max((right + 1 - left) * w, (bottom + 1 - top) * h) * 0.045) / size;
  const x = Math.max(0, Math.floor((left * w) / size - pad)),
    y = Math.max(0, Math.floor((top * h) / size - pad));
  const cw = Math.min(w, Math.ceil(((right + 1) * w) / size + pad)) - x,
    ch = Math.min(h, Math.ceil(((bottom + 1) * h) / size + pad)) - y;
  const result = new OffscreenCanvas(cw, ch),
    out = result.getContext("2d");
  out.drawImage(image, -x, -y);
  out.globalCompositeOperation = "destination-in";
  out.drawImage(maskCanvas, -x, -y, w, h);
  out.globalCompositeOperation = "destination-over";
  out.fillStyle = "#fff";
  out.fillRect(0, 0, cw, ch);
  return result;
}
