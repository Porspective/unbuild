# Video and model checks

December 14, 2026 · Chrome desktop, macOS

## Different angles without a model number

Chrome on macOS, December 14, 2026. All 52 automated tests passed. The [angle checks](assets/angle-checks.csv) use 88 selected review photos of 32 products in the reference library. The source pages are separate from the reference pages. Some reviews were also used in earlier tests. The sample includes product photos, people using devices, cropped controls, side views and objects on tables. It is a convenience sample, and some shots show branding. This does not measure recognition of arbitrary items or guarantee the exact hardware revision.

Chrome ran the same local vision worker as the app. The comparison replayed those image features through the previous and current ranking code without OCR, names or model numbers. A blank counts as a miss. The image indices are zero-based positions among image elements with web or root-relative image sources on the review page at collection time. Pages may change. No source photos are included.

| Visual ranking | First correct | Correct in shortlist | Correct automatic selections | Incorrect automatic selections |
| --- | ---: | ---: | ---: | ---: |
| Previous version, single photo | 32/88 | 45/88 | 17 | 1 |
| Expanded index, before final thresholds | 56/88 | 67/88 | 30 | 1 |
| Final thresholds, same photos | 58/88 | 71/88 | 29 | 0 |
| Two to four photos from one page, final thresholds | 25/29 | 27/29 | 11 | 0 |

The 29 groups reuse shots from the single-photo set. They cover the products with two to four test views on one page. A group gives more weight to the strongest views. Repeated frames do not count as votes. Automatic selection requires agreement across multiple views and no strong conflicting winner. The first pass misidentified Sony headphones in a carrying case as Bose. Seeing that result and a false match on a different Sonos speaker led to raising the automatic threshold and allowing more weak suggestions for review. The final numbers are a retest on those same examples. The four group misses were a PlayStation 5, Sony WH-1000XM5, DJI Mavic Pro and Anker Soundcore 2.

In a separate browser check, three Logitech MX Master 3 photos opened a 3D preview and battery guide. One Google Home Mini photo opened a model and disassembly guide. Three Vitamix 5200 photos found the drive socket guide only. The Sony case photo showed alternatives. Cancel, retry, the four-image limit and layouts at 390, 780 and 1250 pixels were checked. An automatic selection in the table only describes the ranker's decision. A mesh and applicable procedure may be unavailable.

## Earlier label-free photo checks

Correction to the earlier sample below. The MX Keys test link shows an MX Keys S. Treat that row as a version mismatch. The newer angle checks exclude it.


December 14, 2026 · Chrome on macOS. All 51 automated tests passed. A simulated camera opened an Xbox 1914 guide and advanced in both directions. The [34 test photos](assets/photo-checks.csv) were product review images from separate pages, held out from the 60 added reference views. Photos include hands, shelves, clutter and studio backgrounds. No model numbers were provided as inputs. A few photos show logos or other writing. The comparison also ran on the image descriptors alone. The selected sample covers products in the visual library and cannot establish performance on unknown products.

| Outcome | Photos |
| --- | ---: |
| Prior whole-photo comparison ranked the correct device first | 7/34 |
| New visual comparison ranked the correct device first | 23/34 |
| Correct device among up to five suggestions | 26/34 |
| Correct product opened automatically | 13/34 |
| Both model and guide returned automatically | 11/34 |

The Meta Quest 3 opened a model only. The Razer DeathAdder V3 Pro opened a guide only. The other 21 photos required choosing a version or another attempt. No incorrect product opened automatically in this set. A matched name does not validate mesh geometry or certify the guide. Xbox One initially opened a power-brick procedure. After filtering peripherals, a repeat upload opened the upper-case guide. The public service results can change.

The decision uses separate comparisons for the whole scene and isolated subject. When model versions are close, a wider lead is required. A separate group of 25 comparison images exposed a false match on a photo of several remotes. The updated single-reference threshold left automatic opening off for all 25 when replaying their descriptors. The browser retest of the remotes showed options. These are development checks, not an independent estimate of false matches.

In eight additional development photos of Xbox and DualSense controllers and AirPods, seven opened the illustrated step view immediately and one offered the Xbox version chooser. The browser checks also covered canceling an upload, replacing it with another search, repeated scans, invalid input and the old manual paths. Physical phone capture remains unverified.

## Online product lookup

Chrome, December 14, 2026. 49 automated tests passed. The catalog contains 37,632 device links. Of these, 9,409 have at least one associated guide. The 42,856 title associations are candidates. The count is not a physical verification of any repair.

A live search returned both a 3D candidate and a guide link for 12 of 14 product names. These were Nintendo Switch, Steam Deck, Sony WH-1000XM4, JBL Flip 5, Google Pixel 7, PlayStation 5, Nintendo 3DS, Logitech MX Master 3, Xbox Series X, Apple Watch Series 6, Nintendo Wii and Game Boy Color. A Dyson V8 had a guide only. A bin lid was excluded from full product matches. Canon EOS 80D had a device page with neither a direct guide nor a close model. These were selected examples and helped tune the filters. Results can change.

The Nintendo Switch check opened the 3D viewer and started the eight-step rear-panel guide, switched model and guide, returned to search and checked an unknown name. A simulated Sony WH-1000XM4 label also included a fake serial. The public model name reached the search request. The private text stayed local.

Five separate Wikipedia product images went through the local browser file picker. Game Boy Advance opened a preview immediately. Steam Deck and PlayStation Vita were first among multiple suggestions. Nintendo 3DS came after a DSi. Wii was unmatched. No manual selections were counted as automatic identifications. These checks use product images and do not establish accuracy for camera photos. A directory match does not prove the mesh has removable parts, matches the internals or reflects a particular revision.

## Controller and earbud photos

In local Chrome at a 390 × 844 viewport, the photo picker processed 85 public photos. The result counted here is the first suggested family in the 3D preview, before any model confirmation. The image files were separate from the [52 reference views](assets/cad/everyday-sources.csv). The first 57 pictures helped tune the thresholds. A further 28 included outdoor shots, tabletop views and other products. These are development checks on selected photos. They do not measure real-world accuracy or exact revision identification.

| Subject | Initial batch | Additional batch | Total correct family or rejection |
| --- | ---: | ---: | ---: |
| Xbox | 11/11 | 4/4 | 15/15 |
| AirPods | 16/18 | 5/6 | 21/24 |
| DualSense | 10/10 | 10/11 | 20/21 |
| Other products left without a controller or AirPods match | 18/18 | 7/7 | 25/25 |

The first run left five target photographs unmatched. A center crop recovered none. After adjusting the agreement threshold, all five misses and all 25 comparison products were retested. One additional pair of earbuds matched. Three AirPods photos and one side view of a DualSense remained unmatched. The other products included similar earbuds and controllers. Lookalikes outside this sample can still yield wrong previews. The 60 target images include family members without individual repair guides.

The classifier compares normalized embeddings to the closest view and the mean of the three closest views per family. A candidate must beat competing families, the negative examples and the existing CAD index. A visual match prompts for a model before instructions. A recognized label can open a guide directly.

A simulated Chrome camera using a controller photo opened the Xbox preview, released the stream, and reached the 1708 guide after selection. All five guides were checked in Studio and Blueprint, including manual forward and reverse navigation. 45 automated tests passed. No physical devices were opened. A phone camera and mobile Safari remain untested.

## Manufacturer lookup and playback

42 Node tests passed. In Chrome, 26 product lookups opened models.

- The guided set included the Framework Laptop 13 exterior, the Framework Desktop top and right panels, and Adafruit 2230, 5128, 5981, 5998, 6057, 6114, 6124, 6126, 6241, 6252, 6299, 6301 and 6425. Checked the part index and the presence of text for every step in both directions. The laptop also completed animated playback through groups 1–5 and 5–1, returning to the assembled state. A narrow viewport and animated GLB download were exercised.
- Framework’s printable case opened for inspection. Ten additional Adafruit STEP files were sampled using Python random.Random(42) from files below 8 MB after setting aside the planned checks. Product IDs were 5579, 2130, 1304, 5964, 3386, 3221, 3101, 2348, 5953 and 2010. All ten rendered and had no repair steps. This sample is drawn from a supported supplier. It cannot estimate coverage across brands.
- Typed searches for Dyson V15 Detect, Sony WH-1000XM5 and Nintendo Switch OLED returned no supported product. A simulated label with Adafruit PID 5128 resolved to the kit. An Acer teardown image produced no match. No physical device was taken apart or rebuilt.
- The recognition experiment used 90 [manufacturer photos](assets/cad/references.csv) of 13 products. The neural index used 64 reference views. For the 26 other views, 13 included the correct product in the first three similar examples. None passed the stricter direct feature match. The first 13 evaluation views informed tuning, so this is a development result. The 13 additional photos included 6 correct shortlists. The original feature matcher confused two white cases. After tightening, those two show alternatives only. With changed scale, brightness and rotation, 29 of 39 reference photos triggered a correct direct match. Those are repeat views.
- The initial WebAssembly conversion of the desktop case returned 329 empty entries. Native Open CASCADE produced 319 solids and 603,248 triangles. The viewer now rejects empty geometry. Reported counts measure surfaces, not serviceable components.

## Product lookup and keyboard guide

All 39 Node checks passed. The catalog check resolves 27 phone names and 116 regional identifiers to the expected manual IDs. This checks the internal mapping only. Apple rate-limited a bulk check of external links.

Chrome recognized the HP teardown and several keyboard reference photos. The scanner offered the HP guide during a direct upload and passed the same 154-second file to the teardown viewer. A generated A2846 test label returned iPhone 15. A practice camera video returned no match. Two additional keyboard photos, including a busy desktop, were missed. The HP clip and reference images overlap with the lookup library, so these are functional checks, not an independent accuracy estimate. Physical phone capture is untested.

Chrome rejected an unrelated file, loaded the original keyboard STEP and displayed all 918 meshes grouped into eight selectable layers. Checked both directions, a narrow viewport, returning from 3D and GLB export. The procedure has not been tested on physical hardware.

## Surface detail and blueprint comparison

Chrome exported 14 files including a repeated baseline, camera variants with shake, uneven timing, a two-color background, four and eight holds, portrait, reverse, a simulated recording and four real-object photo sequences. Blender opened each file with positive volume, zero non-manifold edges and a complete 12-second rotation. Half a turn preserved three suggestions. A cut and a changing laptop teardown stayed blocked.

The practice camera rose from 91,052 to 364,208 triangles through shared edge subdivision for color sampling. The physical outline stayed the same. I compared both exports with the same 48 additional directions of the 72-frame camera render at 320 pixels. On pixels inside both silhouettes, mean absolute error per RGB channel fell from 9.77 to 9.41 out of 255 before viewer lighting. Mean silhouette overlap was 97.6% both times at that resolution. The selector examined the whole clip, so this is a development check. It cannot establish accuracy on new handheld footage.

The browser checks covered the color, shape and blueprint views, dragging the divider, expanding the viewer, leaving with Escape, switching to the illustrative assembly and layouts at widths of 375, 760 and 1320 pixels.

## Automatic photo selection

Chrome processed 36 saved clips through the video upload control. It exported 29 animated models without manual input. These are development cases with repeated subjects. The count measures whether a file was produced, not geometric accuracy.

- Fifteen practice camera clips exported. These covered the original turn, reverse direction, a pause, added shake, uneven speed, portrait, landscape, uneven holds on four and eight sides, stopping on the fourth side, periodic blur, short blank gaps, two matching turns, a two-color background and blank ends.
- Fourteen videos assembled from COIL-100 photographs exported. Object 68 needed the automatic four-view fallback. The other 13 used 24 views. The source photographs were taken under controlled conditions. They do not establish performance on handheld phone video.
- The scanner kept three suggested sides from a half turn, an incomplete trim and a three-stop recording. It blocked export until a fourth view was available. In a 375-pixel browser window, adding the missing photo to the half turn produced a four-view model. The cut, reversed path, static video and changing HP teardown produced no scan.
- A simulated camera stream went through Chrome's MP4 recorder and the same picker. Blender checked all 29 upload results and the recorded example for closed manifold edges, positive signed volume and a complete turn over 12 seconds. Physical phone capture remains unverified.

Run `npm test` with FFmpeg installed. The selection tests include alternating blurred frames, automatic trimming, held views, brief dropouts, missing views and background filtering. The app estimates relative view order. It cannot identify a specific product's front or guarantee an accurate shape from sparse views.

## Previous video selection (446cc5c)

Chrome on macOS ran the upload path with a rendered camera clip and six edited variants. The full turn, reverse, hold, added shake, portrait, landscape and uneven-speed clips all exported. The uneven-speed mesh still showed distortion. The scanner rejected a static clip, half-turn, incomplete trim, two turns, a reversed path, a cut and the HP teardown. Trimming the two-turn clip to a single turn recovered a scan. These are development fixtures. The checks cannot catch every bad turn.

In a separate browser test, a canvas playing the practice camera supplied a simulated camera stream. The actual MediaRecorder and scan path exported models from MP4 and WebM. The tests also exercised denied permission, cancellation and camera release. Physical phone capture remains unverified.

The same 14 private COIL-100 photo sequences described below ran through the new selection pass. Thirteen produced meshes and object 68 was rejected. Blender opened the 13 real-object sequence exports, seven rendered orbit exports and both simulated camera exports. All 22 had positive signed volume, zero non-manifold edges and a 12-second rotation returning to its start. This checks file and mesh integrity. Surface detail and depth can still be wrong.

## Exploded blueprint

The camera, laptop base and compact enclosure exported from Chrome with 48, 23 and 18 meshes respectively. The hierarchy contains 13, 9 and 7 named groups. Each has a fixed central group. Blender 5.2 imported the three examples and a fourth camera export from a four-photo scan. Each moving group had an animation track. After five seconds the meshes were separated, and at ten seconds the translations matched the starting pose within 0.00001 model units. These checks verify the exported motion. The part layouts are conjectural, and physical clearance and repair order are unverified.

Chrome checks included a 360-pixel-wide viewport, Studio and Blueprint, switching layouts, separating, pausing, isolating a part and returning to the source scan. Narrow layouts were checked using desktop emulation.

## Photo scans and animation

Open [Build from photos](https://porspective.github.io/unbuild/#photos). In Chrome, four real photographs of the COIL-100 desk phone (object 60 at 0°, 90°, 180° and 270°) yielded 91,208 triangles. A first version cut through the phone where the rear panel was dark. Sparse scans now check the opposite side for evidence of a matching opening. This can still miss openings visible from only one angle.

The eight-photo practice camera produced 102,560 triangles. Four manually selected stills from the camera video produced 94,992. Blender opened all three exports with no non-manifold edges. At 0, 3, 6, 9 and 12 seconds the model rotated in quarter turns and returned to its starting orientation. A four-photo guide exported and reopened in Chrome reproduced the same GLB byte for byte.

The old and new eight-photo exports both scored about 95% on input outlines. The old mesh extended the lens across much of the grip. To catch that error, measure the horizontal span of vertices in the front 20% of the depth range, divided by the full width. On the rendered example, that ratio fell from 92.2% to 44.9%. The reference is about 45%. This is a regression check on a development example. Small dials and lettering still lose detail.

The photo tests cover missing or duplicate views, mixed crops, rearranging and replacing photos, playback, pausing, reduced motion and recovery using stills from a playable video. Four silhouettes leave more of the shape unconstrained than a full orbit. A high overlap on those four views says little about the geometry between them. The video benchmark below applies only to the full 24-view input.

## Earlier fixed-interval video benchmark

The numbers below describe the previous 24-frame sampler in commit 03d5caa. The current path samples 97 timestamps before choosing views. Its selection can change, so the other angles are no longer a strictly held-out test.

The [practice camera](https://porspective.github.io/unbuild/#spin) starts with a rendered 72-frame video. In Chrome it produced a 91,052-triangle colored mesh from 24 frames. The solver has no source mesh. It uses a round feature detector developed on this example. Turn off the colors with **Shape**. Download the GLB and run `node check-spin.mjs Object-scan.glb` with FFmpeg on PATH. The script projects the exported triangles back onto the other 48 views. The practice camera averaged 97.3% silhouette intersection over union in this check.

### Real objects

I used 14 objects from Columbia's [COIL-100](https://www.cs.columbia.edu/CAVE/software/softlib/coil-100.php) in private tests. Each 12-second input was made from 72 actual turntable photographs in five-degree order, encoded at 6 fps in H.264. The photographs, test videos and derived models are excluded from the repository.

Chrome accepted 13 sequences and rejected one for poor agreement. The accepted meshes averaged **84.9% silhouette overlap** across 624 withheld views. Each object contributed 48 images. These poses are adjacent to the views used for reconstruction and use the same foreground segmentation. The test does not establish depth accuracy, internal geometry, physical dimensions or general success with handheld video.

| COIL object | Mean held-out IoU | Weakest angle |
|---|---:|---:|
| 12 | 96.3% | 93.7% |
| 60 | 81.2% | 59.5% |
| 5 | 78.8% | 75.9% |
| 51 | 89.4% | 85.2% |
| 14 | 91.8% | 81.3% |
| 24 | 98.0% | 95.6% |
| 66 | 90.8% | 81.1% |
| 96 | 74.3% | 41.4% |
| 9 | 92.3% | 84.8% |
| 3 | 75.1% | 50.1% |
| 42 | 70.6% | 38.4% |
| 57 | 79.8% | 55.8% |
| 74 | 85.7% | 73.6% |
| 68 | Rejected | No mesh |

Use `node check-spin.mjs Object-scan.glb input.mp4` for the same comparison on a square 72-frame turn with the default settings. The app's own overlap indicator uses the input views at lower resolution. The separate comparison above rasterizes the final exported mesh against the withheld views at 128 × 128.

The camera and three COIL exports (12, 60 and 66) imported into Blender 5.2 with vertex colors, positive signed volume and zero non-manifold edges. A save, backup, import and re-export of a practice scan gave a byte-identical GLB in Chrome. A static input was rejected. Phone-width layouts were tested in desktop Chrome. Physical phone capture and arbitrary handheld trajectories remain unverified.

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

## Earlier laptop trials

Three additional full-length MP4 conversions were checked privately, along with shorter excerpts. All four sources are from the same laptop channel. Results should not be extrapolated to other products or handheld cameras.

| Full video | Stable frames selected | What the review found |
|---|---:|---|
| [Lenovo ThinkBook 16 Gen 7](https://www.youtube.com/watch?v=qa-P4Z-KE70) | 6 | The camera moved from the cover to the exposed board. The shield came off before the next retained frame. A gloved hand and a second view of the storage module were included. The battery and memory changes were combined. |
| [Acer Aspire 15](https://commons.wikimedia.org/wiki/File:How_to_open_Acer_Aspire_15_(A15-41M)_-_disassembly_and_upgrade_options.webm) | 3 | The cover and the interior were visible. Several later removals were combined across edits. |
| [Acer Aspire 16](https://commons.wikimedia.org/wiki/File:How_to_open_Acer_Aspire_16_(A16-51GM)_-_disassembly_and_upgrade_options.webm) | 6 | Some changes were camera repositioning or moved material. A graphic-heavy section collapsed into a single transition. |

The earlier HP scan yielded 13 candidate changes in the working excerpt. The final grouping removed duplicates and isolated inserts. Review remains necessary. For edited footage, use short time ranges and add clean before/after stills manually when an overlay hides the part.

## Broader video trials

[Open the local video picker](https://porspective.github.io/unbuild/#upload). Tests used the normal file input in Chrome on macOS. Counts below measure frame selection. A frame is a moment to check, and a pair can contain zero, one or several removals. The third-party clips below were used privately and are excluded from this repository.

| Input | What the scanner selected | What a person still needs to check |
|---|---|---|
| [iFixit iPhone 7 battery guide](https://www.ifixit.com/Guide/iPhone%2B7%2BBattery%2BReplacement/67528), 15-second adhesive pull | Four review frames, previously none | The hand moves away from the phone. This is one operation. Counting the three intervals as three removed parts would be wrong. |
| [Assembly101](https://assembly-101.github.io/), three 25-second views of the same toy sequence from the multi-camera demo | Seven review frames per angle, previously none | The person moves the toy and covers it. These are correlated views of one task. |
| [Sony QX100](https://archive.org/details/SGNL_By_Sony_83), 3 min 18 s | Sixteen review frames. The earlier four picks skipped from 0:10.5 to 3:14.5. | The new timeline includes the open camera and internal boards, but also a title and closing graphic. |
| [Tabletop fan](https://archive.org/details/bigclive_20230521), 9 min 53 s | Sixteen review frames spanning the clip | The case opening and electronics are visible. Later sections include a circuit diagram. Trim to the relevant interval. |
| [Modular action camera](https://archive.org/details/youtube-EeWODNa5ic4), 19 min | Automatic review included two workbench views among sixteen picks. After pausing at 8:36 and choosing **Match paused view**, all thirteen picks showed the blue work surface. | The reference was manually chosen. Hands still obscure parts. This tests scene filtering, with no claim of thirteen disassembly steps. |

## Controlled comparisons

The original macro pad MP4 has six known visual states. Each occupies two seconds, and the second transition removes the four corner screws. The earlier baseline is commit `63a9e12`. We compared selected timestamps with state boundaries and checked the thumbnails. These variants share one rendered source and were used during development.

| Variant | Baseline selected frames | Updated selected frames |
|---|---:|---:|
| 5× speed, 2.4 seconds | 4 | 6 |
| Animated white overlay on black bars in a 520 × 924 portrait edit | 0 | 6 |
| Moving crop with sinusoidal horizontal and vertical shifts and pulsing exposure | 0 | 6 |
| Approximately 6 minutes at 2 fps | 2 in the first 4 minutes | 6 across the full range |
| Portrait H.264 MOV, reversed MP4, VP9 WebM | 6 each | 6 each |

The shaky clip retained the six stages, but the screw step was classified as a part group. A temporary red screen, reduced brightness and a MOV with rotation metadata were also tested separately. Each produced six selected frames. A four-second static clip yielded no proposed steps. The assembly switch, forward playback of the corresponding source interval, manual cropping, stopping a scan, rescanning and adding frames by hand were checked in the browser.

## Regression and export

Run `npm test` with FFmpeg available. The suite exercises motion, camera registration, similar and missing parts, import validation, occlusion filtering, stacking, the real HP fixture and the rendered macro pad. The GLB for the reviewed HP guide was opened in Blender 5.2. All seven textured objects imported, with nonzero depth. The UI was exercised at phone widths in Chrome. A simulated camera tested alignment, mismatch, denial and cleanup. Physical phone capture, Safari and completing a physical repair remain unverified.
