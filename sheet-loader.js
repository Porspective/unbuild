// Load WebGL only on request. The software scan and the film tools can
// still start independently when the 3D library is unavailable.
import { toast } from "./common.js";
export async function blueprint(...args) {
  try {
    const module = await import("./blueprint.js");
    module.blueprint(...args);
  } catch (e) {
    console.error(e);
    toast("The blueprint viewer couldn't load. Try reopening the page.");
  }
}
