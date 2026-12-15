import {
  loadPhotos,
  rankPhoto,
  combineViews,
  pickDevice,
  pickVariant,
} from "./photo-rank.js";
import {
  directory,
  suggestions,
  fromLabel,
  photoChoices,
  allowedName,
  norm,
} from "./discovery.js";
import { showOnline } from "./online-view.js";
import { products, illustrated, familyQuestions } from "./everyday.js";
import { similar, releaseVision } from "./nearby.js";
import { refreshCAD } from "./cad-search.js";
import { getModel } from "./cad-loader.js";
import {
  $,
  action,
  show,
  close,
  icon,
  load,
  text,
  camera,
  stop,
  escape,
} from "./common.js";
import { event, seek } from "./capture.js";
import { keyboard, laptop, identify, searchCatalog } from "./catalog.js";
import { steps, importStep } from "./guide-steps.js";
import { blueprint } from "./sheet-loader.js";
import { visualMatch, readLabel } from "./product-vision.js";

let imported = globalThis.privateOrtho?.() ?? null;
const media = (url) => globalThis.productImages?.[url] ?? url;
const evidence = (matches) =>
  matches.length > 1
    ? "Several possible matches. Check the label."
    : "Possible match. Check the model before continuing.";
export function finder({ scan, film, hp }, initial, originalFile) {
  const ctrl = new AbortController(),
    { signal } = ctrl;
  let stream,
    ticket = 0,
    lookup,
    cad = imported,
    preview,
    activeModel;
  function stopCam() {
    if (stream) stop(stream);
    stream = null;
    if (preview) preview.srcObject = null;
  }
  const valid = show(
    "Find your product",
    `
 <section id="finder">
 <div class="findGrid">
 <div class="findInput">
 <div class="productStage">
  <img id="findPhoto" alt="Exploded layout of the Adafruit keyboard">
  <video hidden id="findPreview" muted playsinline></video>
  <span id="findTag">Adafruit 4×12 Ortho</span>
 </div>
 <div id="scanState" hidden><span id="scanStage" role="status"></span><button id="cancelMatch">Stop</button></div>
 <div class="findActions">
 <button class="primary" id="takeProduct">${icon("camera")} Use camera</button>
 <button class="outline" id="addProduct">${icon("image")} Photos or video</button>
 </div>
 <input hidden id="findFile" type="file" multiple accept="image/*,video/*,.mov,.webm">
 <p class="findNote">Start with one clear photo. For a closer match, select up to four angles of the same item or use a short video. Images stay on this device.</p>
 </div>
 <div class="findList">
 <label for="findQuery">Brand, product or model number</label>
 <div class="queryRow"><input id="findQuery" type="search" maxlength="72" autocomplete="off" placeholder="Try Nintendo Switch or JBL Flip 5"><button class="webSubmit" id="onlineSubmit" aria-label="Find model and guides online">Find</button></div>
 <small id="sourceHint">3D search sends the product name to Sketchfab. Guides open from iFixit. Leave out serial numbers.</small>
 <p id="findFeedback" role="status"></p>
 <div id="matches"></div><div id="webChoices"></div>
 </div></div>
 <div id="foundProduct" hidden></div>
 <footer class="findFoot"><b>Working from scratch?</b><button id="lookupScan">Scan in 3D</button><button id="lookupFilm">Analyze a teardown</button></footer>
 <small class="findCredit">Repair links and photo references from <a href="https://www.ifixit.com/" target="_blank" rel="noopener">iFixit contributors</a> · <a href="https://creativecommons.org/licenses/by-nc-sa/3.0/" target="_blank" rel="noopener">CC BY-NC-SA 3.0</a> · Indexed links and image features. Framework models by <a href="https://github.com/FrameworkComputer" target="_blank" rel="noopener">Framework Computer Inc</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · Converted to meshes. Keyboard images by <a href="https://learn.adafruit.com/4x12-ortho-mechanical-keyboard" target="_blank" rel="noopener">Ruiz Brothers / Adafruit</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a></small>
 </section>`,
    true,
    () => {
      ticket++;
      stopCam();
      lookup?.abort();
      activeModel?.abort();
      ctrl.abort();
      releaseVision();
      $("modal").classList.remove("lookupDialog");
    },
  );
  $("modal").classList.add("lookupDialog");
  const status = (msg) => text("findFeedback", msg),
    query = $("findQuery"),
    img = $("findPhoto"),
    result = $("foundProduct"),
    list = $("matches");
  preview = $("findPreview");
  img.src = media("assets/products/k532.jpg");
  if (location.protocol !== "file:") {
    img.src = "assets/cad/xbox.webp";
    img.alt = "Xbox wireless controller in 3D";
    text("findTag", "Xbox · 3D illustration");
  }
  function clearCamera() {
    stopCam();
    preview.hidden = true;
    img.hidden = false;
    $("takeProduct").innerHTML = icon("camera") + " Use camera";
  }
  function render(items, msg) {
    status(msg);
    list.replaceChildren();
    for (const d of items) {
      const b = document.createElement("button");
      b.className = "matchItem";
      b.dataset.id = d.id;
      b.innerHTML =
        (d.image
          ? '<img alt="" src="' + media(d.image) + '">'
          : '<span class="productIcon">' + icon("layers") + "</span>") +
        "<span><b>" +
        escape(d.name) +
        "</b><small>" +
        escape(d.kind) +
        "</small></span>" +
        icon("next");
      b.onclick = () => openItem(d);
      list.append(b);
    }
  }
  const web = $("webChoices"),
    grid = $("finder").querySelector(".findGrid");
  const busy = $("scanState"),
    stage = $("scanStage");
  action("cancelMatch", () => {
    ++ticket;
    lookup?.abort();
    busy.hidden = true;
    text("findTag", "Your photo");
    status("Stopped. Try another angle or enter a product name.");
  });
  const hosted = location.protocol !== "file:";
  if (!hosted) {
    $("onlineSubmit").hidden = true;
    $("sourceHint").hidden = true;
  }
  function webChoices(rows, head) {
    web.replaceChildren();
    if (!rows.length) return;
    const title = document.createElement("p");
    title.textContent = head;
    web.append(title);
    for (const row of rows) {
      const b = document.createElement("button");
      const count = row.guides.length;
      b.innerHTML =
        icon("layers") +
        "<span><b>" +
        escape(row.name) +
        "</b><small>" +
        (count
          ? count + " iFixit guide" + (count === 1 ? "" : "s")
          : "iFixit device page") +
        " · Find 3D model</small></span>" +
        icon("next");
      b.onclick = () => online(row);
      web.append(b);
    }
    web.scrollTop = 0;
  }
  function online(row, unconfirmed = false, photo = false) {
    if (!valid() || !allowedName(row.name)) return;
    lookup?.abort();
    ticket++;
    clearCamera();
    grid.hidden = true;
    result.hidden = false;
    $("modal").scrollTop = 0;
    activeModel?.abort();
    activeModel = showOnline(
      result,
      row,
      () => {
        activeModel.abort();
        result.hidden = true;
        grid.hidden = false;
        query.focus({ preventScroll: true });
        $("modal").scrollTop = 0;
      },
      unconfirmed,
      photo,
    );
  }
  async function submit() {
    const name = query.value.trim();
    if (!hosted || !allowedName(name)) {
      status(
        "Enter just the brand and model, without serial numbers or links.",
      );
      query.focus();
      return;
    }
    const id = ++ticket;
    lookup?.abort();
    status("Checking model names…");
    const rows = suggestions(await directory().catch(() => []), name).filter(
      (row) => allowedName(row.name),
    );
    if (id !== ticket || !valid()) return;
    const code = norm(name).replaceAll(" ", "");
    const exact =
      rows.find((row) => row.code === code) ??
      (rows.length === 1 &&
      code.length >= 5 &&
      rows[0].code.endsWith(code) &&
      /\d/.test(code)
        ? rows[0]
        : null);
    webChoices(rows, "Online matches");
    status("Check the exact model.");
    online(exact ?? { name, guides: [] });
  }
  action("onlineSubmit", submit);
  function search() {
    lookup?.abort();
    const id = ++ticket;
    clearCamera();
    web.replaceChildren();
    const name = query.value.trim();
    const items = searchCatalog(name);
    render(
      items,
      !name
        ? "Choose a 3D guide or take a picture."
        : items.length
          ? "Select your exact model."
          : "Keep typing the brand and model.",
    );
    if (!hosted || name.length < 3 || !allowedName(name)) return;
    setTimeout(async () => {
      if (id !== ticket || !valid()) return;
      const rows = suggestions(await directory().catch(() => []), name).filter(
        (r) => allowedName(r.name),
      );
      if (id !== ticket || !valid()) return;
      webChoices(rows, "Online matches");
      if (!items.length) {
        status(
          rows.length
            ? "Choose the exact version for 3D and repair guides."
            : "Press Find to check Sketchfab for this name.",
        );
        await refreshCAD().catch(() => false);
        if (id !== ticket || !valid()) return;
        const more = searchCatalog(name);
        if (more.length) render(more, "Check the model revision.");
      }
    }, 280);
  }
  query.oninput = search;
  query.onkeydown = (e) => {
    if (e.key !== "Enter" || e.isComposing) return;
    if (
      list.children.length === 1 &&
      list.querySelector("button") &&
      !web.children.length
    )
      list.querySelector("button").click();
    else submit();
  };
  function startFilm() {
    const file = originalFile;
    close();
    film(file);
  }
  action("lookupScan", () => {
    close();
    scan(originalFile);
  });
  action("lookupFilm", startFilm);
  function openItem(d) {
    lookup?.abort();
    ticket++;
    clearCamera();
    $("finder").querySelector(".findGrid").hidden = true;
    result.hidden = false;
    result.innerHTML =
      '<button id="backFinder">' +
      icon("back") +
      ' All products</button><div class="refHeader"><div><h2>' +
      escape(d.name) +
      "</h2><p>" +
      escape(d.hint) +
      "</p></div></div>" +
      (d.ids ? '<p class="refCodes">' + d.ids.join(" · ") + "</p>" : "") +
      '<div class="refLinks">' +
      d.links
        .map(
          ([label, url]) =>
            '<a href="' +
            escape(url) +
            '" target="_blank" rel="noopener noreferrer">' +
            escape(label) +
            " ↗</a>",
        )
        .join("") +
      '</div><section id="refBody"></section>';
    $("modal").scrollTop = 0;
    action("backFinder", () => {
      activeModel?.abort();
      ticket++;
      $("refBody").replaceChildren();

      result.hidden = true;
      $("finder").querySelector(".findGrid").hidden = false;
    });
    if (d.family || d.src || d.packed) showCAD(d);
    else if (d === laptop) {
      $("refBody").innerHTML =
        '<img class="guideLaptop" alt="LaptopMedia HP Pavilion example" src="' +
        media(d.image) +
        '"><p>Reviewed film and estimated part shapes. Screws and cables are omitted. This is a family reference, not a confirmed model match.</p><button class="primary" id="openHP">Open filmed guide</button>';
      action("openHP", () => {
        close();
        hp();
      });
    } else if (d === keyboard) keyboardGuide();
    else
      $("refBody").innerHTML =
        '<p class="findNote">Manual lookup only. Check the model and revision in the linked documentation. You can add a recording of your own teardown below.</p>';
  }
  function showCAD(d) {
    activeModel?.abort();
    const ctrl = (activeModel = new AbortController());
    const mine = ++ticket,
      live = () => !ctrl.signal.aborted && valid() && mine === ticket;
    const body = $("refBody");
    body.innerHTML =
      '<div class="cadProgress"><progress aria-label="Opening 3D model"></progress><p id="cadStatus" role="status"></p><button id="retryCAD" hidden>Retry</button></div>';
    const tell = (msg) => {
      if (live()) text("cadStatus", msg);
    };
    action("retryCAD", () => showCAD(d));
    getModel(d, ctrl.signal, tell)
      .then((model) => {
        if (!live()) return;
        const guided = !!model.steps.length;
        body.innerHTML =
          '<div class="cadReady"><p id="cadStats"></p><button class="primary" id="viewCAD">Open in 3D</button></div><p class="findNote" id="cadNote"></p><div id="cadSteps"></div>';
        text(
          "cadStats",
          d.family
            ? model.steps.length + " illustrated groups · " + d.code
            : model.count +
                " CAD bodies · " +
                model.triangles.toLocaleString() +
                " triangles",
        );
        text(
          "cadNote",
          d.family
            ? "Original illustration. Refer to the linked guide for exact attachment points."
            : guided
              ? "Select a step to see it in 3D. Motion illustrates part placement. Check the linked instructions for fasteners and cables."
              : "Inspect the original geometry. This file has no reviewed removal order.",
        );
        let layer = guided ? 0 : -1,
          reverse = false;
        const open = () =>
          blueprint("catalog", null, null, {
            id: d.id,
            photo: d.photo,
            links: d.links,
            model,
            layer,
            reverse,
            change: (l, r) => {
              layer = l;
              reverse = r;
              if (live()) paint();
            },
          });
        function paint() {
          const panel = $("cadSteps");
          panel.replaceChildren();
          if (!guided) return;
          const flip = document.createElement("button");
          flip.textContent = reverse ? "Show removal" : "Show assembly";
          flip.onclick = () => {
            reverse = !reverse;
            layer = reverse ? model.steps.length - 1 : 0;
            paint();
          };
          panel.append(flip);
          for (const [i, name, off, on] of reverse
            ? [...model.steps].reverse()
            : model.steps) {
            const b = document.createElement("button");
            b.className = "partStep";
            b.setAttribute("aria-pressed", String(layer === i));
            b.innerHTML =
              "<b>" +
              escape(name) +
              "</b><span>" +
              escape(reverse ? on : off) +
              "</span>";
            b.onclick = () => {
              layer = i;
              paint();
              open();
            };
            panel.append(b);
          }
        }
        paint();
        action("viewCAD", open);
        open();
      })
      .catch((err) => {
        if (!live()) return;
        body.querySelector("progress")?.remove();
        tell(
          err instanceof TypeError
            ? "Download unavailable. Check your connection or open the original file above."
            : err.message,
        );
        $("retryCAD").hidden = false;
      });
  }
  function keyboardGuide() {
    let reverse = false,
      index = 0;
    $("refBody").innerHTML = `<div class="refGrid">
   <div><button class="refModel" id="refModel"><img src="${media("assets/products/k532.jpg")}" alt="Keyboard assembly"><span>Explore in 3D ↗</span></button>
    <small id="modelKind"></small>
    <details id="cadMenu"><summary>Use original CAD</summary>
    <p>Download the maker’s <a href="https://cdn-learn.adafruit.com/assets/assets/000/141/542/original/CAD.zip?1765220906" target="_blank" rel="noopener">CAD archive</a>, unzip it, then select 4x12 Ortho Keyboard.step. It stays on this device.</p>
    <input type="file" id="cadFile" accept=".step,.stp"><p id="cadMsg" role="status"></p></details></div>
   <div class="refSteps">
    <div class="seg"><button id="takeApart">Disassemble</button><button id="putBack">Reassemble</button></div>
    <small id="stepKind"></small><h3 id="stepName"></h3><p id="stepText"></p>
    <button id="showLayer" class="outline">Highlight in 3D</button>
    <div class="row"><button id="prevRef">Previous</button><button id="nextRef" class="primary">Next step</button></div>
   </div></div><p class="findNote">The removal order is inferred from the maker’s assembly steps. The model omits wires and fasteners. Check the original guide before moving parts.</p>`;
    function state() {
      const step = steps[index];
      text("stepName", step[1]);
      text("stepText", step[reverse ? 3 : 2]);
      text(
        "stepKind",
        (reverse ? "Assembly guide" : "Suggested removal") +
          " · " +
          (reverse ? 8 - index : index + 1) +
          " of 8",
      );
      $("takeApart").setAttribute("aria-pressed", !reverse);
      $("putBack").setAttribute("aria-pressed", reverse);
      $("prevRef").disabled = index === (reverse ? 7 : 0);
      text(
        "nextRef",
        index === (reverse ? 0 : 7)
          ? reverse
            ? "Back to start"
            : "Reassemble"
          : "Next step",
      );
      text(
        "modelKind",
        cad
          ? "Original STEP · 918 meshes in 8 groups"
          : "Simplified 3D model · CAD dimensions",
      );
    }
    action("takeApart", () => {
      reverse = false;
      index = 0;
      state();
    });
    action("putBack", () => {
      reverse = true;
      index = 7;
      state();
    });
    action("prevRef", () => {
      index += reverse ? 1 : -1;
      state();
    });
    action("nextRef", () => {
      if (index === (reverse ? 0 : 7)) reverse = !reverse;
      else index += reverse ? -1 : 1;
      state();
    });
    const guide = () => ({
      cad,
      reverse,
      layer: steps[index][0],
      change: (layer, direction) => {
        if (!valid() || !$("stepName")) return;
        index = steps.findIndex((s) => s[0] === layer);
        reverse = direction;
        state();
      },
    });
    action("refModel", () => blueprint("ortho", null, null, guide()));
    action("showLayer", () => blueprint("ortho", null, null, guide()));
    if (location.protocol === "file:") $("cadMenu").hidden = true;
    $("cadFile").onchange = async (e) => {
      const input = e.target,
        file = input.files[0];
      if (!file) return;
      const live = () => valid() && input.isConnected;
      input.disabled = true;
      text("cadMsg", "Verifying the file and reading the parts…");
      try {
        const data = await importStep(file, signal);
        if (live()) {
          cad = imported = data;
          state();
          text(
            "cadMsg",
            "Verified. Open the 3D view to inspect the original parts.",
          );
        }
      } catch (e) {
        if (live()) text("cadMsg", e.message);
      } finally {
        if (live()) {
          input.disabled = false;
          input.value = "";
        }
      }
    };
    state();
  }
  function frame(src) {
    const c = document.createElement("canvas"),
      w = src.videoWidth || src.naturalWidth,
      h = src.videoHeight || src.naturalHeight;
    if (!w || !h || Math.max(w / h, h / w) > 6) throw Error();
    const factor = Math.min(1, 1500 / Math.max(w, h));
    c.width = Math.round(w * factor);
    c.height = Math.round(h * factor);
    c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
    return c;
  }
  async function previewFamily(d) {
    const options = products.filter((x) => x.family === d.family);
    render(options, "Possible match. Check the model before continuing.");
    await blueprint("catalog", null, null, {
      id: d.id,
      model: illustrated(d),
      layer: -1,
      preview: {
        options,
        question: familyQuestions[d.family],
        select: (choice) => {
          if (valid() && choice) openItem(choice);
        },
      },
    });
  }
  async function recognize(getFrame, n = 1, photos = false) {
    lookup?.abort();
    lookup = new AbortController();
    let sample;
    const id = ++ticket,
      alive = () => valid() && ticket === id;
    query.value = "";
    web.replaceChildren();
    const readings = [];
    const current = lookup;
    busy.hidden = false;
    const started = performance.now();
    let phase = "Opening photo";
    const update = () =>
      (stage.textContent =
        phase + " · " + Math.floor((performance.now() - started) / 1000) + "s");
    const step = (name) => {
      phase = name;
      update();
    };
    update();
    const timerId = setInterval(update, 1000);
    current.signal.addEventListener(
      "abort",
      () => {
        clearInterval(timerId);
        if (lookup === current) busy.hidden = true;
      },
      { once: true },
    );
    const rowsReady = hosted
      ? directory().catch(() => [])
      : Promise.resolve([]);
    let scene, subject, vision;
    const frames = [];
    function scan(c) {
      scene = subject = null;
      const timer = setTimeout(() => current.abort(), 45000);
      return Promise.all([
        similar(
          c,
          current.signal,
          (v, f) => {
            scene = v;
            subject = f;
          },
          () => {
            if (alive()) step("Isolating the product");
          },
        ).catch(() => []),
        loadPhotos(),
      ]).finally(() => clearTimeout(timer));
    }
    function bounded(task, ms) {
      let timer;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error("Timed out")), ms);
      });
      return Promise.race([task, timeout]).finally(() => clearTimeout(timer));
    }
    render([], "Checking the product…");
    list.replaceChildren();
    const matches = new Set();
    let best,
      failed = false,
      selected;
    try {
      for (let i = 0; i < n; i++) {
        const c = await bounded(Promise.resolve(getFrame(i)), 15000);
        if (!alive()) return;
        if (!i || i === 1) sample = c;
        img.src = c.toDataURL("image/jpeg", 0.87);
        img.alt = "Your product";
        text(
          "findTag",
          n === 1 ? "Your photo" : "Checking view " + (i + 1) + " / " + n,
        );
        if (hosted && n > 1) {
          frames.push(c);
          // Grouped photo matching uses only the product's appearance.
          if (photos) continue;
        }
        if (hosted && n === 1) {
          step("Comparing photos");
          status("Looking for a match on this device…");
          vision = scan(c);
        }
        const vis = await bounded(visualMatch(c), 5500).catch(() => null);
        if (!alive()) return;
        if (vis && (!best || vis.score > best.score)) {
          best = vis;
          selected = img.src;
        }
        if (
          (!vis || vis.item.pid || vis.score < 15) &&
          location.protocol !== "file:"
        ) {
          if (n > 1) status("Reading visible text…");
          try {
            const label = await bounded(readLabel(c), 5500);
            if (!alive()) return;
            readings.push(label);
            identify(label).forEach((d) => matches.add(d));
          } catch {
            failed = true;
          }
        }
        if (n === 1 || matches.size || best?.score >= 20) break;
      }
      if (!alive()) return;
      if (best && (!matches.size || matches.has(best.item))) {
        matches.add(best.item);
        if (matches.size === 1) img.src = selected;
      }
      text(
        "findTag",
        n === 1 ? "Your photo" : photos ? n + " photos" : "Video frame",
      );
      if (matches.size === 1 && [...matches][0].family) {
        const d = [...matches][0];
        render([d], "Label match. Check the printed model.");
        openItem(d);
        return;
      }
      if (!matches.size && sample && location.protocol !== "file:") {
        const rows = await rowsReady;
        if (!alive()) return;
        const labels = fromLabel(rows, readings.join(" ")).filter((r) =>
          allowedName(r.name),
        );
        if (labels.length) {
          status("Possible label match. Check your version.");
          webChoices(labels, "From the printed label");
          if (labels.length === 1) online(labels[0], true);
          return;
        }
        const ranks = [],
          candidates = [],
          seen = [];
        let refs = [],
          nearby = [];
        const views = frames.length ? frames : [sample];
        let firstScene;
        for (const [index, view] of views.entries()) {
          if (views.length > 1) {
            const progress = "View " + (index + 1) + " of " + views.length;
            step(progress);
            text("findTag", progress);
            img.src = view.toDataURL("image/jpeg", 0.87);
          }
          [nearby, refs] = await (vision ?? scan(view));
          if (!alive()) return;
          if (current.signal.aborted) {
            status("Photo check timed out. Try one photo or search by name.");
            return;
          }
          if (!scene) continue;
          firstScene ??= scene;
          // A repeated file or still video frame is only one observation.
          if (
            seen.some(
              (ref) => ref.reduce((sum, x, i) => sum + x * scene[i], 0) > 0.995,
            )
          )
            continue;
          seen.push(scene);
          ranks.push(rankPhoto(refs, scene, subject));
          candidates.push(nearby);
        }
        scene = firstScene;
        step("Checking versions");
        if (views.length > 1) {
          text(
            "findTag",
            views.length + (photos ? " photos" : " video frames"),
          );
          // A lone family guess must not override conflicting angles.
          nearby =
            candidates.length === views.length &&
            candidates.every((r) => r[0]?.id === candidates[0][0]?.id)
              ? candidates[0]
              : [];
        }
        const ranking = combineViews(ranks);
        if (nearby[0]?.family) {
          const family = nearby[0].family;
          const options = products.filter((r) => r.family === family);
          const versions = ranks.map((r) => pickVariant(r, family));
          const choice =
            family === "dualsense"
              ? "dualsense"
              : versions.every((v) => v === versions[0])
                ? versions[0]
                : null;
          const item = options.find((d) => d.id === choice);
          if (item) {
            render(options, "Photo match. Choose another version if needed.");
            openItem({ ...item, photo: true });
          } else await previewFamily(nearby[0]);
          return;
        }
        if (scene && rows.length) {
          const decision = pickDevice(ranking);
          let choices = decision.choices
            .map((slug) => rows.find((d) => d.slug === slug))
            .filter((r) => r && allowedName(r.name));
          if (!refs.length) {
            const legacy = await fetch("assets/device-photos.json", {
              signal: current.signal,
            })
              .then((r) => r.json())
              .catch(() => []);
            if (!alive()) return;
            choices = photoChoices(rows, scene, legacy).filter((r) =>
              allowedName(r.name),
            );
          }
          if (choices.length) {
            status(
              ranking[0]?.score < 0.565
                ? "Low confidence. Check the shape and controls or try a wider shot."
                : "Compare the shape and controls. Choose the closest version.",
            );
            webChoices(choices, "Similar products");
            if (
              decision.automatic &&
              (views.length === 1 || ranks.length >= 2) &&
              choices[0].slug === decision.choices[0]
            )
              online(choices[0], false, true);
            else if (
              choices.length === 1 &&
              views.length === 1 &&
              ranking[0]?.score >= 0.565
            )
              online(choices[0], true);
            return;
          }
        }
        if (nearby.length) {
          img.src = sample.toDataURL("image/jpeg", 0.87);
          render(
            nearby.slice(0, 3),
            "No reliable match. Similar shapes only. Check the printed model number first.",
          );
          if (nearby.length > 3) {
            const show = document.createElement("button");
            show.textContent = "All similar enclosures";
            show.onclick = () =>
              render(
                nearby,
                "Compare the board names and port openings. Select your exact model.",
              );
            list.append(show);
          }
          return;
        }
      }
      render(
        [...matches],
        matches.size
          ? (best && matches.has(best.item)
              ? "Visual match. "
              : "Label match. ") + evidence([...matches])
          : failed
            ? "Label reader unavailable. Type the model number."
            : "No reliable match. Try a closer photo from a different angle or enter the product name.",
      );
    } catch {
      if (alive())
        render([], "Couldn’t read this file. Try a clear product photo.");
    } finally {
      current.abort();
    }
  }
  async function useFile(file) {
    clearCamera();
    originalFile = null;
    const url = URL.createObjectURL(file),
      movie = document.createElement("video");
    try {
      if (
        file.type.startsWith("video/") ||
        /\.(mov|mp4|webm|m4v)$/i.test(file.name)
      ) {
        originalFile = file;
        movie.muted = true;
        movie.playsInline = true;
        await recognize(async (i) => {
          if (!i)
            await event(movie, "loadeddata", () => (movie.src = url), signal);
          await seek(
            movie,
            Math.max(0, movie.duration * [0.04, 0.35, 0.62, 0.86][i]),
            signal,
          );
          return frame(movie);
        }, 4);
      } else await recognize(async () => frame(await load(url)));
    } finally {
      movie.removeAttribute("src");
      movie.load();
      URL.revokeObjectURL(url);
    }
  }
  action("addProduct", () => $("findFile").click());
  $("findFile").onchange = (e) => {
    const files = Array.from(e.target.files);
    e.target.value = "";
    if (files.length < 2) {
      if (files.length) useFile(files[0]);
      return;
    }
    clearCamera();
    lookup?.abort();
    ++ticket;
    web.replaceChildren();
    originalFile = null;
    if (
      !hosted ||
      files.length > 4 ||
      files.some(
        (f) =>
          f.type.startsWith("video/") || /\.(mov|mp4|webm|m4v)$/i.test(f.name),
      )
    ) {
      render([], "Choose up to four photos of one product or a single video.");
      return;
    }
    recognize(
      async (i) => {
        const url = URL.createObjectURL(files[i]);
        try {
          return frame(await load(url));
        } finally {
          URL.revokeObjectURL(url);
        }
      },
      files.length,
      true,
    );
  };
  action("takeProduct", async () => {
    if (stream) {
      if (preview.readyState < 2) return;
      const c = frame(preview);
      clearCamera();
      originalFile = null;
      recognize(() => c);
      return;
    }
    lookup?.abort();
    const id = ++ticket;
    try {
      const feed = await camera();
      if (id !== ticket || !valid()) {
        stop(feed);
        return;
      }
      stream = feed;
      preview.srcObject = feed;
      preview.hidden = false;
      img.hidden = true;
      await preview.play();
      if (id === ticket && valid()) {
        text("takeProduct", "Identify product");
        text("findTag", "Center one product");
      }
    } catch (e) {
      if (id === ticket && valid()) {
        clearCamera();
        status(e.message);
      }
    }
  });
  if (location.protocol === "file:")
    $("finder").querySelector(".findNote").textContent =
      "Use the hosted app for text recognition and STEP import. You can type a model number here.";
  search();
  if (initial?.onlineSlug) {
    const id = ticket;
    directory()
      .then((rows) => {
        if (!valid() || id !== ticket) return;
        const row = rows.find((x) => x.slug === initial.onlineSlug);
        if (row) {
          query.value = row.name;
          render([], "Select your exact model.");
          webChoices(suggestions(rows, row.name), "Online matches");
          online(row);
        } else status("No matching product. Try the model name.");
      })
      .catch(() => {
        if (valid() && id === ticket)
          status("Couldn’t load the repair directory.");
      });
  } else if (initial) openItem(initial);
}
