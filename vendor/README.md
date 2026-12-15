The blueprint renderer uses a local ESM bundle of Three.js r169 and its GLTFExporter, RoomEnvironment, BufferGeometryUtils and RoundedBoxGeometry add-ons. See [the MIT license](three-LICENSE.txt). To reproduce the bundle in a scratch folder, copy entry.mjs there and run

```sh
npm install --no-save three@0.169.0 esbuild@0.25.0
./node_modules/.bin/esbuild entry.mjs --bundle --format=esm --minify --outfile=three.js
```
Remove trailing spaces from generated shader lines before committing.

## Optional browser workers

- Label recognition uses [Tesseract.js 6.0.1](https://github.com/naptha/tesseract.js), [Tesseract.js Core 6.1.2](https://www.npmjs.com/package/tesseract.js-core/v/6.1.2) and [English data 1.0.0](https://www.npmjs.com/package/@tesseract.js-data/eng/v/1.0.0) from 4.0.0_best_int. See labels/LICENSE-tess and bundle notices.
- STEP import uses [occt-import-js 0.0.23](https://www.npmjs.com/package/occt-import-js/v/0.0.23) with Open CASCADE. See the LGPL licenses in step/, [project sources and build instructions](https://github.com/kovacsv/occt-import-js) and [OCCT sources](https://github.com/Open-Cascade-SAS/OCCT). The JavaScript loader has an ES module export. The separately loaded WebAssembly file can be replaced with a compatible build.

## Photo suggestions

The optional similarity search uses [DINOv2 Small by Meta](https://huggingface.co/facebook/dinov2-small), [quantized ONNX conversion by Xenova](https://huggingface.co/Xenova/dinov2-small/blob/main/onnx/model_quantized.onnx), under Apache 2.0. File renamed dino.onnx, SHA-256 3afdc8bc63b50558d6e5770f5b799bb82455c2311183a2de43803f343a29d917. [ONNX Runtime Web 1.17.3](https://www.npmjs.com/package/onnxruntime-web/v/1.17.3) browser module and gzip-compressed SIMD WASM run locally. Licenses and third-party notices are in recognition/.

## Foreground isolation

[U²-Net small](https://github.com/xuebinqin/U-2-Net) by Xuebin Qin and contributors, [Apache 2.0](recognition/Apache-2.0.txt). The [rembg ONNX distribution](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx) is stored unmodified as `recognition/u2netp.onnx`. SHA-256 `309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8`. It runs in the same browser worker as the DINOv2 encoder.
