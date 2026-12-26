/**
 * HEIC/HEIF decode for @catlabtech/webcvt-image-heic.
 *
 * Validates input bounds, decodes the first image via libheif, checks decoded
 * dimensions against MAX_PIXELS, renders to RGBA, and frees the wasm image memory.
 */

import { MAX_INPUT_BYTES, MAX_PIXELS } from './constants.ts';
import { HeicDecodeError, HeicDimensionsTooLargeError, HeicInputTooLargeError } from './errors.ts';
import type { HeifImage } from './loader.ts';
import { ensureLoaded } from './loader.ts';

export interface DecodeHeicOptions {
  /** Override for MAX_PIXELS. */
  readonly maxPixels?: number;
}

/**
 * Decode a HEIC/HEIF byte stream to ImageData (first image only).
 *
 * @param bytes - HEIC/HEIF data as Uint8Array or ArrayBuffer.
 * @param options - Limits.
 * @returns Decoded pixel data (RGBA, 8-bit): a real ImageData wherever the platform
 *   has one, or a plain `{ data, width, height, colorSpace }` object in Node.
 * @throws {HeicInputTooLargeError} if input exceeds MAX_INPUT_BYTES.
 * @throws {HeicLoadError} if libheif-js fails to load.
 * @throws {HeicDecodeError} if the input is not a decodable HEIF/HEIC file.
 * @throws {HeicDimensionsTooLargeError} if the image exceeds the pixel cap. Checked
 *   on the header dimensions, before libheif decodes any pixels.
 */
export function decodeHeic(
  bytes: Uint8Array | ArrayBuffer,
  options: DecodeHeicOptions | undefined,
): Promise<ImageData>;
/**
 * Decode a HEIC/HEIF byte stream to ImageData (first image only), with the default limits.
 *
 * Kept as its own signature, and last, so that 0.3.0 code such as `files.map(decodeHeic)`
 * and `Parameters<typeof decodeHeic>` still compiles.
 */
export function decodeHeic(bytes: Uint8Array | ArrayBuffer): Promise<ImageData>;
export async function decodeHeic(
  bytes: Uint8Array | ArrayBuffer,
  options?: DecodeHeicOptions,
): Promise<ImageData> {
  const maxPixels = options?.maxPixels ?? MAX_PIXELS;
  const byteLength = bytes.byteLength;
  if (byteLength > MAX_INPUT_BYTES) {
    throw new HeicInputTooLargeError(byteLength, MAX_INPUT_BYTES);
  }

  const lib = await ensureLoaded();
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);

  let images: HeifImage[];
  try {
    images = new lib.HeifDecoder().decode(u8);
  } catch (err) {
    throw new HeicDecodeError('HEIC decode failed — see error.cause for details.', { cause: err });
  }

  // libheif returns an empty array for unparseable input (it does not throw).
  if (!images || images.length === 0) {
    throw new HeicDecodeError('Not a valid HEIF/HEIC file (libheif decoded no images).');
  }
  const image = images[0];
  if (!image) {
    throw new HeicDecodeError('HEIC decoded image handle is missing.');
  }

  try {
    const width = image.get_width();
    const height = image.get_height();
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      throw new HeicDecodeError('HEIC reports invalid dimensions.');
    }
    if (width * height > maxPixels) {
      throw new HeicDimensionsTooLargeError(width, height, maxPixels);
    }

    const target = createImageData(width, height);

    return await new Promise<ImageData>((resolve, reject) => {
      try {
        image.display(target, (filled) => {
          if (filled == null) {
            reject(new HeicDecodeError('libheif failed to render the HEIC pixels.'));
          } else {
            resolve(target);
          }
        });
      } catch (err) {
        reject(
          new HeicDecodeError('HEIC pixel render threw — see error.cause for details.', {
            cause: err,
          }),
        );
      }
    });
  } finally {
    // Release all wasm-backed image handles (the pixels are already copied into JS).
    for (const img of images) {
      img.free?.();
    }
  }
}

/**
 * Allocates the RGBA buffer libheif renders into.
 *
 * Canvas `putImageData()` only accepts a genuine ImageData, never a lookalike
 * object. Node has no ImageData and no canvas to hand one to, so callers there
 * get the same fields on a plain object.
 */
function createImageData(width: number, height: number): ImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  if (typeof globalThis.ImageData === 'function') {
    return new ImageData(data, width, height);
  }
  return { data, width, height, colorSpace: 'srgb' } as ImageData;
}
