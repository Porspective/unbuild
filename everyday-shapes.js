// Original, illustrative exploded views. Unitless proportions, not CAD.
export function drawEveryday(
  { T, begin, place, box, plate, disc, ring, chip },
  model,
) {
  const id = model.illustration,
    xbox = id.startsWith("xbox"),
    old = id === "xbox-one",
    pro = id === "airpods",
    pi = Math.PI;
  let layer = 0;
  const group = (offset, anchor = [0, 0, 0]) =>
    begin(model.steps[layer++][1], offset, anchor);
  function oval(x, y, z, w, h, d, m, a = 0) {
    const g = new T.SphereGeometry(1, 36, 20);
    g.scale(w, h, d);
    place(g, m, x, y, z, a);
  }
  function slab(path, z, h, m, r = 0.05, holes = [], x = 0, y = 0, angle = 0) {
    for (const [u, v, b] of holes) {
      const p = new T.Path();
      p.absarc(u, v, b, 0, pi * 2, true);
      path.holes.push(p);
    }
    const g = new T.ExtrudeGeometry(path, {
      depth: h,
      bevelThickness: r,
      bevelSize: r,
      bevelSegments: 5,
      curveSegments: 24,
    });
    place(g, m, x, y, z - h / 2, angle);
  }
  function profile(start, ...curves) {
    const s = new T.Shape();
    s.moveTo(...start);
    for (const c of curves)
      if (c.length === 6) s.bezierCurveTo(...c);
      else s.lineTo(...c);
    s.closePath();
    return s;
  }
  if (id.startsWith("airpods")) {
    // Upright pair. Each tip faces the middle of the open charging case.
    group([0, 2.32, 0.45], [1, 0.46, 0]);
    for (const side of [-1, 1]) {
      const x = 1.28 * side;
      oval(x, 0.8, 0, 0.82, 0.78, 0.75, "ink", side * 0.3);
      const stem = new T.LatheGeometry(
        [
          [0, -1.12],
          [0.21, -1.12],
          [0.285, -1.035],
          [0.29, -0.92],
          [0.3, 0.32],
          [0.38, 0.7],
          [0.36, 0.95],
          [0, 1],
        ].map(([x, y]) => new T.Vector2(x, y)),
        52,
      );
      place(stem, "ink", x + side * 0.43, -0.1, 0.32, side * 0.1);
      oval(x + side * 0.5, -1.21, 0.32, 0.224, 0.078, 0.23, "alloy");
      oval(
        x + side * 0.44,
        -0.1,
        0.613,
        0.098,
        0.32,
        0.017,
        "alloy",
        0.08 * side,
      );
      oval(
        x + side * 0.29,
        1.04,
        0.655,
        0.155,
        0.305,
        0.055,
        "black",
        0.32 * side,
      );
      oval(x - side * 0.31, 0.6, 0.671, 0.13, 0.091, 0.036, "black");
      if (pro) {
        oval(x - side * 0.65, 0.78, 0.08, 0.242, 0.365, 0.37, "ink");
        oval(x - side * 0.81, 0.78, 0.08, 0.058, 0.253, 0.265, "black");
      } else oval(x - side * 0.61, 0.77, 0.19, 0.087, 0.345, 0.335, "black");
    }
    if (pro) {
      group([0, 3.52, 0.88], [0, 0.85, 0.12]);
      for (const side of [-1, 1]) {
        const tip = new T.LatheGeometry(
          [
            [0.178, -0.35],
            [0.32, -0.35],
            [0.355, -0.25],
            [0.42, -0.11],
            [0.44, 0.04],
            [0.403, 0.2],
            [0.341, 0.285],
            [0.245, 0.31],
            [0.185, 0.28],
            [0.166, 0.18],
            [0.178, -0.35],
          ].map((p) => new T.Vector2(...p)),
          64,
        );
        tip.scale(0.92, 1, 0.95);
        place(tip, "ink", side * 0.295, 0.78, 0.08, (side * pi) / 2);
        ring(side * 0.258, 0.78, 0.08, 0.18, 0.136, 0.26, "alloy", 0, pi / 2);
      }
    }
    group([0, -1.1, 0], [0, -1.51, 0.36]);
    // Rounded body, inset rim and hinged lid. The lid stays attached.
    box(0, -1.37, 0.04, 4.86, 2.65, 2.03, "ink", 0.79);
    box(0, -0.33, 0.04, 4.63, 0.47, 1.89, "ink", 0.2);
    for (const s of [-1, 1]) {
      oval(1.19 * s, -0.088, 0.02, 0.866, 0.135, 0.73, "alloy");
      oval(1.19 * s, -0.056, 0.01, 0.727, 0.096, 0.59, "dark");
    }
    box(0, 0.27, -1.02, 2.65, 0.52, 0.23, "alloy", 0.1);
    box(0, 1.09, -1.36, 4.84, 1.89, 1.34, "ink", 0.65);
    for (const s of [-1, 1]) {
      oval(s * 1.22, 1.19, -0.736, 0.85, 0.566, 0.154, "alloy");
      oval(s * 1.22, 1.19, -0.71, 0.745, 0.46, 0.142, "ink");
    }
    disc(0, -0.95, 1.062, 0.057, 0.024, "board");
    box(0, -2.679, 0.08, 0.71, 0.058, 0.216, "dark", 0.027);
    box(0, -2.713, 0.08, 0.52, 0.022, 0.087, "alloy", 0.01);
    return;
  }
  const left = xbox ? [-2.17, 0.77] : [-1.12, -0.65],
    right = [1.12, -0.65],
    pad = xbox ? [-1.12, -0.65] : [-2.17, 0.77];
  const controls = [left, right],
    face = [];
  for (let i = 0; i < 4; i++)
    face.push([
      2.17 + Math.cos((i * pi) / 2) * 0.53,
      0.77 + Math.sin((i * pi) / 2) * 0.53,
    ]);
  const shape = () =>
    profile(
      [0, 1.87],
      [1.15, 1.85, 2.2, 2.16, 2.76, 1.54],
      [3.38, 0.94, 3.81, -1.77, 3.43, -2.26],
      [3.01, -2.84, 2.52, -2.57, 2.2, -2.07],
      [1.92, -1.61, 1.64, -1.28, 1.13, -1.29],
      [-1.13, -1.29],
      [-1.64, -1.28, -1.92, -1.61, -2.2, -2.07],
      [-2.52, -2.57, -3.01, -2.84, -3.43, -2.26],
      [-3.81, -1.77, -3.38, 0.94, -2.76, 1.54],
      [-2.2, 2.16, -1.15, 1.85, 0, 1.87],
    );
  const holes = [
    ...controls.map((p) => [...p, 0.555]),
    ...face.map((p) => [...p, 0.205]),
    [...pad, 0.55],
  ];
  function bolt(x, y, z, back) {
    const d = back ? -1 : 1;
    disc(x, y, z, 0.064, 0.42, "alloy");
    disc(x, y, z + d * 0.224, 0.123, 0.088, "alloy");
    disc(x, y, z + d * 0.274, 0.068, 0.012, "dark");
    for (let i = 0; i < 7; i++)
      disc(x, y, z + d * (i * 0.04 - 0.19), 0.076, 0.012, "dark");
  }
  if (xbox) {
    group([-2.2, 1.65, -5.2], [0, 0.9, -0.9]);
    plate(0, 0.84, -0.98, 2.69, 1.59, 0.13, 0.24, "dark");
    for (let i = -1; i <= 1; i++)
      box(i * 0.24, 1.35, -1.059, 0.15, 0.034, 0.02, "alloy");
    group([-2.2, 1.05, -3.97], [0, 0.84, -0.68]);
    for (let i of [-1, 1]) {
      const y = 0.84 + i * 0.34;
      const c = new T.CylinderGeometry(0.307, 0.307, 2.17, 48);
      place(c, "alloy", 0, y, -0.7, pi / 2);
      for (const s of [-1, 1]) {
        place(
          new T.CylinderGeometry(0.311, 0.311, 0.26, 48),
          s === i ? "brass" : "black",
          s * 0.91,
          y,
          -0.7,
          pi / 2,
        );
      }
      place(
        new T.CylinderGeometry(0.145, 0.145, 0.097, 32),
        "brass",
        i * 1.118,
        y,
        -0.7,
        pi / 2,
      );
    }
    group([-3.18, -1.58, -2.93], [2.7, -1, -0.46]);
    for (const s of [-1, 1]) {
      const p = profile(
        [-0.39, 1.56],
        [0.21, 1.54, 0.423, 0.98, 0.434, 0.21],
        [0.416, -1.2, 0.222, -1.67, -0.175, -1.56],
        [-0.51, -1.47, -0.48, -0.44, -0.37, 0.43],
      );
      const g = new T.ExtrudeGeometry(p, {
        depth: 0.22,
        bevelSegments: 5,
        bevelThickness: 0.15,
        bevelSize: 0.08,
      });
      if (s < 0) {
        g.rotateY(pi);
        g.translate(0, 0, 0.22);
      }
      place(g, "dark", 2.95 * s, -0.68, -0.75, 0.18 * s);
      for (let i = 0; i < 8; i++)
        box(
          s * (2.94 + i * 0.043),
          -0.65 - i * 0.142,
          -0.93,
          0.257,
          0.02,
          0.04,
          "rubber",
          0.22 * s,
        );
    }
    group([-2.25, -0.55, -2.45], [0, 0.83, -0.3]);
    for (const s of [-1, 1]) {
      bolt(s * 2.82, 0.56, -0.43, true);
      bolt(s * 2.96, -1.74, -0.46, true);
    }
    bolt(0, 0.83, -0.29, true);
    group([3.1, 0.95, 3.4], [0, 1.43, 0.46]);
    slab(shape(), 0.44, 0.127, "ink", 0.055, holes);
    for (const p of controls) ring(...p, 0.542, 0.608, 0.513, 0.082, "alloy");
    group([-2.2, -0.38, -1.2], [0, -0.4, -0.4]);
    slab(shape(), -0.37, 0.2, "dark", 0.09);
    plate(0, 0.83, -0.531, 2.65, 1.6, 0.09, 0.2, "black");
    for (const s of [-1, 1])
      box(1.227 * s, 0.83, -0.698, 0.11, 1.38, 0.36, "alloy", 0.035);
    group([0, 0, 0.69], [0, 0.32, 0.03]);
    plate(0, 0.3, 0.05, 4.82, 2.53, 0.22, 0.5, "board");
    plate(0, 0.31, -0.119, 4.45, 2.15, 0.1, 0.46, "board");
    for (const s of [-1, 1]) {
      box(s * 2.66, -0.52, 0.015, 0.84, 2.67, 0.32, "black", 0.15, s * 0.245);
      place(
        new T.CylinderGeometry(0.44, 0.44, 1.04, 32),
        "alloy",
        s * 2.87,
        -1.51,
        0.06,
        0.255 * s,
      );
      box(s * 2.683, -0.85, 0.07, 0.44, 0.31, 0.39, "brass", 0.04, s * 0.25);
    }
    chip(0, -0.41, 0.18, 0.56, 0.46);
    for (let i = -4; i <= 4; i++)
      box(i * 0.13, 0.44, 0.188, 0.072, 0.18, 0.047, "brass");
  } else {
    group([0, -0.64, 3.47], [0, -0.97, 0.58]);
    const trim = profile(
      [-2.88, -2.14],
      [-2.58, -1.15, -1.91, -0.45, -1.72, 0.06],
      [-1.33, 0.51, -0.65, 0.0, 0, 0.12],
      [0.65, 0, 1.33, 0.51, 1.72, 0.06],
      [1.91, -0.45, 2.58, -1.15, 2.88, -2.14],
      [2.46, -2.12, 2, -1.24, 1.13, -1.25],
      [-1.13, -1.25],
      [-2, -1.24, -2.46, -2.12, -2.88, -2.14],
    );
    slab(
      trim,
      0.583,
      0.13,
      "dark",
      0.038,
      controls.map((p) => [...p, 0.523]),
    );
    group([0, 1.33, 0.4], [2.17, 1.95, 0.25]);
    for (const s of [-1, 1])
      box(s * 2.13, 1.895, 0.255, 1.28, 0.43, 0.47, "dark", 0.17, -s * 0.09);
    group([0, -0.53, 2.14], [2.52, -1.84, 0.2]);
    for (const s of [-1, 1]) bolt(s * 2.51, -1.84, 0.245, false);
    group([0, 1.21, 1.64], [2.12, 1.68, 0.15]);
    for (const s of [-1, 1]) bolt(s * 2.1, 1.68, 0.13, false);
    group([0, -0.15, -2.0], [0, -0.43, -0.56]);
    slab(shape(), -0.485, 0.35, "ink", 0.155);
    group([0, 0, 0.54], [0, 1, 0.22]);
    slab(shape(), 0.102, 0.57, "ink", 0.133, holes);
    plate(0, 1.18, 0.558, 2.58, 1.4, 0.17, 0.32, "silicon");
    plate(0, 1.19, 0.61, 2.48, 1.39, 0.18, 0.3, "ink");
    for (let y = 0; y < 3; y++)
      for (let x = -4; x <= 4; x++)
        disc(0.081 * x, 0.3 - y * 0.077, 0.531, 0.021, 0.02, "dark");
    box(0, -1.28, 0.05, 0.45, 0.134, 0.27, "black", 0.066);
  }
  // Captive caps, bumpers, stick collars and tactile surfaces.
  for (const [x, y] of controls) {
    disc(x, y, 0.4, 0.515, 0.27, "black");
    disc(x, y, 0.655, 0.23, 0.38, "rubber");
    disc(x, y, 0.894, 0.402, 0.171, "dark");
    ring(x, y, 0.986, 0.405, 0.322, 0.061, "rubber");
    disc(x, y, 0.992, 0.316, 0.034, "black");
  }
  const [u, v] = pad;
  disc(u, v, 0.443, 0.518, 0.252, "dark");
  if (xbox && !old) ring(u, v, 0.573, 0.522, 0.411, 0.062, "alloy");
  for (let i = 0; i < 2; i++)
    box(u, v, 0.609, 0.96, 0.308, 0.108, "rubber", 0.036, (i * pi) / 2);
  face.forEach(([x, y], i) => {
    disc(x, y, 0.514, 0.182, 0.296, xbox ? "black" : "alloy");
    disc(
      x,
      y,
      0.667,
      0.093,
      0.018,
      xbox ? ["shell", "brass", "silicon", "board"][i] : "dark",
    );
  });
  for (const s of [-1, 1]) {
    box(2.05 * s, 1.82, -0.17, 1.38, 0.55, 0.64, "black", 0.225, -0.1 * s);
    if (xbox)
      box(s * 2.06, 1.918, 0.256, 1.21, 0.382, 0.38, "dark", 0.15, -s * 0.07);
    disc(
      s * (xbox ? 0.6 : 1.49),
      xbox ? 0.79 : 1.31,
      0.568,
      0.139,
      0.17,
      "dark",
    );
  }
  disc(0, xbox ? 1.411 : -0.35, 0.563, 0.226, 0.182, "dark");
  if (xbox && !old) plate(0, 0.332, 0.565, 0.44, 0.23, 0.126, 0.1, "black");
}
