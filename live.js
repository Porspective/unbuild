import { align, sample, compare, apply } from "./vision.js";
import { camera, stop, $, toast, drawPin, text } from "./common.js";
export function liveCamera() {
  let frame,
    stream,
    v,
    session = 0,
    timer;
  function end() {
    session++;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    stop(stream);
    stream = null;
    if (v) {
      v.srcObject = null;
      v = null;
    }
    $("inspect").hidden = true;
  }
  async function begin(target, empty, pins, fallback) {
    end();
    const token = session;
    const info = $("inspect");
    info.hidden = false;
    info.textContent = "Requesting camera access…";
    text("hint", "Camera starting");
    try {
      const input = await camera();
      if (token !== session) return stop(input);
      stream = input;
      input.getVideoTracks()[0].onended = () => {
        if (token === session) {
          end();
          fallback();
          toast("Camera disconnected.");
        }
      };
      v = document.createElement("video");
      v.muted = true;
      v.playsInline = true;
      v.srcObject = input;
      await v.play();
      if (token !== session) return;
      const w = target.width >= target.height ? 240 : 170;
      const goal = sample(target, w),
        before = sample(empty, w, goal.h),
        base = align(goal, before, true);
      const c = $("surface"),
        g = c.getContext("2d");
      let stamp = 0,
        check;
      const labels = {
        unlocked:
          "Match the original angle and distance. Use the faint reference to line up the workpiece.",
        unclear: "No clear match. Inspect the highlighted area by eye.",
        similar:
          "The marked areas resemble the target. Check the fit and count by hand.",
        different:
          "At least one marked area looks closer to the removed state. Check the highlighted part.",
      };
      function draw(t) {
        if (session !== token) return;
        if (!v.videoWidth || !v.videoHeight || v.readyState < 2) {
          frame = requestAnimationFrame(draw);
          return;
        }
        const W = c.width,
          H = c.height,
          s = Math.min(W / v.videoWidth, H / v.videoHeight),
          dw = s * v.videoWidth,
          dh = s * v.videoHeight,
          left = (W - dw) / 2,
          top = (H - dh) / 2;
        g.clearRect(0, 0, W, H);
        g.drawImage(v, left, top, dw, dh);
        if (!check || t - stamp > 180) {
          check = compare(goal, before, sample(v, w, goal.h), pins, base);
          stamp = t;
          info.textContent =
            check.tr.ok && !pins.length
              ? "No pins for this step. Add a pin to check a location."
              : labels[check.state];
          text(
            "hint",
            check.tr.ok
              ? "Aligned · " + check.tr.count + " points"
              : "Line up the camera",
          );
        }
        const tr = check.tr;
        g.save();
        g.translate(left, top);
        g.scale(dw / w, dh / goal.h);
        if (tr.ok) g.transform(tr.a, tr.b, -tr.b, tr.a, tr.x, tr.y);
        g.globalAlpha = +$("mix").value / 100;
        g.drawImage(target, 0, 0, w, goal.h);
        g.restore();
        if (tr.ok && $("pins").getAttribute("aria-pressed") === "true")
          pins.forEach(([x, y], i) => {
            const [a, b] = apply(tr, x * w, y * goal.h);
            if (a < 0 || b < 0 || a > w || b > goal.h) return;
            drawPin(
              g,
              left + (a * dw) / w,
              top + (b * dh) / goal.h,
              i + 1,
              W,
              H,
              Math.min(25, W * 0.033),
              check.spots[i] === "similar" ? "#8fe7be" : "#ff6437",
            );
          });
        frame = requestAnimationFrame(draw);
      }
      draw(0);
    } catch (err) {
      if (token === session) {
        end();
        fallback();
        toast(err.message);
      }
    }
  }
  return { begin, end };
}
