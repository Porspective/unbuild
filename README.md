# Some Disassembly Required

[Find a product](https://porspective.github.io/unbuild/#find) or [open the 3D keyboard](https://porspective.github.io/unbuild/#keyboard).

Start with a photo, a short video or a product name. Photos and raw label text stay in your browser. Online lookup shares a product name with Sketchfab. Check the product and revision before opening the instructions. If the product is missing, record your own steps with a camera, video or ordered photos.

## Try a photo without a label

Open the finder and take one clear photo of the whole product. If two versions look alike, select two to four photos together under **Photos or video**. Show the front, the back and the controls. The multi-photo check uses the shapes in the images and skips text recognition. The app compares both the complete photo and the object isolated from its surroundings. For a single shot the text reader also checks for a visible label. Stop a slow lookup, take another photo, or enter a name at any point. No account or uploaded image is needed.

[Photo checks](assets/photo-checks.csv) include the previous first result, the new suggestions and the source titles the app opened. [Reference pages](assets/focus-sources.csv) identify the source of each comparison vector. `focus.bin` contains two signed, quantized 384-element descriptors per view, ordered by `focus.json`. The index has 566 reference views, including controller and earbud comparisons and examples of similar items. See the [angle checks](assets/angle-checks.csv) and [test notes](TESTS.md) for the latest results and misses. The reference photos themselves stay out of the app. The original scene can still be used if the foreground model fails.

## Look up a product online

Try [Nintendo Switch](https://porspective.github.io/unbuild/#device/Nintendo_Switch), [Steam Deck](https://porspective.github.io/unbuild/#device/Steam_Deck) or [JBL Flip 5](https://porspective.github.io/unbuild/#device/JBL_Flip_5).

Photograph a readable model label, or type a brand and model and select the exact version. The finder checks a directory of 37,632 device pages and 42,856 possible guide links from the public [iFixit sitemaps](https://www.ifixit.com/sitemap.xml). It searches [Sketchfab](https://sketchfab.com/developers/data-api/v3) live by product name. **Find** also searches for a model when no device page exists. Alternate models and procedures have separate selectors. Source links open the originals if an embedded viewer fails.

The product name can come from a label or a visual match. A clear visual match opens the 3D model and guide automatically when both are available. If versions look alike, select the closest match or retake the photo. Compare the guide to your version before starting. If the suggestion is wrong, choose **All products** and try the exact name. A product page may have no usable guide. A community mesh can show only the exterior. It cannot automatically animate a repair. The model viewer and [iFixit guide](https://www.ifixit.com/Help/HTML_Embed) work independently.

Typing suggestions and image processing run locally. Opening an online result sends the public product name to Sketchfab and loads third-party viewers. Submitting a custom search sends your typed terms. Leave out serial numbers and private information. The app does not send photos or raw OCR output to the providers.

The repair directory is a snapshot. Run `python3 tools/repair-index.py` to rebuild it from the public sitemaps. Guide associations use the longest matching product title with variant and accessory exclusions. Always compare the complete guide title to your label. The links point to live pages. The feature file uses public device slugs, so changing the order of the directory does not change the mapping.

The directory and photo features are derived from [iFixit contributors](https://www.ifixit.com/) under [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). The links were grouped and filtered. Photos were converted into normalized DINOv2 vectors. For a source page, append the stored slug to `https://www.ifixit.com/Device/`. No guide bodies or product photos are stored in these files. Models remain hosted on Sketchfab with creator and original links.

## Take a photo of a controller or earbuds

Choose **Use camera** in [Find your product](https://porspective.github.io/unbuild/#find). Center one item, fill the frame and tap **Identify product**. You can also choose a saved photo. The app looks for printed model numbers and compares the picture with reference views on your device. A strong match opens the illustrated guide directly. If two versions look alike, use a visible feature such as the directional pad or silicone tips to choose. Choose **Other** if the version is missing.

| Guide | Coverage |
| --- | --- |
| Xbox [1914](https://porspective.github.io/unbuild/#cad/xbox) and [1708](https://porspective.github.io/unbuild/#cad/xbox-one) | Outer housing, side panels, batteries and five fasteners. The connected inner assembly stays together. |
| [DualSense CFI-ZCT1W](https://porspective.github.io/unbuild/#cad/dualsense) | Trim, L1 and R1, two pairs of screws and rear shell. |
| [AirPods Pro](https://porspective.github.io/unbuild/#cad/airpods) and [AirPods 3](https://porspective.github.io/unbuild/#cad/airpods-3) | Earbuds, charging case and removable tips on Pro only. Follow [Apple’s handling guidance](https://support.apple.com/en-us/guide/airpods/dev4744b22af/web) for sealed parts and battery service. |

These five guides use original 3D illustrations. The photo selects a guide. It cannot measure hidden surfaces, identify every revision or verify the condition of your device. Use **Source** to check the physical procedure and attachment points before using tools. **Play** animates the groups in order. **Reassemble** reverses the steps.

## Search manufacturer CAD

[Framework Laptop 13](https://porspective.github.io/unbuild/#cad/fw13) · [Desktop panels](https://porspective.github.io/unbuild/#cad/desktop) · [MacroPad](https://porspective.github.io/unbuild/#cad/5128) · [Pico enclosure](https://porspective.github.io/unbuild/#cad/6252)

Search by product name, Adafruit product number or product URL. Select the exact revision to fetch the model. Choose **Play** to run the current direction one group at a time. **Reassemble** starts the reverse guide. Select a part to inspect it, use **Isolate** for detail, or follow **Source** to the original documentation.

The search includes 491 STEP files indexed from Adafruit, three converted Framework models and the original product library. A miss on a typed search triggers one check per session for additions to Adafruit’s public Git tree. This GitHub index request contains no search terms or pictures. Selecting an external file requests its URL from GitHub. Each downloaded STEP must match the indexed length and Git blob ID. The in-browser STEP importer caps downloads at 24 MB and checks mesh integrity before rendering. Large models and failed imports retain a source link.

15 additional assemblies have manually mapped directions based on manufacturer notes. Some cover only external parts or a case. Assembly-only sources have inferred removal steps. The animation shows relative placement, not exact trajectories. Never use a CAD body count as a count of removable parts. Inspection-only models have no instructions. For unknown products you can search iFixit or record your own guide. No universal web search or automatic repair procedure generation is implied.

For provenance, see [source details](assets/cad/README.md), [dependencies](vendor/README.md) and [test results](TESTS.md). To rebuild the metadata run `node tools/index-cad.mjs`. Check new revisions against the group definitions before publishing changes.

## Original guides

- **Adafruit 4×12 Ortho.** Select Explore in 3D and step through eight groups in either direction. The immediate drawing uses simplified shapes and dimensions from the [Ruiz Brothers’ design](https://learn.adafruit.com/4x12-ortho-mechanical-keyboard/cad-files). For the source geometry, extract `4x12 Ortho Keyboard.step` from their CAD download and load it on the guide page. The browser checks the file hash and mesh layout before using the step mapping. The [assembly photos](https://learn.adafruit.com/4x12-ortho-mechanical-keyboard/wiring-assembly) cover the actual hardware and wiring. The suggested removal order is inferred. The model omits screws and wires.
- **HP Pavilion Gaming 15.** Compare six reviewed removals from a filmed example. Confirm the full product number separately.
- **27 iPhone models.** Enter one of 116 [Apple A-numbers](https://support.apple.com/en-us/108044) or the model name for a repair manual. These entries only link to documentation.
- **Other products.** Use the recording tools. A turntable scan estimates the visible surface. An illustrative exploded drawing cannot verify hidden parts.

The finder checks up to four frames for local feature matches and readable labels. For uncertain images the hosted app can also compare a frame to examples from 13 Adafruit products and [52 controller, earbud and comparison views](assets/cad/everyday-sources.csv) using DINOv2 in a browser worker. On first use, the neural models and runtime download about 32 MB. The browser can keep them warm for 45 seconds after a match. Similar examples are suggestions. Closely related housings can be visually indistinguishable. Confirm the product number.

Keyboard photos by Ruiz Brothers / Adafruit, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Original assets [141496](https://learn.adafruit.com/assets/141496), [141499](https://learn.adafruit.com/assets/141499), [141524](https://learn.adafruit.com/assets/141524), [141525](https://learn.adafruit.com/assets/141525) and [141532](https://learn.adafruit.com/assets/141532). The original STEP file is not distributed here. See [worker dependencies](vendor/README.md).

## Capture tools

Turn a teardown into a visual reassembly guide. Bring video, ordered photos or a camera. Keep the device in a fixed position and move your hands out of view between steps.

[Video to 3D](https://porspective.github.io/unbuild/#video) · [Exploded blueprint](https://porspective.github.io/unbuild/#blueprint) · [Build from four photos](https://porspective.github.io/unbuild/#photos) · [Scan a full turn](https://porspective.github.io/unbuild/#spin) · [Analyze your own video](https://porspective.github.io/unbuild/#upload) · [Rotate the HP model](https://porspective.github.io/unbuild/#3d) · [Run a fresh video scan](https://porspective.github.io/unbuild/#scan) · [Open the workbench](https://porspective.github.io/unbuild/) · [Try a missing screw](https://porspective.github.io/unbuild/#missing-screw)

## Film a turn

Open [Video to 3D](https://porspective.github.io/unbuild/#video) or choose **New teardown → Video to 3D**. Choose a saved clip, try the example or use the camera on a supported browser. Camera access requires permission on HTTPS or localhost. The recorder requests video only and stops at 30 seconds. Keep the tab visible while recording.

1. Set the intact object against a plain contrasting background. Frame the whole object with space around it.
2. Start at the front and turn the object once in 8–15 seconds. Keep the camera at the same height and distance. You can also pause at four sides or eight evenly spaced angles. Move your hands out of view at each stop.
3. The scanner checks 97 video samples for a clear subject, sharp edges and changes in viewpoint. It picks 24 views from a continuous turn or one photo per recognized stop. It builds the model automatically and shows the key photos with timestamps. Select one to compare it with the rotating shape. **Export GLB** saves the outer surface. **Exploded view** creates a separate illustrative assembly.
4. If you see three suggested sides, choose **Add missing view**. Check the order, then use a paused frame or add one photo. You can also trim the video under **Adjust the scan**. Use **Analyze a teardown** for footage of parts being removed.

The scanner estimates angles from timing and outline changes. It assumes the first view faces front. Check the order if you turn the other way. Strong reflections, clutter, cuts, changes of distance or a nearly symmetrical shape can produce a bad model or prevent a scan. Four views give a rough shape.

## Inspect the surface

Choose **Color** to see the scan or **Shape** to check the surface without the photos. In browsers with WebGL 2, choose **Blueprint** and drag the divider. The lines follow the scanned surface. Use the expand button to fill the window and Escape to return. The example preview shows this effect on an export from the rendered camera video. **Try this scan** starts a fresh reconstruction from the source video.

For larger inputs the scanner reads up to eight selected video frames again at up to 768 pixels on the long side. It also keeps extra detail from individual photo uploads. Download **Export GLB** before leaving the scan to keep that detail. Saved guides store compact views and may look softer when reopened. The animated GLB includes the colored mesh. The comparison controls and studio lighting run in the browser.

## Exploded blueprint

Open [the camera](https://porspective.github.io/unbuild/#blueprint) and press **Play**. Drag the separation slider, rotate the drawing, pick a component and choose **Isolate**. Switch to **Studio** to see the materials. **Export GLB** saves a ten-second animation with named groups, independent translation tracks and studio materials. Drawing labels and guide lines stay in the browser. The interactive view needs WebGL 2.

From a completed photo or video scan, choose **Exploded view**. The app uses the relative bounding dimensions and a color sample from the outer mesh. It suggests the camera layout for the practice scan and scans with a fitted round feature. Change layouts using the upper-left menu. From a teardown's 3D step view, **Blueprint** opens a standalone example.

These are three procedural layouts with guessed internals. The camera has 13 groups, the laptop base has 9 and the enclosure has 7. The layouts illustrate possible parts. They cannot identify hidden electronics, exact dimensions, hardware or a repair sequence. Use the original scan and reviewed step guide to check what was actually visible.

## Scan the assembled object

Open **New teardown → Photos to 3D**. To see how it works, choose **Try example → Build 3D model**. The example photos are views of an original rendered camera.

1. Take a photo from the front. Walk a quarter of the way around the object to your right for each of the next three photos. Keep the camera at one height and distance, with the whole object against a plain, contrasting background.
2. Fill the four labeled positions individually or select several photos together. Check the order before you build. Select a picture to move, remove or replace it. For a better view of rounded corners, switch to **8 photos** and fill the four diagonals.
3. Choose **Build 3D model**. The model turns automatically unless your device requests reduced motion. Pause, drag or use the arrow keys to inspect a side. The source slider lines the model up with an input view. Switch to **Shape** to see the geometry without color.
4. **Export GLB** saves a colored mesh with a 12-second turntable animation. Choose the Turntable animation if your viewer opens on a still frame. **Start a teardown** keeps your scan with the steps you record next. To add a scan to an existing guide, choose **3D → Scan object in 3D → Photos**. Guide backups include the reference photos.

If you already have a video, choose **Video**. The scanner picks photos for you. To make a correction, choose **Edit photos** or **Edit four sides**. Editing four sides from a 24-view turn builds a new four-photo model. Cancel to keep the original scan.

For a protruding round part, face it toward the first photo. If both sides show a matching change in thickness and the front shows a circular edge, the scanner fits a round profile. If it trims away another feature, choose **Adjust the scan → Round features → Off → Rebuild**. Compare the result from the side.

This scan estimates a single outer surface from silhouettes. The step view still uses separate part outlines and estimated thicknesses. An intact object scan cannot establish how the pieces fit inside it. Deep recesses may fill in, level views can be mirrored, and uneven speed, clutter or a drifting camera can distort the shape. The scan has no physical scale.

## Try the example

The first project shows six major removals from a real HP Pavilion teardown. Open **3D**, rotate the assembly, press **Play**, or choose a step and compare it with **Film**. The featured example uses reviewed stills, human-provided names, perspective correction and checked outlines. **Export GLB** saves a textured model with separate meshes at the current separation. Dimensions are relative. Thickness and unseen faces are estimates.

To reproduce the automatic path, choose **New teardown → Scan a real laptop → Find changes**. This runs the normal scanner over a continuous 154-second video excerpt. The scan has no named parts or predefined cut points. Use **3D → Adjust shape** to correct an outline or thickness. While an uploaded video is open, **Film** seeks to the recorded interval. Changing projects or refreshing releases that video.

**Projects → Fresh demo** opens an original rendered macro pad. Select **Compare** and drag across the board. On the corner screws step, **Check photo → Try one missing screw** creates a test image from two renders, then runs the regular comparison algorithm.

To test automatic analysis independently, choose **New teardown → Try the sample video → Find changes**. The scan starts from pixels in a 12-second MP4. Inspect the thumbnails before accepting. The software suggests locations and broad categories. Name the parts, check quantities, add notes, and assign tray positions under **Edit step**. Find matches searches for patches like the last pin, at the same scale and orientation.

Use **Reassemble** for reverse order. **Live** requests a camera, blends in the reference, and draws pins once alignment is reliable. **Check photo** is the still-image equivalent. A green pin suggests a match, while orange means inspect the location. Physical fit, hidden connectors, tightness and safe operation require human checks. Only an explicit confirmation changes the checklist.

## Capture and privacy

- Aim down at a textured, stationary surface under steady light. Start with the item intact. Remove one part at a time and leave the shot clear for about two seconds. Put removed pieces outside the frame. Print a parts mat to keep track of each group.
- Automatic scans sample the full duration, with a maximum of 641 analysis frames. Over 90 seconds, grouping starts on. Use **Stop scan** to pick a shorter interval, or turn off grouping and rescan for finer changes. Even a full-range scan can miss short events. A guide can contain 2–80 stills.
- For a video with cuts, pause on a clear shot of the workbench, select **Match paused view**, then **Rescan range**. It compares the colors and brightness around the edges. Similar backgrounds can match by accident. Try **Moving camera** for a shortlist of moments across a busy clip or **Still moments** for pauses alone.
- **Trim dark bars** detects paired borders. Use **Crop view** to isolate the item in a split screen or exclude captions. Cropping applies to both automatic and manual stills. The original video stays intact. Changing the crop or rescanning replaces the selection on success.
- Check **Assembly video** if the last frame shows the finished item. Steps will be stored in teardown order so **Reassemble** follows the original sequence. **Film** plays the corresponding interval forward in both cases.
- Check every proposed pair for a real change. Close-ups, glare, moving hands and tools can all be mistaken for parts. Remove frames or pause and add better ones before **Find changes**. No camera angle can reveal the hidden side of a part.
- No account or external inference is needed. Embedded third-party viewers have their own privacy practices. The application processes media in the browser. Projects are saved in IndexedDB on the current origin. The original video is not stored. Browsers can clear local data. Export a .unbuild file for a portable backup. It contains project photos and notes in plain JSON. Imports are limited to 125 MB. The print command also supports Save as PDF in compatible browsers.
- Live camera access needs permission on a secure origin or localhost. Browser video decoder support varies. Try H.264 MP4 or JPEG photos if a file fails.

## Implementation

The application uses static HTML, CSS and JavaScript. The blueprint viewer loads a bundled copy of Three.js on demand.

- `scan.js` handles timing, border detection and scene selection. For short sequences without pauses, it tests signed image gradients for translation and compensates for median exposure shifts. A local contrast check preserves small changes. When motion prevents a reliable comparison, it ranks frames within time windows by detail and stability. Match paused view compares a coarse grid around the frame perimeter. This mode needs one reference chosen by the user.
- `hull.js` estimates a turn direction and camera elevation from silhouette overlap, intersects the silhouettes in a 132³ grid, cleans ambiguous voxel joins and extracts a surface net. `round-profile.js` checks the front edge against the opposing side profiles before trimming excess volume. Vertex colors use depth checks, masked bilinear sampling and smoothing in areas viewed at a shallow angle. `scan-worker.js` runs the calculation off the main thread on the site. `spin-mesh.js` renders the triangles and exports them as indexed glTF with vertex colors.
- `detail.js` shares midpoint vertices between adjacent triangles and projects near-facing photos onto the surface with depth and mask checks. It keeps the existing shape and skips subdivision on meshes over 160,000 triangles. `studio.js` shades those triangles using WebGL 2. The software renderer supports color and shape if WebGL 2 is unavailable.
- `vision.js` groups low-motion intervals and splits isolated small changes. It matches textured points and estimates a similarity transform with outlier rejection. A separate change mask groups connected regions, handles hollow shapes and searches for repeated texture. Candidate locations and part quantities are separate estimates.
- Long-video analysis compares regional changes in both directions, estimates the camera background from the temporal median of the frame margins and checks whether apparent new pixels vanish between geometrically aligned endpoints. The filter can skip real intermediate states when those states are short or occluded.
- `geometry.js` fits density-connected change contours around pins, forms convex hulls and uses separating axes to stack overlapping pieces. `model.js` projects the resulting prisms with an orthographic camera. `glb.js` writes textured triangles into binary glTF 2.0. The estimated geometry is intended for part placement. It is unsuitable for measurement or fabrication.
- Live inspection compares only pixels that differ between the target and removed references. It can report a closer state, an uncertain result or an alignment failure. The transform handles modest translation, scale and rotation. It cannot reconstruct hidden surfaces or handle large perspective changes.
- `capture.js` handles local video seeking, the review timeline and camera capture. `live.js` handles live alignment. `storage.js` validates portable guides. `app.js` connects the workbench, checklists, marker editing, export and print views.

## Reproduce

Serve the directory with `python3 -m http.server 8080 --bind 127.0.0.1` and open http://127.0.0.1:8080/. Run `npm test` with modern Node.js and FFmpeg on PATH. No npm install is required.

[Video test results and limitations](TESTS.md) record the test inputs, unsupervised output and manual corrections. This is a visual notebook. Always check the manufacturer's procedure for the exact product before handling parts.

## Credits

The HP material in `assets/pavilion/` comes from LaptopMedia, [HP Pavilion Gaming 15 2019 – disassembly and upgrade options](https://www.youtube.com/watch?v=JLcZh7dCcSM), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The [Wikimedia Commons copy](https://commons.wikimedia.org/wiki/File:HP_Pavilion_Gaming_15_2019_-_disassembly_and_upgrade_options.webm) records the source and license review. The excerpt runs from 00:05 to 02:39. The six short clips were trimmed, muted and resized. The seven stills were selected, rectified and used as textures. No endorsement is implied.

The macro pad and the camera spin in `assets/spin.mp4` are original renders made for this project. Archivo is distributed under the SIL Open Font License in `assets/OFL-Archivo.txt`.

The blueprint uses [Three.js](https://threejs.org/) with its [MIT license](vendor/three-LICENSE.txt). The geometry in components.js is generated locally.
