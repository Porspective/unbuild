# Some Disassembly Required

Turn a teardown into a visual reassembly guide. Bring video, ordered photos or a camera. Keep the device in a fixed position and move your hands out of view between steps.

[Scan an object in 3D](https://porspective.github.io/unbuild/#spin) · [Analyze your own video](https://porspective.github.io/unbuild/#upload) · [Rotate the HP model](https://porspective.github.io/unbuild/#3d) · [Run a fresh video scan](https://porspective.github.io/unbuild/#scan) · [Open the workbench](https://porspective.github.io/unbuild/) · [Try a missing screw](https://porspective.github.io/unbuild/#missing-screw)

## Scan the assembled object

Open **New teardown → Scan an object in 3D**. The practice camera is an original render. The app builds its mesh from the same video input you can use with your own object.

1. Film one slow, even 360° turn before taking anything apart. Keep the whole object centered at the same distance, just above table height. Use a plain background in a different color and leave space around the object. A rotating stand with a fixed camera is easiest.
2. Click **Choose video**. Drag to rotate, or use the arrow keys. Switch to **Shape** to see the geometry without the photo colors. Move the source slider to compare a view against the mesh.
3. If your clip starts early or ends late, use **Adjust the scan** to set the start and end of a single turn. Change the threshold if the orange line misses the edge. Try the other direction if a detail appears on the wrong side.
4. **Export GLB** saves the colored surface. **Start a teardown** keeps the scan with the steps you record next. For an existing project, choose **3D → Scan object in 3D**. Load your video and save it to the guide. A guide stores 24 small reference frames and the scan settings. Backups include those photos.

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
- No account, analytics, upload service or external inference. The application processes media in the browser. Projects are saved in IndexedDB on the current origin. The original video is not stored. Browsers can clear local data. Export a .unbuild file for a portable backup. It contains project photos and notes in plain JSON. Imports are limited to 125 MB. The print command also supports Save as PDF in compatible browsers.
- Live camera access needs permission on a secure origin or localhost. Browser video decoder support varies. Try H.264 MP4 or JPEG photos if a file fails.

## Implementation

The application is static HTML, CSS and JavaScript without runtime dependencies.

- `scan.js` handles timing, border detection and scene selection. For short sequences without pauses, it tests signed image gradients for translation and compensates for median exposure shifts. A local contrast check preserves small changes. When motion prevents a reliable comparison, it ranks frames within time windows by detail and stability. Match paused view compares a coarse grid around the frame perimeter. This mode needs one reference chosen by the user.
- `hull.js` estimates a turn direction and camera elevation from silhouette overlap, intersects the silhouettes in a 104³ grid, cleans ambiguous voxel joins and extracts a surface net. Vertex colors come from visible source views weighted by the surface normal. `scan-worker.js` runs the calculation off the main thread on the site. `spin-mesh.js` renders the triangles and exports them as indexed glTF with vertex colors.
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
