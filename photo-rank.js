// Two normalized vectors per view, in focus.json order. The file stores
// signed bytes. Scale each vector back to unit length before comparison.
const width = 384;
export function unpackPhotos(names, bytes) {
  if (!names.length || bytes.byteLength !== names.length * width * 2)
    throw Error("Incomplete photo directory");
  function vector(offset) {
    const v = new Int8Array(bytes, offset, width),
      length = Math.hypot(...v);
    if (!length) throw Error("Empty reference");
    return Float32Array.from(v, (x) => x / length);
  }
  return names.map((id, i) => ({
    id,
    full: vector(i * width * 2),
    subject: vector((2 * i + 1) * width),
  }));
}
let loaded;
export function loadPhotos() {
  if (loaded) return loaded;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  loaded = Promise.all(
    ["json", "bin"].map(async (ext) => {
      const r = await fetch("assets/focus." + ext, { signal: ctrl.signal });
      if (!r.ok) throw Error();
      return ext === "json" ? r.json() : r.arrayBuffer();
    }),
  )
    .then(([names, bytes]) => unpackPhotos(names, bytes))
    .catch(() => {
      loaded = null;
      return [];
    })
    .finally(() => clearTimeout(timer));
  return loaded;
}
const dot = (a, b) => {
  let d = 0;
  for (let i = 0; i < a.length; i++) d += a[i] * b[i];
  return d;
};
export function rankPhoto(refs, scene, foreground) {
  const groups = new Map();
  for (const ref of refs) {
    const full = dot(scene, ref.full),
      subject = foreground ? dot(foreground, ref.subject) : full;
    const local = ref.id.startsWith("@");
    const score = local ? (full + subject) / 2 : 0.17 * full + 0.83 * subject;
    if (!groups.has(ref.id))
      groups.set(ref.id, { id: ref.id, full: -1, subject: -1, views: [] });
    const item = groups.get(ref.id);
    item.full = Math.max(item.full, full);
    item.subject = Math.max(item.subject, subject);
    item.views.push(score);
  }
  return [...groups.values()]
    .map((item) => {
      const [top, next = 0] = item.views.sort((a, b) => b - a);
      const bonus = item.id.startsWith("@")
        ? 0
        : 0.16 * Math.max(0, next - 0.46);
      return { ...item, score: top + bonus };
    })
    .sort((a, b) => b.score - a.score);
}
// A single close reference can win a shortlist, but shouldn't decide the guide.
// Require separation from competing revisions, including same-brand lookalikes.
export function pickDevice(ranking) {
  const options = ranking.filter((item) => !item.id.startsWith("@"));
  const [best, second] = options;
  if (!best || best.score < 0.565) return { choices: [], automatic: false };
  const gap = best.score - (second?.score ?? 0);
  const agreement = options.every(
    (x) => x.full <= best.full && x.subject <= best.subject,
  );
  const sameBrand =
    second &&
    best.id.split("_")[0].toLowerCase() ===
      second.id.split("_")[0].toLowerCase();
  const automatic =
    best.score >= 0.63 &&
    (best.views.length > 1 || (best.score >= 0.78 && gap >= 0.12)) &&
    gap >= (sameBrand ? 0.105 : 0.047) &&
    (agreement || gap >= 0.1);
  const choices = options
    .filter((x) => best.score - x.score <= 0.125)
    .slice(0, 5)
    .map((x) => x.id);
  return { choices, automatic };
}
export function pickVariant(ranking, family) {
  const ids =
    family === "xbox" ? ["@xbox", "@xbox-one"] : ["@airpods", "@pods-other"];
  const [a, b] = ranking.filter((row) => ids.includes(row.id));
  if (!a || !b || a.score < 0.665) return null;
  const votes = ranking
    .filter((r) => ids.includes(r.id))
    .flatMap((r) => r.views.map((s) => [s, r.id]))
    .sort((a, b) => b[0] - a[0]);
  const consensus = votes.slice(0, 2).every((v) => v[1] === a.id);
  if (family === "xbox" && consensus && a.score - b.score > 0.022)
    return a.id.slice(1);
  if (
    family === "airpods" &&
    a.id === "@airpods" &&
    consensus &&
    a.score - b.score > 0.032
  )
    return "airpods";
  return null;
}
