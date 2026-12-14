export const uid = () =>
  globalThis.crypto?.randomUUID?.() ||
  Date.now() + "-" + Math.random().toString(36).slice(2);
export function demo() {
  const make = (name, note, pins, slot, qty = 1) => ({
    name,
    note,
    pins,
    slot,
    qty,
    reviewed: true,
    done: false,
  });
  const keys = Array.from({ length: 12 }, (_, i) => [
    0.241 + (i % 4) * 0.117 - (Math.floor(i / 4) - 1) * 0.018,
    0.424 + (i % 4) * 0.026 + (Math.floor(i / 4) - 1) * 0.175,
  ]);
  return {
    id: "demo",
    title: "K–12 Macro Pad",
    phase: "build",
    step: 4,
    shots: Array.from(
      { length: 6 },
      (_, i) => globalThis.demoImages?.[i] || "assets/k" + i + ".jpg",
    ),
    steps: [
      make(
        "Control knob",
        "Match the flat edge inside the orange knob to the shaft. The white stripe faces the upper left.",
        [[0.767, 0.37]],
        "A1",
      ),
      make(
        "Corner screws",
        "Return the four small screws to the corners. Compare the two views to check each location.",
        [
          [0.191, 0.097],
          [0.873, 0.251],
          [0.809, 0.879],
          [0.127, 0.725],
        ],
        "A2",
        4,
      ),
      make(
        "Faceplate",
        "Lower the ivory plate over the keys with the round opening on the right. Line up all four corners.",
        [[0.68, 0.74]],
        "A3",
      ),
      make(
        "Keycaps",
        "Match the legends to the target photo. The dark column goes on the left and GO in the bottom right.",
        keys,
        "B1",
        12,
      ),
      make(
        "Rotary module",
        "Place the square module in the upper right of the board. Line up the five contacts along its lower edge.",
        [[0.767, 0.38]],
        "B2",
      ),
    ],
  };
}
let db;
async function get() {
  if (db) return db;
  db = await new Promise((resolve, reject) => {
    const q = indexedDB.open("unbuild-notebooks", 1);
    q.onupgradeneeded = () =>
      q.result.createObjectStore("notebooks", { keyPath: "id" });
    q.onerror = () => reject(q.error);
    q.onsuccess = () => resolve(q.result);
  });
  return db;
}
async function op(type, arg) {
  const base = await get();
  return new Promise((resolve, reject) => {
    const tr = base.transaction(
      "notebooks",
      type === "get" || type === "getAll" ? "readonly" : "readwrite",
    );
    const q = tr.objectStore("notebooks")[type](arg);
    tr.oncomplete = () => resolve(q.result);
    tr.onabort = () => reject(tr.error);
  });
}
export const save = (p) => op("put", p);
export const remove = (id) => op("delete", id);
export const getProject = (id) => op("get", id);
export const list = () => op("getAll");
export function parse(s) {
  const p = JSON.parse(s);
  const valid = (test) => {
    if (!test) throw Error("Invalid guide. Choose an original .unbuild file.");
  };
  valid(
    p?.format === "unbuild-1" &&
      Array.isArray(p.shots) &&
      Array.isArray(p.steps) &&
      p.steps.length > 0 &&
      p.steps.length < 80 &&
      p.shots.length === p.steps.length + 1,
  );
  const str = (x, l) => {
    valid(typeof x === "string" && x.length <= l);
    return x;
  };
  const shots = p.shots.map((x) => {
    valid(
      typeof x === "string" &&
        /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(x),
    );
    return x;
  });
  let objectScan;
  if (p.objectScan) {
    const { frames, direction, threshold, elevation } = p.objectScan;
    valid(
      Array.isArray(frames) &&
        (frames.length === 4 || frames.length >= 8) &&
        frames.length <= 48 &&
        frames.every(
          (x) =>
            typeof x === "string" &&
            x.length < 200000 &&
            /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x),
        ),
    );
    valid(
      ["auto", "forward", "reverse"].includes(direction) &&
        Number.isInteger(threshold) &&
        threshold >= 10 &&
        threshold <= 110 &&
        ["auto", "0", "6", "12", "18", "24", "30"].includes(elevation),
    );
    objectScan = { frames, direction, threshold, elevation };
    if (typeof p.objectScan.roundFit === "boolean")
      objectScan.roundFit = p.objectScan.roundFit;
  }
  const steps = p.steps.map((x) => {
    valid(
      x &&
        Array.isArray(x.pins) &&
        x.pins.length <= 40 &&
        x.pins.every(
          (a) =>
            Array.isArray(a) &&
            a.length === 2 &&
            a.every((v) => Number.isFinite(v) && v >= 0 && v <= 1),
        ),
    );
    valid(Number.isInteger(x.qty) && x.qty > 0 && x.qty <= 999);
    return {
      bounds:
        Array.isArray(x.bounds) &&
        x.bounds.length === 4 &&
        x.bounds.every((t) => Number.isFinite(t) && t >= 0 && t <= 1) &&
        x.bounds[2] > x.bounds[0] &&
        x.bounds[3] > x.bounds[1]
          ? x.bounds
          : undefined,
      depth:
        Number.isFinite(x.depth) && x.depth >= 0.003 && x.depth <= 0.07
          ? x.depth
          : undefined,
      name: str(x.name, 70),
      qty: x.qty,
      pins: x.pins,
      note: str(x.note, 900),
      slot: str(x.slot, 20),
      done: !!x.done,
      reviewed: !!x.reviewed,
    };
  });
  return {
    id: uid(),
    objectScan,
    credit: p.credit ? str(p.credit, 500) : undefined,
    times:
      Array.isArray(p.times) &&
      p.times.length === shots.length &&
      p.times.every((x) => Number.isFinite(x) && x >= 0 && x < 1e7)
        ? p.times
        : undefined,
    title: str(p.title, 78),
    phase: p.phase === "log" ? "log" : "build",
    step: Number.isInteger(p.step) && steps[p.step] ? p.step : 0,
    shots,
    steps,
  };
}
