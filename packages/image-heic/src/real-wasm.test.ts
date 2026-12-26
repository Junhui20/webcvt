/**
 * Real-wasm test — NO vi.mock. Runs the actual libheif-js wasm bundle in Node.
 *
 * The browser half (canvas, real ImageData) is covered by
 * packages/integration-tests/browser.
 */

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeHeic } from './decode.ts';
import { HeicDecodeError } from './errors.ts';
import { disposeHeic, getCachedModule, preloadHeic } from './loader.ts';

describe('real libheif-js wasm bundle', () => {
  it('preloadHeic() instantiates the real wasm module', async () => {
    disposeHeic();
    await preloadHeic();
    const mod = getCachedModule();
    expect(mod).not.toBeNull();
    expect(typeof mod?.HeifDecoder).toBe('function');
  }, 30_000);

  it('decodeHeic() rejects invalid bytes with HeicDecodeError', async () => {
    const notAHeic = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0]);
    const err = await decodeHeic(notAHeic).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HeicDecodeError);
  }, 30_000);

  it('decodeHeic() decodes a real HEIC file to RGBA in Node', async () => {
    const fixture = new URL('../../../tests/fixtures/image/testsrc-64x64.heic', import.meta.url);
    const image = await decodeHeic(readFileSync(fixture));
    expect(image).toMatchObject({ width: 64, height: 64, colorSpace: 'srgb' });
    expect(image.data).toHaveLength(64 * 64 * 4);
    expect(new Set(image.data).size).toBeGreaterThan(2); // an actual picture, not a blank buffer
  }, 30_000);
});
