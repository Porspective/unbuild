import { studio } from "./studio.js";
// Indexed glTF surface. COLOR_0 is linear RGB. Export the same geometry
// shown in the viewer, including its inferred back and underside.
export function spinGLB({ pos, normal, rgb, indices }, info) {
  const color = Float32Array.from(rgb, (x) => Math.pow(x / 255, 2.2));
  // Quarter-turn keys avoid interpolating the long way around the Y axis.
  const times = new Float32Array([0, 3, 6, 9, 12]);
  const turns = new Float32Array(20);
  for (let i = 0; i < 5; i++) {
    turns[i * 4 + 1] = -Math.sin((i * Math.PI) / 4);
    turns[i * 4 + 3] = Math.cos((i * Math.PI) / 4);
  }
  const buffers = [pos, normal, color, indices, times, turns];
  let offset = 0;
  const bufferViews = buffers.map((b, i) => {
    const view = {
      buffer: 0,
      byteOffset: offset,
      byteLength: b.byteLength,
      target: i >= 4 ? undefined : i === 3 ? 34963 : 34962,
    };
    offset += b.byteLength;
    return view;
  });
  const accessors = buffers.slice(0, 4).map((b, i) => ({
    bufferView: i,
    componentType: i === 3 ? 5125 : 5126,
    count: i === 3 ? b.length : b.length / 3,
    type: i === 3 ? "SCALAR" : "VEC3",
  }));
  accessors.push(
    {
      bufferView: 4,
      componentType: 5126,
      count: 5,
      type: "SCALAR",
      min: [0],
      max: [12],
    },
    { bufferView: 5, componentType: 5126, count: 5, type: "VEC4" },
  );
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  pos.forEach((x, i) => {
    min[i % 3] = Math.min(min[i % 3], x);
    max[i % 3] = Math.max(max[i % 3], x);
  });
  Object.assign(accessors[0], { min, max });
  const doc = {
    asset: { version: "2.0", generator: "Some Disassembly Required" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    animations: [
      {
        name: "Turntable",
        channels: [{ sampler: 0, target: { node: 0, path: "rotation" } }],
        samplers: [{ input: 4, output: 5, interpolation: "LINEAR" }],
      },
    ],
    nodes: [
      {
        mesh: 0,
        name: "Object scan",
        extras: {
          method: "Silhouette intersection",
          units: "relative",
          ...info,
        },
      },
    ],
    meshes: [
      {
        primitives: [
          {
            attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 },
            indices: 3,
            material: 0,
          },
        ],
      },
    ],
    materials: [
      {
        doubleSided: true,
        pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.81 },
      },
    ],
    buffers: [{ byteLength: offset }],
    bufferViews,
    accessors,
  };
  const encoded = new TextEncoder().encode(JSON.stringify(doc)),
    size = Math.ceil(encoded.length / 4) * 4;
  return new Blob(
    [
      new Uint32Array([0x46546c67, 2, 28 + size + offset, size, 0x4e4f534a]),
      encoded,
      new Uint8Array(size - encoded.length).fill(32),
      new Uint32Array([offset, 0x004e4942]),
      ...buffers,
    ],
    { type: "model/gltf-binary" },
  );
}

// Orthographic software rasterizer with interpolated colors and a z buffer.
// Keeps previews available on phones and machines without WebGL.
export function viewer(canvas, onMotion = () => {}) {
  let yaw = -0.64,
    tilt = 0.255,
    factor = 1,
    mesh,
    extent,
    transformed,
    clay = false,
    drawing = false,
    split = 0.5,
    radius,
    tall,
    drag,
    raf,
    loop,
    playing = false,
    previous = 0;
  const gpu = studio(canvas, schedule);
  const g = gpu ? null : canvas.getContext("2d");
  const heading = canvas.parentElement.querySelector(".spinHeading");
  const board = canvas.parentElement;
  board.classList.toggle("accelerated", !!gpu);
  function draw() {
    if (!mesh || !canvas.clientWidth) return;
    const { pos, normal, rgb, indices } = mesh;
    const scale = Math.min(
      gpu
        ? Math.min(2, Math.max(1.35, devicePixelRatio))
        : devicePixelRatio || 1,
      (gpu ? 1920 : drag ? 470 : playing ? 720 : 980) /
        Math.max(canvas.clientWidth, canvas.clientHeight),
    );
    const W = Math.round(canvas.clientWidth * scale),
      H = Math.round(canvas.clientHeight * scale);
    if (!H || !W) return;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      ct = Math.cos(tilt),
      st = Math.sin(tilt);
    const vspan = Math.min(
      extent,
      2 * (tall * Math.abs(ct) + radius * Math.abs(st)),
    );
    const m = Math.min((W * 0.81) / (2 * radius), (H * 0.75) / vspan) * factor;
    if (heading) {
      const angle = ((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360;
      heading.textContent = String(angle).padStart(3, "0") + "°";
    }
    if (gpu)
      return gpu.draw(
        W,
        H,
        c,
        s,
        ct,
        st,
        m,
        extent,
        clay ? 1 : drawing ? 2 : 0,
        split,
      );
    const dest = g.createImageData(W, H),
      z = new Float32Array(W * H).fill(-Infinity);
    const p = transformed;
    for (let i = 0; i < pos.length; i += 3) {
      const j = 2 * i,
        x = c * pos[i] - s * pos[i + 2],
        q = s * pos[i] + c * pos[i + 2];
      p[j] = W / 2 + x * m;
      p[j + 1] = H / 2 + m * (q * st - pos[i + 1] * ct);
      p[j + 2] = q * ct + pos[i + 1] * st;
      const a = c * normal[i] - s * normal[i + 2],
        b = s * normal[i] + c * normal[i + 2];
      const light = Math.max(
        0,
        -0.42 * a +
          0.7 * (ct * normal[i + 1] - st * b) +
          0.58 * (st * normal[i + 1] + ct * b),
      );
      // Broad overhead strip light and a narrow glancing rim.
      const up = ct * normal[i + 1] - st * b;
      const toward = st * normal[i + 1] + ct * b;
      const reflection = Math.max(0, 2 * up * toward);
      const glint =
        reflection ** 10 * (clay ? 26 : 20) +
        Math.max(0, 1 - Math.abs(toward)) ** 4 * 13;
      const shade = clay ? 0.43 + 0.62 * light : 0.98 + 0.28 * light;

      for (let k = 0; k < 3; k++)
        p[j + 3 + k] = (clay ? [209, 217, 221][k] : rgb[i + k]) * shade + glint;
    }
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] * 6,
        b = indices[i + 1] * 6,
        d = indices[i + 2] * 6;
      const x = p[a],
        y = p[a + 1],
        dx = p[b] - x,
        dy = p[b + 1] - y,
        ex = p[d] - x,
        ey = p[d + 1] - y,
        det = dx * ey - dy * ex;
      if (Math.abs(det) < 0.00001) continue;
      const left = Math.max(0, Math.ceil(Math.min(x, p[b], p[d]))),
        right = Math.min(W - 1, Math.floor(Math.max(x, p[b], p[d])));
      const top = Math.max(0, Math.ceil(Math.min(y, p[b + 1], p[d + 1]))),
        bottom = Math.min(H - 1, Math.floor(Math.max(y, p[b + 1], p[d + 1])));
      for (let r = top; r <= bottom; r++)
        for (let col = left; col <= right; col++) {
          const u = ((col - x) * ey - (r - y) * ex) / det,
            v = ((r - y) * dx - (col - x) * dy) / det,
            t = 1 - u - v;
          if (Math.min(u, v, t) < -0.00001) continue;
          const val = p[a + 2] * t + p[b + 2] * u + p[d + 2] * v,
            j = r * W + col;
          if (val <= z[j]) continue;
          z[j] = val;
          for (let k = 3; k < 6; k++)
            dest.data[j * 4 + k - 3] =
              p[a + k] * t + p[b + k] * u + p[d + k] * v;
          dest.data[j * 4 + 3] = 255;
        }
    }
    g.putImageData(dest, 0, 0);
  }
  function schedule() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(draw);
  }
  function animate(now) {
    if (!playing) return;
    if (!previous) previous = now;
    if (!document.hidden && now - previous >= (gpu ? 15 : 32)) {
      yaw =
        (yaw + (Math.min(now - previous, 120) * Math.PI) / 6000) %
        (Math.PI * 2);
      previous = now;
      draw();
    }
    loop = requestAnimationFrame(animate);
  }
  function play(value) {
    playing = Boolean(value && mesh);
    cancelAnimationFrame(loop);
    previous = 0;
    if (playing) loop = requestAnimationFrame(animate);
    else schedule();
    onMotion(playing);
  }
  const resize = new ResizeObserver(schedule);
  resize.observe(canvas);
  canvas.onpointerdown = (e) => {
    play(false);
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, yaw, tilt };
  };
  canvas.onpointermove = (e) => {
    if (drag) {
      yaw = drag.yaw - (e.clientX - drag.x) * 0.012;
      tilt = drag.tilt + (e.clientY - drag.y) * 0.012;
      schedule();
    }
  };
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      () => {
        drag = null;
        schedule();
      };
  canvas.onkeydown = (e) => {
    if (!e.key.startsWith("Arrow")) return;
    e.preventDefault();
    play(false);
    yaw += (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0) * 0.15;
    tilt += (e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0) * 0.15;
    schedule();
  };
  return {
    play,
    load(value) {
      mesh = value;
      if (gpu) gpu.load(mesh);
      else transformed = new Float32Array(mesh.pos.length * 2);
      radius = tall = 0;
      for (let i = 0; i < mesh.pos.length; i += 3) {
        radius = Math.max(radius, Math.hypot(mesh.pos[i], mesh.pos[i + 2]));
        tall = Math.max(tall, Math.abs(mesh.pos[i + 1]));
      }
      extent = 0;
      for (let i = 0; i < mesh.pos.length; i += 3)
        extent = Math.max(
          extent,
          2 * Math.hypot(mesh.pos[i], mesh.pos[i + 1], mesh.pos[i + 2]),
        );
      schedule();
    },
    split(value) {
      split = value;
      schedule();
    },
    mode(id) {
      clay = id === "plain";
      drawing = id === "draftScan";
      board.classList.toggle("drafting", drawing);
      board.classList.toggle("shaping", clay);
      schedule();
    },
    zoom(x) {
      factor = Math.max(0.65, Math.min(2.5, factor * x));
      schedule();
    },
    reset() {
      yaw = -0.64;
      tilt = 0.255;
      factor = 1;
      schedule();
    },
    angle(y, t) {
      play(false);
      yaw = y;
      tilt = t;
      schedule();
    },
    close() {
      playing = false;
      cancelAnimationFrame(loop);
      resize.disconnect();
      cancelAnimationFrame(raf);
      gpu?.close();
      mesh = null;
    },
  };
}
