import { products, everydayMatches } from "./everyday.js";
import { identifyCAD, searchCAD, byId, fw13 } from "./cad-search.js";
// Apple publishes product codes by region. See https://support.apple.com/en-us/108044
export const phones = [
  ["iPhone 17e", "125956", "A3575 A3635 A3634"],
  ["iPhone 17 Pro Max", "124278", "A3257 A3525 A3527 A3526"],
  ["iPhone 17 Pro", "124262", "A3256 A3522 A3524 A3523"],
  ["iPhone 17", "123029", "A3258 A3519 A3521 A3520"],
  ["iPhone Air", "123052", "A3260 A3516 A3518 A3517"],
  ["iPhone 16e", "121720", "A3212 A3408 A3410 A3409"],
  ["iPhone 16 Pro Max", "120819", "A3084 A3295 A3297 A3296"],
  ["iPhone 16 Pro", "120803", "A3083 A3292 A3294 A3293"],
  ["iPhone 16 Plus", "120662", "A3082 A3289 A3291 A3290"],
  ["iPhone 16", "120652", "A3081 A3286 A3288 A3287"],
  ["iPhone 15 Pro Max", "104917", "A2849 A3105 A3108 A3106"],
  ["iPhone 15 Pro", "104872", "A2848 A3101 A3104 A3102"],
  ["iPhone 15 Plus", "104858", "A2847 A3093 A3096 A3094"],
  ["iPhone 15", "104900", "A2846 A3089 A3092 A3090"],
  ["iPhone 14 Pro Max", "100357", "A2651 A2893 A2896 A2895 A2894"],
  ["iPhone 14 Pro", "100370", "A2650 A2889 A2892 A2891 A2890"],
  ["iPhone 14 Plus", "100322", "A2632 A2885 A2888 A2887 A2886"],
  ["iPhone 14", "100308", "A2649 A2881 A2884 A2883 A2882"],
  ["iPhone SE (3rd generation)", "101527", "A2595 A2782 A2784 A2785 A2783"],
  ["iPhone 13 Pro Max", "100430", "A2484 A2641 A2644 A2645 A2643"],
  ["iPhone 13 Pro", "100416", "A2483 A2636 A2639 A2640 A2638"],
  ["iPhone 13", "100402", "A2482 A2631 A2634 A2635 A2633"],
  ["iPhone 13 mini", "100384", "A2481 A2626 A2629 A2630 A2628"],
  ["iPhone 12 Pro Max", "101538", "A2342 A2410 A2412 A2411"],
  ["iPhone 12 Pro", "100476", "A2341 A2406 A2408 A2407"],
  ["iPhone 12", "100464", "A2172 A2402 A2404 A2403"],
  ["iPhone 12 mini", "100452", "A2176 A2398 A2400 A2399"],
];
const ada = "https://learn.adafruit.com/4x12-ortho-mechanical-keyboard/";
export const keyboard = {
  id: "ortho",
  name: "Adafruit 4×12 Ortho",
  kind: "8 groups · 3D guide",
  hint: "48 keys in four straight rows. Confirm the KB2040 controller and two NeoKey boards before using this guide.",
  image: "assets/products/k524.jpg",
  links: [
    ["Assembly guide", ada + "wiring-assembly"],
    ["Original CAD", ada + "cad-files"],
  ],
};
export const laptop = {
  id: "hp",
  name: "HP Pavilion Gaming 15",
  kind: "2019 · filmed teardown",
  hint: "Compare the layout with the 2019 example. Check the full product number before using a service manual. This recording covers six major removals.",
  image: "assets/pavilion/pav1.jpg",
  links: [
    ["Original film", "https://www.youtube.com/watch?v=JLcZh7dCcSM"],
    ["HP product support", "https://support.hp.com/"],
  ],
};
const apple = phones.map(([name, manual, ids]) => ({
  id: "apple-" + manual,
  name,
  ids: ids.split(" "),
  kind: "Apple repair manual",
  hint: "Match the A-number in Settings → General → About. Tap Model Number to see it. Open the official manual for the internal view and part procedures.",
  links: [
    ["Repair manual", "https://support.apple.com/en-us/" + manual],
    ["Check model", "https://support.apple.com/en-us/108044"],
  ],
}));
export const devices = [keyboard, laptop, ...apple];
const norm = (str) =>
  str
    .toLowerCase()
    .replaceAll("×", "x")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export function identify(raw) {
  const q = norm(raw),
    matches = [];
  const add = (d) => {
    if (d && !matches.includes(d)) matches.push(d);
  };
  for (const id of q.matchAll(/\ba\s?(\d{4})\b/g))
    add(apple.find((d) => d.ids.includes("A" + id[1])));
  for (const m of q.matchAll(
    /\bi\s?phone\s*(air|se 3rd generation|1[2-7](?:\s*(?:pro\s*max|plus|mini|pro|e))?)\b/g,
  )) {
    add(
      apple.find(
        (d) =>
          norm(d.name).replaceAll(" ", "") ===
          "iphone" + m[1].replaceAll(" ", ""),
      ),
    );
  }
  if (
    /\b(?:4\s*x\s*12|12\s*x\s*4)\b/.test(q) &&
    /ortho|adafruit|neokey|kb2040/.test(q)
  )
    add(keyboard);
  if (/pavilion gaming 15|\b15\s?dk\d{4}\w*\b/.test(q)) add(laptop);
  everydayMatches(raw).forEach(add);
  identifyCAD(raw).forEach(add);
  return matches;
}
export function searchCatalog(raw) {
  const q = norm(raw);
  const choices = everydayMatches(raw, true);
  if (choices.length) return choices;
  const exact = identify(raw);
  if (exact.length) return exact;
  if (!q)
    return [
      ...products.slice(0, 3),
      fw13,
      byId("5128"),
      byId("desktop"),
      keyboard,
      byId("6252"),
      laptop,
      apple.find((p) => p.name === "iPhone 15"),
      ...searchCAD("case").filter((d) => d.guided && d.id !== "6252"),
    ];
  return [
    ...devices.filter(
      (d) =>
        norm(d.name).includes(q) ||
        d.ids?.some((id) => id.toLowerCase().startsWith(q)),
    ),
    ...searchCAD(raw),
  ];
}
