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
    self.postMessage({ id, v }, [v.buffer]);
  } catch (e) {
    self.postMessage({ id, error: e.message });
  } finally {
    bitmap.close();
  }
};
