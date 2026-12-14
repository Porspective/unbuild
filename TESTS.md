# Video and model checks

December 14, 2026 · Chrome desktop, macOS

## How to reproduce the main test

1. [Open a fresh scan](https://porspective.github.io/unbuild/#scan). Leave the full interval and grouping enabled. The bundled source is the continuous working section of [LaptopMedia’s HP Pavilion video](https://www.youtube.com/watch?v=JLcZh7dCcSM&t=5s), starting five seconds into the original. See [credits](README.md#credits).
2. Check each selected still against the video. The timestamps below are representative stable frames and can vary by decoder. A removal occurs between two selected frames.
3. Press **Find changes**, inspect the suggestions, then open **3D**. The 3D view uses the detected regions and the reverse order from those frames. Try **Film** to inspect individual transitions. Retain the original video if you need to review it again later.
4. Compare the results with the [reviewed guide](https://porspective.github.io/unbuild/#3d). That example uses hand-selected frames, perspective correction, labels and checked part outlines. The shield and M.2 SSD occupy the same bay.

| State observed by reviewer | Full HP video, 1280×720 | Bundled excerpt, 640×360 |
|---|---:|---:|
| Bottom cover on | 0:06.6 | 0:04.3 |
| Cover off | 0:18.6 | 0:12.5 |
| Battery out | 1:34.2 | 1:30.5 |
| Memory out | 1:46.2 | 1:41.1 |
| White shield off | 1:57.0 | 1:52.1 |
| M.2 drive out | 2:02.4 | 1:57.4 |
| Hard drive out | 2:38.4 | 2:33.0 |

The full upload, a 960×540 working excerpt, and the bundled 640×360 excerpt each gave seven selected states and six transitions without manual editing. These are three encodes of one development video. The target was six large removals, excluding screws, cables and individual hand movements. The lower-resolution scan flagged a view change at the cover. The names above are human annotations. The test does not measure automatic naming, dimensional accuracy or a population success rate.

## Other footage

Three additional full-length MP4 conversions were checked privately, along with shorter excerpts. All four sources are from the same laptop channel. Results should not be extrapolated to other products or handheld cameras.

| Full video | Stable frames selected | What the review found |
|---|---:|---|
| [Lenovo ThinkBook 16 Gen 7](https://www.youtube.com/watch?v=qa-P4Z-KE70) | 6 | The camera moved from the cover to the exposed board. The shield came off before the next retained frame. A gloved hand and a second view of the storage module were included. The battery and memory changes were combined. |
| [Acer Aspire 15](https://commons.wikimedia.org/wiki/File:How_to_open_Acer_Aspire_15_(A15-41M)_-_disassembly_and_upgrade_options.webm) | 3 | The cover and the interior were visible. Several later removals were combined across edits. |
| [Acer Aspire 16](https://commons.wikimedia.org/wiki/File:How_to_open_Acer_Aspire_16_(A16-51GM)_-_disassembly_and_upgrade_options.webm) | 6 | Some changes were camera repositioning or moved material. A graphic-heavy section collapsed into a single transition. |

The earlier HP scan yielded 13 candidate changes in the working excerpt. The final grouping removed duplicates and isolated inserts. Review remains necessary. For edited footage, use short time ranges and add clean before/after stills manually when an overlay hides the part.

## Regression and export

Run `npm test` with FFmpeg available. The suite exercises motion, camera registration, similar and missing parts, import validation, occlusion filtering, stacking, the real HP fixture and the rendered macro pad. The GLB for the reviewed HP guide was opened in Blender 5.2. All seven textured objects imported, with nonzero depth. The UI was exercised at phone widths in Chrome. A simulated camera tested alignment, mismatch, denial and cleanup. Physical phone capture, Safari and completing a physical repair remain unverified.
