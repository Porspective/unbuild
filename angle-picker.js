import { $, action, icon, text, load, snap, press } from "./common.js";

const angles = [
  "Front",
  "Front right",
  "Right",
  "Back right",
  "Back",
  "Back left",
  "Left",
  "Front left",
];
export const pickerHTML = `
<section id="anglePanel" hidden>
  <div class="angleIntro"><div><b>Start with four sides</b><p class="spinNote">Keep the camera at one height and distance. Use a plain background and leave a little room around the object.</p></div>
  <div class="seg"><button id="fourSides">4 photos</button><button id="eightSides">8 photos</button></div></div>
  <div id="angleSlots"></div>
  <div id="angleMove" class="tools">
   <button class="outline" id="angleReplace">Replace</button><button id="angleEarlier" aria-label="Move to previous angle">← Earlier</button><button id="angleLater" aria-label="Move to next angle">Later →</button><button id="angleClear">Remove</button>
  </div>
  <div id="angleFilm" hidden><div id="anglePlayer"></div><div class="tools"><button class="outline" id="takeStill">Use paused frame</button><small id="stillFor"></small></div></div>
  <div class="spinNote" role="status" id="angleHelp"></div>
  <div class="angleBottom"><div class="tools"><button id="angleFiles" class="outline">${icon("plus")} Add photos</button><button id="angleExample">Try example</button><button id="angleVideo">Video</button><button id="angleSheet">Blueprint demo</button></div>
  <div class="tools"><button id="angleCancel">Cancel</button><button class="primary" id="angleBuild">Build 3D model ${icon("next")}</button></div></div>
  <input id="angleInput" type="file" accept="image/*" multiple hidden>
  <input id="angleSingle" type="file" accept="image/*" hidden>
</section>`;

// Keep the original four sides in the even slots when adding diagonal views.
export function picker({ valid, video, showEditor, submit }) {
  const panel = $("anglePanel"),
    all = $("angleInput"),
    single = $("angleSingle");
  let slots = Array(8).fill(null),
    selected = 0,
    eight = false,
    example = false;
  const active = () =>
    angles.map((_, i) => i).filter((i) => eight || i % 2 === 0);
  const empty = () => active().filter((i) => !slots[i]);
  const help = (msg) => text("angleHelp", msg);
  const advance = () => {
    selected = empty().find((i) => i > selected) ?? empty()[0] ?? selected;
  };
  function render(message) {
    const ids = active();
    press($("fourSides"), !eight);
    press($("eightSides"), eight);
    $("angleSlots").replaceChildren(
      ...ids.map((i) => {
        const btn = document.createElement("button");
        btn.setAttribute("aria-pressed", String(i === selected));
        btn.setAttribute(
          "aria-label",
          angles[i] + (slots[i] ? " photo" : " · add photo"),
        );
        const caption = document.createElement("span");
        caption.textContent = angles[i];
        const img = document.createElement(slots[i] ? "img" : "strong");
        if (slots[i]) {
          img.src = slots[i];
          img.alt = "";
        } else {
          const guide = document.createElement("img");
          guide.src =
            globalThis.angleImages?.[i] || "assets/angles/" + (i + 1) + ".jpg";
          guide.alt = "";
          img.append(guide);
          const plus = document.createElement("i");
          plus.textContent = "+";
          img.append(plus);
        }
        btn.append(img, caption);
        btn.onclick = () => {
          selected = i;
          render();
          if (!slots[i] && $("angleFilm").hidden) single.click();
        };
        return btn;
      }),
    );
    $("angleMove").hidden = !slots[selected] && $("angleFilm").hidden;
    text("angleReplace", slots[selected] ? "Replace" : "Add this photo");
    for (const id of ["angleEarlier", "angleLater", "angleClear"])
      $(id).hidden = !slots[selected];
    text("stillFor", "For " + angles[selected].toLowerCase());
    $("angleBuild").disabled = !!empty().length;
    help(
      message ||
        (empty().length
          ? "Choose a side or add several photos together. " +
            empty().length +
            " left."
          : "Check the order. Select a photo to move or replace it."),
    );
  }
  function resetDemo() {
    if (example) {
      slots.fill(null);
      example = false;
    }
  }
  async function read(files, one) {
    if (!files.length) return;
    if (files.length > (one ? 1 : 8)) return help("Choose up to eight photos.");
    panel.inert = true;
    try {
      const batch = [];
      for (const file of files) {
        const url = URL.createObjectURL(file);
        try {
          const im = await load(url);
          if (!valid()) return;
          if (Math.min(im.naturalWidth, im.naturalHeight) < 32)
            throw Error("This photo is too small. Choose a larger photo.");
          batch.push(snap(im, 768));
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      if (one) {
        slots[selected] = batch[0];
        example = false;
      } else {
        resetDemo();
        if (
          batch.length > empty().length &&
          !eight &&
          batch.length + 4 - empty().length <= 8
        )
          eight = true;
        if (batch.length > empty().length)
          return render(
            "Remove an old photo first or select a side and choose Replace.",
          );
        for (const frame of batch) slots[empty()[0]] = frame;
      }
      advance();
      render();
    } catch (e) {
      if (valid()) render(e.message);
    } finally {
      panel.inert = false;
    }
  }
  for (const el of [single, all])
    el.onchange = () => {
      const files = Array.from(el.files);
      el.value = "";
      read(files, el === single);
    };
  action("fourSides", () => {
    eight = false;
    selected -= selected % 2;
    render();
  });
  action("eightSides", () => {
    eight = true;
    advance();
    render("Add the four diagonal shots between the main sides.");
  });
  action("angleVideo", () => $("spinFile").click());
  action("angleFiles", () => all.click());
  action("angleReplace", () => single.click());
  action("angleClear", () => {
    slots[selected] = null;
    example = false;
    render();
  });
  for (const [id, dir] of [
    ["angleEarlier", -1],
    ["angleLater", 1],
  ])
    action(id, () => {
      const target = (selected + (eight ? 1 : 2) * dir + 8) % 8;
      [slots[target], slots[selected]] = [slots[selected], slots[target]];
      selected = target;
      render();
    });
  function leave() {
    video.pause();
    $("spinTrim").prepend(video);
    panel.hidden = true;
    showEditor(false);
  }
  action("angleCancel", leave);
  action("takeStill", () => {
    video.pause();
    if (video.seeking || video.readyState < 2)
      return help("Wait for the picture to load, then try again.");
    try {
      resetDemo();
      slots[selected] = snap(video, 768);
      advance();
      render();
    } catch (e) {
      help(e.message);
    }
  });
  action("angleExample", async () => {
    panel.inert = true;
    try {
      const list = await Promise.all(
        angles.map(async (_, i) => {
          const im = await load(
            globalThis.angleImages?.[i] || "assets/angles/" + (i + 1) + ".jpg",
          );
          return snap(im, 240);
        }),
      );
      if (!valid()) return;
      slots = list;
      selected = 0;
      example = true;
      render(
        "Practice camera · original render. Choose Build 3D model to see it turn.",
      );
    } catch (e) {
      if (valid()) help(e.message);
    } finally {
      panel.inert = false;
    }
  });
  action("angleBuild", () => {
    if (empty().length) return;
    const list = active().map((i) => slots[i]);
    leave();
    submit(list, example);
  });
  return (list = [], useExample = false, fromFilm = false) => {
    if (list.length) {
      slots.fill(null);
      eight = list.length === 8;
      list.forEach((x, i) => (slots[eight ? i : 2 * i] = x));
      example = useExample;
    } else {
      slots.fill(null);
      eight = false;
      example = false;
    }
    selected = empty()[0] ?? 0;
    showEditor(true);
    panel.hidden = false;
    $("angleFilm").hidden = !fromFilm;
    if (fromFilm) {
      video.pause();
      $("anglePlayer").append(video);
    }
    render(
      fromFilm
        ? list.length
          ? "I picked " +
            list.length +
            " views. Check the order, then fill any gaps or replace a photo."
          : "Choose a view from the video or add a photo."
        : null,
    );
  };
}
