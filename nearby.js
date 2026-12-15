import { product } from "./everyday.js";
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
export async function similar(src, signal, onVector) {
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
    const [v, index, everyday] = await Promise.all([
      vector,
      fetch("assets/cad/vectors.json", { signal }).then((r) => r.json()),
      fetch("assets/cad/everyday.json", { signal })
        .then((r) => r.json())
        .catch(() => []),
    ]);
    onVector?.(v);
    const family = classifyFamily(v, everyday, index);
    if (family) return [product(family)];
    return rankExamples(v, index);
  } finally {
    worker.terminate();
  }
}
// Compare the top three independent references in each family. The nearest
// view must agree with its group and beat both lookalikes and the CAD index.
export function classifyFamily(q, refs, others = []) {
  const score = (v) => v.reduce((total, x, i) => total + x * q[i], 0);
  const groups = new Map();
  for (const [id, v] of refs) {
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(score(v));
  }
  const leaders = Array.from(groups, ([id, values]) => {
    values.sort((a, b) => b - a);
    return {
      id,
      peak: values[0],
      mean: (values[0] + values[1] + values[2]) / 3,
    };
  }).sort((a, b) => b.peak - a.peak);
  const best = leaders[0];
  if (!best || best.id === "other" || !(best.mean >= 0.58)) return null;
  // A low absolute score needs a wide margin. When two individual
  // references look alike, require separation across the whole top three.
  for (const rival of leaders.slice(1)) {
    const gap = best.peak - rival.peak;
    const consensus = best.mean - rival.mean;
    if (gap < 0.03 || !(consensus > 0)) return null;
    if (gap < 0.045 && consensus < 0.045) return null;
    if (best.mean < 0.6 && (gap < 0.2 || consensus < 0.2)) return null;
  }
  if (others.some(([, v]) => best.peak - score(v) < 0.06)) return null;
  return best.id;
}
