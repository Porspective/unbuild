import { illustrated } from "./everyday.js";
import { layout } from "./cad-layout.js";
import { readStep } from "./guide-steps.js";
export async function verifyBlob(data, d) {
  if (data.byteLength !== d.size)
    throw Error("Incomplete download. Try again.");
  // Content identifier from the manufacturer's Git tree.
  const input = new Blob(["blob " + d.size + "\0", data]);
  const digest = await crypto.subtle.digest("SHA-1", await input.arrayBuffer());
  const hash = Array.from(new Uint8Array(digest), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
  if (hash !== d.sha)
    throw Error(
      "This file differs from the indexed revision. Check the source.",
    );
}
export function unpack(json) {
  const decode = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
  return json.map(([name, p, f]) => ({
    name,
    points: new Float32Array(decode(p)),
    faces: new Uint32Array(decode(f)),
  }));
}
export function checkMeshes(items) {
  if (!items.length || items.length > 3000)
    throw Error("No usable geometry in this file.");
  let count = 0;
  for (const { points, faces } of items) {
    if (
      !points.length ||
      !faces.length ||
      faces.length % 3 ||
      points.length % 3 ||
      !points.every(Number.isFinite) ||
      faces.some((i) => i >= points.length / 3)
    )
      throw Error(
        "The CAD file contains incomplete surfaces. Use the source link to inspect it.",
      );
    count += faces.length / 3;
  }
  if (count > 850000)
    throw Error(
      "Too much detail for this viewer. Open the original STEP file.",
    );
  return count;
}
export async function getModel(d, signal, progress) {
  if (d.family) return illustrated(d);
  if (d.size > 24000000)
    throw Error(
      "This model exceeds the 24 MB in-browser import limit. Use Original STEP.",
    );
  const url = d.packed || d.src;
  progress(
    d.packed
      ? "Loading 3D parts…"
      : "Fetching " + (d.size / 1e6).toFixed(1) + " MB of manufacturer CAD…",
  );
  const result = await fetch(url, {
    signal,
    referrerPolicy: "no-referrer",
    credentials: "omit",
  });
  if (!result.ok)
    throw Error("The model download failed. Try the source link.");
  let items;
  if (d.packed) {
    const stream = result.body.pipeThrough(new DecompressionStream("gzip"));
    items = unpack(await new Response(stream).json());
  } else {
    const data = await result.arrayBuffer();
    await verifyBlob(data, d);
    progress(
      "Reading STEP geometry on this device. Large files can take a minute…",
    );
    items = await readStep(data, signal, true);
  }
  signal.throwIfAborted();
  const triangles = checkMeshes(items);
  return { ...layout(d, items), triangles };
}
