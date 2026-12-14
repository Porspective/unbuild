import { blueprint } from "./sheet-loader.js";
import {
  $,
  action,
  show,
  close,
  icon,
  text,
  escape,
  load,
  press,
  stamp,
  download,
  tick,
  warn,
} from "./common.js";
import { sample, clamp } from "./vision.js";
import { estimate, silhouette, stack, rectangle } from "./geometry.js";
import { encodeModel } from "./glb.js";
import { clip, isExample } from "./pavilion.js";

export async function model(p, save, go, movie, scanObject) {
  const sourceURL = movie ? URL.createObjectURL(movie) : null;
  let raf, observer, timer;
  const valid = show(
    p.title + " · 3D",
    '<p id="loading">Matching photos and building part outlines…</p>',
    true,
    () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      observer?.disconnect();
      $("film")?.pause();
      if (sourceURL) URL.revokeObjectURL(sourceURL);
      $("modal").classList.remove("modelDialog");
    },
  );
  $("modal").classList.add("modelDialog");
  try {
    const n = p.steps.length,
      rows = [],
      real = isExample(p);
    let prev;
    for (let i = 0; i <= n; i++) {
      if (!valid()) return;
      const im = await load(p.shots[i]);
      if (!valid()) return;
      const ratio = im.height / im.width;
      const tiny = sample(im, Math.round(260 / Math.max(1, ratio)));
      const c = document.createElement("canvas"),
        scale = Math.min(
          1,
          Math.sqrt(12000000 / ((n + 1) * im.width * im.height)),
        );
      c.width = Math.max(1, Math.round(im.width * scale));
      c.height = Math.max(1, Math.round(im.height * scale));
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      if (prev) {
        const s = p.steps[i - 1],
          m = estimate(prev.tiny, tiny, s);
        rows.push({
          ...m,
          raw: m.polys,
          rawType: m.type,
          image: prev.c,
          name: s.name,
          depth: 0.014,
          i: i - 1,
        });
      }
      prev = { c, tiny };
      if (i === n)
        rows.push({
          image: c,
          name: "Base",
          i: n,
          polys: [silhouette(tiny)],
          depth: 0.046,
          type: "Base outline",
        });
      text("loading", "Building part outlines · " + (i + 1) + " / " + (n + 1));
      await tick();
    }
    if (!valid()) return;
    const aspect = rows[n].image.height / rows[n].image.width;
    const order = rows.slice(0, n).reverse();
    // Only the reviewed film has source clips and manually checked boundaries.
    let mode = "all",
      selected = p.step,
      turn = -0.32,
      tilt = 0.38,
      drag,
      spacing = 0.93,
      focus = 0,
      zoom = 1,
      playing = false;
    const bounds = () =>
      rows.slice(0, n).forEach((row, i) => {
        const s = p.steps[i];
        row.polys = s.bounds ? [rectangle(...s.bounds)] : row.raw;
        if (real && !i && !s.bounds)
          row.polys = [
            [
              [0, 0.089],
              [0.04, 0.022],
              [0.22, 0.002],
              [0.82, 0.002],
              [0.97, 0.021],
              [1, 0.093],
              [1, 1],
              [0, 1],
            ],
          ];
        if (real)
          rows[n].polys = [
            [
              [0, 0.089],
              [0.04, 0.022],
              [0.22, 0.002],
              [0.82, 0.002],
              [0.97, 0.021],
              [1, 0.093],
              [1, 1],
              [0, 1],
            ],
          ];
        row.type = s.bounds || (real && !i) ? "Reviewed outline" : row.rawType;
        row.depth = s.depth || 0.014;
      });
    bounds();
    const scene = stack(rows);
    const root = $("body");
    root.innerHTML =
      '<div class="studio"><div class="viewport"><canvas id="orbit" aria-label="Rotate the 3D assembly by dragging" tabindex="0"></canvas><video id="film" hidden playsinline controls muted></video><div id="viewTools" class="seg"><button id="all">Exploded</button><button id="one">Step</button><button id="closed">Assembled</button>' +
      (real || sourceURL ? '<button id="footage">Film</button>' : "") +
      '</div><div id="modelTools"><button id="less" aria-label="Zoom out">−</button><button id="home">Reset</button><button id="more" aria-label="Zoom in">+</button></div><div id="guideLabel"></div></div><section class="parts"><div class="line"><strong>Put it back</strong><button class="outline" id="play">▶ Play</button></div><div id="pickPart">' +
      order
        .map(
          (r, k) =>
            '<button data-idx="' +
            r.i +
            '"><b>' +
            String(k + 1).padStart(2, "0") +
            "</b><span>" +
            escape(r.name) +
            "</span></button>",
        )
        .join("") +
      '</div><div id="description"></div><p id="evidence" class="minihelp"></p><div class="tools"><button id="outline" class="outline">Adjust shape</button><button id="jump" class="primary">Open step</button></div></section></div><div class="row modelbar"><label>Separation<input type="range" id="gap" min="0" max="120" value="93"></label><button class="outline" id="saveMesh">' +
      icon("save") +
      ' Export GLB</button><button class="outline" id="modelBlueprint">Blueprint</button><button class="outline" id="objectScan">' +
      (p.objectScan ? "View object scan" : "Scan object in 3D") +
      '</button></div><p class="minihelp">Drag to rotate. The model uses photographed surfaces and estimated thickness. Verify hidden connections and fasteners separately. The GLB includes visible photo textures.</p>' +
      (real
        ? '<p class="minihelp"><a href="https://www.youtube.com/watch?v=JLcZh7dCcSM" target="_blank" rel="noopener">LaptopMedia · HP Pavilion Gaming 15 (2019)</a> · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a> · Selected clips and perspective-corrected frames. Six major parts, reviewed by hand.</p>'
        : "") +
      '<div id="err" role="alert" class="error"></div>';
    const canvas = $("orbit"),
      g = canvas.getContext("2d"),
      film = $("film");
    const normal = () => {
      turn = -0.32;
      tilt = 0.38;
      zoom = 1;
      draw();
    };
    function path(poly) {
      g.beginPath();
      poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
    }
    function draw() {
      if (!valid() || mode === "footage") return;
      const W = canvas.width,
        H = canvas.height,
        d = W / (canvas.clientWidth || 1);
      if (!W || !H) return;
      const c = Math.cos(turn),
        s = Math.sin(turn),
        k = Math.cos(tilt),
        l = Math.sin(tilt);
      const gap = spacing * Math.min(0.25, 0.98 / n);
      const visible = scene.filter((r) => mode !== "one" || r.i >= selected);
      for (const row of scene)
        row.z =
          row.top +
          (mode === "all"
            ? (n - row.i) * gap
            : mode === "one" && row.i === selected
              ? 0.31 * spacing * focus
              : 0);
      const height = visible.at(-1).z;
      const sc =
        Math.min(
          (W - 44 * d) / (Math.abs(c) + Math.abs(s) * aspect),
          (H - 106 * d) /
            ((Math.abs(s) + Math.abs(c) * aspect) * l + height * k),
        ) * zoom;
      const project = ([x, y], z) => [
        W / 2 + sc * ((x - 0.5) * c - (y - 0.5) * aspect * s),
        H / 2 +
          sc *
            ((x - 0.5) * s * l +
              (y - 0.5) * aspect * c * l -
              (z - height / 2) * k),
      ];
      g.clearRect(0, 0, W, H);
      // Orthographic projection of closed prisms with image-plane UVs.
      for (const row of visible) {
        const active = row.i === selected && mode !== "closed";
        for (const poly of row.polys) {
          const upper = poly.map((q) => project(q, row.z)),
            lower = poly.map((q) => project(q, row.z - row.depth));
          if (row.i === n) {
            g.save();
            g.shadowColor = "#000c";
            g.shadowBlur = 30 * d;
            g.shadowOffsetY = 14 * d;
            path(lower);
            g.fillStyle = "#12181a";
            g.fill();
            g.restore();
          }
          if (active) {
            const floor = poly.map((q) => project(q, row.top - row.depth));
            g.save();
            g.setLineDash([4 * d, 4 * d]);
            g.lineWidth = d;
            g.strokeStyle = "#ff8a5fcc";
            path(floor);
            g.stroke();
            for (const j of [0, Math.floor(poly.length / 2)]) {
              g.beginPath();
              g.moveTo(...floor[j]);
              g.lineTo(...lower[j]);
              g.stroke();
            }
            g.restore();
          }
          for (let i = 0; i < poly.length; i++) {
            const j = (i + 1) % poly.length;
            const dx = upper[j][0] - upper[i][0],
              dy = upper[j][1] - upper[i][1];
            if (dx >= 0) continue;
            const tone = Math.round(
              42 + (42 * Math.abs(dy)) / Math.max(1, Math.hypot(dx, dy)),
            );
            path([lower[i], lower[j], upper[j], upper[i]]);
            g.fillStyle = active
              ? "#c34a22"
              : "rgb(" + tone + "," + (tone + 7) + "," + (tone + 11) + ")";
            g.fill();
            g.lineWidth = 0.65 * d;
            g.strokeStyle = g.fillStyle;
            g.stroke();
          }
          g.save();
          path(upper);
          g.clip();
          const [x, y] = project([0, 0], row.z);
          g.setTransform(
            sc * c,
            sc * s * l,
            -sc * s * aspect,
            sc * c * l * aspect,
            x,
            y,
          );
          g.drawImage(row.image, 0, 0, 1, 1);
          g.restore();
          path(upper);
          g.lineWidth = (active ? 2 : 1) * d;
          g.strokeStyle = active ? "#ff7041" : "#ffffff50";
          g.stroke();
        }
      }
    }
    function resize() {
      const r = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(canvas.clientWidth * r);
      canvas.height = Math.round(canvas.clientHeight * r);
      draw();
    }
    observer = new ResizeObserver(resize);
    observer.observe(canvas);
    function stop() {
      clearTimeout(timer);
      playing = false;
      text("play", "▶ Play");
      cancelAnimationFrame(raf);
    }
    function update() {
      const r = rows[selected],
        s = p.steps[selected];
      for (const id of ["all", "one", "closed", "footage"])
        if ($(id)) press($(id), mode === id);
      for (const el of $("pickPart").children)
        press(el, +el.dataset.idx === selected);
      text("description", s.note || s.name);
      text(
        "evidence",
        r.type +
          (r.matches
            ? " · " + r.matches + " matching points"
            : " · no camera lock") +
          (p.times ? " · " + stamp(p.times[selected]) : ""),
      );
      text(
        "guideLabel",
        mode === "footage"
          ? "Source · " + s.name
          : mode === "closed"
            ? "Final target"
            : n - selected + " / " + n + "    " + s.name,
      );
      film.pause();
      const video = mode === "footage";
      film.hidden = !video;
      canvas.hidden = video;
      $("modelTools").hidden = video;
      $("gap").disabled = video;
      $("saveMesh").disabled = video;
      if (video) {
        if (real) film.src = clip(selected);
        else {
          const start = Math.min(p.times[selected], p.times[selected + 1]),
            end = Math.max(p.times[selected], p.times[selected + 1]);
          if (!film.hasAttribute("src")) film.src = sourceURL;
          film.currentTime = start;
          film.ontimeupdate = () => {
            if (film.currentTime >= end && !film.paused) film.pause();
          };
          film.onplay = () => {
            if (film.currentTime >= end || film.currentTime < start)
              film.currentTime = start;
          };
        }
        film.onerror = () => {
          if (valid() && !film.hidden)
            warn(
              "The source clip could not play. Select Step to see its reference photo.",
            );
        };
        film.play().catch(() => {});
      } else resize();
    }
    function pick(i, m = "one") {
      stop();
      selected = i;
      mode = m;
      focus = 1;
      update();
    }
    for (const button of $("pickPart").children)
      button.onclick = () =>
        pick(+button.dataset.idx, mode === "footage" ? "footage" : "one");
    for (const id of ["all", "one", "closed", "footage"])
      if ($(id)) action(id, () => pick(selected, id));
    action("play", () => {
      if (playing) {
        stop();
        return;
      }
      playing = true;
      text("play", "Pause");
      if (spacing < 0.25) {
        spacing = 0.93;
        $("gap").value = 93;
      }
      function advance(i) {
        if (!valid() || !playing) return;
        if (i < 0) {
          pick(0, "closed");
          return;
        }
        selected = i;
        mode = "one";
        focus = 1;
        update();
        $("pickPart").children[n - i - 1].scrollIntoView({
          block: "nearest",
          inline: "nearest",
        });
        const t0 = performance.now();
        function animate(t) {
          if (!valid() || !playing) return;
          const u = clamp((t - t0 - 850) / 1200);
          focus = 1 - u * u * (3 - 2 * u);
          draw();
          if (u < 1) raf = requestAnimationFrame(animate);
          else timer = setTimeout(() => advance(i - 1), 460);
        }
        raf = requestAnimationFrame(animate);
      }
      advance(n - 1);
    });
    action("home", normal);
    action("less", () => {
      zoom = Math.max(0.5, zoom / 1.25);
      draw();
    });
    action("more", () => {
      zoom = Math.min(4, zoom * 1.25);
      draw();
    });
    $("gap").oninput = () => {
      spacing = +$("gap").value / 100;
      if (mode === "closed") pick(selected, "all");
      draw();
    };
    canvas.onpointerdown = (e) => {
      drag = [e.clientX, e.clientY, turn, tilt];
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onlostpointercapture = () => (drag = null);
    canvas.onpointermove = (e) => {
      if (!drag) return;
      turn = drag[2] + (e.clientX - drag[0]) * 0.009;
      tilt = clamp(drag[3] + (e.clientY - drag[1]) * 0.008, 0.13, 1.55);
      draw();
    };
    canvas.onkeydown = (e) => {
      if (!e.key.startsWith("Arrow")) return;
      e.preventDefault();
      turn += e.key === "ArrowRight" ? 0.1 : e.key === "ArrowLeft" ? -0.1 : 0;
      tilt = clamp(
        tilt + (e.key === "ArrowUp" ? 0.1 : e.key === "ArrowDown" ? -0.1 : 0),
        0.13,
        1.55,
      );
      draw();
    };
    action("modelBlueprint", () => blueprint(real ? "laptop" : "device"));
    action("objectScan", scanObject);
    action("saveMesh", () => {
      stop();
      try {
        download(
          encodeModel(scene, aspect, p.title, p.credit || ""),
          "assembly.glb",
        );
      } catch (e) {
        warn(e.message);
      }
    });
    action("jump", () => {
      close();
      go(selected);
    });
    action("outline", () => {
      stop();
      const row = rows[selected],
        s = p.steps[selected];
      const edit = document.createElement("section");
      film.pause();
      edit.className = "shapeEdit";
      edit.innerHTML =
        '<p>Drag a box around the part in the original frame. This replaces its outline.</p><canvas id="shape"></canvas><label>Estimated thickness<input id="thick" type="range" min="3" max="70" value="' +
        Math.round(row.depth * 1000) +
        '"></label><div class="row"><button id="automatic">Automatic</button><button id="backModel">Cancel</button><button class="primary" id="setShape">Apply</button></div>';
      root.prepend(edit);
      const map = $("shape"),
        ctx = map.getContext("2d");
      map.width = row.image.width;
      map.height = row.image.height;
      let box = s.bounds,
        start;
      function paint() {
        ctx.drawImage(row.image, 0, 0);
        ctx.strokeStyle = "#ff592b";
        ctx.lineWidth = map.width / 180;
        for (const poly of box ? [rectangle(...box)] : row.raw) {
          ctx.beginPath();
          for (const [x, y] of poly) ctx.lineTo(x * map.width, y * map.height);
          ctx.closePath();
          ctx.stroke();
        }
      }
      const point = (e) => {
        const r = map.getBoundingClientRect();
        return [
          clamp((e.clientX - r.left) / r.width),
          clamp((e.clientY - r.top) / r.height),
        ];
      };
      map.onpointerdown = (e) => {
        start = point(e);
        map.setPointerCapture(e.pointerId);
      };
      map.onpointermove = (e) => {
        if (!start) return;
        const [u, v] = point(e),
          [x, y] = start;
        if (Math.abs(x - u) > 0.012 && Math.abs(y - v) > 0.012)
          box = [
            Math.min(u, x),
            Math.min(v, y),
            Math.max(u, x),
            Math.max(v, y),
          ];
        paint();
      };
      map.onlostpointercapture = () => (start = null);
      paint();
      action("automatic", () => {
        box = undefined;
        paint();
      });
      action("backModel", () => edit.remove());
      action("setShape", () => {
        s.bounds = box;
        s.depth = +$("thick").value / 1000;
        edit.remove();
        bounds();
        stack(rows);
        save();
        pick(selected);
      });
    });
    focus = 1;
    update();
  } catch (e) {
    if (valid()) warn("Model unavailable. " + e.message);
  }
}
