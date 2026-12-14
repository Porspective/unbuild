import { credit } from "./pavilion.js";
import {
  sample,
  settled,
  majorFrames,
  changes,
  motion,
  clamp,
} from "./vision.js";
import {
  $,
  icon,
  show,
  warn,
  action,
  close,
  load,
  snap,
  stamp,
  camera,
  stop,
  tick,
  text,
  press,
} from "./common.js";
import { uid, parse } from "./storage.js";
const LIMIT = 80;
function event(el, type, trigger, signal) {
  return new Promise((resolve, reject) => {
    const finish = (e) => {
      clearTimeout(timer);
      el.removeEventListener(type, ok);
      el.removeEventListener("error", bad);
      signal.removeEventListener("abort", bad);
      e ? reject(e) : resolve();
    };
    const ok = () => finish(),
      bad = () =>
        finish(
          Error(
            "Could not decode this clip. Try a shorter H.264 MP4 or a sequence of photos.",
          ),
        );
    const timer = setTimeout(bad, 16000);
    el.addEventListener(type, ok);
    el.addEventListener("error", bad);
    signal.addEventListener("abort", bad);
    trigger();
  });
}
async function seek(v, t, signal) {
  signal.throwIfAborted();
  t = clamp(t, 0, v.duration - 0.01);
  if (Math.abs(v.currentTime - t) < 0.002 && !v.seeking && v.readyState >= 2)
    return;
  await event(v, "seeked", () => (v.currentTime = t), signal);
  signal.throwIfAborted();
}
const choice = (id, i, a, b) =>
  '<button id="' +
  id +
  '" class="choice">' +
  icon(i) +
  "<span><b>" +
  a +
  "</b><small>" +
  b +
  "</small></span></button>";
export function capture(open) {
  let localMovie,
    fromHP = false;
  let isCurrent,
    results,
    source,
    kind,
    stream,
    controller,
    url,
    detectTimer,
    auto = false,
    busy = false,
    active = 0;
  const cleanup = () => {
    clearTimeout(detectTimer);
    stop(stream);
    stream = null;
    controller?.abort();
    if (source) {
      source.pause();
      source.srcObject = null;
      source.removeAttribute("src");
      source.load();
    }
    if (url) URL.revokeObjectURL(url);
    url = source = localMovie = null;
    fromHP = false;
    results = [];
    busy = false;
    auto = false;
  };
  const setBusy = (on, note = "") => {
    busy = on;
    $("controls").inert = $("review").inert = on;
    if (source) source.inert = on;
    $("progressBox").hidden = !on;
    $("loadProgress").value = 0;
    text("process", note);
  };
  function welcome() {
    isCurrent = show(
      "New teardown",
      "<p>Start with the assembled item. Keep the camera steady and move your hands away for two seconds after each removal.</p>" +
        choice(
          "useVideo",
          "video",
          "Analyze a video",
          "Find still moments and highlight likely changes.",
        ) +
        choice(
          "useCamera",
          "camera",
          "Open the camera",
          "Capture each step or let the camera watch for changes.",
        ) +
        choice(
          "useImages",
          "image",
          "Use photos",
          "Choose at least two photos in removal order.",
        ) +
        '<button class="choice" id="realExample"><img src="' +
        (globalThis.hpPhotos?.[1] || "assets/pavilion/pav1.jpg") +
        '" width="60" height="40" style="border-radius:5px" alt=""><span><b>Scan a real laptop</b><small>2 min 34 s · LaptopMedia · 8.2 MB. Run a fresh scan without the reviewed labels.</small></span></button>' +
        '<button class="choice" id="useExample"><img src="' +
        (globalThis.demoImages?.[0] || "assets/k0.jpg") +
        '" width="60" height="40" style="border-radius:5px" alt=""><span><b>Try the sample video</b><small>Scan a 12-second render of the K–12 teardown.</small></span></button>' +
        '<p class="minihelp">Files stay in this browser. Review each suggestion before using the guide. Only work on items you can safely take apart.</p><input id="chooseFile" hidden type="file">',
      false,
      cleanup,
    );
    const valid = isCurrent;
    action("realExample", async () => {
      const el = $("realExample");
      el.disabled = true;
      el.querySelector("small").textContent = "Opening the laptop footage…";
      try {
        const res = await fetch(
          globalThis.hpClip || "assets/pavilion/scan.mp4",
        );
        if (!res.ok) throw Error();
        const clip = await res.blob();
        if (valid()) setup("video", [clip], "hp");
      } catch {
        if (valid()) {
          warn("Could not open the sample. Choose another file.");
          el.disabled = false;
        }
      }
    });
    action("useExample", async () => {
      $("useExample").disabled = true;
      try {
        const res = await fetch(globalThis.demoClip || "assets/practice.mp4");
        if (!res.ok) throw Error();
        const clip = await res.blob();
        if (valid()) setup("video", [clip], true);
      } catch {
        if (valid()) {
          warn("Sample unavailable. Try a local clip.");
          $("useExample").disabled = false;
        }
      }
    });
    const file = $("chooseFile");
    action("useVideo", () => {
      file.accept = "video/*";
      file.multiple = false;
      file.click();
    });
    action("useImages", () => {
      file.accept = "image/*";
      file.multiple = true;
      file.click();
    });
    file.onchange = () => {
      const f = [...file.files];
      file.value = "";
      if (f.length) files(f);
    };
    action("useCamera", () => setup("camera"));
  }
  async function files(f) {
    if (f.length > LIMIT) return warn("Choose up to 80 photos per project.");
    if (f[0].name.toLowerCase().endsWith(".unbuild")) return restore(f[0]);
    if (
      f[0].type.startsWith("video/") ||
      /\.(mov|mp4|m4v|webm)$/i.test(f[0].name)
    )
      return setup("video", f);
    if (f.length < 2)
      return warn("Choose the photo before removal and at least one after.");
    return setup("photos", f);
  }
  async function restore(file) {
    if (!file) return;
    const valid = show(
      "Opening guide",
      "<p>Checking the file and its photos…</p>",
    );
    try {
      if (file.size > 125e6) throw Error("That file is larger than 125 MB.");
      const p = parse(await file.text());
      for (const src of p.shots) {
        if (!valid()) return;
        const im = await load(src);
        if (
          im.width > 2000 ||
          im.height > 2000 ||
          Math.max(im.width / im.height, im.height / im.width) > 4
        )
          throw Error("Unexpected picture size.");
      }
      if (valid()) {
        close();
        open(p);
      }
    } catch (e) {
      if (valid()) {
        welcome();
        warn("Could not read that guide. Choose an original .unbuild file.");
      }
    }
  }
  function gallery(index = active, scroll = false) {
    active = clamp(index, 0, Math.max(0, results.length - 1));
    $("tiles").innerHTML = results
      .map(
        ({ src, t }, i) =>
          '<button class="tile" aria-pressed="' +
          (active === i) +
          '" aria-label="Frame ' +
          (i + 1) +
          '"><img src="' +
          src +
          '" alt=""><span>' +
          (t != null ? stamp(t) : "Photo " + (i + 1)) +
          "</span></button>",
      )
      .join("");
    Array.from($("tiles").children).forEach(
      (el, i) =>
        (el.onclick = () => {
          if (kind === "video") {
            source.pause();
            source.currentTime = results[i].t;
          }
          gallery(i, true);
        }),
    );
    if (scroll)
      $("tiles").children[active]?.scrollIntoView({
        block: "nearest",
        inline: "nearest",
      });
    $("tileActions").hidden = !results.length;
    $("make").disabled = results.length < 2;
    text(
      "total",
      results.length +
        (results.length === 1 ? " frame" : " frames") +
        " · " +
        Math.max(0, results.length - 1) +
        (results.length === 2 ? " change" : " changes"),
    );
    if (kind === "photos" && results.length)
      $("still").src = results[active].src;
    if (kind === "photos") {
      $("left").disabled = !active;
      $("right").disabled = active >= results.length - 1;
    }
  }
  function add(t = null) {
    if (results.length >= LIMIT)
      throw Error("80 frames saved. Finish this project before adding more.");
    if (t !== null && results.some((a) => Math.abs(a.t - t) < 0.06))
      throw Error("That frame is already included.");
    const item = { src: snap(source), t };
    results.push(item);
    if (t !== null) results.sort((a, b) => a.t - b.t);
    return results.indexOf(item);
  }
  async function scan(valid) {
    if (busy || !source || !Number.isFinite(source.duration)) return;
    const sign = controller.signal;
    const from = +$("from").value,
      to = +$("to").value;
    if (!(from >= 0 && to - from > 0.25 && to <= source.duration + 0.1))
      return warn(
        "Set a start and end inside the clip, at least a quarter second apart.",
      );
    source.pause();
    setBusy(true, "Looking for stable views…");
    text("err", "");
    const old = results;
    try {
      const samples = [],
        times = [];
      const count = Math.min(320, Math.max(10, Math.ceil((to - from) * 3)));
      const h = Math.round((144 * source.videoHeight) / source.videoWidth);
      if (h > 600 || h < 24)
        throw Error("Use a standard portrait or landscape video.");
      for (let i = 0; i <= count; i++) {
        const t = Math.min(
          source.duration - 0.04,
          from + ((to - from) * i) / count,
        );
        await seek(source, t, sign);
        if (!valid()) return;
        samples.push(sample(source, 144, h));
        times.push(t);
        $("loadProgress").value = (0.78 * i) / count;
      }
      const raw = settled(samples);
      const group = $("major").checked;
      const good = group ? majorFrames(samples, raw) : raw;
      if (good.length > LIMIT)
        throw Error(
          "Lots of activity. Scan a shorter section or add frames manually.",
        );
      text("process", "Collecting the selected frames…");
      results = [];
      for (const [j, i] of good.entries()) {
        await seek(source, times[i], sign);
        if (!valid()) return;
        add(times[i]);
        $("loadProgress").value = 0.78 + (0.22 * (j + 1)) / good.length;
      }
      if (results.length < 2) {
        results = old;
        warn(
          "No clear sequence found. Pause the clip and use Add frame before and after a removal.",
        );
      } else {
        text(
          "feedback",
          group
            ? "Check for cuts and hands. To see smaller changes, turn off grouping and rescan. The video stays available under 3D → Film until you change projects or reload."
            : "Remove hands or duplicates. Pause to add a frame. Use 3D → Film to review the video until you change projects or reload.",
        );
      }
      gallery(0);
      await seek(source, results[0]?.t ?? from, sign);
    } catch (e) {
      if (valid()) {
        results = old;
        gallery();
        warn(e.message);
      }
    } finally {
      if (valid()) setBusy(false);
    }
  }
  function watching(valid) {
    let last,
      anchor,
      calm = 0;
    function observe() {
      if (!valid() || !stream) return;
      if (
        auto &&
        !busy &&
        source.readyState >= 2 &&
        stream.active &&
        !document.hidden
      ) {
        const current = sample(source, 144);
        if (last && motion(last, current) < 0.009) calm++;
        else calm = 0;
        if (calm >= 5 && (!anchor || motion(anchor, current) > 0.0008)) {
          try {
            gallery(add(), true);
            anchor = current;
            calm = 0;
            text("feedback", "Captured a still. Continue when ready.");
          } catch (e) {
            toggle(false);
            warn(e.message);
          }
        }
        last = current;
      }
      detectTimer = setTimeout(observe, 250);
    }
    function toggle(on) {
      auto = on;
      press($("auto"), on);
      text("auto", on ? "Auto capture on" : "Auto capture off");
      calm = 0;
    }
    action("auto", () => toggle(!auto));
    action("grab", () => {
      try {
        gallery(add(), true);
        anchor = sample(source, 144);
        text("err", "");
      } catch (e) {
        warn(e.message);
      }
    });
    observe();
  }
  async function setup(type, files = [], example = false) {
    kind = type;
    active = 0;
    const vid = type === "video",
      cam = type === "camera";
    const valid = (isCurrent = show(
      vid ? "Review video" : cam ? "Capture steps" : "Arrange photos",
      '<div class="frameBox">' +
        (vid || cam
          ? '<video playsinline muted id="src" ' +
            (vid ? "controls" : "autoplay") +
            "></video>"
          : '<img style="display:block;max-width:100%;max-height:38dvh" alt="Selected frame" id="still">') +
        "</div>" +
        '<div id="progressBox" hidden><p id="process"></p><progress id="loadProgress" value="0" max="1"></progress></div>' +
        '<div id="controls" class="tools">' +
        (vid
          ? '<button class="outline" id="grab">+ Add frame</button><button class="outline" id="backTick" aria-label="Back one tenth of a second">−0.1s</button><button class="outline" id="nextTick" aria-label="Forward one tenth of a second">+0.1s</button><label>Start (s)<input id="from" type="number" min="0" value="0" step="0.1" style="width:90px"></label><label>End (s)<input id="to" type="number" min="0" step="0.1" style="width:90px"></label><button class="outline" id="rescan">Rescan range</button><label><input type="checkbox" id="major"> Group major changes</label>'
          : cam
            ? '<button class="primary" id="grab">Capture frame</button><button class="outline" id="auto" aria-pressed="false">Auto capture off</button>'
            : "") +
        "</div>" +
        '<p id="feedback" class="minihelp">' +
        (cam
          ? "Capture the assembled item first, then a clear view after each change. Auto capture waits for a still view."
          : vid
            ? "Scan replaces the selected frames. You can also pause to add your own."
            : "Start with the assembled item. Select a frame to move or remove it.") +
        "</p>" +
        '<div id="review"><div class="row"><b id="total"></b><div class="tools" id="tileActions">' +
        (!vid && !cam
          ? '<button id="left" aria-label="Move earlier">←</button><button id="right" aria-label="Move later">→</button>'
          : "") +
        '<button id="drop" class="danger">Remove frame</button></div></div><div class="tiles" id="tiles"></div>' +
        '<label>Project name<input maxlength="78" id="projectName" placeholder="e.g. Desk fan" value="My teardown"></label></div><div class="row"><button id="again">Start over</button><button id="make" class="primary" disabled>Find changes ' +
        icon("next") +
        "</button></div>",
      true,
      cleanup,
    ));
    controller = new AbortController();
    const sign = controller.signal;
    source = $("src");
    results = [];
    gallery();
    fromHP = example === "hp";
    if (example)
      $("projectName").value = fromHP
        ? "HP Pavilion · Fresh scan"
        : "K–12 · Video scan";
    action("again", welcome);
    action("drop", () => {
      results.splice(active, 1);
      gallery();
    });
    action("make", () => commit(valid));
    try {
      if (vid) {
        localMovie = files[0];
        url = URL.createObjectURL(localMovie);
        setBusy(true, "Opening local video…");
        await event(source, "loadeddata", () => (source.src = url), sign);
        if (!valid()) return;
        if (!Number.isFinite(source.duration) || source.duration < 0.35)
          throw Error(
            "Please use a saved video with a known duration of at least half a second.",
          );
        $("to").value = Math.min(240, Math.floor(source.duration * 100) / 100);
        $("major").checked = source.duration > 90;
        action("rescan", () => scan(valid));
        for (const [id, n] of [
          ["backTick", -0.1],
          ["nextTick", 0.1],
        ])
          action(id, () => {
            source.pause();
            source.currentTime = clamp(
              source.currentTime + n,
              0,
              source.duration - 0.01,
            );
          });
        action("grab", async () => {
          source.pause();
          try {
            if (source.seeking)
              return warn("Let the video finish seeking first.");
            gallery(add(source.currentTime), true);
            text("err", "");
          } catch (e) {
            warn(e.message);
          }
        });
        setBusy(false);
        await scan(valid);
        if (valid() && source.duration > 240 && +$("from").value === 0)
          text(
            "feedback",
            "Scanned the first 240 seconds. Change the range and rescan to replace the selection, or add frames from anywhere in the video.",
          );
      } else if (cam) {
        setBusy(true, "Requesting the camera…");
        const input = await camera();
        if (!valid()) return stop(input);
        stream = input;
        source.srcObject = input;
        input.getVideoTracks()[0].onended = () => {
          if (valid()) {
            text(
              "feedback",
              "Camera disconnected. Finish with your existing frames or start over.",
            );
            $("grab").disabled = $("auto").disabled = true;
          }
        };
        await source.play();
        if (!valid()) return;
        setBusy(false);
        watching(valid);
      } else {
        setBusy(true, "Opening photos…");
        for (let i = 0; i < files.length; i++) {
          const blob = URL.createObjectURL(files[i]);
          try {
            const im = await load(blob);
            if (!valid()) return;
            results.push({ src: snap(im) });
          } finally {
            URL.revokeObjectURL(blob);
          }
          $("loadProgress").value = (i + 1) / files.length;
        }
        const move = (d) => {
          const [q] = results.splice(active, 1);
          results.splice(active + d, 0, q);
          gallery(active + d, true);
        };
        action("left", () => move(-1));
        action("right", () => move(1));
        setBusy(false);
        gallery(0);
      }
    } catch (e) {
      if (valid()) {
        welcome();
        warn(e.message);
      }
    }
  }
  async function commit(valid) {
    if (busy || results.length < 2) return;
    const p = {
      id: uid(),
      title: $("projectName").value.trim() || "My teardown",
      phase: "log",
      step: 0,
      steps: [],
      shots: results.map((r) => r.src),
      credit: fromHP ? credit : undefined,
      times: kind === "video" ? results.map((r) => r.t) : undefined,
    };
    auto = false;
    source?.pause();
    setBusy(true, "Matching surfaces and looking for changed parts…");
    $("make").disabled = true;
    try {
      let a = await load(p.shots[0]);
      for (let i = 1; i < p.shots.length; i++) {
        if (!valid()) return;
        const b = await load(p.shots[i]);
        if (!valid()) return;
        const w = a.width >= a.height ? 320 : 208,
          A = sample(a, w),
          B = sample(b, w, A.h);
        const d =
          Math.abs(Math.log(a.width / a.height / (b.width / b.height))) > 0.07
            ? { kind: "View change", pins: [], locked: false }
            : changes(A, B);
        const slot =
          String.fromCharCode(65 + Math.floor(((i - 1) % 18) / 3)) +
          (((i - 1) % 3) + 1) +
          (i > 18 ? " / " + Math.ceil(i / 18) : "");
        p.steps.push({
          name: d.kind + " " + String(i).padStart(2, "0"),
          qty: ["Repeated parts", "Possible fasteners", "Small part"].includes(
            d.kind,
          )
            ? d.pins.length || 1
            : 1,
          slot,
          note:
            !d.locked || d.kind === "View change"
              ? "The view changed. Check alignment and mark where each part came from."
              : d.pins.length
                ? d.pins.length > 1 &&
                  ["Part group", "Cover or assembly"].includes(d.kind)
                  ? "Several areas changed. They may belong to one part. Check the count and name the part."
                  : "Check each suggested location, then name the part and verify the count."
                : "No clear change. Add a pin to the part in the earlier photo.",
          reviewed: false,
          done: false,
          pins: d.pins,
        });
        a = b;
        $("loadProgress").value = i / (p.shots.length - 1);
        await tick();
      }
      if (valid()) {
        const movie = kind === "video" ? localMovie : null;
        close();
        open(p, movie);
      }
    } catch (e) {
      if (valid()) {
        setBusy(false);
        warn(e.message);
        gallery();
      }
    }
  }
  return { welcome, files, restore };
}
