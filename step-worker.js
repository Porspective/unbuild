import { layerFor, materialFor } from "./ortho.js";
self.onmessage = async ({ data: { data, generic } }) => {
  try {
    const { default: make } = await import("./vendor/step/module.js");
    const api = await make({
      locateFile: () =>
        new URL("vendor/step/occt-import-js.wasm", self.location.href).href,
    });
    const result = api.ReadStepFile(new Uint8Array(data), {
      linearDeflectionType: "absolute_value",
      linearDeflection: generic ? 0.09 : 0.07,
      angularDeflection: generic ? 0.45 : 0.4,
    });
    if (
      !result.success ||
      (!generic &&
        (result.meshes.length !== 918 ||
          result.meshes[916].name !== "Bottom" ||
          result.meshes[915].name !== "Key Plate"))
    )
      throw Error("Unexpected STEP revision.");
    const items = result.meshes.map((m, i) => ({
      name: m.name,
      layer: generic ? null : layerFor(i),
      material: generic ? null : materialFor(i),
      points: new Float32Array(m.attributes.position.array),
      faces: new Uint32Array(m.index.array),
    }));
    self.postMessage(
      { items },
      items.flatMap((x) => [x.points.buffer, x.faces.buffer]),
    );
  } catch (e) {
    self.postMessage({
      error: generic
        ? "STEP conversion failed. Try opening the manufacturer file directly."
        : "Could not read the STEP assembly. The simplified guide is still available.",
    });
  }
};
