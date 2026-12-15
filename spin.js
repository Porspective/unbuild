import { visualMatch } from "./product-vision.js";
import { orbitPanel, orbitCamera } from "./orbit-capture.js";
import { alignedFrames } from "./orbit.js";
import { selectPhotos } from "./keyframes.js";
import { cleanBackdrop } from "./backdrop.js";
import { blueprint } from "./sheet-loader.js";
import { picker, pickerHTML } from "./angle-picker.js";
import {
  $,
  show,
  action,
  text,
  tick,
  load,
  snap,
  press,
  download,
  icon,
  escape,
} from "./common.js";
import { event, seek } from "./capture.js";
import { sample } from "./vision.js";
import { segment, buildScan } from "./hull.js";
import { viewer, spinGLB } from "./spin-mesh.js";

export function spinStudio(
  guide,
  attach,
  start,
  showPhotos = false,
  findGuide = null,
) {
  let currentUpload;
  let display,
    worker,
    images = [],
    mesh,
    result,
    frames = [],
    videoURL,
    isDemo = false,
    ready = false;
  const ctrl = new AbortController(),
    signal = ctrl.signal;
  const valid = show(
    "3D object scan",
    `
   ${pickerHTML}
   ${orbitPanel}
   <div id="spinMain">
   <div class="spinTop">
    <div><b id="spinName">Camera · practice video</b><div class="spinNote" id="spinStatus" role="status">Opening the sample…</div></div>
    <div class="tools"><button id="spinExample">Example</button><button class="outline" id="spinAdd">New video</button><button class="primary" id="spinPhotos">${icon("plus")} Photos</button></div>
    <input type="file" hidden id="spinFile" accept="video/*,.mov,.mp4,.webm,.m4v">
   </div>
   <button class="primary" id="matchedGuide" hidden></button>
   <div class="spinSplit" id="spinSplit">
    <div class="spinBoard" id="studio">
      <div class="plotField"></div>
      <canvas id="spinMesh" tabindex="0" aria-label="Rotate your scan by dragging or using the arrow keys"></canvas>
      <div class="seg" id="spinModes"><button id="painted" aria-pressed="true">Color</button><button id="plain" aria-pressed="false">Shape</button><button id="draftScan" aria-pressed="false">Blueprint</button></div>
      <div class="studioTools"><span class="spinHeading" aria-hidden="true"></span><button id="enlargeScan" aria-label="Expand model" aria-pressed="false">${icon("expand")}</button></div>
      <div class="divider"><input type="range" min="0" max="100" value="50" id="splitScan" aria-label="Blueprint coverage"></div>
      <button id="spinPlay" aria-pressed="false">▶ Play</button>
      <div id="spinZoom"><button id="spinLess" aria-label="Zoom out">−</button><button id="spinReset">Reset</button><button id="spinMore" aria-label="Zoom in">+</button></div>
      <div id="spinMessage" hidden></div>
    </div>
    <div class="spinSide">
      <div class="row"><b>Source view</b><span id="spinCount"></span></div>
      <canvas id="spinSource" aria-label="Source frame with outline"></canvas>
      <input id="spinFrame" type="range" min="0" max="23" value="0" aria-label="Compare the scan with another angle">
      <div id="spinScore"></div>
      <button id="spinEdit" hidden>Edit photos</button>
      <button class="primary" id="spinBlueprint" disabled>${icon("layers")} Exploded view</button>
      <button class="outline" id="spinDownload">${icon("save")} Export GLB</button>
    </div>
   </div>
   <div id="spinError" role="alert" hidden></div>
   <section id="autoPhotos" hidden>
     <div class="row"><div><b id="autoTitle"></b><div id="autoCaption" class="spinNote"></div></div>
       <button class="outline" id="spinStills">Edit photos</button></div>
     <div id="autoStrip"></div>
   </section>
   <details id="spinAdjust"><summary>Adjust the scan</summary>
     <div class="spinSettings">
       <label>Outline threshold<input id="spinThreshold" type="range" min="10" max="110" value="36"></label>
       <label>Direction<select id="spinDirection"><option value="auto">Auto</option><option value="forward">Forward</option><option value="reverse">Reverse</option></select></label>
       <label>Camera height<select id="spinAngle"><option value="auto">Auto</option>${[0, 6, 12, 18, 24, 30].map((a) => '<option value="' + a + '">' + a + "°</option>").join("")}</select></label>
       <label>Round features<select id="spinRound"><option value="auto">Auto</option><option value="off">Off</option></select></label>
       <button class="outline" id="spinRebuild">Rebuild</button>
     </div>
     <div id="spinTrim"><video id="spinVideo" playsinline muted controls></video>
       <div class="spinSettings"><label>Start (s)<input type="number" id="spinStart" step="0.01" min="0" value="0"></label><label>End (s)<input type="number" step="0.01" min="0" id="spinEnd"></label><button id="spinCut" class="outline">Use this turn</button></div>
     </div>
   </details>
   <div class="spinFoot" id="spinFoot">
    <div id="spinVideoNote" hidden><b>Estimated outer surface</b><p class="spinNote">Check the model from each side. Exploded view uses guessed parts.</p></div>
    <div id="spinAdvice"><b>Start with four photos.</b><p class="spinNote">Take the front, right, back and left from the same height. Add diagonal shots for smoother corners. For video, film one steady turn against a plain background.</p>
    <p class="spinNote">The scan estimates the outer shape. Hidden surfaces and recesses can be wrong. Scale is relative.</p></div>
    <div id="spinNext"><button class="primary" id="spinLink">${guide ? (guide.objectScan ? "Replace saved scan" : "Save to guide") : "Start a teardown"} ${icon("next")}</button>
    <small>${guide ? "For " + escape(guide.title) : "Keep this scan with the steps."}</small></div>
   </div>
   </div>
 `,
    true,
    () => {
      ctrl.abort();
      worker?.terminate();
      display?.close();
      releaseVideo();
      $("modal").classList.remove("spinDialog");
    },
  );
  $("modal").classList.add("spinDialog");
  const video = $("spinVideo"),
    slider = $("spinFrame");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let playing = false,
    resume = false;
  display = viewer($("spinMesh"), (on) => {
    playing = on;
    press($("spinPlay"), on);
    text("spinPlay", on ? "Ⅱ Pause" : "▶ Play");
  });
  const recorder = orbitCamera({
    signal,
    submit: (file, duration) => {
      leavePanel();
      openClip(file, duration);
    },
  });
  let turnNote = "",
    videoMode = false;
  function openPanel() {
    display.play(false);
    video.pause();
    $("spinMain").hidden = true;
    $("orbitPanel").hidden = false;
    $("orbitBack").hidden = !images.length && !videoURL;
    text("dialogTitle", "Video to 3D");
    $("modal").scrollTop = 0;
    recorder.preview();
  }
  function leavePanel() {
    recorder.hide();
    $("orbitPanel").hidden = true;
    $("spinMain").hidden = false;
    text("dialogTitle", "3D object scan");
  }
  action("orbitUpload", () => $("spinFile").click());
  action("orbitExample", () => {
    leavePanel();
    openClip();
  });
  action("orbitPhotos", () => {
    leavePanel();
    edit();
  });
  action("orbitBack", leavePanel);
  action("angleSheet", () => blueprint());
  action("spinPlay", () => display.play(!playing));
  reduced.addEventListener(
    "change",
    () => {
      if (valid() && reduced.matches) display.play(false);
    },
    { signal },
  );
  const edit = picker({
    valid,
    video,
    showEditor(open) {
      if (open) {
        resume = playing;
        display.play(false);
      }
      $("spinMain").hidden = open;
      text("dialogTitle", open ? "Build from photos" : "3D object scan");
      $("modal").scrollTop = 0;
      if (!open && ready && resume) display.play(true);
      if (
        !open &&
        !images.length &&
        !videoURL &&
        !isDemo &&
        showPhotos === "video"
      )
        queueMicrotask(() => {
          if (
            valid() &&
            !videoURL &&
            !images.length &&
            !$("spinPhotos").disabled
          )
            openPanel();
        });
      if (!open && !images.length && !videoURL && isDemo) {
        queueMicrotask(() => {
          if (valid() && !images.length && isDemo && !$("spinPhotos").disabled)
            examplePhotos();
        });
      }
    },
    submit: photos,
  });
  action("spinPhotos", () =>
    picks?.cards.length ? $("spinStills").click() : edit(),
  );
  action("spinEdit", () => edit(frames, isDemo));
  let originals = [],
    picks = null,
    retry = null;
  function paintPicks() {
    const panel = $("autoPhotos"),
      row = $("autoStrip");
    panel.hidden = !picks;
    row.replaceChildren();
    if (!picks) return;
    const { cards, method, count } = picks;
    const partial = cards.length < 4;
    text(
      "autoTitle",
      partial
        ? cards.length
          ? "Found " + cards.length + " of 4 sides"
          : "No reliable set of photos"
        : count + " photos selected automatically",
    );
    text(
      "autoCaption",
      partial
        ? cards.length
          ? "If you started at the front and moved right, add the left side."
          : "Try trimming the video or add your own views."
        : method === "orbit"
          ? "Four key views shown. Select one to check it against the scan."
          : "Estimated sides in video order. Check that the first view faces front.",
    );
    text(
      "spinStills",
      partial && cards.length
        ? "Add missing view"
        : cards.length
          ? count === 24
            ? "Edit four sides"
            : "Edit photos"
          : "Choose manually",
    );
    if (!cards.length) return;
    for (let k = 0; k < Math.max(4, cards.length); k++) {
      const button = document.createElement("button"),
        card = cards[k];
      button.className = "autoThumb";
      const caption = document.createElement("span");
      if (card) {
        const img = new Image();
        img.src = card.url;
        img.alt = "Video frame " + (k + 1);
        caption.textContent = card.time.toFixed(2) + " s";
        button.append(img);
        button.onclick = () => {
          if (!ready) return $("spinStills").click();
          slider.value = card.index;
          source(true);
          for (const b of row.children) press(b, b === button);
        };
      } else {
        caption.textContent = "+ Missing side";
        button.onclick = () => $("spinStills").click();
      }
      button.append(caption);
      row.append(button);
    }
  }
  action("spinStills", () => {
    const selected = picks?.cards.map((c) => c.url) || [];
    if (selected.length >= 4 && result?.reverse)
      selected.splice(1, selected.length - 1, ...selected.slice(1).reverse());
    edit(selected, false, true);
  });
  async function photos(list, demo) {
    currentUpload = null;
    $("matchedGuide").hidden = true;
    releaseVideo();
    videoMode = false;
    picks = retry = null;
    turnNote = "";
    isDemo = demo;
    frames = [];
    images = [];
    mesh = result = null;
    text(
      "spinName",
      (demo ? "Practice camera · " : "") + list.length + " photos",
    );
    $("spinRound").value = "auto";
    $("spinThreshold").value = 36;
    $("spinDirection").value = "forward";
    $("spinAngle").value = "auto";
    $("spinTrim").hidden = true;
    state(true, "Reading photos…");
    try {
      await decode(list);
    } catch (e) {
      fail(e);
    }
  }
  async function examplePhotos() {
    state(true, "Opening the practice camera…");
    try {
      const list = await Promise.all(
        Array.from({ length: 8 }, async (_, i) =>
          snap(
            await load(
              globalThis.angleImages?.[i] ||
                "assets/angles/" + (i + 1) + ".jpg",
            ),
            240,
          ),
        ),
      );
      if (valid()) await photos(list, true);
    } catch (e) {
      if (valid()) fail(e);
    }
  }
  function releaseVideo() {
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (videoURL) URL.revokeObjectURL(videoURL);
    videoURL = null;
  }
  const options = () => ({
    direction: $("spinDirection").value,
    threshold: +$("spinThreshold").value,
    elevation: $("spinAngle").value,
    roundFit: $("spinRound").value !== "off",
  });
  function state(busy, msg) {
    ready = !!mesh && !busy;
    $("studio").classList.toggle("waiting", !ready);
    if (!ready) expand(false);
    $("spinSplit").hidden = false;
    $("spinAdvice").hidden = videoMode;
    $("spinVideoNote").hidden = !videoMode;
    if (!ready) display.play(false);
    $("spinEdit").hidden = videoMode || busy || ![4, 8].includes(frames.length);
    if (busy) $("autoPhotos").hidden = true;
    else paintPicks();
    $("spinPlay").disabled = !ready;
    $("spinPhotos").disabled = busy;
    text("spinStatus", msg);
    for (const id of [
      "spinBlueprint",
      "spinDownload",
      "spinLink",
      "draftScan",
      "enlargeScan",
      "plain",
      "painted",
      "spinReset",
      "spinLess",
      "spinMore",
    ])
      $(id).disabled = !ready;
    for (const id of ["spinAdd", "spinExample", "spinRebuild", "spinCut"])
      $(id).disabled = busy;
    $("spinAdjust").inert = busy;
    $("spinFrame").disabled = busy || !images.length;
    if ($("spinTrim")) $("spinVideo").controls = !busy;
    $("spinMesh").style.visibility = ready ? "visible" : "hidden";
    $("spinMessage").hidden = ready;
    text("spinMessage", busy ? msg : "Check the source view");
    if (busy) $("spinError").hidden = true;
    $("spinNext").hidden = isDemo || !ready;
    $("spinFoot").hidden = videoMode && (isDemo || !ready);
    $("spinRebuild").disabled =
      busy || (!images.length && !(videoMode && !$("spinTrim").hidden));
  }
  function fail(e) {
    if (!valid()) return;
    mesh = result = null;
    text("spinScore", "");
    state(false, "Scan needs attention");
    text("spinError", e.message);
    $("spinError").hidden = false;
    $("spinAdjust").open =
      !picks?.cards.length && (!!images.length || !$("spinTrim").hidden);
    if (videoMode) {
      $("spinSplit").hidden = true;
      $("spinError").scrollIntoView({ block: "nearest" });
    } else if (!images.length) text("spinMessage", "Try four photos instead");
  }
  function source(sync = false) {
    const i = +slider.value,
      f = images[i];
    if (!f) return;
    const { mask, w, h, data } = segment(f, +$("spinThreshold").value);
    const c = $("spinSource"),
      ctx = c.getContext("2d");
    c.width = w;
    c.height = h;
    const im = ctx.createImageData(w, h);
    im.data.set(data);
    for (let j = 0; j < mask.length; j++)
      if (
        mask[j] &&
        (!mask[j + 1] || !mask[j - 1] || !mask[j - w] || !mask[j + w])
      )
        im.data.set([255, 115, 57, 255], 4 * j);
    ctx.putImageData(im, 0, 0);
    text("spinCount", i + 1 + " / " + images.length);
    if (sync && ready)
      display.angle(
        ((i * Math.PI * 2) / images.length) * (result.reverse ? -1 : 1),
        (result.angle * Math.PI) / 180,
      );
  }
  function compute() {
    const prefs = { ...options(), detail: true, originals };
    if (location.protocol === "file:" || !globalThis.Worker)
      return buildScan(images, prefs);
    return new Promise((resolve, reject) => {
      const finish = (f, x) => {
        worker.terminate();
        worker = null;
        f(x);
      };
      // Some browsers can run the scanner but cannot load module workers.
      const fallback = () => {
        worker?.terminate();
        worker = null;
        if (valid())
          resolve(Promise.resolve().then(() => buildScan(images, prefs)));
      };
      try {
        worker = new Worker("./scan-worker.js", { type: "module" });
      } catch {
        return fallback();
      }
      worker.onmessage = ({ data }) =>
        data.error ? finish(reject, Error(data.error)) : finish(resolve, data);
      worker.onerror = (event) => {
        event.preventDefault();
        fallback();
      };
      worker.postMessage({ images, options: prefs });
    });
  }
  async function build() {
    if (!images.length) return fail(Error("Choose a full turn first."));
    state(true, "Matching outlines and building the mesh…");
    source();
    await tick();
    if (!valid()) return;
    try {
      const output = await compute();
      if (!valid()) return;
      if (videoMode && frames.length < 24 && output.overlap < 0.78)
        throw Error(
          "The chosen photos disagree. Check the sides before exporting.",
        );
      retry = null;
      result = output;
      mesh = result.mesh;
      display.load(mesh);
      display.reset();
      const fit = Math.round(result.overlap * 100);
      text("spinScore", fit + "% outline overlap · " + result.angle + "° tilt");
      $("spinScore").title =
        "Average overlap when projected back onto the input views. This does not measure depth accuracy.";
      state(
        false,
        result.used +
          " views · " +
          (mesh.indices.length / 3).toLocaleString() +
          " triangles · " +
          (turnNote || "Drag to rotate"),
      );
      $("spinAdjust").open = false;
      display.play(!reduced.matches);
      if (frames.length === 4) text("spinScore", "Four sides · Rough shape");
      if (result.round) {
        text("spinScore", result.used + " views · Round feature fitted");
        $("spinScore").title =
          "The side profiles and a circular front edge agree. Turn off Round features under Adjust the scan to compare.";
      }
      if (fit < 80) {
        text(
          "spinError",
          "Some angles don't line up well. Compare the source views before using this shape.",
        );
        $("spinError").hidden = false;
      }
    } catch (e) {
      if (valid() && retry) {
        const fallback = retry;
        retry = null;
        turnNote = "Using four side views";
        picks.count = 4;
        picks.method = "fallback";
        picks.cards = picks.cards.filter(
          (c, i) => i % (picks.cards.length / 4) === 0,
        );
        picks.cards.forEach((c, i) => (c.index = i));
        try {
          return await decode(
            fallback,
            originals.filter((_, i) => i % (frames.length / 4) === 0),
          );
        } catch (err) {
          fail(err);
          return;
        }
      }
      fail(e);
    }
  }
  async function decode(list, fine = []) {
    originals = fine;
    const fresh = [];
    for (const src of list) {
      const im = await load(src);
      if (!valid()) return;
      if (
        Math.max(im.width, im.height) > 768 ||
        Math.min(im.width, im.height) < 32
      )
        throw Error("Unexpected scan image size.");
      if (Math.max(im.width, im.height) > 256) {
        const i = fresh.length,
          compact = snap(im, 240);
        originals[i] = sample(im, im.width, im.height);
        const small = await load(compact);
        if (!valid()) return;
        fresh.push(sample(small, small.width, small.height));
        list[i] = compact;
      } else fresh.push(sample(im, im.width, im.height));
    }
    frames = list;
    images = fresh;
    slider.max = images.length - 1;
    slider.value = 0;
    await build();
  }
  async function readTurn() {
    $("matchedGuide").hidden = true;
    try {
      video.pause();
      const a = +$("spinStart").value,
        b = +$("spinEnd").value;
      if (!(a >= 0 && b - a >= 1 && b <= video.duration + 0.01))
        throw Error("Select at least a second inside the video.");
      images = [];
      frames = [];
      mesh = result = null;
      turnNote = "";
      $("spinSource").width = 1;
      text("spinCount", "");
      text("spinScore", "");
      picks = retry = null;
      $("studio").style.setProperty("--progress", "0%");
      state(true, "Finding clear photos…");
      const list = [];
      const samples = [],
        times = [];
      for (let i = 0; i <= 96; i++) {
        const time = Math.min(b - 0.01, a + ((b - a) * i) / 96 + 0.006);
        await seek(video, time, signal);
        if (!valid()) return;
        if (
          findGuide &&
          currentUpload &&
          $("matchedGuide").hidden &&
          [4, 34, 60, 82].includes(i) &&
          video.videoHeight <= 6 * video.videoWidth
        ) {
          const match = await visualMatch(video).catch(() => null);
          if (!valid()) return;
          if (match) {
            const button = $("matchedGuide");
            button.textContent =
              "Possible match · " + match.item.name + " · View guide";
            button.hidden = false;
            button.onclick = () => findGuide(match.item, currentUpload);
          }
        }
        times.push(time);
        list.push(snap(video, 240));
        const im = await load(list.at(-1));
        if (!valid()) return;
        samples.push(sample(im, im.width, im.height));
        if (i % 4 === 0) {
          const c = $("spinSource");
          c.width = im.width;
          c.height = im.height;
          c.getContext("2d").drawImage(im, 0, 0);
          text("spinCount", Math.round((i * 100) / 96) + "%");
        }
        text("spinStatus", "Finding clear photos · " + (i + 1) + " of 97");
        $("studio").style.setProperty("--progress", (i / 96) * 100 + "%");
      }
      await seek(video, a + 0.006, signal);
      if (!valid()) return;
      const threshold = +$("spinThreshold").value;
      const clean = cleanBackdrop(samples, threshold);
      const turn = selectPhotos(clean, threshold);
      const ids = turn.ids;
      const cards = ids.flatMap((id, index) =>
        ids.length > 8 && index % (ids.length / 4) !== 0
          ? []
          : [{ url: list[id], time: times[id], index }],
      );
      picks = { cards, count: ids.length, method: turn.method };
      if (turn.method === "partial")
        throw Error(
          ids.length
            ? "This turn looks incomplete. The suggested photos are saved below."
            : turn.reason,
        );
      const raw = ids.map((i) => list[i]);
      const urls = raw.slice();
      if (clean !== samples) {
        const canvas = document.createElement("canvas"),
          ctx = canvas.getContext("2d");
        canvas.width = clean[0].w;
        canvas.height = clean[0].h;
        ids.forEach((id, k) => {
          ctx.putImageData(
            new ImageData(clean[id].data, canvas.width, canvas.height),
            0,
            0,
          );
          urls[k] = canvas.toDataURL("image/jpeg", 0.94);
        });
      }
      let active = false,
        offsets = [];
      if (ids.length === 24) {
        const registered = alignedFrames(turn.views, urls);
        active = registered.active;
        offsets = registered.offsets;
        urls.splice(0, urls.length, ...registered.urls);
      }
      if (ids.length > 4)
        retry = cards
          .filter((c, i) => i % (cards.length / 4) === 0)
          .map((c) => urls[c.index]);
      turnNote = [
        turn.method === "held"
          ? "Held views"
          : turn.method === "sides"
            ? "Four sides"
            : null,
        turn.trimmed ? "Auto-trimmed" : null,
        clean !== samples ? "Filtered background" : null,
        active ? "Stabilized" : null,
        turn.paused ? "Skipped pauses" : null,
        turn.improved ? "Sharper frames" : null,
      ]
        .filter(Boolean)
        .join(" · ");
      // Keep guide backups compact. Only the selected views are decoded
      // again at higher resolution and only for this editing session.
      const fine = [];
      const size = Math.max(video.videoWidth, video.videoHeight);
      if (size > 256) {
        const scale = Math.min(768 / size, 1);
        try {
          for (let i = 0; i < ids.length; i += ids.length === 24 ? 3 : 1) {
            await seek(video, times[ids[i]], signal);
            if (!valid()) return;
            const [dx, dy] = offsets[i] || [0, 0];
            const { data, w, h } = sample(
              video,
              Math.round(scale * video.videoWidth),
              Math.round(scale * video.videoHeight),
              null,
              true,
            );
            fine[i] = { data, w, h, dx, dy };
            text("spinStatus", "Reading surface detail…");
          }
          await seek(video, a + 0.006, signal);
        } catch {
          if (!valid()) return;
          fine.length = 0;
        }
      }
      await decode(urls, fine);
    } catch (e) {
      fail(e);
    }
  }
  async function openClip(file, recordedDuration = 0) {
    picks = retry = null;
    videoMode = true;
    turnNote = "";
    $("spinAdjust").open = false;
    currentUpload = file;
    $("matchedGuide").hidden = true;
    isDemo = !file;
    releaseVideo();
    images = [];
    frames = [];
    result = mesh = null;
    $("spinSource").width = 1;
    text("spinCount", "");
    text("spinScore", "");
    $("spinTrim").hidden = true;
    $("spinRound").value = "auto";
    $("spinThreshold").value = 36;
    $("spinDirection").value = $("spinAngle").value = "auto";
    const caption = file?.name || "Practice camera · rendered video";
    text("spinName", caption);
    state(true, "Opening the video…");
    try {
      const blob =
        file ||
        (await fetch(globalThis.spinClip || "assets/spin.mp4", { signal }).then(
          (r) => r.blob(),
        ));
      if (!valid()) return;
      const src = (videoURL = URL.createObjectURL(blob));
      await event(video, "loadeddata", () => (video.src = src), signal);
      if (!valid()) return;
      // Some MediaRecorder WebM files omit duration metadata. Ask the
      // decoder to locate the end, then seek back before sampling.
      if (!Number.isFinite(video.duration)) {
        await event(video, "seeked", () => (video.currentTime = 1e8), signal);
        await seek(video, 0, signal);
        if (!valid()) return;
      }
      const length = Number.isFinite(video.duration)
        ? video.duration
        : recordedDuration;
      if (!length || length < 1)
        throw Error(
          "Choose a saved video with at least one second of footage.",
        );
      $("spinTrim").hidden = false;
      $("spinStart").value = 0;
      $("spinEnd").value = length.toFixed(3);
      await readTurn();
    } catch (e) {
      if (!valid()) return;
      if (isDemo) await examplePhotos();
      else
        fail(
          Error(
            e.message.includes("decode")
              ? "This browser couldn't play that video. Choose Photos or try an H.264 MP4."
              : e.message,
          ),
        );
    }
  }
  slider.oninput = () => source(true);
  for (const id of ["spinThreshold", "spinDirection", "spinAngle", "spinRound"])
    $(id).oninput = () => {
      source();
      if (mesh) {
        $("spinBlueprint").disabled =
          $("spinDownload").disabled =
          $("spinLink").disabled =
            true;
        text("spinStatus", "Rebuild to apply the new settings.");
      }
    };
  action("spinCut", readTurn);
  action("spinRebuild", () => (videoMode ? readTurn() : build()));
  action("spinLess", () => display.zoom(0.84));
  action("spinMore", () => display.zoom(1.19));
  action("spinReset", display.reset);
  function expand(enabled) {
    $("studio").classList.toggle("enlarged", enabled);
    press($("enlargeScan"), enabled);
    $("enlargeScan").setAttribute(
      "aria-label",
      enabled ? "Exit expanded view" : "Expand model",
    );
    if (enabled) $("modal").scrollTop = 0;
  }
  action("enlargeScan", () =>
    expand(!$("studio").classList.contains("enlarged")),
  );
  $("modal").addEventListener(
    "cancel",
    (e) => {
      if ($("studio")?.classList.contains("enlarged")) {
        e.preventDefault();
        e.stopImmediatePropagation();
        expand(false);
      }
    },
    { signal, capture: true },
  );
  const modes = ["painted", "plain", "draftScan"];
  for (const id of modes)
    action(id, () => {
      display.mode(id);
      for (const other of modes) press($(other), id === other);
    });
  $("splitScan").oninput = () => {
    const value = +$("splitScan").value;
    $("studio").style.setProperty("--split", value + "%");
    display.split(value / 100);
  };
  action("spinBlueprint", () => {
    display.play(false);
    blueprint(isDemo || result.round ? "camera" : "device", mesh);
  });
  action("spinDownload", () =>
    download(
      spinGLB(mesh, {
        views: result.used,
        roundProfile: result.round,
        elevation: result.angle,
        outlineOverlap: result.overlap,
        reverse: result.reverse,
        center: result.center,
      }),
      "Object-scan.glb",
    ),
  );
  action("spinAdd", openPanel);
  $("spinFile").onchange = (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (file) {
      isDemo = false;
      if (!$("orbitPanel").hidden) leavePanel();
      if (!$("anglePanel").hidden) $("angleCancel").click();
      openClip(file);
    }
  };
  action("spinExample", () => openClip());
  action("spinLink", () => {
    const record = { frames, ...options() };
    if (guide) attach(record);
    else start(record);
  });
  if (guide?.objectScan) {
    const saved = guide.objectScan;
    $("spinTrim").hidden = true;
    text("spinName", guide.title + " · saved scan");
    $("spinThreshold").value = saved.threshold;
    $("spinDirection").value = saved.direction;
    $("spinAngle").value = saved.elevation;
    $("spinRound").value = saved.roundFit === false ? "off" : "auto";
    state(true, "Reading saved views…");
    decode(saved.frames).catch(fail);
  } else if (showPhotos instanceof File) {
    openClip(showPhotos);
  } else if (showPhotos === "video") {
    state(false, "Choose a video.");
    openPanel();
  } else if (showPhotos) {
    isDemo = true;
    state(false, "Add four photos to begin.");
    edit();
  } else openClip();
}
