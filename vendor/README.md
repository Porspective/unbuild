The blueprint renderer uses a local ESM bundle of Three.js r169 and its GLTFExporter, RoomEnvironment, BufferGeometryUtils and RoundedBoxGeometry add-ons. See [the MIT license](three-LICENSE.txt). To reproduce the bundle in a scratch folder, copy entry.mjs there and run

```sh
npm install --no-save three@0.169.0 esbuild@0.25.0
./node_modules/.bin/esbuild entry.mjs --bundle --format=esm --minify --outfile=three.js
```
Remove trailing spaces from generated shader lines before committing.
