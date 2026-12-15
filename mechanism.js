import * as T from "./vendor/three.js";
import { assembly } from "./components.js";

export function positionAt(part, t) {
  if (part.stage) {
    const f = Math.max(0, Math.min(1, t * part.stage.total - part.stage.index));
    return part.offset.clone().multiplyScalar(f * f * (3 - 2 * f));
  }
  const delay = Math.min(0.34, Math.abs(part.offset.z) * 0.038);
  const f = Math.min(1, Math.max(0, (t - 0.34 + delay) / 0.66));
  return part.offset.clone().multiplyScalar(f * f * (3 - 2 * f));
}

// One independent position track per moving group, with an inspection
// pause at full separation. Export fresh materials without drafting lines.
export async function animatedGLB(type, source) {
  const { root, parts } = assembly(type, source);
  try {
    const tracks = [];
    for (const p of parts) {
      if (!p.offset.lengthSq()) continue;
      const times = [],
        values = [];
      for (let i = 0; i <= 120; i++) {
        const t = i / 12;
        times.push(t);
        values.push(...positionAt(p, Math.min(t, 10 - t) / 4).toArray());
      }
      tracks.push(
        new T.VectorKeyframeTrack(p.group.name + ".position", times, values),
      );
    }
    const clip = new T.AnimationClip("Explode and reassemble", 10, tracks);
    const bytes = await new T.GLTFExporter().parseAsync(root, {
      binary: true,
      animations: [clip],
      trs: true,
    });
    return new Blob([bytes], { type: "model/gltf-binary" });
  } finally {
    disposeParts(root);
  }
}
function disposeParts(root) {
  const owned = new Set();
  root.traverse((o) => {
    if (o.geometry) owned.add(o.geometry);
    if (o.material) owned.add(o.material);
  });
  for (const item of owned) item.dispose();
}
const blue = {
  shell: 0x145685,
  alloy: 0x467b9f,
  brass: 0xf5a45d,
  glass: 0x2195bb,
  wire: 0xfc9342,
  silicon: 0xff9656,
  rubber: 0x183652,
  black: 0x14314b,
  dark: 0x214461,
  board: 0x1b6680,
  ink: 0xc1edff,
};
function drafting(color) {
  return new T.ShaderMaterial({
    uniforms: { ink: { value: new T.Color(color) } },
    vertexShader: `varying vec3 N;
 void main(){N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `varying vec3 N; uniform vec3 ink;
 void main(){
 vec3 n=normalize(N);
 float rim=pow(1.0-abs(n.z),3.0);
 float diffuse=.38+.82*max(0.0,dot(n,normalize(vec3(-.48,.74,.77))));
 vec3 tint=ink*diffuse+vec3(.008,.022,.052)+vec3(.22,.57,.71)*rim;
 gl_FragColor=vec4(tint,1.);
 #include <colorspace_fragment>
 }`,
  });
}

export function renderAssembly(canvas, type, source) {
  const { root, parts, materials } = assembly(type, source);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  let renderer;
  try {
    renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
  } catch (e) {
    disposeParts(root);
    throw e;
  }
  const lamp = new T.DirectionalLight(0xfff5ec, 2.5);
  lamp.position.set(-4, 10, 6);
  const key = new T.DirectionalLight(0xa8dfff, 1.83);
  key.position.set(6, 3, -5);
  scene.add(root, lamp, key, new T.HemisphereLight(0xe5f7ff, 0x969bb4, 1.36));
  if (source?.model?.illustration) {
    materials.ink.color.setHex(0xb9c3d0);
  }
  let environment;
  const plates = {},
    highlight = drafting(0xf98532),
    edge = new T.LineBasicMaterial({
      color: 0xc1f0ff,
      transparent: true,
      opacity: 0.88,
    });
  for (const m of Object.values(materials))
    plates[m.name] = drafting(blue[m.name]);
  const guides = new T.Group();
  scene.add(guides);
  const guideInk = new T.LineDashedMaterial({
    color: 0x90d8ff,
    dashSize: 0.11,
    gapSize: 0.09,
    transparent: true,
    opacity: 0.65,
  });
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    p.bounds = new T.Box3().setFromObject(p.group);
    p.group.userData.index = i;
    const trail = new T.Line(
      new T.BufferGeometry().setFromPoints([
        p.anchor,
        p.anchor.clone().add(p.offset),
      ]),
      guideInk,
    );
    trail.computeLineDistances();
    guides.add(trail);
    p.trail = trail;
    for (const mesh of p.group.children) {
      mesh.userData.finish = mesh.material.name;
      const line = new T.LineSegments(
        mesh.geometry.attributes.position.count > 310000
          ? new T.BufferGeometry()
          : new T.EdgesGeometry(mesh.geometry, 24),
        edge,
      );
      mesh.add(line);
    }
  }
  let width = 1,
    height = 1,
    roll = 0;
  const center = new T.Vector3(),
    axes = new T.Matrix4(),
    projected = new T.Box3();
  function resize() {
    width = Math.max(canvas.clientWidth, 1);
    height = Math.max(canvas.clientHeight, 1);
    renderer.setPixelRatio(
      Math.min(
        window.devicePixelRatio || 1.25,
        2,
        2060 / Math.max(width, height),
      ),
    );
    renderer.setSize(width, height, false);
    roll = !source?.preview && height > width * 1.14 ? -0.91 : 0;
  }
  function paint({ t, yaw, tilt, zoom, mode, choice, solo, labels }) {
    const draft = mode === "draft";
    if (!draft && !environment) {
      const generator = new T.PMREMGenerator(renderer),
        room = new T.RoomEnvironment();
      environment = generator.fromScene(room, 0.035);
      room.dispose();
      generator.dispose();
    }
    scene.environment = draft ? null : environment.texture;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      p.group.position.copy(positionAt(p, t));
      p.group.visible = !solo || choice === i;
      p.trail.visible =
        draft && !solo && labels && t > 0.93 && p.offset.length() > 1;
      for (const mesh of p.group.children) {
        const id = mesh.userData.finish;
        mesh.material = draft
          ? choice === i && !solo
            ? highlight
            : plates[id]
          : materials[id];
        mesh.children[0].visible = draft || (!solo && choice === i);
      }
    }
    guides.scale.copy(root.scale);
    root.updateMatrixWorld(true);
    camera.position
      .set(
        Math.sin(yaw) * Math.cos(tilt),
        Math.sin(tilt),
        Math.cos(yaw) * Math.cos(tilt),
      )
      .multiplyScalar(65);
    camera.lookAt(0, 0, 0);
    camera.rotateZ(roll);
    camera.updateMatrixWorld();
    projected.makeEmpty();
    for (const p of parts)
      if (p.group.visible) {
        axes.multiplyMatrices(camera.matrixWorldInverse, p.group.matrixWorld);
        projected.union(p.bounds.clone().applyMatrix4(axes));
      }
    projected.getCenter(center);
    const size = projected.getSize(new T.Vector3());
    const margin = !solo && labels && width > 650 ? 1.32 : 1.18;
    const scale =
      Math.max((size.x * 1.095) / width, (size.y * margin) / height) / zoom;
    camera.left = center.x - (width * scale) / 2;
    camera.right = center.x + (width * scale) / 2;
    camera.top = center.y + (height * scale) / 2;
    camera.bottom = center.y - (height * scale) / 2;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return parts.map(({ anchor, group, name }, index) => {
      const v = anchor.clone().applyMatrix4(group.matrixWorld).project(camera);
      return {
        x: ((1 + v.x) * width) / 2,
        y: ((1 - v.y) * height) / 2,
        name,
        index,
      };
    });
  }
  function pick(x, y) {
    const ray = new T.Raycaster();
    ray.setFromCamera(
      { x: (x / width) * 2 - 1, y: 1 - (y / height) * 2 },
      camera,
    );
    const hit = ray.intersectObjects(
      parts.filter((p) => p.group.visible).flatMap((p) => p.group.children),
      false,
    )[0];
    return hit?.object.parent.userData.index ?? -1;
  }
  return {
    parts,
    paint,
    pick,
    resize,
    dispose() {
      disposeParts(scene);
      for (const m of [
        ...Object.values(materials),
        ...Object.values(plates),
        highlight,
      ])
        m.dispose();
      environment?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
