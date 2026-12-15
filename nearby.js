import { byId } from "./cad-search.js";
// Similarity is a way to sort examples. It never authorizes a removal step.
// In particular, the 3.3 and 5 V boards can look almost identical.
export function rankExamples(vector, index) {
  const scores = new Map();
  for (const [id, ref] of index) {
    const score = ref.reduce((s, x, i) => s + vector[i] * x, 0);
    scores.set(id, Math.max(score, scores.get(id) ?? 0));
  }
  const ranked = [...scores].sort((a, b) => b[1] - a[1]);
  if (!ranked.length || ranked[0][1] < 0.6) return [];
  const closest = ranked[0][0];
  // Keep the open aluminum enclosure and keypad separate from near-identical snap cases.
  if (
    ["2230", "5128", "6425"].includes(closest) &&
    ranked[0][1] - ranked[1][1] > 0.1
  )
    return [byId(closest)];
  if (ranked[0][1] < 0.73) return [];
  return ranked
    .filter(([id]) => !["2230", "5128", "6425"].includes(id))
    .map(([id]) => byId(id))
    .filter(Boolean);
}
export async function similar(src, signal) {
  const bitmap = await createImageBitmap(src);
  if (signal.aborted) {
    bitmap.close();
    return [];
  }
  const worker = new Worker("./recognize-worker.js");
  try {
    const vector = new Promise((resolve, reject) => {
      worker.onerror = () => reject(Error());
      worker.onmessage = ({ data }) =>
        data.v ? resolve(data.v) : reject(Error());
      signal.addEventListener("abort", () => reject(Error()), { once: true });
      worker.postMessage({ bitmap, id: 0 }, [bitmap]);
    });
    const [v, index] = await Promise.all([
      vector,
      fetch("assets/cad/vectors.json", { signal }).then((r) => r.json()),
    ]);
    return rankExamples(v, index);
  } finally {
    worker.terminate();
  }
}
