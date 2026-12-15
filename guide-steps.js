// The hardware guide is an assembly source. The reverse path is a
// suggested inspection order, not manufacturer disassembly instructions.
export const steps = [
  [
    0,
    "Top bezel",
    "Unplug the keyboard. Check the snap tabs around the top rim. Stop if they resist.",
    "Align the top rim with the tabs on the bottom shell. Seat the clips evenly.",
  ],
  [
    1,
    "Keycaps",
    "Photograph the key layout. Remove the caps with a keycap puller and keep them in order.",
    "Follow your saved layout. Seat the caps on the switch stems and check each row.",
  ],
  [
    2,
    "Switches",
    "Release the switch clips and lift the switches straight out. Keep track of bent pins.",
    "Start at the corners and leave the LED slots facing down. Check each pin against its socket before seating the switch.",
  ],
  [
    3,
    "Key plate",
    "Lift the plate once the switches are clear. Note which edge has the center tab.",
    "Point the center tab away from the USB port. Refer to the assembly photos for the starter switches that locate the plate.",
  ],
  [
    7,
    "Bottom shell",
    "Support the board assembly. Locate the M3 × 8 mm mounting screws and keep them apart from the shorter screws.",
    "Line up the board assembly with the base. Keep wires clear of the posts and secure the mount with M3 × 8 mm screws.",
  ],
  [
    4,
    "NeoKey boards",
    "Photograph the wiring and the ten board screw positions. Keep the soldered boards together.",
    "Align both boards on the mount. Check the ten M3 × 6 mm screw locations against the maker’s photo. Keep wiring clear.",
  ],
  [
    5,
    "Mount plate",
    "With the wired assembly supported, locate the two M3 × 4 mm holder screws. Leave the leads attached.",
    "Position the plate between the controller holder and the NeoKey boards. Use two M3 × 4 mm screws to attach the holder.",
  ],
  [
    6,
    "KB2040 and holder",
    "Inspect the holder clips. Keep the controller connected to its wires. This guide stops before solder work.",
    "On the already wired unit, slip one edge of the controller under the corner tabs and ease the opposite edge into place.",
  ],
];
export async function importStep(file, signal) {
  const invalid =
    "Choose the original 4x12 Ortho Keyboard.step from the linked CAD archive.";
  if (file.size !== 4558391) throw Error(invalid);
  const data = await file.arrayBuffer();
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  if (
    hash !== "5f575a1909ec8279847f243986fbbdb417bdd1345aba57a7fcc559cc8737130f"
  )
    throw Error(invalid);
  return readStep(data, signal);
}
export function readStep(data, signal, generic = false) {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const w = new Worker("./step-worker.js", { type: "module" });
    const cancel = () => end(null, "Stopped.");
    const timeout = setTimeout(
      () => end(null, "Timed out while reading the assembly."),
      90000,
    );
    function end(items, error) {
      w.terminate();
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
      if (error) reject(Error(error));
      else resolve(items);
    }
    signal.addEventListener("abort", cancel, { once: true });
    w.onmessage = (e) => end(e.data.items, e.data.error);
    w.onerror = () =>
      end(
        null,
        "STEP import needs the online version and a browser with WebAssembly.",
      );
    w.postMessage({ data, generic }, [data]);
  });
}
