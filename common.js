export const $ = (id) => document.getElementById(id);
export const icons = {
  folder: "M3 6V4h7l2 3h9v13H3zM3 10h18",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3l-1 1v1m0 3h.01",
  plus: "M5 12h14M12 5v14",
  pencil: "M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4",
  layers: "M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5",
  back: "M9 4 3 10l6 6m-6-6h12a6 6 0 0 1 0 12h-3",
  export: "M12 15V2m-5 5 5-5 5 5M4 12v9h16v-9",
  camera: "M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  locate:
    "M3 8V3h5m8 0h5v5m0 8v5h-5M8 21H3v-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  expand: "M9 3H3v6m12-6h6v6m0 6v6h-6M3 15v6h6",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6m-3-3v6",
  prev: "M15 6l-6 6 6 6",
  next: "M9 6l6 6-6 6",
  grid: "M3 3h18v18H3zM12 3v18M3 12h18",
  x: "M6 6l12 12M6 18 18 6",
  check: "M4 13l5 5L20 6",
  screen: "M3 4h18v13H3zM8 21h8m-4-4v4",
  video: "M2 5h14v14H2zM16 10l6-4v12l-6-4",
  image: "M3 3h18v18H3zM3 17l5-5 5 5 4-4 4 4M15 8h.1",
  save: "M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5",
  trash: "M3 6h18M9 6V3h6v3M6 7l1 14h10l1-14M10 10v7m4-7v7",
};
export const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85"><path d="' +
  icons[k] +
  '"/></svg>';
export const escape = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const press = (el, on) => el.setAttribute("aria-pressed", String(on));
export const text = (id, s) => ($(id).textContent = s);
export const action = (id, fn) => ($(id).onclick = fn);
export const tick = () => new Promise((r) => setTimeout(r, 12));
let cancel,
  serial = 0;
export function show(title, html, wide = false, cleanup) {
  cancel?.();
  cancel = cleanup;
  const key = ++serial;
  const d = $("modal");
  d.classList.toggle("wide", wide);
  text("dialogTitle", title);
  $("body").innerHTML =
    html + '<div role="alert" id="err" class="error"></div>';
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  return () => key === serial && d.open;
}
export function close() {
  ++serial;
  cancel?.();
  cancel = null;
  $("modal").close();
  $("body").replaceChildren();
}
export function warn(msg) {
  if ($("err")) text("err", msg);
  else toast(msg);
}
let timer;
export function toast(msg) {
  clearTimeout(timer);
  text("alert", msg);
  timer = setTimeout(() => text("alert", ""), 4200);
}
export function load(src) {
  return new Promise((ok, fail) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () =>
      fail(Error("That image could not be opened. Try a JPEG or PNG."));
    im.src = src;
  });
}
export function snap(src, max = 1440, crop = null) {
  const W = src.videoWidth || src.width,
    H = src.videoHeight || src.height,
    w = W * (crop?.w ?? 1),
    h = H * (crop?.h ?? 1),
    z = Math.min(1, max / Math.max(w, h));
  if (Math.max(w / h, h / w) > 4)
    throw Error("Choose a standard portrait or landscape frame.");
  if (!w || !h) throw Error("Waiting for a clear frame. Try again.");
  const c = document.createElement("canvas");
  c.width = Math.round(w * z);
  c.height = Math.round(h * z);
  c.getContext("2d").drawImage(
    src,
    W * (crop?.x || 0),
    H * (crop?.y || 0),
    w,
    h,
    0,
    0,
    c.width,
    c.height,
  );
  return c.toDataURL("image/jpeg", 0.91);
}
export async function camera() {
  if (!navigator.mediaDevices?.getUserMedia)
    throw Error(
      "Camera access needs HTTPS or localhost. You can still import files.",
    );
  try {
    const result = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1600 },
        height: { ideal: 1100 },
      },
      audio: false,
    });
    if (document.hidden) {
      stop(result);
      throw Error();
    }
    return result;
  } catch (e) {
    throw Error(
      e.name === "NotAllowedError"
        ? "Camera permission is off. Allow it in site settings or use a saved file."
        : "No available camera. Close other camera apps or use a saved file.",
    );
  }
}
export function stop(stream) {
  stream?.getTracks().forEach((t) => t.stop());
}
export function mark(g, x, y, n, r = 14, color = "#ff592b") {
  g.save();
  g.lineWidth = 2;
  g.shadowColor = "#10151299";
  g.shadowBlur = 5;
  g.fillStyle = color;
  g.strokeStyle = "#fff";
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.shadowBlur = 0;
  g.fillStyle = "#111";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "bold " + Math.round(r * 1.01) + "px Arial";
  g.fillText(n, x, y + 0.6);
  g.restore();
}
export function drawPin(g, x, y, n, w, h, r = 14, color) {
  const dx = Math.min(
      w - r - 4,
      Math.max(r + 4, x + (x > w * 0.68 ? -1 : 1) * r * 1.68),
    ),
    dy = Math.max(
      r + 4,
      Math.min(h - r - 4, y + (y < h * 0.25 ? 1 : -1) * r * 1.96),
    );
  g.save();
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(dx, dy);
  for (const [c, t] of [
    ["#111b", 4],
    ["#fff", 2],
  ]) {
    g.strokeStyle = c;
    g.lineWidth = t;
    g.stroke();
  }
  g.fillStyle = color || "#ff592b";
  g.beginPath();
  g.arc(x, y, r * 0.34, 0, 7);
  g.fill();
  g.stroke();
  g.restore();
  mark(g, dx, dy, n, r, color);
}
export const stamp = (t) =>
  Math.floor(t / 60) + ":" + (t % 60).toFixed(1).padStart(4, "0");
export function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
