import { $, action, camera, icon, stop, text } from "./common.js";

export const orbitPanel = `
<section id="orbitPanel" hidden>
  <div class="orbitStage">
    <video id="orbitPreview" muted playsinline loop aria-label="Example of one rotation"></video>
    <div id="orbitFrame" hidden></div>
    <span id="orbitTag">Example scan</span>
    <button id="orbitMotion" aria-label="Pause preview">Ⅱ</button>
  </div>
  <div class="orbitCopy">
    <h3>From one video to 3D</h3>
    <p>Film one full turn against a plain background. Start at the front and keep the whole object in view.</p>
    <p>You can pause at each side. The scanner picks clear frames and builds a model you can rotate.</p>
    <div id="orbitButtons">
     <button id="orbitUpload" class="primary">${icon("video")} Choose video</button>
     <button id="orbitCamera" class="outline">${icon("camera")} Use camera</button>
     <button id="orbitExample">Try this scan</button><button id="orbitPhotos">Use photos</button>
    </div>
    <div id="orbitLive" hidden>
      <button id="orbitRecord" class="primary">Start recording</button>
      <button id="orbitCancel" class="outline">Cancel</button>
    </div>
    <p id="orbitWarning" role="alert" hidden></p>
    <small>Video stays on this device. The scan estimates the outside. Exploded views use guessed parts.</small>
    <button id="lookupFromVideo">Find an existing product guide ↗</button><button id="orbitBack" hidden>${icon("back")} Back to scan</button>
  </div>
</section>`;

export function orbitCamera({ signal, submit }) {
  const v = $("orbitPreview");
  let session = 0,
    stream,
    rec,
    timer,
    shown = false;
  const active = (id) => id === session && !signal.aborted;
  function release() {
    ++session;
    clearInterval(timer);
    if (rec?.state === "recording") rec.stop();
    rec = null;
    stop(stream);
    stream = null;
    v.pause();
    v.removeAttribute("src");
    v.srcObject = null;
    v.load();
  }
  function warn(message) {
    text("orbitWarning", message);
    $("orbitWarning").hidden = !message;
  }
  function preview(message = "") {
    release();
    shown = true;
    $("orbitButtons").hidden = false;
    $("orbitLive").hidden = $("orbitFrame").hidden = true;
    $("orbitRecord").disabled = false;
    text("orbitRecord", "Start recording");
    text("orbitTag", "Rendered camera · Example scan");
    $("orbitMotion").hidden = false;
    warn(message);
    v.setAttribute(
      "aria-label",
      "3D scan from a rendered camera video, shown in color and blueprint mode",
    );
    v.poster = globalThis.studioPoster || "assets/studio.jpg";
    v.src = globalThis.studioClip || "assets/studio.mp4";
    v.loop = true;
    motion();
    v.muted = true;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      v.play().catch(() => {});
  }
  function motion() {
    $("orbitMotion").setAttribute(
      "aria-label",
      v.paused ? "Play preview" : "Pause preview",
    );
    text("orbitMotion", v.paused ? "▶" : "Ⅱ");
  }
  v.onpause = v.onplay = motion;
  action("lookupFromVideo", () => $("identify").click());
  action("orbitMotion", () =>
    v.paused ? v.play().catch(() => {}) : v.pause(),
  );
  function hide() {
    shown = false;
    release();
  }
  action("orbitCamera", async () => {
    if (!globalThis.MediaRecorder) {
      warn("Record a video in your phone’s camera app, then choose it here.");
      return;
    }
    release();
    warn("");
    const id = session;
    $("orbitButtons").hidden = true;
    $("orbitLive").hidden = false;
    $("orbitRecord").disabled = true;
    $("orbitMotion").hidden = true;
    text("orbitTag", "Opening camera…");
    try {
      const feed = await camera();
      if (!active(id)) {
        stop(feed);
        return;
      }
      stream = feed;
      v.removeAttribute("poster");
      v.loop = false;
      v.srcObject = feed;
      v.muted = true;
      await v.play();
      if (!active(id)) return;
      v.setAttribute("aria-label", "Live view of your object");
      $("orbitFrame").hidden = false;
      $("orbitRecord").disabled = false;
      text("orbitTag", "Ready · No audio");
      feed.getVideoTracks()[0]?.addEventListener(
        "ended",
        () => {
          if (active(id) && !rec)
            preview("Camera disconnected. Try again or choose a video.");
        },
        { once: true },
      );
    } catch (e) {
      if (active(id)) preview(e.message);
    }
  });
  action("orbitCancel", () => preview());
  action("orbitRecord", () => {
    if (!stream) return;
    if (rec) {
      if (rec.state === "recording") {
        rec.stop();
        $("orbitRecord").disabled = true;
      }
      return;
    }
    const id = session,
      parts = [];
    try {
      const preferred = [
        "video/mp4;codecs=avc1.42E01E",
        "video/mp4",
        "video/webm;codecs=vp8",
        "video/webm",
      ].find((m) => MediaRecorder.isTypeSupported?.(m));
      const capture = (rec = new MediaRecorder(
        stream,
        preferred ? { mimeType: preferred } : {},
      ));
      capture.ondataavailable = (e) => {
        if (active(id) && e.data.size) parts.push(e.data);
      };
      capture.onerror = () => {
        if (active(id))
          preview("The camera could not record. Try a saved video.");
      };
      const start = performance.now();
      capture.onstop = () => {
        if (!active(id)) return;
        const duration = (performance.now() - start) / 1000;
        if (!parts.length || duration < 1)
          return preview(
            "That was too short. Try one complete turn over 8–15 seconds.",
          );
        const file = new File(
          parts,
          "Camera recording." +
            (capture.mimeType.includes("mp4") ? "mp4" : "webm"),
          { type: capture.mimeType || parts[0].type },
        );
        hide();
        submit(file, duration);
      };
      capture.start();
      text("orbitRecord", "Stop and build");
      const update = () => {
        const time = (performance.now() - start) / 1000;
        text("orbitTag", "● Recording · " + time.toFixed(1) + " s / 30 s");
        if (time >= 30 && capture.state === "recording")
          $("orbitRecord").click();
      };
      update();
      timer = setInterval(update, 120);
    } catch {
      preview("Recording failed. Try choosing a saved video.");
    }
  });
  function interrupt() {
    if (shown && (stream || !$("orbitLive").hidden))
      preview(
        "Recording stopped when you left this tab. Start again when ready.",
      );
  }
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) interrupt();
    },
    { signal },
  );
  window.addEventListener("pagehide", interrupt, { signal });
  signal.addEventListener("abort", hide, { once: true });
  return { preview, hide };
}
