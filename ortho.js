// Nominal sizes in mm from the Ruiz Brothers' 4x12 Ortho keyboard design.
// The built-in drawing uses original simplified primitives. For the
// matching STEP, use the actual imported triangles in the same groups.
export const layers = [
  ["Top bezel", 4.6, 104, 14],
  ["48 keycaps", 3.45, 46, 22],
  ["48 switches", 2.12, -54, 15],
  ["Key plate", 1.12, 108, 10],
  ["NeoKey boards", 0.12, -88, 5],
  ["Mount plate", -1, -105, 2],
  ["KB2040 and holder", -2.36, 0, -3],
  ["Bottom shell", -3.68, 93, -6],
];
export function layerFor(i) {
  if (i === 917) return 0;
  if (i === 916) return 7;
  if (i === 915) return 3;
  if (i >= 867) return 1;
  if (i >= 769) return 6;
  if (i >= 577) return 2;
  return i ? 4 : 5;
}
export function materialFor(i) {
  if (i === 917 || i === 916) return "alloy";
  if (i === 915) return "silicon";
  if (i >= 867)
    return [0, 23, 35, 40, 41, 42, 43].includes(i - 867)
      ? "dark"
      : i === 878
        ? "shell"
        : "ink";
  if (i === 866) return "brass";
  if (i >= 769) return i === 769 ? "board" : i === 858 ? "alloy" : "dark";
  if (i >= 577) return ["black", "shell", "brass", "brass"][(i - 577) % 4];
  return i === 0 ? "dark" : (i - 1) % 12 === 0 ? "board" : "black";
}
export function drawOrtho({ begin, box, place, T }, cad) {
  const unit = 26;
  const block = (x, y, z, w, d, h, m, r = 0) =>
    box(
      x / unit,
      z / unit,
      -y / unit,
      w / unit,
      h / unit,
      d / unit,
      m,
      r / unit,
    );
  const keys = (fn) => {
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 12; col++)
        fn((col - 5.5) * 19.05, (1.5 - row) * 19.05 - 0.32, row * 12 + col);
  };
  function edge(z, h, t, m) {
    for (const s of [-1, 1]) {
      block(0, s * (46 - t / 2), z, 244, t, h, m, 0.8);
      block(s * (122 - t / 2), 0, z, t, 92 - 2 * t, h, m, 0.8);
    }
  }
  for (const [i, [name, offset, x, z]] of layers.entries()) {
    begin(name, [0, offset, 0], [x / unit, z / unit, 0]);
    if (cad) {
      const sample = new T.BoxGeometry(),
        Attribute = sample.attributes.position.constructor;
      sample.dispose();
      for (const piece of cad)
        if (piece.layer === i) {
          const g = new T.BufferGeometry();
          g.setAttribute(
            "position",
            new Attribute(new Float32Array(piece.points), 3),
          );
          g.setIndex([...piece.faces]);
          g.computeVertexNormals();
          g.scale(1 / unit, 1 / unit, 1 / unit);
          g.rotateX(-Math.PI / 2);
          place(g, piece.material, 0, 0, 0);
        }
      continue;
    }
    if (i === 0) edge(10, 12, 5, "alloy");
    if (i === 1)
      keys((x, y, k) => {
        block(x, y, 19.15, 18.35, 18.35, 4.5, materialFor(867 + k), 1.3);
        block(x, y, 22.5, 16.35, 16.35, 4.2, materialFor(867 + k), 1.75);
      });
    if (i === 2)
      keys((x, y) => {
        block(x, y, 11.6, 15.5, 15.5, 10.9, "dark", 1.3);
        block(x, y, 18.7, 7, 2, 5.2, "shell");
        block(x, y, 18.7, 2, 7, 5.2, "shell");
        for (const side of [-1, 1])
          block(x + side * 4, y, 4.8, 0.8, 0.8, 4, "brass");
      });
    if (i === 3) {
      for (let k = -6; k <= 6; k++)
        block(k * 19.05, 0, 8.3, 4.4, 83, 4.6, "silicon");
      for (let k = -2; k <= 2; k++)
        for (let j = 0; j < 12; j++)
          block((j - 5.5) * 19.05, k * 19.05, 8.3, 14.65, 4.4, 4.6, "silicon");
    }
    if (i === 4)
      keys((x, y) => {
        block(x, y, 5.2, 18.94, 18.94, 1.6, "board");
        block(x, y - 3, 3.5, 11, 5, 1.8, "black");
        for (const s of [-1, 1]) block(x + 5 * s, y, 6.04, 2, 2, 0.12, "brass");
      });
    if (i === 5) {
      for (let k = -6; k <= 6; k++)
        block(k * 19.05, 0, 2.2, 3, 84, 4.4, "dark");
      for (let k = -2; k <= 2; k++)
        block(0, k * 19.05, 2.2, 236, 3, 4.4, "dark");
    }
    if (i === 6) {
      block(0, -26, -1, 33, 36, 2, "brass", 0.8);
      block(0, -26, -2.6, 18, 33, 1.6, "board");
      block(0, -25, -4, 7, 7, 1.4, "black");
      block(0, -42, -5, 10, 8, 3.5, "alloy", 1);
      for (let k = 0; k < 12; k++)
        for (const sign of [-1, 1])
          block(sign * 7, -12 - 2.5 * k, -3.6, 1, 1, 0.8, "brass");
    }
    if (i === 7) {
      block(0, 0, -7, 244, 92, 2, "alloy", 1);
      edge(0.55, 13.1, 2, "alloy");
    }
  }
}
