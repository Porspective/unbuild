import { buildScan } from "./hull.js";
self.onmessage = ({ data: { images, options } }) => {
  try {
    const result = buildScan(images, options);
    self.postMessage(
      result,
      Object.values(result.mesh).map((a) => a.buffer),
    );
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
