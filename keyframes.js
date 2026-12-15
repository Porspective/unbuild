// Frame indices always refer to the input sequence, even after trimming.
// Keep the time axis for moving shots. Treat sustained still views separately.
import { outline, distance, inspectOrbit } from "./orbit.js";
const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1];
const seq = (n) => Array.from({ length: n }, (_, i) => i);
const rel = (a, b) => Math.abs(a - b) / Math.max(1, a, b);

function focus({ data, mask, w, h }) {
  // Restrict high frequencies to the subject. A textured wall can be
  // much sharper than the object. Normalize against local contrast.
  let lap = 0,
    grad = 0,
    used = 0;
  const gray = (i) => data[4 * i] + 2 * data[4 * i + 1] + data[4 * i + 2];
  for (let i = w + 1; i < mask.length - w - 1; i += 2) {
    if (
      !mask[i] ||
      !mask[i - w] ||
      !mask[i + w] ||
      !mask[i - 1] ||
      !mask[i + 1]
    )
      continue;
    const v = gray(i),
      a = gray(i - 1),
      b = gray(i + 1),
      c = gray(i - w),
      d = gray(i + w);
    lap += Math.min(550, Math.abs(4 * v - a - b - c - d));
    grad += Math.abs(a - b) + Math.abs(c - d);
    used++;
  }
  return lap / (grad + used * 12 + 1);
}
export function measure(image, threshold = 36) {
  const f = outline(image, threshold);
  f.ok = f.area > 0.019 && f.area < 0.9 && Math.min(f.width, f.height) >= 8;
  f.sharp = f.ok ? focus(f) : 0;
  return f;
}

function winner(ids, score) {
  return ids.reduce((best, id) => (score(id) > score(best) ? id : best));
}
function neighbours(i, lo, hi) {
  return seq(hi - lo + 1)
    .map((j) => lo + j)
    .sort((a, b) => Math.abs(a - i) - Math.abs(b - i) || b - a);
}
function clearNear(views, id, lo, hi) {
  const options = neighbours(id, lo, hi).filter((k) => views[k].ok);
  if (!options.length) return id;
  const base = views[id].sharp;
  const score = (k) =>
    views[k].sharp / Math.max(0.03, base) - 0.2 * Math.abs(k - id);
  const best = winner(options, score);
  return views[id].ok && score(best) < 1.14 ? id : best;
}
function distinct(views, ids) {
  for (let i = 0; i < ids.length; i++)
    for (let j = 0; j < i; j++)
      if (distance(views[ids[i]], views[ids[j]]) < 0.062) return false;
  return true;
}
function consistent(views, ids) {
  return ids.slice(0, ids.length / 2).every((id, i) => {
    const a = views[id],
      b = views[ids[i + ids.length / 2]];
    return rel(a.width, b.width) < 0.19 && rel(a.height, b.height) < 0.26;
  });
}
// Find a succession of held poses. Select the sharpest frame from each,
// not the motion-blurred transition between poses.
function stops(views) {
  const runs = [];
  for (let i = 0; i < views.length; ) {
    if (!views[i].ok) {
      i++;
      continue;
    }
    let j = i + 1;
    while (
      j < views.length &&
      views[j].ok &&
      distance(views[i], views[j]) < 0.071
    )
      j++;
    if (j - i >= Math.max(4, Math.ceil(views.length * 0.045))) {
      const id = winner(
        seq(j - i).map((k) => k + i),
        (k) => views[k].sharp,
      );
      if (!runs.length || distance(views[id], views[runs.at(-1)]) > 0.14)
        runs.push(id);
    }
    i = j;
  }
  if (runs.length > 2 && distance(views[runs[0]], views[runs.at(-1)]) < 0.115)
    runs.pop();
  return runs;
}
// A front-first clip can end on the fourth side instead of returning
// to the front. Require the expected two narrow sides and two fronts.
// Keep only a partial proposal if that evidence isn't strong enough.
function sides(views, valid) {
  if (valid.length < 32) return [];
  const at = (t) => valid[Math.round((valid.length - 1) * t)];
  const W = (i) => views[i].width;
  const front = at(0),
    end = at(1),
    wide = W(front);
  const narrow = (lo, hi) =>
    winner(
      valid.filter((i) => i >= at(lo) && i <= at(hi)),
      (i) => -W(i),
    );
  const right = narrow(0.24, 0.63);
  if (
    W(right) > 0.8 * wide ||
    rel(views[right].height, views[front].height) > 0.3
  )
    return [];
  const back = winner(
    valid.filter((i) => i > right && i >= at(0.53)),
    (i) => W(i) - Math.abs(i - (2 * right - front)) * 0.24,
  );
  if (rel(wide, W(back)) > 0.126 || back - right < (right - front) * 0.56)
    return [];
  // Locate the strongest broad face relative to the first narrow view.
  const half = at(0.5);
  let ids = [front, right, back];
  if (right >= at(0.26) && right < half && back < at(0.875)) {
    const left = narrow(0.844, 1);
    if (
      rel(W(right), W(left)) < 0.12 &&
      rel(W(left), W(end)) < 0.07 &&
      left - back > (right - front) * 0.52
    )
      ids.push(left);
  }
  ids = ids.map((i) =>
    clearNear(
      views,
      i,
      Math.max(valid[0], i - 1),
      Math.min(valid.at(-1), i + 1),
    ),
  );
  return distinct(views, ids) ? ids : [];
}

export function selectPhotos(images, threshold = 36) {
  if (images.length !== 97) throw Error("A video selection needs 97 samples.");
  const views = images.map((image) => measure(image, threshold));
  const valid = seq(views.length).filter((i) => views[i].ok);
  const pack = (ids, method, extra = {}) => ({
    ids,
    method,
    views: ids.map((i) => views[i]),
    ...extra,
  });
  if (!valid.length)
    return pack([], "partial", {
      reason:
        "The object blends into the background. Try a different outline threshold.",
    });
  const runs = stops(views);
  if (
    [4, 8].includes(runs.length) &&
    consistent(views, runs) &&
    distinct(views, runs)
  )
    return pack(runs, "held");
  const first = valid[0],
    last = valid.at(-1);
  // Always sample an actual observed frame. Duplicate timestamps and
  // unsampled angles never count as extra evidence.
  function attempt(start, end) {
    if (end - start < 48) throw Error("Too few clear views for a full turn.");
    const anchors = seq(49).map((i) =>
      Math.round(start + ((end - start) * i) / 48),
    );
    const clear = anchors.map((i) =>
      clearNear(views, i, Math.max(start, i - 1), Math.min(end, i + 1)),
    );
    // Bridge very short occlusions only. A long missing section does
    // not become a valid view simply by duplicating its endpoints.
    const repaired = clear.map((id, k) =>
      views[id].ok
        ? id
        : clearNear(
            views,
            anchors[k],
            Math.max(start, anchors[k] - 4),
            Math.min(end, anchors[k] + 4),
          ),
    );
    let found;
    const trials = [anchors, clear, repaired];
    // Periodic blur can land on every target angle. Check the same
    // angular grid one sample later before trying uneven substitutions.
    const offset = anchors.map((i) => (i >= end - 2 ? i : i + 1));
    const targets = anchors.filter((_, i) => i % 2 === 0 && i < 48);
    if (
      targets.filter(
        (i) =>
          i < end && views[i].ok && views[i + 1].sharp > views[i].sharp * 1.4,
      ).length >= 12
    )
      trials.unshift(offset);
    let visibleGrid;
    // If individual frames vanish briefly, resample only the visible
    // section. Still enforce the motion, closure and symmetry checks.
    const seen = valid.filter((i) => i >= start && i <= end);
    const missing = end - start + 1 - seen.length;
    if (
      missing > 0 &&
      missing <= 8 &&
      seen.length >= 49 &&
      seen.every((v, i) => !i || v - seen[i - 1] <= 6)
    ) {
      visibleGrid = seq(49).map(
        (i) => seen[Math.round((i * (seen.length - 1)) / 48)],
      );
      trials.push(visibleGrid);
    }
    for (const indices of trials) {
      try {
        const selected = indices.map((i) => views[i]);
        const turn = inspectOrbit(selected, threshold, selected);
        const ids = turn.selected.map((idx, k) => {
          const base =
            indices === visibleGrid || indices === offset ? indices : anchors;
          const i = base[idx],
            prev = base[turn.selected[k - 1]],
            next = base[turn.selected[k + 1]];
          const lo = k ? Math.floor((prev + i) / 2) + 1 : start;
          const hi = k < 23 ? Math.floor((next + i) / 2) : Math.min(end, i + 1);
          const selectedId = clearNear(
            views,
            i,
            Math.max(i - 2, lo),
            Math.min(i + 2, hi),
          );
          return views[selectedId].ok ? selectedId : indices[idx];
        });
        if (
          ids.some((i) => !views[i].ok) ||
          new Set(ids).size !== 24 ||
          ids.some((id, k) => k > 0 && id <= ids[k - 1])
        )
          throw Error("The object disappears during the turn.");
        return pack(ids, "orbit", {
          paused: turn.paused,
          trimmed: start > 0 || end < 96,
          improved: ids.filter((j, k) => j !== anchors[turn.selected[k]])
            .length,
        });
      } catch (e) {
        found = e;
      }
    }
    throw found;
  }
  let reason;
  try {
    return attempt(first, last);
  } catch (e) {
    reason = e.message;
  }
  // A full repeat can provide a clean scan without asking for a trim.
  // Require corresponding views throughout both halves, not just the seam.
  if (last - first >= 96) {
    const matches = seq(12).map((i) =>
      distance(views[i * 4], views[i * 4 + 48]),
    );
    if (
      median(matches) < 0.065 &&
      median(seq(12).map((i) => distance(views[i * 4], views[47 - i * 4]))) >
        0.16
    ) {
      try {
        return attempt(first, 48);
      } catch {}
    }
  }
  if (!/out and back|edited|jumps|changing scene|repeat halfway/.test(reason)) {
    let ids = sides(views, valid);
    if (ids.length === 4 && consistent(views, ids)) return pack(ids, "sides");
    if (
      runs.length === 3 &&
      distinct(views, runs) &&
      rel(views[runs[0]].width, views[runs[2]].width) < 0.16
    )
      ids = runs;
    if (ids.length === 3 && (!reason.includes("Opposite") || runs.length === 3))
      return pack(ids, "partial", { reason });
  }
  return pack([], "partial", { reason });
}
