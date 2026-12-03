// march/image: the image-editing engine. Non-destructive (the source stays; an edit is a list of ops), linear-light
// maths, colour ops fused into one 3D LUT, WebGL2 display with a Canvas 2D fallback, CSS-filter previews, sliced work
// for big images, loading (files, drops, pastes, URLs, camera; EXIF upright) and export (PNG / JPEG / WebP / AVIF,
// predicted size, size target, srcset). Each op is its own module and CDN entry: march/image/ops/<name>; looks are
// march/image/looks, demo photos march/image/samples.
//   import { imageDoc, loadRaster, render } from "march/image";
//   import { exposure } from "march/image/ops/exposure";
//   const doc = imageDoc(); doc.add(exposure(0.5)); const out = render(await loadRaster(file), doc.ops());
// Lower-level helpers (encode tables, blur planes, OKLab, curve tables) stay in their modules (src/image/<file>.ts):
// March's own ops and components import them by path; apps write ops with defineOp and the exports below.
export { raster, cloneRaster, rasterFrom, drawRaster, rasterToCanvas, makeCanvas, fromPixels, toPixels, resample, supportsP3, type Raster, type ColorSpace, type ImageSourceLike } from "./raster.ts";
export { defineOp, opOf, defOf, getOp, opTypes, ensureOps, inert, type ImageOp, type OpDef, type OpKind, type OpContext, type ParamSpec } from "./op.ts";
export { parseCube, toCube, type Lut3D } from "./lut.ts";
export { render, renderAsync, lutOf, cssPreview, type RenderOptions } from "./pipeline.ts";
export { imageDoc, encodePreset, decodePreset, type ImageDoc, type ImageEdit } from "./doc.ts";
export { loadImage, loadRaster, readMeta, imageFiles, captureFrame, canDecode, type ImageInput, type LoadedImage, type ImageMeta } from "./io.ts";
export { exportImage, predictSize, exportSrcset, srcsetAttr, canEncode, download, type ExportOptions, type ImageType } from "./export.ts";
export { histogram, sampleColor, hexOf, type Histogram } from "./analysis.ts";
export { glView, type GLView } from "./gl.ts";
export { gaussian } from "./blur.ts";
export { collage, COLLAGE_TEMPLATES, type CollageTemplate, type CollageOptions } from "./collage.ts";
export { lanczosResize } from "./geometry.ts";
