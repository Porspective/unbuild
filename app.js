import { product } from "./everyday.js";
import { byId } from "./cad-search.js";
import { finder } from "./finder.js";
import { keyboard } from "./catalog.js";
import { blueprint } from "./sheet-loader.js";
import { spinStudio } from "./spin.js";
import { model } from "./model.js";
import { pavilion, isExample } from "./pavilion.js";
import {
  $,
  action,
  icon,
  escape,
  press,
  text,
  show,
  close,
  warn,
  toast,
  load,
  snap,
  drawPin,
  download,
} from "./common.js";
import { demo, save, remove, list, getProject } from "./storage.js";
import { capture } from "./capture.js";
import { liveCamera } from "./live.js";
import { clamp, sample, similar, compare, apply } from "./vision.js";

for (const i of document.querySelectorAll("[data-i]"))
  i.innerHTML = icon(i.dataset.i);
const cam = liveCamera(),
  input = capture(open, (mode) =>
    startSpin(false, mode === "video" ? "video" : true),
  ),
  c = $("surface"),
  g = c.getContext("2d");
let p,
  goal,
  after,
  screen = "goal",
  pins = true,
  zoom = 1,
  focus = [0.5, 0.5],
  drag,
  serial = 0,
  revision = 0;
const current = () => p.steps[p.step],
  building = () => p.phase === "build";
const order = () => {
  const arr = p.steps.map((_, i) => i);
  return building() ? arr.reverse() : arr;
};
const index = () => order().indexOf(p.step),
  field = () => (building() ? "done" : "reviewed");
const num = (n) => String(n).padStart(2, "0");
function persist() {
  const key = ++revision;
  p.updated = Date.now();
  text("saveState", "Saving…");
  save(p)
    .then(() => {
      if (key !== revision) return;
      try {
        localStorage.setItem("last-unbuild", p.id);
      } catch {}
      text("saveState", "Saved in this browser");
    })
    .catch(() => {
      if (key === revision) {
        text("saveState", "Unsaved · export a copy");
        toast("Storage unavailable. Export a copy before leaving.");
      }
    });
}
let activeFilm;
function open(project, movie) {
  activeFilm = movie;
  p = project;
  pins = true;
  persist();
  refresh();
}
function size() {
  const d = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.round(c.clientWidth * d);
  c.height = Math.round(c.clientHeight * d);
  draw();
}
new ResizeObserver(size).observe($("stage"));
function draw() {
  if (screen === "live" || !goal || !after || !c.width || !c.height) return;
  const W = c.width,
    H = c.height,
    r = W / c.clientWidth;
  const pad =
    zoom === 1
      ? Math.max(0, (c.clientWidth < 650 ? 53 : 62) * r - H * 0.09)
      : 0;
  const s = Math.min(W / goal.width, (H - pad * 2) / goal.height) * zoom,
    w = s * goal.width,
    h = s * goal.height;
  const pos = (u, space, len) =>
    len < space
      ? (space - len) / 2
      : clamp(space / 2 - u * len, space - len, 0);
  const x = pos(focus[0], W, w),
    y = pos(focus[1], H, h);
  g.clearRect(0, 0, W, H);
  g.drawImage(goal, x, y, w, h);
  if (screen === "diff") {
    const left = Math.max(0, x),
      line = left + (Math.min(W, w) * +$("mix").value) / 100;
    g.save();
    g.beginPath();
    g.rect(line, 0, W - line, H);
    g.clip();
    g.drawImage(after, x, y, w, h);
    g.restore();
    g.fillStyle = "#fff";
    g.fillRect(line - r, 0, r * 2, H);
    g.beginPath();
    g.arc(line, H / 2, 12 * r, 0, 7);
    g.fill();
    g.fillStyle = "#242b32";
    g.font = "bold " + 14 * r + "px Arial";
    g.textAlign = "center";
    g.fillText("↔", line, H / 2 + 4 * r);
  }
  if (pins)
    current().pins.forEach(([u, v], i) => {
      const a = x + u * w,
        b = y + v * h;
      if (a >= 0 && b >= 0 && a <= W && b <= H)
        drawPin(g, a, b, i + 1, W, H, clamp(c.clientWidth * 0.019, 10, 15) * r);
    });
}
function view(mode) {
  cam.end();
  screen = mode;
  zoom = 1;
  focus = [0.5, 0.5];
  drag = null;
  for (const key of ["goal", "diff", "live"]) press($(key), key === mode);
  const live = mode === "live";
  $("overlay").hidden = mode === "goal";
  $("hint").hidden = !live;
  $("zoomIn").hidden = live;
  $("zoomIn").lastElementChild.textContent = "1×";
  c.style.touchAction = mode === "diff" ? "none" : "pan-y";
  c.style.cursor = mode === "diff" ? "ew-resize" : "default";
  $("mix").value = live ? 34 : 50;
  text("captionA", live ? "Camera" : "Before");
  text("captionB", live ? "Target" : "After");
  draw();
  if (live && goal) cam.begin(goal, after, current().pins, () => view("goal"));
}
function stopLive() {
  if (screen === "live") view("goal");
}
function crop() {
  const b = $("crop"),
    ctx = b.getContext("2d"),
    [x, y] = current().pins[0] || [0.5, 0.5];
  const w = Math.min(goal.width * 0.2, goal.height),
    h = (w * b.height) / b.width;
  ctx.drawImage(
    goal,
    clamp(x * goal.width - w / 2, 0, goal.width - w),
    clamp(y * goal.height - h / 2, 0, goal.height - h),
    w,
    h,
    0,
    0,
    b.width,
    b.height,
  );
}
async function refresh(mode = "goal") {
  const key = ++serial;
  goal = after = null;
  g.clearRect(0, 0, c.width, c.height);
  const build = building(),
    s = current(),
    i = index(),
    n = p.steps.length,
    checked = p.steps.filter((a) => a[field()]).length;
  view(mode);
  press($("pins"), pins);
  text("title", p.title);
  $("scanReference").hidden = !p.objectScan;
  $("footnote").hidden = !p.credit;
  text("footnote", p.credit || "");
  $("title").title = p.title;
  text(
    "status",
    (p.id === "demo"
      ? "Demo project"
      : isExample(p)
        ? "Real teardown · LaptopMedia"
        : "Local project") +
      " · " +
      n +
      " " +
      (n === 1 ? "step" : "steps"),
  );
  for (const k of ["build", "log"]) press($(k), k === p.phase);
  text("goal", build ? "Target" : "Before");
  $("verify").hidden = $("live").hidden = !build;
  $("verify").disabled =
    $("live").disabled =
    $("edit").disabled =
    $("zoomIn").disabled =
      true;
  text("sequence", build ? "Reassembly order" : "Teardown order");
  text("progress", checked + " / " + n + (build ? " returned" : " reviewed"));
  text(
    "stepNo",
    "Step " +
      num(i + 1) +
      " / " +
      num(n) +
      (s[field()] ? " · ✓" : !s.reviewed ? " · Check" : ""),
  );
  $("prev").disabled = i === 0;
  $("next").disabled = i === n - 1;
  text("part", s.name);
  text("note", s.note);
  text("slot", s.slot);
  text("count", "× " + s.qty + (s.reviewed ? "" : " ?"));
  $("done").innerHTML = build
    ? s.done
      ? "Undo return"
      : icon("check") + " Mark returned"
    : checked === n
      ? "Start reassembly " + icon("next")
      : s.reviewed
        ? "Next to review " + icon("next")
        : icon("check") + " Confirm step";
  const rail = $("steps");
  rail.innerHTML = order()
    .map(
      (j, k) =>
        '<button aria-current="' +
        (j === p.step) +
        '"><div class="thumb"><img loading="lazy" src="' +
        p.shots[j] +
        '" alt=""><b class="' +
        (p.steps[j][field()] ? "ok" : "") +
        '">' +
        (p.steps[j][field()] ? icon("check") : num(k + 1)) +
        "</b></div><span>" +
        escape(p.steps[j].name) +
        "</span></button>",
    )
    .join("");
  Array.from(rail.children).forEach((el, k) => (el.onclick = () => move(k)));
  const active = rail.children[i],
    offset =
      active.getBoundingClientRect().left - rail.getBoundingClientRect().left;
  if (offset < 0 || offset + active.offsetWidth > rail.clientWidth)
    rail.scrollLeft += offset - (rail.clientWidth - active.offsetWidth) / 2;
  try {
    const images = await Promise.all([
      load(p.shots[p.step]),
      load(p.shots[p.step + 1]),
    ]);
    if (key !== serial) return;
    [goal, after] = images;
    $("verify").disabled =
      $("live").disabled =
      $("edit").disabled =
      $("zoomIn").disabled =
        false;
    crop();
    draw();
  } catch (e) {
    if (key === serial) toast(e.message);
  }
}
function move(i) {
  if (i < 0 || i >= p.steps.length) return;
  p.step = order()[i];
  persist();
  refresh(screen === "diff" ? "diff" : "goal");
}
function switchTo(phase) {
  if (phase === p.phase) return;
  p.phase = phase;
  p.step = order().find((i) => !p.steps[i][field()]) ?? order()[0];
  persist();
  refresh();
  if (building() && p.steps.some((a) => !a.reviewed))
    toast("Unreviewed suggestions remain. Check names, counts and pins.");
}
action("log", () => switchTo("log"));
action("build", () => switchTo("build"));
action("prev", () => move(index() - 1));
action("next", () => move(index() + 1));
for (const k of ["goal", "diff", "live"]) action(k, () => view(k));
action("pins", () => {
  pins = !pins;
  press($("pins"), pins);
  draw();
});
action("enlarge", () => {
  const on = $("view").classList.toggle("full");
  press($("enlarge"), on);
  $("enlarge").title = on ? "Exit expanded view" : "Expand";
});
action("zoomIn", () => {
  zoom = zoom === 1 ? 2 : 1;
  focus = zoom === 1 ? [0.5, 0.5] : current().pins[0]?.slice() || [0.5, 0.5];
  $("zoomIn").lastElementChild.textContent = zoom + "×";
  c.style.touchAction = zoom === 2 || screen === "diff" ? "none" : "pan-y";
  c.style.cursor =
    zoom === 2 ? "grab" : screen === "diff" ? "ew-resize" : "default";
  draw();
});
$("mix").oninput = draw;
function pointer(e) {
  if (!drag || !goal) return;
  const b = c.getBoundingClientRect(),
    s = Math.min(b.width / goal.width, b.height / goal.height) * zoom;
  if (zoom > 1)
    focus = [
      clamp(drag.u + (drag.x - e.clientX) / s / goal.width),
      clamp(drag.v + (drag.y - e.clientY) / s / goal.height),
    ];
  else if (screen === "diff") {
    const pad = Math.max(0, (b.width < 650 ? 53 : 62) - b.height * 0.09),
      w = Math.min(b.width, (goal.width * (b.height - 2 * pad)) / goal.height);
    $("mix").value = (100 * (e.clientX - b.left - (b.width - w) / 2)) / w;
  }
  draw();
}
c.onpointerdown = (e) => {
  if (screen === "live") return;
  c.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, u: focus[0], v: focus[1] };
  pointer(e);
};
c.onpointermove = pointer;
c.onlostpointercapture = () => (drag = null);
action("close", close);
$("modal").oncancel = (e) => {
  e.preventDefault();
  close();
};
document.onkeydown = (e) => {
  if (
    $("modal").open ||
    !p ||
    e.target.tagName === "INPUT" ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey
  )
    return;
  if (e.key === "Escape") {
    if ($("view").classList.contains("full")) $("enlarge").click();
    else stopLive();
  }
  if (e.key === "ArrowLeft") move(index() - 1);
  if (e.key === "ArrowRight") move(index() + 1);
};
function pause() {
  stopLive();
  if ($("src")?.srcObject) {
    $("src")
      .srcObject.getTracks()
      .forEach((t) => t.stop());
    text(
      "feedback",
      "Camera paused. Finish with your existing frames or start over.",
    );
    $("grab").disabled = $("auto").disabled = true;
  }
}
document.onvisibilitychange = () => {
  if (document.hidden) pause();
};
window.addEventListener("pagehide", pause);
action("edit", () => {
  stopLive();
  const s = current(),
    points = s.pins.slice();
  show(
    "Edit step & pins",
    '<div class="frameBox"><canvas id="map"></canvas></div><div class="row"><p class="minihelp">Tap a location to add a pin. Tap its dot to remove it. Find matches uses the last pin.</p><button class="outline" id="match">Find matches</button><button id="clear">Clear pins</button></div><div class="gridFields"><label>Part name<input maxlength="70" id="name"></label><label>Tray slot<input id="tray" maxlength="20"></label><label>Quantity<input id="qty" type="number" min="1" max="999"></label></div><label>Reassembly note<textarea id="notes" maxlength="900"></textarea></label><div class="row"><b id="pinCount"></b><button id="apply" class="primary">Save step</button></div>',
    true,
  );
  $("name").value = s.name;
  $("tray").value = s.slot;
  $("qty").value = s.qty;
  $("notes").value = s.note;
  const map = $("map"),
    ctx = map.getContext("2d");
  map.width = goal.width;
  map.height = goal.height;
  function plot() {
    ctx.drawImage(goal, 0, 0);
    points.forEach(([u, v], i) =>
      drawPin(
        ctx,
        u * map.width,
        v * map.height,
        i + 1,
        map.width,
        map.height,
        map.width * 0.019,
      ),
    );
    text("pinCount", points.length + " pinned");
    $("match").disabled = !points.length;
  }
  action("match", () => {
    const hit = similar(
      sample(goal, goal.width > goal.height ? 480 : 320),
      points.at(-1),
    );
    const count = points.length,
      ratio = goal.height / goal.width;
    for (const pt of hit)
      if (
        points.length < 40 &&
        points.every(
          (q) => Math.hypot(q[0] - pt[0], (q[1] - pt[1]) * ratio) > 0.028,
        )
      )
        points.push(pt);
    plot();
    text(
      "err",
      count === points.length
        ? "No new matches. Try the center of a high-contrast part."
        : "",
    );
  });
  action("clear", () => {
    points.length = 0;
    plot();
  });
  map.onclick = (e) => {
    const r = map.getBoundingClientRect(),
      u = (e.clientX - r.left) / r.width,
      v = (e.clientY - r.top) / r.height;
    const i = points.findIndex(
      ([x, y]) =>
        Math.hypot((x - u) * r.width, (y - v) * r.height) <
        Math.max(13, r.width * 0.025),
    );
    if (i >= 0) points.splice(i, 1);
    else if (points.length < 40) points.push([u, v]);
    else return warn("Up to 40 pins per step.");
    plot();
  };
  plot();
  action("apply", () => {
    const name = $("name").value.trim(),
      qty = +$("qty").value,
      slot = $("tray").value.trim();
    if (!name || !slot || !Number.isInteger(qty) || qty < 1 || qty > 999)
      return warn("Enter a name, tray slot and whole quantity from 1 to 999.");
    Object.assign(s, {
      name,
      qty,
      slot,
      note: $("notes").value.trim(),
      pins: points,
      reviewed: true,
      done: false,
    });
    close();
    pins = true;
    persist();
    refresh();
  });
});
function complete() {
  const s = current();
  s[field()] = true;
  const next = order().find((i) => !p.steps[i][field()]);
  if (next != null) p.step = next;
  persist();
  refresh();
  if (next == null && building()) {
    show(
      "Everything checked off",
      "<p>You confirmed all " +
        p.steps.reduce((n, a) => n + a.qty, 0) +
        " pieces across " +
        p.steps.length +
        ' steps. Check the tray for leftovers and inspect the fit before using the item.</p><div class="row"><button id="reset">Reset returns</button><button class="primary" id="finish">View guide</button></div>',
    );
    action("finish", close);
    action("reset", () => {
      close();
      p.steps.forEach((a) => (a.done = false));
      move(0);
    });
  }
}
action("done", () => {
  stopLive();
  const s = current();
  if (!building() && s.reviewed) {
    const i = order().find((j) => !p.steps[j].reviewed);
    return i == null ? switchTo("build") : move(i);
  }
  if (building() && s.done) {
    s.done = false;
    persist();
    refresh();
    return;
  }
  if (building() && s.qty > 1) {
    show(
      "Check the count",
      "<p>" +
        escape(s.name) +
        " · " +
        escape(s.slot) +
        " · " +
        s.qty +
        ' expected</p><label>How many did you put back?<input id="returned" type="number" min="0" max="999"></label><button class="primary" id="confirm">Confirm return</button>',
    );
    $("returned").focus();
    action("confirm", () => {
      const n = $("returned").valueAsNumber;
      if (!Number.isInteger(n) || n < 0) return warn("Enter a whole number.");
      if (n !== s.qty)
        return warn(
          n < s.qty
            ? s.qty -
                n +
                " still missing. Check the tray or correct the expected quantity."
            : "More than expected. Check the tray or edit this step.",
        );
      close();
      complete();
    });
  } else complete();
});
action("rename", () => {
  stopLive();
  show(
    "Rename project",
    '<label>Name<input id="newTitle" maxlength="78"></label><button class="primary" id="nameSave">Save name</button>',
  );
  $("newTitle").value = p.title;
  action("nameSave", () => {
    const t = $("newTitle").value.trim();
    if (!t) return warn("Enter a name.");
    p.title = t;
    close();
    persist();
    refresh();
  });
});
function startSpin(current, showPhotos = false) {
  stopLive();
  const guide = current ? p : null;
  spinStudio(
    guide,
    (record) => {
      if (p !== guide) return;
      p.objectScan = record;
      $("scanReference").hidden = false;
      persist();
      close();
      $("model").click();
    },
    (record) => {
      capture(
        (project, film) => open({ ...project, objectScan: record }, film),
        null,
        true,
      ).welcome();
    },
    showPhotos,
    identifyProduct,
  );
}
action("scanReference", () => startSpin(true));
action("model", () => {
  if (!p) return;
  stopLive();
  model(
    p,
    persist,
    (i) => {
      p.phase = "build";
      p.step = i;
      persist();
      refresh();
    },
    activeFilm,
    () => startSpin(true),
  );
});
function identifyProduct(initial, video) {
  stopLive();
  finder(
    {
      scan: (file) => startSpin(false, file || "video"),
      film: (file) => (file ? input.files([file]) : input.welcome()),
      hp: async () => {
        try {
          const doc =
            (await getProject("pavilion").catch(() => null)) ||
            (await pavilion());
          open(doc);
        } catch {
          toast("Could not open the laptop example.");
        }
      },
    },
    initial,
    video,
  );
}
action("identify", () => identifyProduct());
action("new", () => {
  stopLive();
  input.welcome();
});
document.ondragover = (e) => e.preventDefault();
document.ondrop = (e) => {
  e.preventDefault();
  if (!$("modal").open && e.dataTransfer.files.length) {
    stopLive();
    input.files([...e.dataTransfer.files]);
  }
};
async function library() {
  stopLive();
  const valid = show(
    "Projects",
    '<button class="choice" id="hpGuide">Open the HP Pavilion 3D guide</button><div id="library"></div><div class="row"><button class="outline" id="import">Open .unbuild</button><input type="file" hidden id="file" accept=".unbuild"><button id="fresh">Fresh demo</button></div><p class="minihelp">Projects live in this browser. Export a guide to keep it elsewhere. A fresh demo resets the example only.</p>',
  );
  action("hpGuide", async () => {
    try {
      const example =
        (await getProject("pavilion").catch(() => null)) || (await pavilion());
      close();
      open(example);
      $("model").click();
    } catch {
      warn("Could not load the film. Try again.");
    }
  });
  action("import", () => $("file").click());
  $("file").onchange = (e) => input.restore(e.target.files[0]);
  action("fresh", () => {
    close();
    open(demo());
  });
  try {
    const rows = (await list()).sort((a, b) => b.updated - a.updated);
    if (!valid()) return;
    for (const row of rows) {
      const line = document.createElement("div");
      line.className = "row entry";
      line.innerHTML =
        '<button><img alt="" src="' +
        row.shots[0] +
        '"><span>' +
        escape(row.title) +
        "<small>" +
        row.steps.length +
        " steps · " +
        new Date(row.updated).toLocaleDateString() +
        (row.id === p.id ? " · Open" : "") +
        "</small></span></button>" +
        (row.id === "demo"
          ? ""
          : '<button aria-label="Delete project" class="danger">' +
            icon("trash") +
            "</button>");
      line.firstChild.onclick = () => {
        close();
        open(row);
      };
      if (row.id !== "demo")
        line.lastChild.onclick = () => {
          show(
            "Delete project?",
            "<p>Remove “" +
              escape(row.title) +
              '” and its photos from this browser? Exported files will remain.</p><div class="row"><button id="cancel">Cancel</button><button id="delete" class="danger">Delete project</button></div>',
          );
          action("cancel", library);
          action("delete", async () => {
            try {
              await remove(row.id);
              if (row.id === p.id) open((await getProject("demo")) || demo());
              library();
            } catch {
              warn("Could not remove this project.");
            }
          });
        };
      $("library").append(line);
    }
  } catch {
    if (valid())
      warn("Storage unavailable. Open a file or start with the example.");
  }
}
action("projects", library);
action("help", () => {
  stopLive();
  show(
    "How it works",
    '<h3>1. Record each removal</h3><p>Keep the whole object in view from a fixed angle. Start with it assembled. Move your hands out of frame for two seconds after each change. Place pieces in the tray, outside the shot.</p><h3>2. Check the guide</h3><p>Use New teardown to scan a video, take pictures or load photos. Check the stills in order. Compare changes, edit the pins, name each part and confirm how many pieces went into each slot.</p><h3>3. Build the model</h3><p>Open 3D and choose a part. Drag to rotate, use Adjust shape to refine an outline, or choose Film to revisit an uploaded video before leaving this project. Thickness is approximate. Export GLB saves a textured model at relative scale.</p><h3>4. Put it back</h3><p>Reassemble reverses the order. Drag Compare to see both states. Live blends your camera with the target. Match the angle and distance until the pins appear. Green suggests a visual match. Orange means check by eye.</p><p class="minihelp">Use the arrows to navigate. Only you can confirm a return. Lighting, hands and camera movement can confuse matching. The guide cannot confirm tightness, hidden connections or safe operation.</p><button id="start" class="primary">New teardown</button>',
  );
  action("start", input.welcome);
});
async function printGuide(mat) {
  stopLive();
  const root = $("paper"),
    project = p;
  root.innerHTML =
    (p.credit ? "<p>" + escape(p.credit) + "</p>" : "") +
    "<h1>" +
    escape(project.title) +
    "</h1><p>Some Disassembly Required / " +
    (mat ? "Parts mat" : "Reassembly guide · check counts and fit by hand") +
    "</p>";
  if (mat) {
    const total = Math.max(1, Math.ceil(project.steps.length / 18));
    for (let i = 0; i < total; i++) {
      const group = document.createElement("div");
      group.className = "bins";
      group.innerHTML = Array.from({ length: 18 }, (_, j) => {
        const s = project.steps[i * 18 + j];
        return (
          "<div><b>" +
          escape(
            s?.slot ||
              String.fromCharCode(65 + Math.floor(j / 3)) +
                ((j % 3) + 1) +
                (i ? " / " + (i + 1) : ""),
          ) +
          "</b><br>" +
          (s ? escape(s.name) + " × " + s.qty : "") +
          "</div>"
        );
      }).join("");
      root.append(group);
    }
  } else {
    for (let i = project.steps.length - 1; i >= 0; i--) {
      const s = project.steps[i],
        card = document.createElement("article");
      card.innerHTML =
        "<h2>" +
        num(project.steps.length - i) +
        " / " +
        escape(s.name) +
        " × " +
        s.qty +
        " · " +
        escape(s.slot) +
        "</h2><p>" +
        escape(s.note) +
        "</p><p>Target (left) · Removed (right)</p>";
      for (const j of [i, i + 1]) {
        const image = await load(project.shots[j]),
          a = document.createElement("canvas");
        a.width = 720;
        a.height = Math.min(
          510,
          Math.round((a.width * image.height) / image.width),
        );
        const w = Math.min(a.width, (a.height * image.width) / image.height),
          x = (a.width - w) / 2;
        const ctx = a.getContext("2d");
        ctx.drawImage(image, x, 0, w, a.height);
        if (i === j)
          s.pins.forEach(([u, v], k) =>
            drawPin(ctx, x + u * w, v * a.height, k + 1, a.width, a.height, 12),
          );
        card.append(a);
      }
      root.append(card);
    }
  }
  window.print();
}
window.onafterprint = () => $("paper").replaceChildren();
action("mat", () => printGuide(true));
action("share", () => {
  stopLive();
  const valid = show(
    "Export project",
    '<button id="backup" class="choice">' +
      icon("save") +
      '<span><b>Download .unbuild</b><small>Save photos, pins, notes and progress. Reopen under Projects on another device.</small></span></button><button id="print" class="choice">' +
      icon("layers") +
      '<span><b>Print or save PDF</b><small>A reverse guide with annotated target photos.</small></span></button><p class="minihelp">Each export includes your project photos. Only share it with someone you trust.</p>',
  );
  action("print", () => {
    close();
    printGuide(false).catch((e) => toast(e.message));
  });
  action("backup", async () => {
    $("backup").disabled = true;
    try {
      const project = { ...p, format: "unbuild-1", shots: [] };
      for (const src of p.shots) {
        if (!valid()) return;
        project.shots.push(
          src.startsWith("data:") ? src : snap(await load(src)),
        );
      }
      const blob = new Blob([JSON.stringify(project)], {
        type: "application/octet-stream",
      });
      if (blob.size > 125e6)
        throw Error(
          "The guide exceeds the 125 MB import limit. Print a PDF instead.",
        );
      if (valid()) {
        download(
          blob,
          project.title.replace(/[^a-z0-9_-]+/gi, "-") + ".unbuild",
        );
        close();
      }
    } catch (e) {
      if (valid()) {
        warn(e.message);
        $("backup").disabled = false;
      }
    }
  });
});
async function start() {
  let old;
  try {
    const id = localStorage.getItem("last-unbuild");
    if (id) old = await getProject(id);
  } catch {}
  if (
    location.hash === "#3d" ||
    location.hash === "#scan" ||
    location.hash === "#pavilion" ||
    (!old && location.hash !== "#missing-screw")
  ) {
    try {
      const sample =
        (await getProject("pavilion").catch(() => null)) || (await pavilion());
      open(sample);
      if (location.hash === "#3d") $("model").click();
      if (location.hash === "#scan") {
        input.welcome();
        $("realExample").click();
      }
    } catch {
      open(demo());
      toast("Could not load the laptop. Using the controller example.");
    }
  } else if (location.hash === "#missing-screw") {
    const example = demo();
    example.step = 1;
    p = example;
    text("saveState", "Sample · no changes saved");
    await refresh();
    if (p === example && goal && !$("modal").open) {
      $("verify").click();
      $("missing")?.click();
    }
    if (location.protocol !== "file:")
      history.replaceState(null, "", location.pathname + location.search);
  } else open(old || demo());
  if (
    location.hash === "#find" ||
    (!location.hash && (!old || old.id === "pavilion"))
  )
    identifyProduct();
  if (location.hash.startsWith("#device/"))
    identifyProduct({ onlineSlug: location.hash.slice(8) });
  if (location.hash.startsWith("#cad/"))
    identifyProduct(
      product(location.hash.slice(5)) ?? byId(location.hash.slice(5)),
    );
  if (location.hash === "#keyboard") identifyProduct(keyboard);
  if (location.hash === "#upload") input.welcome();
  if (location.hash === "#spin") startSpin(false);
  if (location.hash === "#blueprint")
    blueprint("camera", null, () => startSpin(false, "video"));
  if (location.hash === "#video") startSpin(false, "video");
  if (location.hash === "#photos") startSpin(false, true);
}
start();

// One-shot inspection for anyone who cannot hold a live camera in position.
action("verify", () => {
  stopLive();
  const s = current(),
    example = p.id === "demo" && p.step === 1 && s.pins.length === 4;
  const valid = show(
    "Check a photo",
    '<p>Choose a current photo from the same angle as your target. This check compares the marked areas with both recorded states.</p><div class="tools"><button id="pickCheck" class="primary">Choose photo</button><input type="file" id="checkFile" accept="image/*" hidden>' +
      (example
        ? '<button class="outline" id="missing">Try one missing screw</button>'
        : "") +
      '</div><div class="frameBox" id="checkBox" hidden><canvas id="caseShot"></canvas></div><p id="verdict" role="status"></p><p class="minihelp">A visual match cannot confirm a secure fit. This photo is discarded when you close the check.</p>',
    true,
  );
  const report = (im) => {
    const w = goal.width > goal.height ? 240 : 170,
      A = sample(goal, w),
      B = sample(after, w, A.h);
    const result = compare(A, B, sample(im, w, A.h), s.pins);
    const canvas = $("caseShot"),
      ctx = canvas.getContext("2d"),
      z = 1200 / Math.max(im.width, im.height);
    canvas.width = im.width * z;
    canvas.height = im.height * z;
    ctx.drawImage(im, 0, 0, canvas.width, canvas.height);
    $("checkBox").hidden = false;
    const groups = { different: [], similar: [], unclear: [] };
    if (!result.tr.ok)
      return text(
        "verdict",
        "Could not line up the photo. Try the original camera angle and distance.",
      );
    if (!s.pins.length)
      return text("verdict", "Add pins in Edit step before checking.");
    if (!result.spots.length)
      return text(
        "verdict",
        "The two recorded views do not line up. Compare this step manually.",
      );
    result.spots.forEach((state, i) => {
      groups[state].push(i + 1);
      const [u, v] = s.pins[i],
        [x, y] = apply(result.tr, u * w, v * A.h);
      if (x >= 0 && x < w && y >= 0 && y < A.h)
        drawPin(
          ctx,
          (x * canvas.width) / w,
          (y * canvas.height) / A.h,
          i + 1,
          canvas.width,
          canvas.height,
          22,
          state === "similar" ? "#8fe7be" : "#ff6437",
        );
    });
    const messages = [];
    if (groups.different.length)
      messages.push(
        "Possible missing part at " + groups.different.join(", ") + ".",
      );
    if (groups.unclear.length)
      messages.push("Check by eye at " + groups.unclear.join(", ") + ".");
    if (groups.similar.length)
      messages.push("Target match at " + groups.similar.join(", ") + ".");
    text("verdict", messages.join(" "));
  };
  action("pickCheck", () => $("checkFile").click());
  $("checkFile").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    try {
      const im = await load(url);
      if (valid()) {
        text("err", "");
        report(im);
      }
    } catch (e) {
      if (valid()) warn(e.message);
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  if (example)
    action("missing", () => {
      const source = document.createElement("canvas");
      source.width = goal.width;
      source.height = goal.height;
      const ctx = source.getContext("2d");
      ctx.drawImage(goal, 0, 0);
      const x = 0.809 * goal.width,
        y = 0.879 * goal.height;
      ctx.drawImage(after, x - 32, y - 32, 64, 64, x - 32, y - 32, 64, 64);
      report(source);
    });
});
