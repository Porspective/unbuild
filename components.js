import { drawEveryday } from "./everyday-shapes.js";
import { drawCatalog } from "./cad-layout.js";
import { drawOrtho } from "./ortho.js";
// Illustrative mechanical assemblies. Shapes and clearances are design
// hypotheses in relative units, never repair measurements.
import * as T from "./vendor/three.js";
const pi = Math.PI,
  tau = 2 * pi;
export const finish = {
  shell: [0xf06a25, 0.4, 0.31],
  alloy: [0xbcc8d2, 0.86, 0.29],
  dark: [0x212732, 0.5, 0.37],
  black: [0x101720, 0.28, 0.47],
  rubber: [0x252b30, 0.08, 0.7],
  brass: [0xd69a40, 0.78, 0.32],
  glass: [0x106578, 0.65, 0.11],
  board: [0x106052, 0.26, 0.48],
  silicon: [0x365db6, 0.57, 0.15],
  ink: [0xf0f5f5, 0.2, 0.44],
  wire: [0xe78d34, 0.45, 0.39],
};
const clamp = (a, b, x) => Math.min(b, Math.max(a, x));

// Keep the source proportions when possible, bounded to avoid flattening
// parametric parts when the orbit was incomplete or an edge is missing.
export function dimensions(mesh) {
  if (!mesh) return null;
  const min = [Infinity, Infinity, Infinity],
    max = min.map(() => -Infinity);
  const { pos, rgb } = mesh;
  const bins = new Map();
  for (let i = 0; i < pos.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      min[j] = Math.min(min[j], pos[i + j]);
      max[j] = Math.max(max[j], pos[i + j]);
    }
    const r = rgb[i],
      g = rgb[i + 1],
      b = rgb[i + 2];
    const k = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5);
    const group = bins.get(k) || [0, 0, 0, 0];
    // Favor a repeated body color over neutral rims, trim and the
    // scanner’s underexposed undersides. Limit the vote of small accents.
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    group[0] += 1 + Math.min(6, (chroma / 56) ** 2);
    group[1] += r;
    group[2] += g;
    group[3] += b;
    group[4] = (group[4] || 0) + 1;
    bins.set(k, group);
  }
  const [w, h, d] = max.map((m, j) => m - min[j]);
  const [, r, g, b, n] = [...bins.values()].sort((a, b) => b[0] - a[0])[0];
  return {
    h: h / w,
    d: d / w,
    tint:
      (Math.round(r / n) << 16) + (Math.round(g / n) << 8) + Math.round(b / n),
  };
}

export function assembly(type, source) {
  const parts = [],
    root = new T.Group(),
    materials = {},
    cache = new Map();
  root.name = "Inferred " + type;
  for (const [key, [color, metalness, roughness]] of Object.entries(finish)) {
    materials[key] = new T.MeshStandardMaterial({
      color: key === "shell" && source?.tint != null ? source.tint : color,
      metalness,
      roughness,
    });
    materials[key].name = key;
  }
  let part;
  function begin(name, offset, anchor, spin = 0) {
    const group = new T.Group();
    group.name =
      "P" +
      String(parts.length + 1).padStart(2, "0") +
      "_" +
      name.replaceAll(" ", "_");
    group.userData = { label: name, origin: "Illustrative estimate" };
    root.add(group);
    part = {
      group,
      name,
      offset: new T.Vector3(...offset),
      anchor: new T.Vector3(...anchor),
      spin,
      items: new Map(),
    };
    parts.push(part);
  }
  function place(g, m, x, y, z, rz = 0, rx = 0) {
    const set = part.items.get(m) || [];
    const geom = g.index ? g.toNonIndexed() : g;
    if (g.index) g.dispose();
    geom.rotateX(rx);
    geom.rotateZ(rz);
    geom.translate(x, y, z);
    set.push(geom);
    part.items.set(m, set);
  }
  function box(x, y, z, w, h, d, m, r = 0, a = 0) {
    const key = [w, h, d, r].join("/");
    if (!cache.has(key))
      cache.set(
        key,
        r
          ? new T.RoundedBoxGeometry(
              w,
              h,
              d,
              2,
              Math.min(r, w / 2, h / 2, d / 2),
            )
          : new T.BoxGeometry(w, h, d),
      );
    place(cache.get(key).clone(), m, x, y, z, a);
  }
  function plate(x, y, z, w, h, d, r, m, holes = []) {
    const u = w / 2,
      v = h / 2,
      s = new T.Shape();
    s.moveTo(-u + r, -v);
    s.lineTo(u - r, -v);
    s.absarc(u - r, -v + r, r, -pi / 2, 0);
    s.lineTo(u, v - r);
    s.absarc(u - r, v - r, r, 0, pi / 2);
    s.lineTo(-u + r, v);
    s.absarc(-u + r, v - r, r, pi / 2, pi);
    s.lineTo(-u, -v + r);
    s.absarc(-u + r, -v + r, r, pi, pi * 1.5);
    for (const [a, b, radius] of holes) {
      const p = new T.Path();
      p.absarc(a, b, radius, 0, tau, true);
      s.holes.push(p);
    }
    const e = Math.min(0.025, d * 0.2);
    place(
      new T.ExtrudeGeometry(s, {
        depth: d - e * 2,
        bevelThickness: e,
        bevelSize: e,
        bevelSegments: 3,
        curveSegments: 24,
      }),
      m,
      x,
      y,
      z - d / 2 + e,
    );
  }
  function ring(x, y, z, r, bore, d, m, rx = pi / 2, rz = 0) {
    const a = d / 2,
      t = Math.min(0.036, (r - bore) * 0.27, a * 0.42);
    const path = [
      [bore, -a + t],
      [bore + t, -a],
      [r - t, -a],
      [r, -a + t],
      [r, a - t],
      [r - t, a],
      [bore + t, a],
      [bore, a - t],
      [bore, -a + t],
    ];
    place(
      new T.LatheGeometry(
        path.map((q) => new T.Vector2(...q)),
        r > 0.5 ? 96 : 36,
      ),
      m,
      x,
      y,
      z,
      rz,
      rx,
    );
  }
  function disc(x, y, z, r, d, m, rx = pi / 2) {
    place(
      new T.CylinderGeometry(r, r, d, r > 0.4 ? 72 : 28),
      m,
      x,
      y,
      z,
      0,
      rx,
    );
  }
  function around(n, fn) {
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n;
      fn(Math.cos(a), Math.sin(a), a, i);
    }
  }
  function screw(x, y, z) {
    disc(x, y, z, 0.052, 0.32, "alloy");
    disc(x, y, z + 0.16, 0.106, 0.07, "dark");
    for (let j = 0; j < 2; j++)
      box(x, y, z + 0.196, 0.139, 0.026, 0.006, "alloy", 0, (j * pi) / 2);
    for (let j = 0; j < 5; j++)
      disc(x, y, z - 0.14 + j * 0.05, 0.063, 0.018, "alloy");
  }
  function chip(x, y, z, w, h) {
    box(x, y, z, w, h, 0.09, "black", 0.018);
    box(x, y, z + 0.049, w * 0.78, h * 0.71, 0.012, "dark");
    for (let i = -3; i <= 3; i++)
      for (const sign of [-1, 1])
        box(
          x + (i * w) / 8,
          y + sign * h * 0.54,
          z - 0.02,
          0.027,
          0.11,
          0.034,
          "alloy",
        );
  }
  function pcb(z, w, h) {
    const holes = [];
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        holes.push([a * (w / 2 - 0.18), b * (h / 2 - 0.18), 0.084]);
    plate(0, 0, z, w, h, 0.095, 0.14, "board", holes);
    for (const [x, y] of holes)
      ring(x, y, z + 0.05, 0.118, 0.074, 0.017, "brass");
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++)
        chip(
          (i - 1.5) * w * 0.21,
          (j - 0.5) * h * 0.4,
          z + 0.11,
          w * 0.143,
          h * 0.23,
        );
    for (let j = 0; j < 10; j++) {
      const x = (j - 4.5) * 0.095;
      box(x, -h * 0.436, z + 0.054, 0.059, 0.21, 0.015, "brass");
      box(x, h * 0.434, z + 0.054, 0.059, 0.17, 0.015, "brass");
    }
    for (let i = -6; i <= 6; i++)
      box(0, i * 0.02, z + 0.054, w * 0.82, 0.008, 0.01, "wire");
    for (let i = 0; i < 6; i++)
      box(
        w * 0.45,
        (i - 2.5) * h * 0.075,
        z + 0.087,
        0.13,
        0.07,
        0.062,
        "alloy",
      );
  }
  if (type === "catalog") {
    root.name = source.model.name;
    if (source.model.illustration)
      drawEveryday(
        { T, begin, place, box, disc, plate, ring, chip },
        source.model,
      );
    else drawCatalog({ begin, place, T }, source.model);
    if (source.model.steps.length)
      parts.forEach((p, index) => (p.stage = { index, total: parts.length }));
    for (const part of parts)
      part.group.userData.origin = source.model.illustration
        ? "Illustrative model · placement only"
        : "Manufacturer STEP · grouped for viewing";
  } else if (type === "ortho") {
    root.name = "4x12 Ortho";
    drawOrtho({ begin, box, place, T }, source?.cad);
    for (const part of parts)
      part.group.userData.origin = source?.cad
        ? "Ruiz Brothers STEP · grouped for viewing"
        : "Simplified dimensional model";
  } else if (type === "camera") {
    const X = 0.38,
      Y = -0.12,
      holes = [[X, Y, 1.17]];
    for (let a of [-2.8, 2.8])
      for (let b of [-1.36, 1.36]) holes.push([a, b, 0.082]);
    begin("Rear display", [0, 0, -8.66], [-1.7, 1, -0.98]);
    plate(0, 0, -0.91, 6, 3.34, 0.18, 0.22, "dark");
    plate(-0.42, 0, -1.045, 4.6, 2.79, 0.1, 0.15, "black");
    plate(-0.42, 0, -1.11, 4.35, 2.54, 0.045, 0.1, "glass");
    for (let y of [-0.9, 0, 0.9]) disc(2.36, y, -1.07, 0.235, 0.15, "rubber");
    for (let j = 0; j < 5; j++)
      box(-1.8 + j * 0.17, 0, -0.797, 0.085, 1.51, 0.033, "wire");
    begin("Logic board", [0, 0, -6.06], [-1.17, -0.82, -0.56]);
    pcb(-0.63, 5.61, 2.98);
    begin("Image sensor", [0, 0, -3.05], [X, Y, -0.07]);
    plate(X, Y, -0.29, 2.39, 2.05, 0.14, 0.12, "black");
    plate(X, Y, -0.19, 2.06, 1.69, 0.072, 0.09, "brass");
    plate(X, Y, -0.122, 1.88, 1.48, 0.06, 0.07, "silicon");
    for (let s of [-1, 1])
      for (let j = -6; j <= 6; j++)
        box(X + 1.108 * s, Y + j * 0.126, -0.187, 0.13, 0.058, 0.036, "alloy");
    begin("Body shell", [0, 0, 0], [-1.7, -1.12, 0.65]);
    plate(0, 0, 0.48, 6.12, 3.43, 0.39, 0.25, "shell", holes);
    for (let j of [-1, 1]) {
      box(j * 2.97, 0, -0.26, 0.25, 3.11, 1.11, "shell", 0.11);
      box(0, 1.614 * j, -0.26, 5.86, 0.22, 1.11, "dark", 0.09);
    }
    ring(X, Y, 0.69, 1.54, 1.17, 0.09, "dark");
    disc(2.37, 0.78, 0.718, 0.226, 0.1, "alloy");
    disc(2.37, 0.78, 0.781, 0.177, 0.04, "ink");
    begin("Grip", [-1.04, 0, 1.75], [-2.28, 0, 1.05]);
    box(-2.24, -0.09, 0.91, 1.07, 2.61, 0.52, "rubber", 0.239);
    for (let i = -5; i <= 5; i++)
      box(-2.24, i * 0.192 - 0.08, 1.17, 0.69, 0.055, 0.045, "dark", 0.02);
    begin("Top plate", [0, 1.35, 0], [0.5, 2.17, 0]);
    box(0, 1.67, -0.06, 6.21, 0.43, 1.61, "dark", 0.165);
    box(0.38, 2.03, -0.06, 1.65, 0.69, 1.44, "black", 0.13);
    box(0.38, 2.066, 0.67, 1.38, 0.45, 0.06, "alloy", 0.025);
    for (let j = -5; j <= 5; j++)
      box(0.38 + j * 0.098, 2.066, 0.706, 0.027, 0.324, 0.014, "ink");
    begin("Control dials", [0, 2.5, 0], [-2.04, 2.26, -0.07]);
    for (let x of [-2.04, 2.04]) {
      disc(x, 2, -0.06, 0.495, 0.265, "alloy", 0);
      disc(x, 2.158, -0.06, 0.442, 0.075, "black", 0);
      around(36, (u, v) =>
        disc(x + 0.491 * u, 2, -0.06 + 0.491 * v, 0.022, 0.175, "dark", 0),
      );
      disc(x, 2.222, -0.06, 0.26, 0.081, x < 0 ? "shell" : "dark", 0);
    }
    begin("Fasteners", [0, 0, 1.94], [2.8, 1.36, 0.85]);
    for (const [a, b] of holes.slice(1)) screw(a, b, 0.574);
    begin("Bayonet mount", [0, 0, 1.62], [X, Y - 1.25, 0.85]);
    ring(X, Y, 0.819, 1.51, 1.08, 0.189, "alloy");
    ring(X, Y, 0.918, 1.41, 1.27, 0.035, "brass");
    around(8, (u, v) =>
      disc(X + u * 1.19, Y + v * 1.19, 0.92, 0.06, 0.028, "black"),
    );
    begin("Aperture", [0, 0, 3.19], [X, Y + 0.83, 1]);
    ring(X, Y, 1.037, 1.31, 0.95, 0.171, "black");
    around(10, (u, v, a, i) => {
      const s = new T.Shape();
      s.moveTo(0.35, -0.02);
      s.quadraticCurveTo(0.63, -0.265, 0.998, -0.43);
      s.lineTo(1.015, 0.232);
      s.quadraticCurveTo(0.86, 0.06, 0.35, 0.259);
      s.closePath();
      place(
        new T.ExtrudeGeometry(s, {
          depth: 0.017,
          bevelEnabled: false,
          curveSegments: 9,
        }),
        i % 2 ? "dark" : "alloy",
        X,
        Y,
        1.02 + i * 0.004,
        a,
      );
    });
    begin("Focus barrel", [0, 0, 4.99], [X, Y - 1.33, 1.55]);
    ring(X, Y, 1.478, 1.392, 1.119, 0.688, "dark");
    ring(X, Y, 1.26, 1.417, 1.38, 0.073, "shell");
    around(80, (u, v, a) =>
      box(
        X + 1.402 * u,
        Y + 1.402 * v,
        1.579,
        0.054,
        0.066,
        0.438,
        "rubber",
        0,
        a,
      ),
    );
    ring(X, Y, 1.831, 1.357, 1.16, 0.051, "alloy");
    begin("Front element", [0, 0, 6.47], [X, Y + 0.72, 1.98]);
    const glass = new T.SphereGeometry(1.092, 72, 36);
    glass.scale(1, 1, 0.162);
    place(glass, "glass", X, Y, 1.947);
    ring(X, Y, 1.957, 1.177, 1.057, 0.124, "black");
    // The coating, nested optical baffles and curved front are a single unit.
    for (let i = 0; i < 5; i++)
      ring(
        X,
        Y,
        1.828 + i * 0.009,
        1.046 - i * 0.101,
        0.954 - i * 0.101,
        0.018,
        i % 2 ? "dark" : "black",
      );
    disc(X, Y, 1.818, 0.636, 0.033, "black");
    disc(X, Y, 1.84, 0.478, 0.021, "silicon");
    materials.glass.transparent = true;
    materials.glass.opacity = 0.54;
    materials.glass.depthWrite = false;
    materials.glass.roughness = 0.075;
    begin("Retaining ring", [0, 0, 7.87], [X, Y - 0.95, 2.09]);
    ring(X, Y, 2.091, 1.332, 1.032, 0.144, "black");
    ring(X, Y, 2.17, 1.256, 1.183, 0.025, "alloy");
    around(48, (u, v, a, i) =>
      box(
        X + 1.114 * u,
        Y + 1.114 * v,
        2.168,
        i % 4 ? 0.057 : 0.107,
        0.019,
        0.015,
        "ink",
        0,
        a,
      ),
    );
    if (source)
      root.scale.set(
        1,
        clamp(0.82, 1.2, source.h / 0.68),
        clamp(0.76, 1.32, source.d / 0.642),
      );
  } else {
    const laptop = type === "laptop",
      w = laptop ? 8 : 6,
      h = laptop ? 5.25 : 4;
    begin("Back cover", [0, 0, -4.2], [0, -h * 0.32, -0.74]);
    plate(0, 0, -0.75, w, h, 0.171, 0.21, "alloy");
    for (let i = -12; i <= 12; i++)
      box(i * 0.15, h * 0.277, -0.654, 0.058, 0.75, 0.026, "black");
    for (let s of [-1, 1])
      box(0, s * h * 0.4, -0.852, w * 0.75, 0.074, 0.075, "rubber", 0.032);
    begin("Battery pack", [0, 0, -2.79], [0, -h * 0.28, -0.47]);
    plate(0, -0.26 * h, -0.462, w * 0.87, h * 0.34, 0.31, 0.13, "black");
    for (let i = 0; i < 4; i++)
      plate(
        (i - 1.5) * w * 0.207,
        -h * 0.26,
        -0.276,
        0.196 * w,
        h * 0.295,
        0.046,
        0.077,
        "dark",
      );
    for (let i = 0; i < 6; i++)
      box(i * 0.1 - 0.21, -0.079 * h, -0.438, 0.066, 0.17, 0.046, "brass");
    begin("Main board", [0, 0, -1.58], [-w * 0.29, h * 0.23, -0.48]);
    pcb(-0.164, w * 0.91, h * 0.87);
    if (laptop) {
      begin("Cooling fans", [0, 0, -2.9], [-2.81, 1.18, -0.44]);
      for (let x of [-2.81, 2.81]) {
        ring(x, 1.18, -0.48, 1.032, 0.87, 0.24, "dark");
        disc(x, 1.18, -0.48, 0.283, 0.245, "alloy");
        around(29, (u, v, a) =>
          box(
            x + 0.55 * u,
            1.18 + 0.55 * v,
            -0.47,
            0.65,
            0.055,
            0.195,
            "black",
            0,
            a + 0.31,
          ),
        );
      }
      begin("Heat spreader", [0, 0, -3.73], [0.3, 1, -0.6]);
      plate(0, 1.13, -0.37, 1.75, 1.76, 0.14, 0.15, "wire");
      for (let i = 0; i < 3; i++)
        box(0, 0.79 + i * 0.34, -0.637, 6.21, 0.22, 0.074, "brass", 0.035);
    }
    begin("Midframe", [0, 0, 0], [w * 0.36, h * 0.42, 0.11]);
    const holes = [];
    for (let s of [-1, 1])
      for (let j of [-1, 1])
        holes.push([s * (w / 2 - 0.27), j * (h / 2 - 0.27), 0.071]);
    plate(0, 0, 0.121, w, h, 0.177, 0.211, "shell", holes);
    for (let s of [-1, 1]) {
      box(
        0,
        s * (h / 2 - 0.087),
        -0.32,
        w - 0.32,
        0.184,
        0.696,
        "shell",
        0.061,
      );
      box(
        s * (w / 2 - 0.088),
        0,
        -0.32,
        0.184,
        h - 0.32,
        0.696,
        "shell",
        0.061,
      );
    }
    begin("Fasteners", [0, 0, 2.8], [w / 2 - 0.27, h / 2 - 0.27, 0.129]);
    for (const [x, y] of holes) screw(x, y, 0.077);
    begin(laptop ? "Keyboard" : "Display", [0, 0, 1.43], [0, 0.34, 0.293]);
    if (laptop) {
      plate(0, 0.75, 0.251, 7, 3, 0.058, 0.125, "black");
      for (let j = 0; j < 6; j++)
        for (let i = 0; i < 14; i++)
          box(
            (i - 6.5) * 0.48,
            1.89 - j * 0.454,
            0.329,
            0.427,
            0.39,
            0.11,
            "dark",
            0.04,
          );
      begin("Trackpad", [0, 0, 2.26], [0, -1.63, 0.266]);
      plate(0, -1.63, 0.245, 2.68, 1.434, 0.061, 0.11, "alloy");
    } else {
      plate(0, 0, 0.3, w - 0.32, h - 0.33, 0.131, 0.23, "black");
      plate(0, 0, 0.386, w - 0.55, h - 0.58, 0.033, 0.15, "glass");
      begin("Cover glass", [0, 0, 2.9], [0, -1, 0.461]);
      plate(0, 0, 0.441, w - 0.475, h - 0.496, 0.044, 0.17, "silicon");
    }
    if (source)
      root.scale.set(
        1,
        clamp(0.38, 2.2, (source.h * w) / h),
        clamp(0.56, 2.6, (source.d * w) / 1.33),
      );
  }
  // Batch details by material within a named assembly to keep the renderer
  // responsive while retaining independent transforms for each group.
  for (const g of cache.values()) g.dispose();
  for (const p of parts) {
    for (const [m, items] of p.items) {
      const geo = T.mergeGeometries(items);
      if (!geo) throw Error("Incompatible component surfaces");
      const obj = new T.Mesh(geo, materials[m]);
      obj.name = p.group.name + "_" + m;
      p.group.add(obj);
      for (const g of items) g.dispose();
    }
    delete p.items;
  }
  return { root, parts, materials };
}
