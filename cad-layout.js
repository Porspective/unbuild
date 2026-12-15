// Index ranges are bound to a particular file revision. Untested STEP files
// get inspectable geometry only. Do not detach individual soldered devices.
export function layout(d, items) {
  const n = items.length;
  const groups = [];
  const used = new Set();
  function group(name, indices, move, off, on, finish) {
    const pieces = indices.map((i) => {
      const m = items[i];
      if (!m || used.has(i)) throw Error("Different assembly revision.");
      used.add(i);
      return {
        ...m,
        material:
          finish ||
          (/^(board|pcb)/i.test(m.name)
            ? "board"
            : /usb|jack|socket|hdmi|connector/i.test(m.name)
              ? "alloy"
              : i % 3
                ? "dark"
                : "black"),
      };
    });
    groups.push({ name, pieces, move, off, on });
  }
  const range = (start, end) =>
    Array.from({ length: end - start }, (_, i) => start + i);
  const rest = () => range(0, n).filter((i) => !used.has(i));
  const assert = (count) => {
    if (n !== count)
      throw Error(
        "The model revision changed. Check the source before continuing.",
      );
  };
  const up = (y) => [0, y, 0];
  let upright = !!d.packed,
    mode = d.guided ? "Suggested removal" : "Inspection";
  if (d.id === "fw13") {
    assert(107);
    mode = "Removal";
    group(
      "Left cards",
      [0, 2],
      [-2.3, 0, 0],
      "Shut down, unplug everything and close the lid. Flip the laptop over. Hold the release button as you slide each card straight out.",
      "Slide each card into its original bay until seated. Check that both sides are flush before reconnecting power.",
      "alloy",
    );
    group(
      "Right cards",
      [1, 3],
      [2.3, 0, 0],
      "Repeat on the other side. Record which card fits each bay. The illustration shows the exterior only.",
      "Return the right cards to their original slots. Slide each one straight in without forcing it.",
      "alloy",
    );
    group(
      "Bottom cover",
      [5, 6, 88, 89, 90],
      up(-1.8),
      "Loosen all five captive T5 screws underneath. Leave them in the base. The lifter screw clicks when loose.",
      "Close the lid, turn the laptop over and evenly snug the five captive screws. Stop at resistance.",
      "alloy",
    );
    group(
      "Display + frame",
      [4, 91, ...range(92, 107)],
      up(3.6),
      "Turn the laptop upright and open the lid. Leave the screen attached. This view separates it only for visibility.",
      "Check that the input cover sits evenly and no cable is trapped. The display stays attached throughout.",
      "alloy",
    );
    group(
      "Input cover",
      rest(),
      up(0.95),
      "Lift from the lower right. Flip the cover onto the base without pulling the cable. Lift the mainboard connector by its loop, then remove the cover.",
      "Rest the keyboard face down. Align and reconnect the touchpad plug at the mainboard. Flip the cover back and let the magnets seat it.",
      "dark",
    );
  } else if (d.id === "fwcase") {
    assert(15);
    group("Pins", range(5, 15), up(3.2), null, null, "shell");
    group("Center cover", [0], up(1.6), null, null, "alloy");
    group("Left cover", [2], [-1, 1.6, 0], null, null, "dark");
    group("Right cover", [1], [1, 1.6, 0], null, null, "dark");
    group("Base", rest(), up(-1), null, null, "silicon");
  } else if (d.id === "desktop") {
    desktopGroups(items, group, rest);
    mode = "Removal";
  } else if (d.guided && d.pid === "5128") {
    assert(185);
    group(
      "12 switches",
      range(168, 180),
      up(3),
      "Unplug USB. Remove the knob and caps if fitted. Release the switch clips with a puller. Keep each switch straight.",
      "Check the pins. Seat the 12 switches in the plate, then align them with the sockets. Refit the caps and D-shaft knob.",
      "dark",
    );
    group(
      "Key plate",
      [180],
      up(1.65),
      "Lift the plate clear once the switches are free. Keep track of the encoder end.",
      "Orient the key plate with its open end by the display and encoder. Check the switch openings against the sockets.",
      "silicon",
    );
    group(
      "Four screws",
      range(181, 185),
      up(-3.3),
      "Support the backplate and remove the four M3 screws from below. Keep the original screws together.",
      "Use the original four M3 screws in their standoffs. Tighten evenly and check that the board rests flat.",
      "brass",
    );
    group(
      "Backplate",
      [0],
      up(-1.65),
      "Separate the backplate from the standoffs. Leave the feet attached.",
      "Line up the four holes with the standoffs and keep the feet facing the desk.",
      "alloy",
    );
    group(
      "MacroPad PCB",
      rest(),
      up(0),
      "Keep the electronics together. The encoder, sockets and display stay on the board.",
      "Set the unplugged board on a clean surface with its standoffs facing the backplate.",
    );
  } else if (d.guided && d.pid === "2230") {
    assert(3);
    group(
      "Front plate",
      [2],
      up(2.2),
      "On an empty, unplugged box, support the front panel and remove its four end screws. Screws are omitted in CAD.",
      "Align the front plate and fit its four original screws evenly. Check that the edges sit flush.",
      "alloy",
    );
    group(
      "Back plate",
      [1],
      up(-2.2),
      "Remove the remaining four screws and lift the other plate from the rails.",
      "Seat the rear plate against the end of the extrusion. Refit the four original screws.",
      "alloy",
    );
    group(
      "Extrusion",
      [0],
      up(0),
      "Keep the extrusion in one piece. The internal rails are part of the housing.",
      "Orient the housing with the long internal grooves running between the two open ends.",
      "dark",
    );
  } else if (d.guided) {
    // The housing and PCB stay intact. Confirm named bodies and counts.
    const [count, base, top, detail] = {
      5981: [46, 44, 45, "the reset button and STEMMA QT port"],
      5998: [65, 0, 1, "the reset button, JST port and terminal blocks"],
      6057: [188, 0, 1, "both USB ports and the reset and boot buttons"],
      6114: [67, 65, 66, "the USB and DC input openings"],
      6124: [100, 0, 99, "the 3.3 V board and connector openings"],
      6126: [90, 88, 89, "the 5 V boost board and connector openings"],
      6241: [171, 0, 1, "the USB-C and DVI openings"],
      6252: [216, 214, 215, "the Micro USB port and BOOTSEL button"],
      6299: [173, 171, 172, "the Mini board and port openings"],
      6301: [241, 239, 240, "the board and terminal openings"],
      6425: [355, 352, 353, "the ports, slider and push tabs"],
    }[d.pid];
    assert(count);
    if (
      !/bottom|case/i.test(items[base].name) ||
      (!/top|cover/i.test(items[top].name) && d.pid !== "6425")
    )
      throw Error("Could not confirm the enclosure parts.");
    group(
      "Top shell",
      [top],
      up(2.55),
      "Disconnect power, batteries and cables. Check the seam for snap tabs. Release the lid gently. Stop if it resists.",
      "Check " +
        detail +
        " before snapping the lid on. Verify that the edges sit flush without pressure.",
      "alloy",
    );
    if (d.pid === "6425")
      group(
        "Switch slider",
        [354],
        [0, 1.65, 1.65],
        "Keep track of the small power slider inside the lifted lid. Note its orientation before lifting it out.",
        "Fit the slider inside the lid so its fork lines up with the board’s power switch.",
        "shell",
      );
    group(
      "Circuit board",
      rest().filter((i) => i !== base),
      up(0),
      "Check how the board sits around " +
        detail +
        ". Free the board by its edges without pulling on ports.",
      "Line up " +
        detail +
        ". Seat the board in the base, keeping the connectors free.",
    );
    group(
      "Bottom shell",
      [base],
      up(-2.55),
      "Leave the base intact. Check the retaining tabs before reassembly.",
      "Start with the lower shell open side up. Confirm the cutouts match your board revision.",
      "silicon",
    );
  } else {
    // Use the STEP component hierarchy. Keep single-board designs together.
    const parts = items
      .map((m, i) => (m.name ? i : null))
      .filter((i) => i !== null);
    if (
      n > 1 &&
      n <= 12 &&
      parts.length === n &&
      !items.some((m) => /^board$/i.test(m.name))
    ) {
      items.forEach((m, i) =>
        group(
          m.name.replace(/[^\w -]/g, " ").slice(0, 22),
          [i],
          up((n / 2 - i - 0.5) * Math.min(2, 9 / n)),
          null,
          null,
          ["alloy", "silicon", "dark", "brass"][i % 4],
        ),
      );
    } else group("Complete model", rest(), up(0));
  }
  if (used.size !== n) throw Error("Incomplete component layout.");
  const steps = d.guided ? groups.map((g, i) => [i, g.name, g.off, g.on]) : [];
  return { groups, steps, upright, mode, name: d.name, count: n };
}

export function drawCatalog({ begin, place, T }, model) {
  const box = new T.Box3(),
    attr = new T.BoxGeometry();
  const Attribute = attr.attributes.position.constructor;
  attr.dispose();
  for (const group of model.groups)
    for (const { points } of group.pieces)
      box.union(new T.Box3().setFromArray(points));
  const center = box.getCenter(new T.Vector3()),
    size = box.getSize(new T.Vector3());
  const scale = 7.4 / Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(scale)) throw Error("Invalid geometry");
  for (const { name, pieces, move } of model.groups) {
    const bounds = new T.Box3(),
      geometries = [];
    for (const m of pieces) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new Attribute(m.points.slice(), 3));
      g.setIndex(new Attribute(m.faces, 1));
      g.translate(-center.x, -center.y, -center.z);
      g.scale(scale, scale, scale);
      if (model.name === "Framework Desktop") g.rotateZ(Math.PI / 2);
      else if (!model.upright) g.rotateX(-Math.PI / 2);
      g.computeVertexNormals();
      g.computeBoundingBox();
      bounds.union(g.boundingBox);
      geometries.push([g, m.material]);
    }
    begin(name, move, bounds.getCenter(new T.Vector3()).toArray());
    for (const [g, m] of geometries) place(g, m, 0, 0, 0);
  }
}
function desktopGroups(items, group, rest) {
  if (items.length !== 319) throw Error("Check the desktop chassis revision.");
  group(
    "D-ring screws",
    [108, 109, 110, 111, 112, 113, 114, 115],
    [0, 3.4, 0],
    "Power down and unplug. Remove the optional handle if fitted. Lift both rings, loosen the two top screws and set them aside.",
    "Hand-tighten both top screws. Fold the rings flat and reinstall the handle if used.",
    "brass",
  );
  group(
    "Top panel",
    [107],
    [0, 1.75, -0.45],
    "Slide the panel toward the rear to free its clips. Lift it off. The left side panel is absent in this CAD revision.",
    "Align the tabs slightly rearward, lower the top into its slots and slide it toward the front.",
    "alloy",
  );
  group(
    "Right panel",
    [116, 117, 118, 119, 120, 121, 122],
    [2.6, 0.45, 0],
    "Slide the right panel upward to release its clips. Lift it away. This guide stops at the case.",
    "Set the right panel flat against its slots, leaving a small gap at the base. Slide down to engage the clips.",
    "silicon",
  );
  group(
    "Chassis",
    rest(),
    [0, 0, 0],
    "Leave the chassis intact. This guide only covers the top and right panels.",
    "Start with the upright, disconnected chassis. Check the panel slots for obstructions.",
    "dark",
  );
}
