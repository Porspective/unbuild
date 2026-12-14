// glTF 2.0 binary writer. One editable node per physical piece. Coordinates
// use an arbitrary one-unit reference width. Positive Y points up.
export function encodeModel(rows, aspect, title, credit = "") {
  const file = {
    asset: {
      version: "2.0",
      generator: "Some Disassembly Required",
      copyright: credit,
    },
    scene: 0,
    scenes: [{ name: title, nodes: [] }],
    nodes: [],
    meshes: [],
    materials: [
      {
        name: "Estimated sides",
        pbrMetallicRoughness: {
          baseColorFactor: [0.18, 0.21, 0.24, 1],
          metallicFactor: 0.15,
          roughnessFactor: 0.6,
        },
      },
    ],
    images: [],
    textures: [],
    accessors: [],
    bufferViews: [],
    buffers: [],
  };
  const chunks = [];
  let offset = 0;
  const padding = (n) => (4 - (n % 4)) % 4;
  function add(data) {
    const size = data.byteLength,
      idx =
        file.bufferViews.push({
          buffer: 0,
          byteOffset: offset,
          byteLength: size,
        }) - 1;
    chunks.push(data, new Uint8Array(padding(size)));
    offset += size + padding(size);
    return idx;
  }
  function floats(values, width) {
    const accessor = {
      bufferView: add(new Float32Array(values)),
      componentType: 5126,
      count: values.length / width,
      type: width === 3 ? "VEC3" : "VEC2",
    };
    if (width === 3) {
      accessor.min = [Infinity, Infinity, Infinity];
      accessor.max = [-Infinity, -Infinity, -Infinity];
      values.forEach((x, i) => {
        accessor.min[i % 3] = Math.min(x, accessor.min[i % 3]);
        accessor.max[i % 3] = Math.max(x, accessor.max[i % 3]);
      });
    }
    return file.accessors.push(accessor) - 1;
  }
  for (const row of rows) {
    const c = document.createElement("canvas");
    c.width = row.image.width;
    c.height = row.image.height;
    const ctx = c.getContext("2d");
    ctx.beginPath();
    for (const poly of row.polys) {
      poly.forEach(([x, y], i) =>
        i
          ? ctx.lineTo(x * c.width, y * c.height)
          : ctx.moveTo(x * c.width, y * c.height),
      );
      ctx.closePath();
    }
    ctx.clip();
    ctx.drawImage(row.image, 0, 0);
    const data = atob(c.toDataURL("image/jpeg", 0.93).split(",")[1]);
    const image =
      file.images.push({
        bufferView: add(Uint8Array.from(data, (ch) => ch.charCodeAt(0))),
        mimeType: "image/jpeg",
      }) - 1;
    const tex = file.textures.push({ source: image }) - 1;
    const mat =
      file.materials.push({
        name: row.name,
        pbrMetallicRoughness: {
          baseColorTexture: { index: tex },
          metallicFactor: 0,
          roughnessFactor: 0.87,
        },
      }) - 1;
    for (const [n, poly] of row.polys.entries()) {
      const face = [],
        uv = [],
        sides = [];
      const vertex = ([x, y], h) => [x - 0.5, h, (y - 0.5) * aspect];
      const depth = -row.depth;
      for (let i = 1; i < poly.length - 1; i++) {
        for (const j of [0, i + 1, i]) {
          face.push(...vertex(poly[j], 0));
          uv.push(...poly[j]);
        }
        for (const j of [0, i, i + 1]) sides.push(...vertex(poly[j], depth));
      }
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i],
          b = poly[(i + 1) % poly.length],
          A = vertex(a, 0),
          B = vertex(b, 0),
          C = vertex(b, depth),
          D = vertex(a, depth);
        sides.push(...A, ...B, ...C, ...A, ...C, ...D);
      }
      const name = row.name + (row.polys.length > 1 ? " " + (n + 1) : "");
      const mesh =
        file.meshes.push({
          name,
          primitives: [
            {
              attributes: {
                POSITION: floats(face, 3),
                TEXCOORD_0: floats(uv, 2),
              },
              material: mat,
            },
            { attributes: { POSITION: floats(sides, 3) }, material: 0 },
          ],
        }) - 1;
      file.scenes[0].nodes.push(
        file.nodes.push({
          name,
          mesh,
          translation: [0, row.z, 0],
          extras: { scale: "relative", outline: row.type, depth: "estimated" },
        }) - 1,
      );
    }
  }
  file.buffers.push({ byteLength: offset });
  const json = new TextEncoder().encode(JSON.stringify(file)),
    space = new Uint8Array(padding(json.length)).fill(32),
    size = json.length + space.length;
  return new Blob(
    [
      new Uint32Array([0x46546c67, 2, 28 + size + offset, size, 0x4e4f534a]),
      json,
      space,
      new Uint32Array([offset, 0x004e4942]),
      ...chunks,
    ],
    { type: "model/gltf-binary" },
  );
}
