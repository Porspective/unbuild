# Unbuild

Turn a teardown into a visual reassembly guide. Bring video, ordered photos or a camera. Keep the device in a fixed position and move your hands out of view between steps.

[Open the workbench](https://porspective.github.io/unbuild/) · [Try a missing screw](https://porspective.github.io/unbuild/#missing-screw)

## Try the example

The opening project is an annotated guide for an original rendered macro pad. Select **Compare** and drag across the board. On the corner screws step, **Check photo → Try one missing screw** creates a test image from two renders, then runs the regular comparison algorithm.

To test automatic analysis independently, choose **New teardown → Try the sample video → Find changes**. The scan starts from pixels in a 12-second MP4. Inspect the thumbnails before accepting. The software suggests locations and broad categories. Name the parts, check quantities, add notes, and assign tray positions under **Edit step**. Find matches searches for patches like the last pin, at the same scale and orientation.

Use **Reassemble** for reverse order. **Live** requests a camera, blends in the reference, and draws pins once alignment is reliable. **Check photo** is the still-image equivalent. A green pin suggests a match, while orange means inspect the location. Physical fit, hidden connectors, tightness and safe operation require human checks. Only an explicit confirmation changes the checklist.

## Capture and privacy

- Aim down at a textured, stationary surface under steady light. Start with the item intact. Remove one part at a time and leave the shot clear for about two seconds. Put removed pieces outside the frame. Print a parts mat to keep track of each group.
- The first scan covers up to 60 seconds. Set an interval and rescan to replace the selection. Each pass samples at most 321 frames, so use short sections for quick changes. Add or remove frames manually. A guide can contain 2–80 stills. Very small parts, glare, hands, edits and camera movement can all create errors.
- No account, analytics, upload service or external inference. The application processes media in the browser. Projects are saved in IndexedDB on the current origin. The original video is not stored. Browsers can clear local data. Export a .unbuild file for a portable backup. It contains project photos and notes in plain JSON. Imports are limited to 125 MB. The print command also supports Save as PDF in compatible browsers.
- Live camera access needs permission on a secure origin or localhost. Browser video decoder support varies. Try H.264 MP4 or JPEG photos if a file fails.

## Implementation

The application is static HTML, CSS and JavaScript without runtime dependencies.

- `vision.js` groups low-motion intervals and splits isolated small changes. It matches textured points and estimates a similarity transform with outlier rejection. A separate change mask groups connected regions, handles hollow shapes and searches for repeated texture. Candidate locations and part quantities are separate estimates.
- Live inspection compares only pixels that differ between the target and removed references. It can report a closer state, an uncertain result or an alignment failure. The transform handles modest translation, scale and rotation. It cannot reconstruct hidden surfaces or handle large perspective changes.
- `capture.js` handles local video seeking, the review timeline and camera capture. `live.js` handles live alignment. `storage.js` validates portable guides. `app.js` connects the workbench, checklists, marker editing, export and print views.

## Reproduce

Serve the directory with `python3 -m http.server 8080 --bind 127.0.0.1` and open http://127.0.0.1:8080/. Run `npm test` with modern Node.js and FFmpeg on PATH. No npm install is required.

Tests cover the included render sequence, stationary scenes, a blank view, a modest camera shift, a missing fastener, and import validation. These controlled tests do not establish real-world accuracy. In two separately tested edited laptop clips, the scan located broad cover transitions but needed manual review. In one clip an inserted graphic interfered with selection. Selecting clear before and after frames by hand placed two markers within the single battery area. The laptop footage is excluded from this repository.

The controller, example stills and clip were created for this project. Archivo is distributed under the SIL Open Font License in `assets/OFL-Archivo.txt`.
