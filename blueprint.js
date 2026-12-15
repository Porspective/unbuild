import { steps as keyboardSteps } from "./guide-steps.js";
import { icon, download, escape } from "./common.js";
import { renderAssembly, animatedGLB } from "./mechanism.js";
import { dimensions } from "./components.js";

export function blueprint(
  type = "camera",
  mesh = null,
  videoStart = null,
  guide = null,
) {
  if (document.getElementById("sheet")) return;
  const model = guide?.model,
    steps = guide?.preview ? [] : (model?.steps ?? keyboardSteps);
  const source = model
    ? { model, preview: !!guide.preview }
    : guide?.cad
      ? { cad: guide.cad }
      : dimensions(mesh);
  const dialog = document.createElement("dialog");
  dialog.id = "sheet";
  dialog.setAttribute("aria-label", "Exploded blueprint");
  dialog.innerHTML = `
 <header><div class="bpTitle">${icon("layers")}<select aria-label="Assembly layout" id="bpType"><option value="camera">Compact camera</option><option value="laptop">Laptop base</option><option value="device">Device enclosure</option></select>
 <small>${source ? "Scan proportions · guessed parts" : "Concept model · guessed parts"}</small></div>
 ${videoStart ? '<button id="bpVideo" aria-label="Video to 3D">' + icon("video") + "<span>Video to 3D</span></button>" : ""}
 <div class="bpModes"><button id="bpDraft" aria-pressed="true">Blueprint</button><button id="bpReal" aria-pressed="false">Studio</button></div>
 <button id="bpSave" aria-label="Export animated GLB">${icon("save")}<span>Export GLB</span></button>
 <button id="bpClose" aria-label="Close blueprint">${icon("x")}</button></header>
 <section id="drawing">
 <canvas id="bpCanvas" tabindex="0" aria-label="Drag to rotate, arrow keys to orbit, select a part to inspect it"></canvas>
 <svg aria-hidden="true" id="bpNotes"></svg>
 <div class="bpStamp"><strong id="bpFigure"></strong><span id="bpSubtitle"></span></div>
 <div class="bpOpt"><button id="bpLines" aria-label="Toggle labels" aria-pressed="true">${icon("grid")}<span>Labels</span></button>
 <button id="bpMinus" aria-label="Zoom out">−</button><button id="bpPlus" aria-label="Zoom in">+</button><button id="bpReset" aria-label="Reset view">${icon("locate")}</button></div>
 <span id="bpError" role="alert" hidden></span>
 </section>
 <footer>
 <button id="bpPlay">Play</button>
 <div class="bpTrack"><div><button id="bpFold">Assembled</button><output id="bpAmount"></output><button id="bpOpen">Exploded</button></div>
 <input type="range" aria-label="Separation" min="0" max="1000" value="1000" id="bpRange"></div>
 <div class="bpInspect"><select aria-label="Select a component" id="bpPart"></select><button id="bpSolo">Isolate</button></div>
 </footer>`;
  document.body.append(dialog);
  const el = (id) => dialog.querySelector("#bp" + id),
    note = el("Notes");
  let canvas = el("Canvas");
  if (videoStart)
    el("Video").onclick = () => {
      dialog.close();
      videoStart();
    };
  if (guide) {
    el("Type").replaceChildren(
      new Option(model?.name ?? "Adafruit 4×12 Ortho", type),
    );
    if (guide.preview)
      el("Type").replaceChildren(
        new Option(
          "Possible match · " +
            { xbox: "Xbox", airpods: "AirPods", dualsense: "DualSense" }[
              guide.id
            ],
          type,
        ),
      );
    el("Type").disabled = true;
    dialog.querySelector(".bpTitle small").textContent = model?.illustration
      ? guide.photo
        ? "Photo match · 3D illustration"
        : "3D illustration"
      : model
        ? steps.length
          ? "STEP · illustrated motion"
          : "Inspect only · no repair sequence"
        : guide.cad
          ? "Original STEP · grouped"
          : "Simplified · CAD dimensions";
  }
  if (model) {
    dialog.classList.add("cadSheet");
    if (guide.links?.length) {
      const a = document.createElement("a");
      a.href = guide.links[0][1];
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.innerText = "Source ↗";
      a.id = "bpSource";
      a.title = guide.links[0][0];
      dialog.querySelector(".bpTitle small").append(" · ", a);
    }
  }
  el("Type").value = type;
  let view,
    raf,
    clock = 0,
    last = 0,
    drag,
    motion = false,
    dirty = false;
  const s = {
    mode: model?.illustration ? "real" : "draft",
    labels: !model?.illustration,
  };
  let confirmed;
  if (guide?.preview) {
    dialog.classList.add("identifySheet");
    const panel = document.createElement("section");
    panel.id = "checkVariant";
    const desc = document.createElement("div"),
      title = document.createElement("b"),
      msg = document.createElement("p");
    title.textContent = "Check your model";
    msg.textContent = guide.preview.question;
    desc.append(title, msg);
    panel.append(desc);
    for (const item of guide.preview.options) {
      const b = document.createElement("button");
      b.textContent =
        {
          xbox: "Round D-pad",
          "xbox-one": "Cross D-pad",
          dualsense: "Standard",
          airpods: "Pro with tips",
          "airpods-3": "AirPods 3",
        }[item.id] ?? item.code;
      b.dataset.confirm = item.id;
      b.onclick = () => {
        confirmed = item;
        dialog.close();
      };
      panel.append(b);
    }
    const again = document.createElement("button");
    again.textContent = "Other";
    again.onclick = () => dialog.close();
    panel.append(again);
    dialog.querySelector("footer").before(panel);
    el("Save").hidden = true;
  }
  if (guide && steps.length) {
    dialog.classList.add("stepSheet");
    const strip = document.createElement("section");
    strip.id = "bpStep";
    strip.innerHTML =
      '<button id="bpDirection"></button><div aria-live="polite"><b id="bpStepName"></b><p id="bpGuideText"></p></div><button id="bpPrev" aria-label="Previous guide step">←</button><button id="bpNext">Next →</button>';
    dialog.querySelector("footer").before(strip);
    el("Direction").onclick = () => {
      guide.reverse = !guide.reverse;
      selectStep(guide.reverse ? steps.length - 1 : 0);
    };
    el("Next").onclick = () =>
      selectStep(
        steps.findIndex((r) => r[0] === guide.layer) + (guide.reverse ? -1 : 1),
      );
    el("Prev").onclick = () =>
      selectStep(
        steps.findIndex((r) => r[0] === guide.layer) + (guide.reverse ? 1 : -1),
      );
  }
  function selectStep(i) {
    if (i < 0 || i >= steps.length) return;
    pause(true);
    s.t = 1;
    s.solo = false;
    setPart(steps[i][0]);
  }
  function showStep(layer) {
    if (!guide || !steps.length || layer < 0) return;
    guide.layer = layer;
    const i = steps.findIndex((row) => row[0] === layer);
    const ord = guide.reverse ? steps.length - i : i + 1;
    el("Direction").textContent = guide.reverse ? "Disassemble" : "Reassemble";
    el("StepName").textContent =
      (guide.reverse ? "Assembly" : (model?.mode ?? "Suggested removal")) +
      " · " +
      ord +
      "/" +
      steps.length +
      " · " +
      steps[i][1];
    el("GuideText").textContent = steps[i][guide.reverse ? 3 : 2];
    el("Prev").disabled = ord === 1;
    el("Next").disabled = ord === steps.length;
    guide.change?.(layer, guide.reverse);
  }
  function reset() {
    Object.assign(s, {
      yaw: model?.illustration
        ? guide?.preview
          ? -0.28
          : -0.63
        : guide
          ? -0.47
          : -1.025,
      tilt: model?.illustration
        ? guide?.preview
          ? 0.2
          : 0.33
        : guide
          ? 0.49
          : 0.31,
      zoom: 1,
      choice: -1,
      solo: false,
    });
  }
  function error(msg) {
    el("Error").hidden = false;
    el("Error").textContent = msg;
  }
  function setPart(i) {
    s.choice = i;
    showStep(i);
    if (i === -1) s.solo = false;
    s.zoom = 1;
    el("Part").value = i;
    queue();
  }
  function controls() {
    el("Solo").disabled = s.choice < 0;
    el("Solo").textContent = s.solo ? "Show all" : "Isolate";
    el("Range").value = Math.round(s.t * 1000);
    el("Amount").textContent =
      model?.groups.length === 1 ? "Single model" : Math.round(s.t * 100) + "%";
    el("Figure").textContent =
      s.choice >= 0
        ? String(s.choice + 1).padStart(2, "0") +
          " / " +
          view.parts[s.choice].name
        : "FIG. 0" +
          (el("Type").selectedIndex + 1) +
          "  /  " +
          view.parts.length +
          " ASSEMBLIES";
    el("Subtitle").textContent = s.solo
      ? "Isolated component"
      : "Drag to orbit · Select a part";
    for (const key of ["Play", "Range", "Open", "Fold"])
      el(key).disabled = s.solo;
    el("Lines").setAttribute("aria-pressed", s.labels);
    el("Draft").setAttribute("aria-pressed", s.mode === "draft");
    el("Real").setAttribute("aria-pressed", s.mode === "real");
    dialog.classList.toggle("studioSheet", s.mode === "real");
  }
  function annotate(points) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    note.replaceChildren();
    if (!s.labels || s.solo || s.t < 0.62 || s.zoom > 1.14 || h < 300) return;
    const mobile = w < 690,
      limit = mobile ? 2 : Math.max(2, Math.floor((w - 44) / 165));
    const rows = [[], []];
    for (const a of points
      .slice()
      .sort((a, b) => Math.abs(b.y - h / 2) - Math.abs(a.y - h / 2))) {
      if (a.x < 5 || a.x > w - 5 || a.y < 8 || a.y > h - 8) continue;
      const line = rows[a.y < h / 2 ? 0 : 1];
      if (
        line.length < limit &&
        !line.some((p) => Math.abs(p.x - a.x) < (mobile ? 66 : 116))
      )
        line.push(a);
    }
    note.style.opacity = Math.min(1, (s.t - 0.62) * 3);
    let svg = "";
    rows.forEach((row, k) => {
      row.sort((a, b) => a.x - b.x);
      row.forEach(({ x, y, index, name }, i) => {
        const dest = mobile
          ? ((i + 0.5) * w) / row.length
          : Math.min(
              w - 82 - (row.length - i - 1) * 157,
              Math.max(82 + 157 * i, x),
            );
        const end = k
          ? h - (mobile || dest > w - 315 ? 76 : 48)
          : mobile || dest < 317
            ? 78
            : 54;
        const ty = k ? end + 18 : end - 9;
        const elbow = k ? end - 17 : end + 17;
        svg +=
          '<g class="' +
          (s.choice === index ? "lit" : "") +
          '"><path d="M' +
          x +
          " " +
          y +
          " L" +
          dest +
          " " +
          elbow +
          " V" +
          end +
          '"/><circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="3"/><text x="' +
          dest +
          '" y="' +
          ty +
          '"><tspan>' +
          String(index + 1).padStart(2, "0") +
          " </tspan>" +
          escape(name) +
          "</text></g>";
      });
    });
    note.innerHTML = svg;
  }
  const staged = !!model?.steps.length;
  function loop(now) {
    raf = 0;
    if (!view) return;
    if (motion) {
      clock += last ? Math.min(100, now - last) / 1000 : 0;
      last = now;
      if (staged) {
        const frame = Math.min(steps.length, clock / 2.45);
        const step = Math.min(steps.length - 1, Math.floor(frame));
        const layer = guide.reverse ? steps.length - 1 - step : step;
        if (layer !== s.choice || guide.layer !== layer) setPart(layer);
        const travel =
          step + Math.min(1, Math.max(0, (frame - step - 0.1) / 0.57));
        s.t = guide.reverse ? 1 - travel / steps.length : travel / steps.length;
        if (frame >= steps.length) pause(true);
      } else {
        s.t =
          clock < 4
            ? 1 - clock / 4
            : clock < 4.85
              ? 0
              : Math.min(1, (clock - 4.85) / 4);
        if (clock >= 8.85) pause(true);
      }
    }
    if (motion || dirty) {
      dirty = false;
      controls();
      annotate(view.paint(s));
    }
    if (motion) queue();
  }
  function queue() {
    dirty = true;
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function pause(clear = false) {
    motion = false;
    last = 0;
    if (clear) clock = 0;
    el("Play").innerHTML = "▶ &nbsp;" + (clock ? "Resume" : "Play");
    queue();
  }
  function manual(f) {
    pause(true);
    s.t = f;
    s.solo = false;
    queue();
  }
  function launch() {
    pause(true);
    reset();
    s.t = guide?.preview ? 0 : 1;
    if (guide?.layer >= 0) s.choice = guide.layer;
    type = el("Type").value;
    if (view) {
      view.dispose();
      view = null;
      const c = canvas.cloneNode();
      canvas.replaceWith(c);
      canvas = c;
      bind();
    }
    el("Error").hidden = true;
    try {
      view = renderAssembly(canvas, type, source);
      view.resize();
      el("Part").innerHTML =
        '<option value="-1">All components</option>' +
        view.parts
          .map(
            (p, i) =>
              '<option value="' +
              i +
              '">' +
              String(i + 1).padStart(2, "0") +
              "  " +
              escape(p.name) +
              "</option>",
          )
          .join("");
      if (model?.groups.length === 1) {
        for (const key of ["Play", "Open", "Fold", "Range", "Solo", "Save"])
          el(key).hidden = true;
        el("Amount").textContent = "Single model";
      }
      el("Part").value = s.choice;
      showStep(s.choice);
      queue();
    } catch (e) {
      console.error(e);
      error(
        "The 3D view needs WebGL 2. You can still export the animated GLB.",
      );
    }
  }
  function zoom(x) {
    s.zoom = Math.min(3, Math.max(0.58, s.zoom * x));
    queue();
  }
  function bind() {
    canvas.onpointerdown = (e) => {
      if (!view) return;
      canvas.setPointerCapture(e.pointerId);
      drag = [e.clientX, e.clientY, s.yaw, s.tilt];
      if (motion) pause();
    };
    canvas.onpointermove = (e) => {
      if (!drag) return;
      s.yaw = drag[2] - (e.clientX - drag[0]) * 0.009;
      s.tilt = Math.max(
        -1.52,
        Math.min(1.52, drag[3] + (e.clientY - drag[1]) * 0.009),
      );
      queue();
    };
    canvas.onpointerup = (e) => {
      if (drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 5) {
        const r = canvas.getBoundingClientRect();
        const hit = view.pick(e.clientX - r.left, e.clientY - r.top);
        setPart(hit === s.choice ? -1 : hit);
      }
      drag = null;
    };
    canvas.onlostpointercapture = () => (drag = null);
    canvas.onwheel = (e) => {
      e.preventDefault();
      zoom(Math.exp(-e.deltaY * 0.001));
    };
    canvas.onkeydown = (e) => {
      if (!e.key.startsWith("Arrow")) return;
      e.preventDefault();
      s.yaw +=
        (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0) * 0.13;
      s.tilt = Math.min(
        1.5,
        Math.max(
          -1.5,
          s.tilt +
            (e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0) * 0.13,
        ),
      );
      queue();
    };
  }
  el("Play").onclick = () => {
    if (motion) return pause();
    if (!clock && !staged) clock = s.t === 0 ? 4.85 : (1 - s.t) * 4;
    motion = true;
    last = 0;
    el("Play").textContent = "Ⅱ  Pause";
    queue();
  };
  el("Draft").onclick = () => {
    s.mode = "draft";
    queue();
  };
  el("Real").onclick = () => {
    s.mode = "real";
    queue();
  };
  el("Type").onchange = launch;
  el("Close").onclick = () => dialog.close();
  el("Range").oninput = (e) => manual(+e.target.value / 1000);
  el("Open").onclick = () => manual(1);
  el("Fold").onclick = () => manual(0);
  el("Part").onchange = (e) => {
    pause();
    setPart(+e.target.value);
  };
  el("Solo").onclick = () => {
    pause();
    s.solo = !s.solo;
    s.zoom = 1;
    queue();
  };
  el("Lines").onclick = () => {
    s.labels = !s.labels;
    queue();
  };
  el("Minus").onclick = () => zoom(0.84);
  el("Plus").onclick = () => zoom(1.19);
  el("Reset").onclick = () => {
    reset();
    el("Part").value = -1;
    manual(1);
  };
  el("Save").onclick = async () => {
    el("Save").disabled = true;
    const kind = type;
    try {
      const file = await animatedGLB(kind, source);
      if (dialog.open)
        download(
          file,
          (model
            ? (model.illustration ? "Illustration-" : "CAD-") + guide.id + "-"
            : guide
              ? guide.cad
                ? "Imported-"
                : "Simplified-"
              : "Inferred-") +
            kind +
            ".glb",
        );
    } catch (e) {
      error("Could not export this assembly.");
      console.error(e);
    } finally {
      el("Save").disabled = false;
    }
  };
  const observer = new ResizeObserver(() => {
    view?.resize();
    queue();
  });
  dialog.onclose = () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
    view?.dispose();
    dialog.remove();
    guide?.preview?.select(confirmed);
  };
  dialog.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === "Escape" && s.solo) {
      e.preventDefault();
      s.solo = false;
      setPart(-1);
    }
  };
  dialog.showModal();
  bind();
  launch();
  observer.observe(dialog.querySelector("#drawing"));
}
