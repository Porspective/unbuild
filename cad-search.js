import { entries, revision } from "./cad-index.js";
const repo = "adafruit/Adafruit_CAD_Parts";
const clean = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const names = {
  5128: "MacroPad RP2040 starter kit",
  2230: "Aluminum enclosure 94mm",
  5981: "TRRS Trinkey case",
  5998: "Pixel Trinkey case",
  6057: "Feather RP2040 USB Host case",
  6114: "BQ24074 solar charger case",
  6124: "BQ25185 3.3V buck case",
  6126: "BQ25185 5V boost case",
  6241: "Feather RP2040 DVI case",
  6252: "Raspberry Pi Pico case",
  6299: "Mini Sparkle Motion case",
  6301: "Sparkle Motion case",
  6425: "Fruit Jam case",
};
const manual = "https://guides.frame.work/Guide/";
const fwCredit = ["CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"];
function framework(id, name, extra, doc, kind) {
  const desktop = id === "desktop";
  const root =
    "https://github.com/FrameworkComputer/Framework-" +
    (desktop ? "Desktop" : "Laptop-13");
  return {
    id,
    name,
    kind,
    image: "assets/cad/" + id + ".webp",
    packed: "assets/cad/" + id + ".bin",
    keywords: clean(name + " " + extra),
    guided: id !== "fwcase",
    hint:
      "Framework Computer Inc · CC BY 4.0 · Converted and grouped from the original STEP for this viewer. " +
      (id === "fw13"
        ? "Classic chassis only. External modules, with the display kept attached. Internal parts and cable are omitted."
        : desktop
          ? "Top and right panels only. This model omits the left panel and electronics."
          : "Printable enclosure only. No board or electronics."),
    links: [...doc, ["Source CAD", root], fwCredit],
  };
}
export const fw13 = framework(
  "fw13",
  "Framework Laptop 13",
  "classic 13.5 input cover keyboard expansion cards",
  [
    ["Input cover", manual + "Input%2BCover%2BReplacement%2BGuide/93"],
    [
      "Expansion cards",
      manual + "Mainboard%2BReplacement%2Bfor%2BFramework%2BLaptop%2B13/79",
    ],
  ],
  "3D guide · External modules",
);
const fwcase = framework(
  "fwcase",
  "Framework Laptop 13 printable case",
  "mainboard printed enclosure",
  [
    [
      "Build notes",
      "https://github.com/FrameworkComputer/Framework-Laptop-13/tree/main/Mainboard/Printable%20Case",
    ],
  ],
  "3D inspection · Printed shell",
);
const desktop = framework(
  "desktop",
  "Framework Desktop",
  "computer case side panels top cover",
  [["Side panels", manual + "Side%2BPanels/465?lang=en"]],
  "3D guide · Case panels",
);
const used = new Set();
export const models = [
  fw13,
  desktop,
  fwcase,
  ...entries.map(([path, size, sha]) => {
    const [title, file] = path.split("/"),
      pid = title.split(" ")[0];
    const guided =
      Object.hasOwn(names, pid) &&
      (pid !== "5128" || file.endsWith("-Assembly.step"));
    const name = guided ? names[pid] : title.slice(pid.length + 1);
    const id = used.has(pid) ? pid + "-" + sha.slice(0, 8) : pid;
    used.add(pid);
    const src =
      "https://raw.githubusercontent.com/" +
      repo +
      "/" +
      revision +
      "/" +
      path.split("/").map(encodeURIComponent).join("/");
    const links = [
      ["Product details", "https://www.adafruit.com/product/" + pid],
      ["Original STEP", src],
    ];
    if (pid === "5128")
      links.unshift([
        "Build photos",
        "https://learn.adafruit.com/adafruit-macropad-rp2040/macropad-assembly",
      ]);
    return {
      name,
      id,
      pid,
      guided,
      src,
      size,
      sha,
      keywords: clean(
        [
          "adafruit",
          title,
          file,
          name,
          pid === "6252" ? "pico w 2 2w snap enclosure" : "",
          name.includes("case") ? "snap on enclosure" : "",
        ].join(" "),
      ),
      kind:
        (guided ? "3D guide" : "CAD file") +
        " · Adafruit #" +
        pid +
        (guided ? "" : " · " + file.replace(/\.ste?p$/i, "")),
      hint: guided
        ? "Adafruit #" +
          pid +
          " · Check the exact kit and revision. Removal is inferred from the assembly notes."
        : "Adafruit #" +
          pid +
          " · " +
          file +
          " · Inspection only. CAD bodies can include soldered or permanently joined parts.",
      links,
    };
  }),
];
export const byId = (id) => models.find((d) => d.id === id);
export function searchCAD(raw) {
  const q = clean(raw)
    .replace(/raspberry pi pico 2w/g, "pico 2w")
    .replace(/\b(?:product id|pid|sku|product number)\b/g, "")
    .trim();
  if (!q) return [];
  if (/\bframework\b/.test(q) && /\b(?:pro|16)\b/.test(q)) return [];
  const words = q.split(/ +/);
  const code = words.find((w) => /^\d{3,5}$/.test(w));
  return models
    .filter(
      (d) =>
        (!code || code === d.pid) &&
        words.every((w) =>
          w.length < 3
            ? d.keywords.split(" ").includes(w)
            : d.keywords.includes(w),
        ),
    )
    .sort(
      (a, b) =>
        Number(b.guided) - Number(a.guided) || a.name.length - b.name.length,
    );
}
export function identifyCAD(raw) {
  const q = clean(raw),
    found = new Set();
  for (const m of q.matchAll(
    /\b(?:adafruit(?: product)?(?: id| pid)?|product id|pid) (\d{3,5})\b/g,
  )) {
    const hits = models.filter((d) => d.pid === m[1]);
    for (const d of hits.some((d) => d.guided)
      ? hits.filter((d) => d.guided)
      : hits)
      found.add(d);
  }
  if (
    /\bframework (?:laptop )?13\b/.test(q) &&
    !/(pro|printable|case|mainboard)/.test(q)
  )
    found.add(fw13);
  if (/\bframework desktop\b/.test(q) && !q.includes("mainboard"))
    found.add(desktop);
  for (const m of raw.matchAll(
    /(?:www\.)?adafruit\.com\/product\/(\d{3,5})\b/gi,
  )) {
    const d = byId(m[1]);
    if (d) found.add(d);
  }
  if (q.includes("adafruit"))
    for (const d of models)
      if (
        d.pid &&
        d.guided &&
        !(d.pid === "6301" && q.includes("mini")) &&
        (" " + q + " ").includes(" " + clean(d.name) + " ")
      )
        found.add(d);
  return [...found];
}

// Refresh the public tree only on a miss. The request never includes the
// user's text, file or serial number. New revisions have no step mappings.
let refresh;
export function refreshCAD() {
  return (refresh ??= fetch(
    "https://api.github.com/repos/" + repo + "/git/trees/main?recursive=1",
    {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(7500),
    },
  )
    .then(async (r) => {
      if (!r.ok) throw Error();
      const tree = await r.json();
      if (tree.truncated || !/^[0-9a-f]{40}$/.test(tree.sha)) throw Error();
      const known = new Set(entries.map((x) => x[2]));
      for (const { path, size, sha, type } of tree.tree) {
        if (
          type !== "blob" ||
          known.has(sha) ||
          !/^[0-9a-f]{40}$/.test(sha) ||
          !(size > 0) ||
          !/^\d+ [^/]+\/[^/]+\.ste?p$/i.test(path)
        )
          continue;
        const [title, file] = path.split("/"),
          pid = title.split(" ")[0];
        const src =
          "https://raw.githubusercontent.com/" +
          repo +
          "/" +
          tree.sha +
          "/" +
          path.split("/").map(encodeURIComponent).join("/");
        models.push({
          id: "new-" + sha,
          name: title,
          kind: "New CAD file · " + file,
          pid,
          src,
          size,
          sha,
          guided: false,
          keywords: clean("adafruit " + path),
          hint: "New manufacturer revision. Inspect geometry only.",
          links: [
            ["Product details", "https://www.adafruit.com/product/" + pid],
            ["Original STEP", src],
          ],
        });
        known.add(sha);
      }
      return true;
    })
    .catch(() => false));
}
