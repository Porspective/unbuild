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
