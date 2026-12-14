import { load } from "./common.js";
import { sample, changes } from "./vision.js";
export const credit =
  "LaptopMedia · HP Pavilion Gaming 15 2019 · https://www.youtube.com/watch?v=JLcZh7dCcSM · CC BY 3.0 https://creativecommons.org/licenses/by/3.0/ · Selected, trimmed, rectified and modeled.";
export const clip = (i) =>
  globalThis.hpVideos?.[i] || "assets/pavilion/hp" + i + ".mp4";
export function isExample(p) {
  return p.id === "pavilion";
}
export async function pavilion() {
  const shots = Array.from(
    { length: 7 },
    (_, i) => globalThis.hpPhotos?.[i] || "assets/pavilion/pav" + i + ".jpg",
  );
  const refs = await Promise.all(
    shots.map(async (s) => sample(await load(s), 320)),
  );
  // Reviewed metadata for this particular example. User uploads do not use these values.
  const labels = [
    [
      "Bottom cover",
      "The long vent sits along the hinge edge. The cover hides the other three parts.",
    ],
    [
      "Battery",
      "The wide black pack occupies the lower right. Its label faces the camera.",
    ],
    [
      "Memory module",
      "The green memory board sits just above the battery. Compare its orientation with the original frame.",
    ],
    [
      "SSD shield",
      "The long white strip covers the SSD in the narrow bay on the right.",
    ],
    [
      "M.2 SSD",
      "The green drive sits in the narrow right bay. Use the label and connector end as landmarks.",
    ],
    [
      "Hard drive",
      "The drive is in the lower left bay. The blue circuit board faces the camera.",
    ],
  ];
  const steps = labels.map(([name, note], i) => {
    const d = changes(refs[i], refs[i + 1]);
    const bounds = [
      undefined,
      [0.337, 0.56, 0.886, 0.93],
      [0.51, 0.435, 0.712, 0.555],
      [0.89, 0.552, 0.972, 0.85],
      [0.892, 0.552, 0.971, 0.842],
      [0.04, 0.567, 0.316, 0.887],
    ][i];
    return {
      name,
      note,
      bounds,
      depth: [0.012, 0.025, 0.008, 0.007, 0.012, 0.034][i],
      slot: ["A1", "A2", "A3", "B1", "B2", "B3"][i],
      qty: 1,
      reviewed: true,
      done: false,
      pins: d.pins.length ? [d.pins[0]] : [[0.5, 0.4]],
    };
  });
  return {
    id: "pavilion",
    title: "HP Pavilion Gaming 15",
    phase: "build",
    step: 5,
    steps,
    shots,
    times: [7, 18, 93, 106, 117, 122.5, 158],
    credit,
  };
}
