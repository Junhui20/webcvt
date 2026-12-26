/**
 * Tests for decode.ts — mocks libheif-js for fast, deterministic unit tests.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  makeFakeImage,
  mockDecode,
  resetMockLibheif,
  setupMockLibheif,
} from './_test-helpers/mock-libheif.ts';
import { MAX_INPUT_BYTES, MAX_PIXELS } from './constants.ts';
import { HeicDecodeError, HeicDimensionsTooLargeError, HeicInputTooLargeError } from './errors.ts';

vi.mock('libheif-js/wasm-bundle', () => setupMockLibheif());

import { decodeHeic } from './decode.ts';
import { disposeHeic } from './loader.ts';

beforeEach(() => {
  disposeHeic();
  resetMockLibheif();
  vi.clearAllMocks();
});

describe('decodeHeic — input validation', () => {
  it('throws HeicInputTooLargeError when input exceeds MAX_INPUT_BYTES', async () => {
    const fake = { byteLength: MAX_INPUT_BYTES + 1 } as unknown as Uint8Array;
    await expect(decodeHeic(fake)).rejects.toBeInstanceOf(HeicInputTooLargeError);
  });

  it('accepts ArrayBuffer input', async () => {
    const result = await decodeHeic(new ArrayBuffer(32));
    expect(result.width).toBe(8);
    expect(result.height).toBe(8);
  });
});

describe('decodeHeic — success path', () => {
  it('returns RGBA ImageData filled by libheif display()', async () => {
    const result = await decodeHeic(new Uint8Array([1, 2, 3, 4]));
    expect(result.width).toBe(8);
    expect(result.height).toBe(8);
    expect(result.data[0]).toBe(255); // red filled by the fake display
    expect(result.data[3]).toBe(255); // alpha
  });

  it('frees every decoded image handle', async () => {
    const img = makeFakeImage(8, 8);
    mockDecode.mockReturnValueOnce([img]);
    await decodeHeic(new Uint8Array([1]));
    expect(img.free).toHaveBeenCalledOnce();
  });
});

describe('decodeHeic — return type', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns an instance of the platform ImageData, which canvas requires', async () => {
    // Same constructor contract as the browser: (data, width, height).
    class FakeImageData {
      readonly colorSpace = 'srgb';
      constructor(
        readonly data: Uint8ClampedArray,
        readonly width: number,
        readonly height: number,
      ) {
        if (data.length !== width * height * 4) throw new RangeError('bad ImageData size');
      }
    }
    vi.stubGlobal('ImageData', FakeImageData);

    const result = await decodeHeic(new Uint8Array([1]));

    expect(result).toBeInstanceOf(FakeImageData);
    expect(result).toMatchObject({ width: 8, height: 8 });
    expect(Array.from(result.data.slice(0, 4))).toEqual([255, 0, 0, 255]);
  });

  it('returns a plain object of the same shape where ImageData does not exist (Node)', async () => {
    vi.stubGlobal('ImageData', undefined);

    const result = await decodeHeic(new Uint8Array([1]));

    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    expect(result).toMatchObject({ width: 8, height: 8, colorSpace: 'srgb' });
    expect(result.data).toHaveLength(8 * 8 * 4);
  });
});

describe('decodeHeic — error paths', () => {
  it('throws HeicDecodeError when libheif returns no images (invalid file)', async () => {
    mockDecode.mockReturnValueOnce([]);
    await expect(decodeHeic(new Uint8Array([0, 0, 0, 0]))).rejects.toBeInstanceOf(HeicDecodeError);
  });

  it('wraps a thrown libheif decode error as HeicDecodeError', async () => {
    mockDecode.mockImplementationOnce(() => {
      throw new Error('wasm panic');
    });
    const err = await decodeHeic(new Uint8Array([1])).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HeicDecodeError);
    if (err instanceof HeicDecodeError) expect(err.cause).toBeInstanceOf(Error);
  });

  it('throws HeicDecodeError on invalid (zero) dimensions', async () => {
    mockDecode.mockReturnValueOnce([makeFakeImage(0, 0)]);
    await expect(decodeHeic(new Uint8Array([1]))).rejects.toBeInstanceOf(HeicDecodeError);
  });

  it('refuses more than MAX_PIXELS before any pixel is decoded or allocated', async () => {
    const image = makeFakeImage(12240, 16320); // a 200 MP phone photo
    const display = vi.spyOn(image, 'display');
    mockDecode.mockReturnValueOnce([image]);
    await expect(decodeHeic(new Uint8Array([1]))).rejects.toMatchObject({
      name: 'HeicDimensionsTooLargeError',
      limitPixels: MAX_PIXELS,
    });
    expect(display).not.toHaveBeenCalled();
    expect(image.free).toHaveBeenCalledOnce();
  });

  it('honours a maxPixels option in both directions', async () => {
    mockDecode.mockReturnValueOnce([makeFakeImage(8, 8)]);
    await expect(decodeHeic(new Uint8Array([1]), { maxPixels: 63 })).rejects.toBeInstanceOf(
      HeicDimensionsTooLargeError,
    );

    const image = makeFakeImage(MAX_PIXELS + 1, 1);
    // Stop at display(): getting there is the proof that the higher cap applied.
    vi.spyOn(image, 'display').mockImplementation((_target, cb) => cb(null));
    mockDecode.mockReturnValueOnce([image]);
    await expect(
      decodeHeic(new Uint8Array([1]), { maxPixels: MAX_PIXELS + 1 }),
    ).rejects.toBeInstanceOf(HeicDecodeError);
  });

  it('keeps the default cap when called as files.map(decodeHeic)', async () => {
    const tooLarge = makeFakeImage(MAX_PIXELS + 1, 1);
    mockDecode.mockReturnValueOnce([makeFakeImage(8, 8)]).mockReturnValueOnce([tooLarge]);
    // map() passes the index as the second argument: 0, then 1.
    const [small, large] = await Promise.allSettled(
      [new Uint8Array([1]), new Uint8Array([2])].map(decodeHeic),
    );
    expect(small).toMatchObject({ status: 'fulfilled', value: { width: 8, height: 8 } });
    expect(large).toMatchObject({
      status: 'rejected',
      reason: { name: 'HeicDimensionsTooLargeError', limitPixels: MAX_PIXELS },
    });
  });

  it('ignores a null second argument, which 0.3.0 never looked at', async () => {
    const callback = decodeHeic as (bytes: Uint8Array, extra: null) => Promise<ImageData>;
    await expect(callback(new Uint8Array([1]), null)).resolves.toMatchObject({ width: 8 });
  });

  it('throws HeicDecodeError when display() reports failure (null)', async () => {
    mockDecode.mockReturnValueOnce([makeFakeImage(8, 8, true)]);
    await expect(decodeHeic(new Uint8Array([1]))).rejects.toBeInstanceOf(HeicDecodeError);
  });
});
