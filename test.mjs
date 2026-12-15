import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { picture, changes, align, compare, settled, apply } from "./vision.js";
import { demo, parse } from "./storage.js";

function frames(w, h, source = "assets/k%d.jpg", filter = "") {
  const data = spawnSync(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-i",
      source,
      "-vf",
      filter + "scale=" + w + ":" + h,
      "-pix_fmt",
      "rgba",
      "-f",
      "rawvideo",
      "-",
    ],
    { maxBuffer: 64e6 },
  );
  if (data.error) throw data.error;
  assert.equal(data.status, 0, data.stderr.toString());
  const size = w * h * 4;
  return Array.from({ length: data.stdout.length / size }, (_, i) =>
    picture(data.stdout.subarray(i * size, (i + 1) * size), w, h),
  );
}
const stills = frames(320, 213),
  reference = demo();
test("video scanner separates all six states including the fasteners", () => {
  const picks = settled(frames(144, 96, "assets/practice.mp4", "fps=3,"));
  assert.deepEqual(
    picks.map((i) => Math.floor(i / 6)),
    [0, 1, 2, 3, 4, 5],
  );
});
test("no new steps or parts on static or blank input", () => {
  assert.equal(settled(Array(30).fill(stills[0])).length, 1);
  assert.deepEqual(changes(stills[0], stills[0]).pins, []);
  const blank = picture(Buffer.alloc(320 * 213 * 4), 320, 213);
  assert.equal(align(stills[0], blank, true).ok, false);
  assert.equal(
    compare(stills[0], stills[1], blank, reference.steps[0].pins).state,
    "unlocked",
  );
});
test("locations cover the four corners and all twelve repeated switches", () => {
  const found = stills.slice(1).map((im, i) => changes(stills[i], im));
  assert.deepEqual(
    found.map((f) => f.pins.length),
    [1, 4, 1, 12, 1],
  );
  for (const i of [1, 3])
    for (const [x, y] of reference.steps[i].pins) {
      assert.ok(
        found[i].pins.some(([u, v]) => Math.hypot(x - u, y - v) < 0.022),
      );
    }
});
test("every reference pin can distinguish the original stills from their removed states", () => {
  for (const [i, s] of reference.steps.entries()) {
    const a = stills[i],
      b = stills[i + 1];
    assert.equal(compare(a, b, a, s.pins).state, "similar");
    assert.ok(compare(a, b, b, s.pins).spots.every((n) => n === "different"));
  }
});
test("one absent screw leaves the other three intact", () => {
  const A = stills[1],
    B = stills[2],
    pixels = Buffer.from(A.data);
  for (let y = 180; y < 195; y++)
    for (let x = 250; x < 267; x++) {
      const i = (x + y * 320) * 4;
      pixels.set(B.data.subarray(i, i + 4), i);
    }
  assert.deepEqual(
    compare(A, B, picture(pixels, 320, 213), reference.steps[1].pins).spots,
    ["similar", "similar", "different", "similar"],
  );
});
test("small camera translation is recovered from image content", () => {
  const A = stills[4],
    pixels = Buffer.alloc(A.data.length);
  for (let y = 5; y < A.h; y++)
    for (let x = 0; x < A.w - 8; x++) {
      const i = 4 * (x + A.w * y);
      pixels.set(A.data.subarray(i, i + 4), i + 4 * (8 - 5 * A.w));
    }
  const t = align(A, picture(pixels, A.w, A.h), true);
  assert.ok(t.ok);
  const [x, y] = apply(t, 100, 100);
  assert.ok(Math.hypot(x - 108, y - 95) < 1);
});
test("guide import rejects links and invalid coordinates", () => {
  const s = { ...demo(), format: "unbuild-1" };
  assert.throws(() => parse(JSON.stringify(s)));
  s.shots = s.shots.map(() => "data:image/jpeg;base64,YQ==");
  assert.notEqual(parse(JSON.stringify(s)).id, s.id);
  s.steps[0].pins = [[2, -1]];
  assert.throws(() => parse(JSON.stringify(s)));
});

import { hull, rectangle, overlaps, stack, estimate } from "./geometry.js";
import { removeInserts, majorFrames } from "./vision.js";

test("separate parts share a surface and a shield rests above its drive", () => {
  const left = rectangle(0.1, 0.1, 0.3, 0.7),
    right = rectangle(0.7, 0.1, 0.8, 0.6);
  assert.equal(overlaps(left, right), false);
  assert.equal(hull([...left, [0.2, 0.2]]).length, 4);
  const parts = [right, right, left, rectangle(0, 0, 1, 1)].map((p) => ({
    polys: [p],
    depth: 0.01,
  }));
  stack(parts);
  assert.equal(parts[0].top, 0.03);
  assert.equal(parts[1].top, parts[2].top);
});
test("the full-image insert between two views of the same surface is rejected", () => {
  const [a, b] = stills;
  const inserted = picture(Buffer.alloc(a.w * a.h * 4, 255), a.w, a.h);
  assert.deepEqual(removeInserts([a, inserted, b], [0, 1, 2]), [0, 2]);
});
test("changes in the real HP reference frames localize drive, memory and battery", () => {
  const real = frames(320, 219, "assets/pavilion/pav%d.jpg");
  assert.equal(real.length, 7);
  const targets = [
    [0.6, 0.75],
    [0.61, 0.5],
    [0.93, 0.7],
    [0.93, 0.7],
    [0.18, 0.73],
  ];
  targets.forEach(([x, y], i) => {
    const a = real[i + 1],
      b = real[i + 2],
      d = changes(a, b);
    assert.ok(d.locked);
    assert.ok(d.pins.some(([u, v]) => Math.hypot(u - x, v - y) < 0.12));
    const m = estimate(a, b, { pins: d.pins.slice(0, 1), qty: 1 });
    assert.equal(m.type, "Change contours");
    assert.ok(m.polys[0].length >= 3);
  });
});
test("video grouping preserves the six large transitions on the HP fixture", () => {
  const shots = frames(144, 81, "assets/pavilion/scan.mp4", "fps=320/154,");
  const times = majorFrames(shots, settled(shots)).map((i) => (i * 154) / 320);
  assert.equal(times.length, 7);
  for (const [lo, hi] of [
    [0, 9],
    [10, 61],
    [86, 96],
    [99, 103],
    [110, 116],
    [117, 145],
    [149, 154],
  ])
    assert.ok(
      times.some((t) => t >= lo && t <= hi),
      lo + " to " + hi,
    );
});

import { bands, intervals, matchView, selectFrames } from "./scan.js";

test("short edits and long ranges retain the six reference states", () => {
  const pad = frames(144, 96);
  for (const seconds of [2.4, 12, 360, 1800]) {
    const n = intervals(seconds);
    assert.ok(n <= 640);
    const state = (i) => Math.min(5, Math.floor((i / n) * 6));
    const samples = Array.from({ length: n + 1 }, (_, i) => pad[state(i)]);
    const result = selectFrames(samples, seconds, seconds > 90);
    assert.deepEqual(result.indices.map(state), [0, 1, 2, 3, 4, 5]);
    assert.equal(result.method, "steady");
  }
});
test("a dark border is trimmed only on paired edges", () => {
  const matte = (top, bottom) => {
    const data = Buffer.alloc(100 * 100 * 4, 90);
    data.fill(0, 0, top * 400);
    data.fill(0, (100 - bottom) * 400);
    return picture(data, 100, 100);
  };
  assert.equal(bands([matte(25, 0)]), null);
  assert.equal(bands([matte(0, 0)]), null);
  const b = bands([matte(25, 25), matte(0, 0), matte(25, 25)]);
  assert.equal(b.w, 1);
  assert.ok(Math.abs(b.h - 0.5) < 0.03);
});
test("review mode rejects static inputs and groups shots by the selected background", () => {
  const clip = frames(144, 96);
  const set = Array.from({ length: 96 }, (_, i) => {
    const f = clip[Math.floor(i / 16)];
    const data = Buffer.from(f.data);
    for (let y = 0; y < f.h; y++)
      for (let x = 0; x < f.w; x++) {
        if (x >= 24 && x < 120 && y >= 19 && y < 77) continue;
        const k = 4 * (y * f.w + x);
        data[k] = i % 2 ? 180 : 14;
        data[k + 1] = 85;
        data[k + 2] = i % 2 ? 18 : 198;
      }
    return picture(data, f.w, f.h);
  });
  const picked = matchView(set, set[0], 32, false);
  assert.ok(picked.length >= 3);
  assert.ok(picked.every((i) => i % 2 === 0));
  assert.ok(selectFrames(set, 32).method === "review");
  for (const mode of ["auto", "steady", "moving"])
    assert.ok(
      selectFrames(Array(48).fill(clip[0]), 10, false, mode).indices.length < 2,
    );
});
test("small camera shifts and exposure changes are separated from teardown changes", () => {
  const pad = frames(144, 96);
  const moving = Array.from({ length: 48 }, (_, i) => {
    const f = pad[Math.floor(i / 8)];
    const data = Buffer.alloc(f.data.length);
    const dx = Math.round(4 * Math.sin(i)),
      dy = Math.round(3 * Math.cos(2 * i)),
      offset = Math.round(10 * Math.cos(i));
    for (let y = 0; y < f.h; y++)
      for (let x = 0; x < f.w; x++) {
        const j =
          Math.min(f.h - 1, Math.max(0, y + dy)) * f.w +
          Math.min(f.w - 1, Math.max(0, x + dx));
        for (let k = 0; k < 3; k++)
          data[4 * (y * f.w + x) + k] = Math.min(
            255,
            Math.max(0, f.data[4 * j + k] + offset),
          );
      }
    return picture(data, f.w, f.h);
  });
  const r = selectFrames(moving, 12);
  assert.equal(r.method, "compensated");
  assert.deepEqual(
    r.indices.map((i) => Math.floor(i / 8)),
    [0, 1, 2, 3, 4, 5],
  );
});

import { prepare, buildScan } from "./hull.js";
import { spinGLB } from "./spin-mesh.js";

const orbitFrames = frames(
  160,
  160,
  "assets/spin.mp4",
  "select='not(mod(n,3))',setpts=N/6/TB,",
);
test("an orbit reconstructs a closed colored mesh with the correct camera height", async () => {
  assert.equal(orbitFrames.length, 24);
  const { mesh, angle, overlap } = buildScan(orbitFrames);
  assert.equal(angle, 12);
  assert.ok(overlap > 0.87);
  const { pos, indices, normal, rgb } = mesh;
  assert.ok(pos.length > 3000 && indices.length > 9000);
  assert.ok(pos.every(Number.isFinite) && normal.every(Number.isFinite));
  assert.ok(rgb.some((c) => c > 150));
  // Every undirected edge must meet exactly two faces with opposite winding.
  const edges = new Map(),
    n = pos.length / 3;
  for (let i = 0; i < indices.length; i += 3)
    for (let j = 0; j < 3; j++) {
      const a = indices[i + j],
        b = indices[i + ((j + 1) % 3)];
      assert.ok(a !== b && a < n && b < n);
      const key = Math.min(a, b) * n + Math.max(a, b);
      const prev = edges.get(key);
      if (prev === undefined) edges.set(key, a < b ? 1 : -1);
      else {
        assert.equal(prev, a < b ? -1 : 1);
        edges.set(key, 0);
      }
    }
  assert.ok(Array.from(edges.values()).every((v) => v === 0));
  const bytes = Buffer.from(await spinGLB(mesh, {}).arrayBuffer());
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const doc = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  assert.equal(doc.accessors[0].count, pos.length / 3);
  assert.equal(doc.accessors[3].count, indices.length);
  assert.ok(
    doc.accessors[0].min.every((lo, i) => doc.accessors[0].max[i] - lo > 0.25),
  );
});
test("an orbit needs distinct views and a separable foreground", () => {
  assert.throws(() => prepare(Array(24).fill(orbitFrames[0])), /same/);
  assert.throws(
    () =>
      prepare(Array(24).fill(picture(Buffer.alloc(160 * 160 * 4), 160, 160))),
    /separate/,
  );
  assert.throws(() => prepare(orbitFrames.slice(0, 2)), /8 to 48/);
});
test("guide import preserves scan controls, rejects foreign image URLs and invalid settings", () => {
  const frames = Array(24).fill("data:image/jpeg;base64,AAAA");
  const objectScan = {
    frames,
    direction: "reverse",
    elevation: "12",
    threshold: 31,
  };
  const pack = () =>
    JSON.stringify({
      ...demo(),
      shots: frames.slice(0, 6),
      format: "unbuild-1",
      objectScan,
    });
  assert.deepEqual(parse(pack()).objectScan, objectScan);
  objectScan.threshold = -3;
  assert.throws(() => parse(pack()));
  objectScan.threshold = 31;
  objectScan.frames[0] = "https://example.org/bad.jpg";
  assert.throws(() => parse(pack()));
});

test("four sides, optional diagonals and mixed crops produce animated 3D exports", async () => {
  const sides = orbitFrames.filter((_, i) => i % 6 === 0);
  const diagonal = orbitFrames.filter((_, i) => i % 3 === 0);
  const rectangular = sides.map(({ w, h, data }, i) => {
    const pad = 10 * i,
      buf = Buffer.alloc(4 * w * (h + pad));
    for (let j = 0; j < buf.length; j += 4) buf.set(data.subarray(0, 4), j);
    buf.set(data, pad * w * 4);
    return picture(buf, w, h + pad);
  });
  for (const input of [sides, diagonal, rectangular]) {
    const result = buildScan(input, { direction: "forward" });
    assert.equal(result.used, input.length);
    assert.ok(result.overlap > 0.8);
    const bytes = Buffer.from(await spinGLB(result.mesh, {}).arrayBuffer());
    const length = bytes.readUInt32LE(12);
    const doc = JSON.parse(bytes.subarray(20, 20 + length));
    const anim = doc.animations[0],
      track = anim.samplers[0];
    assert.deepEqual(anim.channels[0].target, { node: 0, path: "rotation" });
    const read = (i) => {
      const accessor = doc.accessors[i];
      const view = doc.bufferViews[accessor.bufferView];
      return new Float32Array(
        bytes.buffer,
        bytes.byteOffset + 28 + length + view.byteOffset,
        view.byteLength / 4,
      );
    };
    assert.deepEqual([...read(track.input)], [0, 3, 6, 9, 12]);
    const keys = read(track.output);
    for (let i = 0; i < 5; i++)
      assert.ok(
        Math.abs(Math.hypot(...keys.slice(i * 4, i * 4 + 4)) - 1) < 1e-6,
      );
    assert.ok(Math.abs(keys[9] + 1) < 1e-6 && Math.abs(keys[19] + 1) < 1e-6);
  }
});
test("sparse captures reject duplicate and incomplete views", () => {
  assert.throws(() => prepare(Array(4).fill(orbitFrames[0])), /same/);
  assert.throws(() => prepare(orbitFrames.slice(0, 3)), /four sides/);
  const blank = picture(Buffer.alloc(160 * 160 * 4), 160, 160);
  assert.throws(
    () => prepare([orbitFrames[0], blank, orbitFrames[12], orbitFrames[18]]),
    /photo 2/,
  );
});
test("a dark mark on one face does not cut through the entire object", () => {
  const block = (dark) => {
    const data = Buffer.alloc(100 * 100 * 4);
    for (let y = 14; y < 86; y++)
      for (let x = 12; x < 88; x++) {
        if (dark && x > 40 && x < 60 && y > 40 && y < 60) continue;
        data.set([205, 124, 80, 255], (y * 100 + x) * 4);
      }
    return picture(data, 100, 100);
  };
  const set = [block(true), block(false), block(false), block(false)];
  set[3].data.forEach((v, i) => {
    if (v && i % 4 === 0) set[3].data[i] = 92;
  });
  const { views, w, h } = prepare(set);
  const center = Math.floor(h / 2) * w + Math.floor(w / 2);
  assert.equal(views[0].mask[center], 1);
  set[2] = block(true);
  assert.equal(prepare(set).views[0].mask[center], 0);
});

import { roundProfile } from "./round-profile.js";

test("camera barrel stays narrow where a silhouette hull creates a shelf", () => {
  const views = orbitFrames.filter((_, i) => i % 3 === 0);
  const scene = prepare(views);
  const side = scene.frames[2];
  assert.ok(
    (side.left + side.right + 1) / 2 < scene.cx - 4,
    "keep the original side offset",
  );
  const { mesh, round } = buildScan(views, { direction: "forward" });
  assert.equal(round, true);
  const { pos } = mesh;
  let back = Infinity,
    front = -Infinity,
    left = Infinity,
    right = -Infinity;
  for (let i = 0; i < pos.length; i += 3) {
    left = Math.min(left, pos[i]);
    right = Math.max(right, pos[i]);
    back = Math.min(back, pos[i + 2]);
    front = Math.max(front, pos[i + 2]);
  }
  let lo = Infinity,
    hi = -Infinity;
  for (let i = 0; i < pos.length; i += 3)
    if (pos[i + 2] > back + 0.8 * (front - back)) {
      lo = Math.min(lo, pos[i]);
      hi = Math.max(hi, pos[i]);
    }
  // Source barrel including the grip ridges is about 2.8 units across
  // on a 6.26-unit body. Measure the forward fifth of the exported mesh.
  const width = (hi - lo) / (right - left);
  assert.ok(width > 0.4 && width < 0.5, "front width / body width = " + width);
  assert.equal(
    buildScan(views, { direction: "forward", roundFit: false }).round,
    false,
  );
});

test("round fitting needs both side profiles and an actual face edge", () => {
  const scene = prepare(orbitFrames.filter((_, i) => i % 6 === 0));
  assert.ok(roundProfile(scene, 12));
  const front = scene.frames[0],
    data = front.data;
  front.data = new Uint8Array(data.length).fill(155);
  assert.equal(roundProfile(scene, 12), undefined);
  front.data = data;
  scene.frames[1].mask.fill(0);
  assert.equal(roundProfile(scene, 12), undefined);
});

import { assembly, dimensions } from "./components.js";
import { positionAt } from "./mechanism.js";

test("blueprint layouts use named moving parts and repeatable endpoints", () => {
  for (const [kind, n] of [
    ["camera", 13],
    ["laptop", 9],
    ["device", 7],
  ]) {
    const { parts, root } = assembly(kind);
    assert.equal(parts.length, n);
    assert.equal(new Set(parts.map((p) => p.group.name)).size, n);
    assert.equal(parts.filter((p) => p.offset.lengthSq() === 0).length, 1);
    for (const p of parts) {
      assert.ok(p.group.children.length);
      assert.equal(positionAt(p, 0).length(), 0);
      assert.ok(positionAt(p, 1).distanceTo(p.offset) < 1e-6);
      let prev = 0;
      for (let i = 0; i <= 40; i++) {
        const dist = positionAt(p, i / 40).length();
        assert.ok(dist >= prev);
        prev = dist;
      }
      assert.equal(p.group.userData.origin, "Illustrative estimate");
    }
    root.traverse((o) => {
      if (!o.geometry) return;
      const pos = o.geometry.attributes.position;
      assert.ok(pos.count >= 3 && pos.array.every(Number.isFinite));
      assert.equal(pos.count, o.geometry.attributes.normal.count);
    });
  }
});
test("upload layout uses proportions and tint without changing source coordinates", () => {
  const mesh = {
    pos: new Float32Array([-2, -1, -0.5, 2, 1, 0.5]),
    rgb: new Uint8Array([250, 95, 35, 250, 95, 35]),
  };
  const before = mesh.pos.slice(),
    fit = dimensions(mesh);
  assert.deepEqual(fit, { h: 0.5, d: 0.25, tint: 0xfa5f23 });
  const { root, materials } = assembly("device", fit);
  assert.equal(root.scale.y, 0.75);
  assert.ok(Math.abs(root.scale.z - 1.5 / 1.33) < 1e-6);
  assert.equal(materials.shell.color.getHex(), 0xfa5f23);
  assert.deepEqual(mesh.pos, before);
});

import { inspectOrbit, stabilization } from "./orbit.js";
const orbitInput = frames(160, 160, "assets/spin.mp4");
const probes = (seq) =>
  Array.from(
    { length: 49 },
    (_, i) => seq[Math.min(seq.length - 1, Math.floor((i * seq.length) / 48))],
  );
test("video selection preserves even spacing and skips long holds", () => {
  assert.equal(orbitInput.length, 72);
  const forward = inspectOrbit(probes(orbitInput));
  assert.deepEqual(
    forward.selected,
    Array.from({ length: 24 }, (_, i) => i * 2),
  );
  assert.equal(stabilization(forward.views).active, false);
  assert.equal(
    inspectOrbit(probes([...orbitInput].reverse())).views.length,
    24,
  );
  for (const seq of [
    [
      ...Array(15).fill(orbitInput[0]),
      ...orbitInput,
      ...Array(10).fill(orbitInput.at(-1)),
    ],
    [
      ...orbitInput.slice(0, 24),
      ...Array(18).fill(orbitInput[23]),
      ...orbitInput.slice(24),
    ],
  ]) {
    const { paused, selected } = inspectOrbit(probes(seq));
    assert.ok(paused >= 6);
    assert.equal(new Set(selected).size, 24);
    assert.ok(selected.every((n, i) => !i || n > selected[i - 1]));
  }
});
test("a partial, repeated or reversed path cannot masquerade as one continuous turn", () => {
  const half = orbitInput.slice(0, 36);
  assert.throws(() => inspectOrbit(probes(half)), /last view/);
  assert.throws(
    () => inspectOrbit(probes([...half, ...half.slice().reverse()])),
    /out and back/,
  );
  assert.throws(
    () => inspectOrbit(probes([...orbitInput, ...orbitInput])),
    /repeat/,
  );
  assert.throws(
    () =>
      inspectOrbit(
        probes([...orbitInput.slice(0, 22), ...orbitInput.slice(45)]),
      ),
    /line up|changing scene|jumps/,
  );
  assert.throws(
    () => inspectOrbit(Array(49).fill(half[0])),
    /different angles/,
  );
});
test("stabilization preserves orbit displacement and removes irregular motion", () => {
  const views = Array.from({ length: 24 }, (_, i) => ({
    x: 110 + 14 * Math.cos((i * Math.PI) / 12),
    y: 105,
    width: 165,
    height: 98,
  }));
  assert.equal(stabilization(views).active, false);
  const shifted = views.map((a, i) => ({
    ...a,
    x: a.x + (i % 2 ? -9 : 9),
    y: a.y + (i % 2 ? 5 : -5),
  }));
  const fit = stabilization(shifted);
  assert.ok(fit.active);
  for (let i = 0; i < 24; i++) {
    assert.ok(Math.abs(shifted[i].x + fit.offsets[i][0] - views[i].x) < 0.01);
    assert.equal(shifted[i].y + fit.offsets[i][1], views[i].y);
  }
});
test("a teardown with changes of viewpoint is rejected as a 360 scan", () => {
  const samples = frames(240, 135, "assets/pavilion/scan.mp4", "fps=49/154,");
  assert.throws(() => inspectOrbit(samples), /changing scene|last view|jumps/);
});
test("the practice camera uses the orange body finish rather than dark trim", () => {
  const { mesh } = buildScan(orbitFrames);
  const { tint } = dimensions(mesh);
  const r = tint >> 16,
    g = (tint >> 8) & 255,
    b = tint & 255;
  assert.ok(r > 100 && r > 2 * g && g > b);
});

import { selectPhotos } from "./keyframes.js";
import { cleanBackdrop } from "./backdrop.js";
const dense = (seq) =>
  Array.from(
    { length: 97 },
    (_, i) => seq[Math.min(seq.length - 1, Math.floor((i * seq.length) / 96))],
  );
const held = (count) =>
  Array.from({ length: count }, (_, k) =>
    Array([16, 11, 27, 17][k % 4]).fill(orbitInput[k * (count === 8 ? 9 : 18)]),
  ).flat();
test("unequal holds automatically produce four or eight actual photos", () => {
  for (const count of [4, 8]) {
    const samples = dense(held(count)),
      result = selectPhotos(samples);
    assert.equal(result.method, "held");
    assert.deepEqual(
      result.ids.map((i) => orbitInput.indexOf(samples[i])),
      Array.from({ length: count }, (_, k) => (k * 72) / count),
    );
  }
});
test("partial clips keep likely sides without inventing the fourth", () => {
  for (const seq of [held(3), orbitInput.slice(0, 36)]) {
    const result = selectPhotos(dense(seq));
    assert.equal(result.method, "partial");
    assert.equal(result.ids.length, 3);
  }
  assert.equal(selectPhotos(dense(orbitInput.slice(0, 55))).method, "sides");
  assert.deepEqual(selectPhotos(Array(97).fill(orbitInput[0])).ids, []);
});
test("automatic selection skips blurred frames near the sample times", () => {
  const blur = frames(160, 160, "assets/spin.mp4", "gblur=sigma=6,");
  const seq = dense(
    orbitInput.flatMap((f, i) => [i % 3 === 0 ? blur[i] : f, f]),
  );
  const result = selectPhotos(seq);
  assert.equal(result.ids.length, 24);
  assert.ok(result.ids.every((k) => !blur.includes(seq[k])));
  assert.deepEqual(
    result.ids.map((k) => orbitInput.indexOf(seq[k])),
    Array.from({ length: 24 }, (_, i) => 3 * i),
  );
});
test("video automatically trims repeated turns and skips short blank gaps", () => {
  const sequence = [...orbitInput, ...orbitInput],
    loop = selectPhotos(dense(sequence));
  assert.equal(loop.trimmed, true);
  assert.equal(loop.ids.length, 24);
  assert.ok(loop.ids.every((i) => i < 48));
  const blank = { w: 160, h: 160, data: new Uint8ClampedArray(160 * 160 * 4) };
  const seq = dense(
    orbitInput.map((f, i) => ([12, 13, 39, 40, 41].includes(i) ? blank : f)),
  );
  assert.equal(cleanBackdrop(seq), seq);
  const result = selectPhotos(seq);
  assert.equal(result.ids.length, 24);
  assert.ok(result.ids.every((i) => seq[i] !== blank));
});
test("perimeter colors normalize without altering originals or a plain backdrop", () => {
  const image = orbitInput[0];
  assert.equal(cleanBackdrop([image])[0], image);
  const w = 100,
    data = new Uint8ClampedArray(w * w * 4);
  for (let i = 0; i < w * w; i++) {
    const x = i % w,
      y = Math.floor(i / w);
    data.set(
      x >= 30 && x < 70 && y >= 30 && y < 70
        ? [235, 135, 20, 255]
        : x < 50
          ? [65, 120, 90, 255]
          : [90, 190, 180, 255],
      4 * i,
    );
  }
  const [out] = cleanBackdrop([{ w, h: w, data }]);
  assert.notEqual(data[0], data[396]);
  assert.equal(out.data[0], out.data[396]);
  assert.equal(out.data[4 * 5050], 235);
});

import { refine, finishSurface } from "./detail.js";
test("extra color samples divide each shared edge once and preserve the closed surface", () => {
  const { mesh } = buildScan(orbitFrames, {
    direction: "forward",
    elevation: 12,
  });
  const next = refine(mesh),
    n = mesh.pos.length / 3;
  assert.equal(next.pos.length / 3, n + mesh.indices.length / 2);
  assert.equal(next.indices.length, mesh.indices.length * 4);
  assert.deepEqual(next.pos.slice(0, mesh.pos.length), mesh.pos);
  assert.ok(next.normal.every(Number.isFinite));
  const sides = new Set(),
    stride = next.pos.length / 3;
  for (let i = 0; i < next.indices.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = next.indices[i + k],
        b = next.indices[i + ((k + 1) % 3)];
      assert.ok(a !== b && a < stride && b < stride);
      if (!sides.delete(b * stride + a)) sides.add(a * stride + b);
    }
  assert.equal(sides.size, 0);
});
test("a near-facing original adds color detail without painting the hidden rear face", () => {
  const scene = prepare(orbitFrames);
  const originals = [];
  const w = 320,
    h = 320,
    data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < data.length; i += 4) data.set([207, 144, 75, 255], i);
  originals[0] = { w, h, data };
  const mesh = {
    pos: new Float32Array([0, 0, 0.1, 0, 0, -0.1]),
    normal: new Float32Array([0, 0, 1, 0, 0, -1]),
    indices: new Uint32Array(),
    rgb: new Uint8Array(6),
  };
  const empty = finishSurface(mesh, scene, 12),
    colored = finishSurface(mesh, scene, 12, originals);
  assert.ok(colored.rgb[0] > empty.rgb[0] + 45);
  assert.deepEqual(colored.rgb.slice(3), empty.rgb.slice(3));
});

import { phones, identify, keyboard, searchCatalog } from "./catalog.js";
import { steps } from "./guide-steps.js";
import { layerFor } from "./ortho.js";

test("each supported phone name and regional code resolves to a single catalog manual", () => {
  for (const [name, manual, ids] of phones) {
    for (const query of [name, ...ids.split(" ")]) {
      assert.deepEqual(
        identify(query).map((item) => item.id),
        ["apple-" + manual],
        query,
      );
    }
  }
  assert.equal(identify("A2846 A3084").length, 2);
  assert.deepEqual(searchCatalog("A9999"), []);
  assert.deepEqual(identify("unmarked keyboard 4x12"), []);
  assert.deepEqual(identify(keyboard.name), [keyboard]);
});
test("each keyboard guide step references a distinct model layer and covers the STEP parts", () => {
  const groups = Array(8).fill(0);
  for (let i = 0; i < 918; i++) groups[layerFor(i)]++;
  assert.deepEqual(groups, [1, 48, 192, 1, 576, 1, 98, 1]);
  assert.deepEqual(steps.map((s) => s[0]).sort(), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(assembly("ortho").parts.length, 8);
});

import { models, byId, searchCAD } from "./cad-search.js";
import { layout } from "./cad-layout.js";
import { verifyBlob, unpack, checkMeshes } from "./cad-loader.js";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

test("manufacturer search keeps versions separate and offers no guessed device", () => {
  assert.equal(new Set(models.map((d) => d.id)).size, models.length);
  assert.equal(searchCatalog("Framework Laptop 13")[0].id, "fw13");
  assert.deepEqual(searchCatalog("Framework Laptop 13 Pro"), []);
  assert.deepEqual(searchCatalog("Dyson V15 Detect"), []);
  assert.deepEqual(searchCatalog("Nintendo Switch OLED"), []);
  assert.deepEqual(searchCatalog("Sony WH-1000XM5"), []);
  assert.equal(searchCAD("raspberry pi pico case")[0].id, "6252");
  assert.deepEqual(
    identify("Adafruit PID 5128").map((d) => d.id),
    ["5128"],
  );
  assert.deepEqual(
    identify("https://www.adafruit.com/product/6241").map((d) => d.id),
    ["6241"],
  );
  assert.equal(
    searchCatalog("Adafruit Mini Sparkle Motion case")[0].id,
    "6299",
  );
  for (const d of models.filter((d) => d.pid)) {
    assert.ok(searchCAD(d.pid).includes(d));
    assert.match(
      d.src,
      /^https:\/\/raw\.githubusercontent\.com\/adafruit\/Adafruit_CAD_Parts\/[a-f0-9]{40}\//,
    );
  }
});
test("CAD input refuses truncated, changed, blank or invalid geometry", async () => {
  const doc = { size: 3, sha: "0000000000000000000000000000000000000000" };
  await assert.rejects(verifyBlob(new Uint8Array(2).buffer, doc), /Incomplete/);
  await assert.rejects(verifyBlob(new Uint8Array(3).buffer, doc), /differs/);
  assert.throws(() => checkMeshes([]));
  assert.throws(() => checkMeshes([{ points: [], faces: [] }]));
  assert.throws(() => checkMeshes([{ points: [0, 1, 2], faces: [0, 1, 2] }]));
  assert.throws(() => layout(byId("5128"), [{ name: "Board" }]));
});
test("Framework files have visible geometry, complete assignments and reversible movement", () => {
  for (const d of models.filter((d) => d.packed)) {
    const meshes = unpack(JSON.parse(gunzipSync(readFileSync(d.packed))));
    assert.ok(checkMeshes(meshes) > 40000);
    const model = layout(d, meshes);
    assert.equal(model.groups.flatMap((g) => g.pieces).length, meshes.length);
    if (!d.guided) {
      assert.deepEqual(model.steps, []);
      continue;
    }
    const { parts } = assembly("catalog", { model });
    assert.equal(parts.length, model.steps.length);
    for (const [i, name, off, on] of model.steps) {
      assert.equal(parts[i].name, name);
      assert.ok(off.length && on.length);
      assert.ok(positionAt(parts[i], i / parts.length).length() < 1e-5);
      assert.ok(
        positionAt(parts[i], (i + 1) / parts.length).distanceTo(
          parts[i].offset,
        ) < 1e-5,
      );
    }
  }
});

import { products, illustrated, everydayMatches } from "./everyday.js";
import { classifyFamily } from "./nearby.js";
test("Product labels distinguish controller revisions and ear tips", () => {
  for (const [label, id] of Object.entries({
    "Xbox model 1914": "xbox",
    "Model 1708": "xbox-one",
    "CFI-ZCT1W": "dualsense",
    "Apple A2699": "airpods",
    A2565: "airpods-3",
  })) {
    assert.deepEqual(
      identify(label).map((d) => d.id),
      [id],
    );
  }
  for (const name of [
    "AirPods Max",
    "AirPods 4",
    "Xbox Elite",
    "Xbox 360",
    "DualSense Edge",
    "CFI-ZCT2W",
    "Xbox Model 1697",
    "A9999",
    "Xbox One wired",
    "AirPods Pro Max",
  ]) {
    assert.deepEqual(everydayMatches(name, true), [], name);
  }
  assert.equal(searchCatalog("xbox").length, 2);
  assert.equal(identify("xbox").length, 0);
});
test("Pictures require a strong family consensus over lookalikes and existing CAD", () => {
  const row = (id, x) => [id, [x, Math.sqrt(1 - x * x)]];
  const q = [1, 0],
    refs = [row("airpods", 0.8), row("airpods", 0.78), row("airpods", 0.71)];
  assert.equal(classifyFamily(q, refs), "airpods");
  assert.equal(classifyFamily(q, refs.slice(0, 1)), null);
  assert.equal(classifyFamily(q, [...refs, row("other", 0.79)]), null);
  assert.equal(classifyFamily(q, [...refs, row("xbox", 0.83)]), null);
  assert.equal(classifyFamily(q, refs, [row("5128", 0.75)]), null);
  assert.equal(
    classifyFamily(
      q,
      refs.map(([, v]) => ["other", v]),
    ),
    null,
  );
  const index = JSON.parse(readFileSync("assets/cad/everyday.json"));
  for (const [id, v] of index) {
    assert.ok(["other", ...products.map((x) => x.family)].includes(id));
    assert.equal(v.length, 384);
    assert.ok(Math.abs(Math.hypot(...v) - 1) < 0.0001);
  }
});
test("Each product has finite 3D geometry, motion and both instructions per group", () => {
  for (const d of products) {
    const model = illustrated(d),
      { parts } = assembly("catalog", { model });
    assert.deepEqual(
      parts.map((p) => p.name),
      model.steps.map((s) => s[1]),
    );
    for (const [i, p] of parts.entries()) {
      assert.ok(p.group.children.length);
      p.group.traverse((o) => {
        if (o.isMesh)
          assert.ok(
            o.geometry.attributes.position.array.every(Number.isFinite),
          );
      });
      assert.ok(positionAt(p, i / parts.length).length() < 1e-6);
      assert.ok(
        positionAt(p, (i + 1) / parts.length).distanceTo(p.offset) < 1e-6,
      );
      assert.ok(p.offset.length() > 0);
      assert.ok(model.steps[i].slice(2).every((t) => t.length > 25));
    }
  }
});

import {
  prepareRows,
  fromLabel,
  suggestions,
  photoChoices,
  allowedName,
  rankModels,
  guideList,
} from "./discovery.js";
const directoryRows = prepareRows(
  JSON.parse(readFileSync("assets/repair-links.json")),
);
const device = (slug) => directoryRows.find((d) => d.slug === slug);
test("Public guide links resolve by model and do not include neighboring accessories", () => {
  assert.ok(directoryRows.length > 30000);
  for (const [id, title] of Object.entries({
    Nintendo_Switch: "Rear Panel",
    Xbox_Series_X: "Back Panel",
    Xbox_One: "Upper Case",
    Steam_Deck: "Back Cover",
    JBL_Flip_5: "Outer Case",
  })) {
    const row = device(id);
    assert.equal(suggestions(directoryRows, row.name)[0], row);
    const guides = guideList(row);
    assert.ok(guides[0].name.includes(title));
    assert.ok(
      guides.every(
        (g) =>
          !g.name.includes("Controller") &&
          g.href.startsWith("https://www.ifixit.com/Guide/"),
      ),
    );
  }
  assert.equal(
    suggestions(directoryRows, "WH1000XM4")[0].slug,
    "Sony_WH-1000XM4",
  );
  assert.equal(guideList(device("Canon_EOS_80D")).length, 0);
});
test("Labels select a public record, never an arbitrary serial or parent variant", () => {
  for (const q of ["SONY WH-1000XM4 SERIAL 123456", "Model WH-1000XM4"])
    assert.deepEqual(
      fromLabel(directoryRows, q).map((r) => r.slug),
      ["Sony_WH-1000XM4"],
    );
  const rows = prepareRows([
    ["Phone_9", ["Phone+9+Battery/1"]],
    ["Phone_9_Pro", ["Phone+9+Pro+Battery/2"]],
  ]);
  assert.deepEqual(fromLabel(rows, "Phone 9 Ultra"), []);
  assert.deepEqual(fromLabel(rows, "Phone 9 Pro"), [rows[1]]);
  for (const q of [
    "SN: 12345",
    "query@email.com",
    "Serial 1234455",
    "https://example.org",
    "model 1234567890123",
  ])
    assert.equal(allowedName(q), false);
});
test("Online ranking rejects other revisions, parts, unrelated models and invalid embeds", () => {
  const m = { uid: "f".repeat(32), isAgeRestricted: false, faceCount: 3000 };
  for (const [name, wrong] of [
    ["Dyson V8", "Dyson V8 bin lid flap"],
    ["Nintendo Switch", "Nintendo Switch Lite"],
    ["Nintendo Switch", "Nintendo Switch 2"],
    ["Pixel 7", "Google Pixel 7a"],
    ["Xbox Series X", "Xbox Series X controller"],
    ["Nintendo Wii", "Nintendo Wii U"],
    ["Nintendo Switch", "Nintendo Switch OLED"],
  ]) {
    const found = rankModels(name, [
      { ...m, name: wrong },
      { ...m, name, isAgeRestricted: true },
      { ...m, name, uid: "../malformed" },
      { ...m, name },
    ]);
    assert.deepEqual(
      found.map((x) => x.name),
      [name],
      wrong,
    );
  }
});
test("Photo retrieval keeps ambiguous options and rejects weak similarities", () => {
  const refs = JSON.parse(readFileSync("assets/device-photos.json"));
  const slugs = new Set(directoryRows.map((r) => r.slug));
  for (const [slug, v] of refs) {
    assert.ok(slugs.has(slug), slug);
    assert.ok(v.length === 384 && Math.abs(Math.hypot(...v) - 1) < 0.0001);
  }
  const toy = prepareRows([
    ["Alpha", []],
    ["Beta", []],
  ]);
  assert.deepEqual(
    photoChoices(
      toy,
      [1],
      [
        ["Alpha", [0.7]],
        ["Beta", [0.69]],
      ],
    ),
    toy,
  );
  assert.deepEqual(photoChoices(toy, [1], [["Alpha", [0.4]]]), []);
});

import {
  unpackPhotos,
  rankPhoto,
  pickDevice,
  pickVariant,
} from "./photo-rank.js";
test("Every two-view reference resolves to a device or a supported comparison family", () => {
  const names = JSON.parse(readFileSync("assets/focus.json"));
  const data = readFileSync("assets/focus.bin");
  const refs = unpackPhotos(names, Uint8Array.from(data).buffer);
  assert.throws(() => unpackPhotos(names, new ArrayBuffer(10)));
  const present = new Set(directoryRows.map((r) => r.slug));
  const variants = ["@airpods", "@pods-other", "@xbox", "@xbox-one", "@other"];
  for (const r of refs) {
    assert.ok(present.has(r.id) || variants.includes(r.id));
    assert.ok(Math.abs(Math.hypot(...r.full) - 1) < 0.00001);
    assert.ok(Math.abs(Math.hypot(...r.subject) - 1) < 0.00001);
  }
  assert.deepEqual(
    pickDevice(rankPhoto(refs, new Float32Array(384), null)).choices,
    [],
  );
});
test("Single-photo guide routing requires a strong lead and rejects near identical versions", () => {
  const row = (id, score) => ({
    id,
    score,
    subject: score,
    full: score,
    views: [score],
  });
  const a = { ...row("Brand_3", 0.8), views: [0.8, 0.7] };
  assert.equal(
    pickDevice([row("Solo_1", 0.71), row("Other_2", 0.624)]).automatic,
    false,
  );
  assert.equal(pickDevice([a, row("Brand_2", 0.75)]).automatic, false);
  assert.equal(pickDevice([a, row("Other_product", 0.75)]).automatic, true);
  assert.equal(
    pickDevice([a, { ...row("Other_product", 0.75), full: 0.9 }]).automatic,
    false,
  );
  assert.equal(pickDevice([row("Brand_3", 0.58)]).automatic, false);
  assert.equal(pickDevice([a, row("Brand_4", 0.5)]).automatic, true);
  assert.equal(
    pickVariant(
      [
        { ...row("@airpods", 0.87), views: [0.87, 0.81] },
        row("@pods-other", 0.59),
      ],
      "airpods",
    ),
    "airpods",
  );
  assert.equal(
    pickVariant([row("@xbox", 0.79), row("@xbox-one", 0.78)], "xbox"),
    null,
  );
});

import { combineViews } from "./photo-rank.js";
test("Grouped photos require independent support and reject conflicting products", () => {
  const view = (id, score) => ({
    id,
    score,
    full: score,
    subject: score,
    views: [score, score - 0.01],
  });
  const a = [view("Console", 0.86), view("Phone", 0.48)];
  const b = [view("Console", 0.77), view("Phone", 0.52)];
  const bad = [view("Phone", 0.72), view("Console", 0.38)];
  assert.deepEqual(combineViews([]), []);
  assert.equal(combineViews([a])[0].id, "Console");
  assert.equal(pickDevice(combineViews([a, b])).automatic, true);
  for (const frames of [
    [a, b, bad],
    [bad, a, b],
    [a, bad],
  ]) {
    assert.equal(pickDevice(combineViews(frames)).automatic, false);
  }
  assert.equal(pickDevice([view("Roku_3", 0.86)]).automatic, false);
  assert.equal(pickDevice([view("Sony_WF-1000XM4", 0.84)]).automatic, false);
  assert.equal(
    pickDevice([view("@other", 0.83), view("Speaker", 0.82)]).automatic,
    false,
  );
});
