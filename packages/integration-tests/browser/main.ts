/**
 * Page side of the real-browser suite: exposes each backend, through core's
 * public convert(), to images.spec.ts. Imports resolve to the packages' built
 * dist/, i.e. exactly what npm consumers get.
 */

import { registerComicBackend } from '@catlabtech/webcvt-comic';
import { BackendRegistry, convert } from '@catlabtech/webcvt-core';
import { imagesToPdf } from '@catlabtech/webcvt-doc-pdf';
import { registerAnimationBackend } from '@catlabtech/webcvt-image-animation';
import { blobToImageData, registerCanvasBackend } from '@catlabtech/webcvt-image-canvas';
import { decodeHeic, registerHeicBackend } from '@catlabtech/webcvt-image-heic';
import { decodeAvif, registerAvifBackend } from '@catlabtech/webcvt-image-jsquash-avif';
import { decodeJxl, registerJxlBackend } from '@catlabtech/webcvt-image-jsquash-jxl';
import { decodeMozjpeg, registerMozjpegBackend } from '@catlabtech/webcvt-image-jsquash-mozjpeg';
import { registerOxipngBackend } from '@catlabtech/webcvt-image-jsquash-oxipng';
import { registerImageLegacyBackend } from '@catlabtech/webcvt-image-legacy';
import { registerPdfBackend } from '@catlabtech/webcvt-image-pdf';
import { registerSvgBackend } from '@catlabtech/webcvt-image-svg';

const REGISTER = {
  comic: registerComicBackend,
  'image-animation': registerAnimationBackend,
  'image-canvas': registerCanvasBackend,
  'image-heic': registerHeicBackend,
  'image-jsquash-avif': registerAvifBackend,
  'image-jsquash-jxl': registerJxlBackend,
  'image-jsquash-mozjpeg': registerMozjpegBackend,
  'image-jsquash-oxipng': registerOxipngBackend,
  'image-legacy': registerImageLegacyBackend,
  'image-pdf': registerPdfBackend,
  'image-svg': registerSvgBackend,
} satisfies Record<string, (registry: BackendRegistry) => unknown>;

export type PackageName = keyof typeof REGISTER;

const DECODE = { avif: decodeAvif, heic: decodeHeic, jpeg: decodeMozjpeg, jxl: decodeJxl };

export type DecoderName = keyof typeof DECODE;

const fromBase64 = (b64: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** Runs one conversion with ONLY the named backend registered, so nothing can stand in for it. */
async function runConversion(
  pkg: PackageName,
  inputB64: string,
  from: string,
  to: string,
  quality?: number,
): Promise<string> {
  const registry = new BackendRegistry();
  REGISTER[pkg](registry);
  const input = new Blob([fromBase64(inputB64)]);
  const result = await convert(input, { format: to, inputFormat: from, quality }, { registry });
  return toBase64(new Uint8Array(await result.blob.arrayBuffer()));
}

const harness = {
  isolated: globalThis.crossOriginIsolated,

  convert: runConversion,

  /** Is the public decodeXxx() result something the browser itself accepts as ImageData? */
  async decode(codec: DecoderName, inputB64: string) {
    const image = await DECODE[codec](fromBase64(inputB64));
    return {
      isImageData: image instanceof ImageData,
      width: image.width,
      height: image.height,
      colorSpace: image.colorSpace,
    };
  },

  /** Runs `convert` with OffscreenCanvas hidden, as in browsers that only have <canvas>. */
  async convertWithoutOffscreenCanvas(...args: Parameters<typeof runConversion>) {
    const saved = globalThis.OffscreenCanvas;
    Reflect.deleteProperty(globalThis, 'OffscreenCanvas');
    try {
      return await runConversion(...args);
    } finally {
      globalThis.OffscreenCanvas = saved;
    }
  },

  async imagesToPdf(inputB64: string, mime: string): Promise<string> {
    return toBase64(await imagesToPdf([{ bytes: fromBase64(inputB64), mime }]));
  },

  /** Size of an image Chrome can decode, and its mean per-channel difference from a reference. */
  async compare(imageB64: string, mime: string, referenceB64: string) {
    const [a, b] = await Promise.all([
      blobToImageData(new Blob([fromBase64(imageB64)], { type: mime })),
      blobToImageData(new Blob([fromBase64(referenceB64)], { type: 'image/png' })),
    ]);
    let total = 0;
    for (let i = 0; i < a.data.length; i += 1)
      total += Math.abs((a.data[i] ?? 0) - (b.data[i] ?? 0));
    return { width: a.width, height: a.height, meanDiff: total / a.data.length };
  },
};

export type Harness = typeof harness;

(globalThis as unknown as { webcvt: Harness }).webcvt = harness;
