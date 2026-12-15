// User-removable modules only. The drawings are original illustrations.
// One row corresponds to one animated group, in removal order.
const guides = "https://www.ifixit.com/Guide/";
const xboxId =
  "https://www.microsoft.com/en-us/d/replacement-input-pcba-for-xbox-wireless-controller/8q3k1czc03ks";
const checkAir = "https://support.apple.com/en-us/109525";
const airSafety =
  "https://support.apple.com/en-us/guide/airpods/dev4744b22af/web";
function xbox(old) {
  const number = old ? "1708" : "1914";
  return {
    family: "xbox",
    id: old ? "xbox-one" : "xbox",
    name: old ? "Xbox One · 1708" : "Xbox Series X|S · 1914",
    code: number,
    kind: "3D guide · Outer shell",
    hint: "Match the number inside the battery bay. This drawing covers the external housing. The boards and motors stay together.",
    links: [
      [
        "Shell guide",
        guides +
          (old
            ? "Xbox%2BOne%2BWireless%2BController%2BModel%2B1708%2BCover%2BPlate%2BReplacement/98056"
            : "Xbox%2BSeries%2BX%7CS%2BWireless%2BController%2B%28Model%2B1914%29%2BFull%2BDisassembly/148234"),
      ],
      ...(old ? [] : [["Microsoft parts", xboxId]]),
    ],
    rows: [
      [
        "Battery door",
        "Unplug the controller. Turn it over and slide the battery door toward the shoulder buttons. Check for model " +
          number +
          ".",
        "Engage the rails and slide the door closed. Check that the triggers and buttons move freely before powering on.",
      ],
      [
        "AA batteries",
        "Remove both cells or the rechargeable pack. Hold the Xbox button for a few seconds.",
        "Fit the cells according to the polarity marks inside the bay, or reinstall the compatible pack.",
      ],
      [
        "Grip panels",
        "Work a plastic opening pick along the outer seam of each grip. Release the clips gradually, keeping the pick shallow.",
        "Align each side panel with the matching grip. Press along the seam until the clips sit flush.",
      ],
      [
        "Five fasteners",
        "Use a " +
          (old ? "matching security Torx bit" : "TR8 security bit") +
          ". Remove two screws under each grip and one beneath the battery label. Support both shell halves.",
        "Start the five original screws by hand. Tighten evenly without forcing the plastic threads.",
      ],
      [
        "Faceplate",
        "Turn the controller face up. Hold the rear in place and lift the front shell over the sticks.",
        "Guide the faceplate over the sticks and buttons. Check that nothing binds before tightening the screws.",
      ],
      [
        "Rear shell",
        "Support the inner frame and rumble motors. Lift the rear housing away slowly. Stop if a wire catches.",
        "Guide the battery contacts through the rear openings. Keep the motor wires inside their channels.",
      ],
      [
        "Control assembly",
        "Leave the motors and boards connected. This shell guide ends here.",
        "Check that both motors are supported and all loose buttons are seated before refitting the rear shell.",
      ],
    ],
  };
}
const dual = {
  family: "dualsense",
  id: "dualsense",
  name: "PS5 DualSense",
  code: "CFI-ZCT1W",
  kind: "3D guide · Rear shell",
  hint: "For the standard CFI-ZCT1W controller. Check the rear label. This guide stops at the rear shell.",
  links: [
    [
      "Shell guide",
      guides +
        "Sony%2BDualSense%2BController%2BRear%2BCase%2BReplacement/142051",
    ],
    [
      "Model label",
      "https://www.playstation.com/en-us/support/hardware/find-dualsense-controller-serial-number/",
    ],
  ],
  rows: [
    [
      "Center trim",
      "Power off and unplug. Release the clips at both lower grip corners with a plastic pick. Lift the trim over the sticks.",
      "Guide the trim over both sticks. Hook the upper edge in place and press down toward the grip ends.",
    ],
    [
      "L1 and R1",
      "Hold L2 down. Cover L1 with a finger while easing it free with a plastic spudger. Hold R2 down and release R1 the same way.",
      "Check the sides, align the tabs and press L1 and R1 back in. Check that both return freely.",
    ],
    [
      "Grip screws",
      "Use a Phillips #00 driver to remove the two 6.4 mm screws exposed at the lower grip ends.",
      "Refit the two original grip screws. Stop when they are snug.",
    ],
    [
      "Shoulder screws",
      "Remove the two 6.4 mm Phillips screws behind L1 and R1. Keep them separately from the grip pair.",
      "Replace the two shoulder screws before putting the bumper buttons back.",
    ],
    [
      "Rear shell",
      "Release the two small clips beside the headset jack, then work up both side seams with a plastic tool. Lift the back away.",
      "Align the rear shell around the triggers. Seat the sides and the clips next to the headset jack without forcing them.",
    ],
    [
      "Front assembly",
      "Leave the battery, wiring and boards in place. Stop here for a rear shell replacement.",
      "Check for displaced buttons and trapped cables. Keep the assembly supported as you refit the rear shell.",
    ],
  ],
};
function pods(pro) {
  return {
    family: "airpods",
    id: pro ? "airpods" : "airpods-3",
    name: pro ? "AirPods Pro · Ear tips" : "AirPods 3 · Case",
    code: pro ? "Pro with tips" : "AirPods 3",
    kind: pro ? "3D guide · Removable tips" : "3D guide · Earbuds and case",
    hint: "Check the A-number under the earbud or in Bluetooth settings. The shells and case are sealed. Leave battery work to a trained technician.",
    links: [
      ...(pro
        ? [
            [
              "Ear-tip guide",
              "https://support.apple.com/en-us/guide/airpods/dev7ed6f2ebc/web",
            ],
          ]
        : []),
      ["Identify model", checkAir],
      ["Service limits", airSafety],
    ],
    rows: [
      [
        "Earbuds",
        "Disconnect the charging cable and open the lid. Lift both earbuds from their charging wells. Leave the housing intact.",
        "Return the dry earbuds to the matching wells and check that they seat magnetically. Close the lid.",
      ],
      ...(pro
        ? [
            [
              "Silicone tips",
              "Hold the earbud body and pull firmly at the base of the silicone tip. Leave the grille in place.",
              "Choose tips for your exact Pro generation. Line up the oval openings and press the base until it clicks.",
            ],
          ]
        : []),
      [
        "Charging case",
        pro
          ? "The removable parts end here. Do not pry open the case or earbud shells. Battery service requires a trained technician."
          : "These earbuds have no removable silicone tips. Do not pry the case or earbuds open. Battery service requires a trained technician.",
        "Keep the case intact. Make sure the charging wells are clean and dry before inserting the earbuds.",
      ],
    ],
  };
}
export const products = [
  xbox(false),
  pods(true),
  dual,
  xbox(true),
  pods(false),
];
for (const d of products) d.image = "assets/cad/" + d.id + ".webp";
export const product = (id) => products.find((d) => d.id === id);
export const familyQuestions = {
  xbox: "Check inside the battery bay. Which model number is printed there?",
  dualsense:
    "Check the back of your standard controller. Does the label say CFI-ZCT1W?",
  airpods:
    "Check the model in Bluetooth settings. Only Pro models have removable silicone tips.",
};
export function everydayMatches(raw, typed = false) {
  const s = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (
    /\b(?:xbox.*(?:elite|360|wired)|dual ?sense edge|air ?pods? (?:pro )?(?:max|pro 4))\b/.test(
      s,
    )
  )
    return [];
  const ids = new Set();
  for (const m of s.matchAll(/\ba ?(\d{4})\b/g)) {
    if (
      [
        "3047",
        "3048",
        "3049",
        "2931",
        "2699",
        "2698",
        "2084",
        "2083",
        "3063",
        "3064",
        "3065",
        "2968",
        "2700",
        "3122",
        "2190",
      ].includes(m[1])
    )
      ids.add("airpods");
    if (["2565", "2564", "2897", "2566"].includes(m[1])) ids.add("airpods-3");
  }
  if (/\bair ?pods? pro\b/.test(s)) ids.add("airpods");
  if (/\bair ?pods? (3|third|3rd)\b/.test(s)) ids.add("airpods-3");
  if (
    /\b(?:model |xbox )?1914\b/.test(s) &&
    (/xbox|model/.test(s) || s === "1914")
  )
    ids.add("xbox");
  if (/\b1708\b/.test(s) && (/xbox|model/.test(s) || s === "1708"))
    ids.add("xbox-one");
  if (/\bcfi ?zct1w\b/.test(s)) ids.add("dualsense");
  if (
    typed &&
    !ids.size &&
    !/\b(?:elite|edge|zct2w|360|max|wired|dualsense edge)\b/.test(s)
  ) {
    if (/^(?:apple )?air ?pods?$/.test(s)) {
      ids.add("airpods");
      ids.add("airpods-3");
    }
    if (/\bxbox\b/.test(s) && !/[0-9]{4}/.test(s)) {
      if (!/\bone\b/.test(s)) ids.add("xbox");
      if (!/\bseries\b/.test(s)) ids.add("xbox-one");
    }
    if (
      /^(?:sony )?(?:ps5|playstation 5|dual ?sense)(?: wireless)?(?: controller)?$/.test(
        s,
      )
    )
      ids.add("dualsense");
  }
  return [...ids].map(product);
}
export function illustrated(d) {
  return {
    illustration: d.id,
    name: d.name,
    groups: d.rows,
    steps: d.rows.map((r, i) => [i, ...r]),
    mode: "Removal",
  };
}
