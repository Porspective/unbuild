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
      const r = await fetch("assets/focus." + ext + "?views=2", {
        signal: ctrl.signal,
      });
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
    const score = local ? (full + subject) / 2 : 0.35 * full + 0.65 * subject;
    if (!groups.has(ref.id))
      groups.set(ref.id, { id: ref.id, full: -1, subject: -1, views: [] });
    const item = groups.get(ref.id);
    item.full = Math.max(item.full, full);
    item.subject = Math.max(item.subject, subject);
    item.views.push(score);
  }
  return [...groups.values()]
    .map((item) => {
      const [top, next = 0, third = 0] = item.views.sort((a, b) => b - a);
      const bonus = item.id.startsWith("@")
        ? 0
        : 0.16 * Math.max(0, next - 0.46) + 0.08 * Math.max(0, third - 0.46);
      return { ...item, score: top + bonus };
    })
    .sort((a, b) => b.score - a.score);
}
// Keep a single weak view from outvoting two clean views. Every product
// competes in every frame, including ones outside the displayed shortlist.
export function combineViews(rankings) {
  const frames = rankings.filter((r) => r.length);
  if (frames.length < 2) return frames[0] ?? [];
  const tables = frames.map((r) => new Map(r.map((x) => [x.id, x])));
  const result = [];
  for (const { id } of frames[0]) {
    const rows = tables.map((t) => t.get(id));
    if (rows.some((x) => !x)) continue;
    const weighted = (key) => {
      const values = rows.map((x) => x[key]).sort((a, b) => b - a);
      const weights = [1, 0.85, 0.45, 0.25];
      const sum = weights.slice(0, values.length).reduce((s, w) => s + w, 0);
      return (
        values
          .slice(0, weights.length)
          .reduce((s, v, i) => s + weights[i] * v, 0) / sum
      );
    };
    const wins = frames.filter(
      (r) => r[0].id === id && r[0].score >= 0.55,
    ).length;
    const conflict = frames.some(
      (r) =>
        r[0].id !== id && r[0].score >= 0.65 && r[0].score - r[1]?.score > 0.05,
    );
    result.push({
      id,
      full: weighted("full"),
      subject: weighted("subject"),
      views: rows[0].views,
      score: weighted("score"),
      supported: wins >= 2 && wins > frames.length / 2 && !conflict,
    });
  }
  return result.sort((a, b) => b.score - a.score);
}

// Product variants with nearly identical shells need a visual check.
// Close matches to a different family should also stay out of the guide.
export function pickDevice(ranking) {
  const options = ranking.filter((item) => !item.id.startsWith("@"));
  const [best, second] = options;
  if (!best || best.score < 0.45) return { choices: [], automatic: false };
  const gap = best.score - (second?.score ?? 0);
  const agreement = options.every(
    (x) => x.full <= best.full && x.subject <= best.subject,
  );
  const sameBrand =
    second &&
    best.id.split("_")[0].toLowerCase() ===
      second.id.split("_")[0].toLowerCase();
  const rival = ranking.find((x) => x.id.startsWith("@"));
  const lookalike =
    /Galaxy_Buds|WF-1000|Roku_|Apple_Watch_|Magic_Mouse|MX_Keys/.test(best.id);
  const automatic =
    !lookalike &&
    best.supported !== false &&
    (!rival || best.score - rival.score > 0.05) &&
    best.score >= 0.67 &&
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
