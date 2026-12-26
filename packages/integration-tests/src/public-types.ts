/**
 * Compile-time checks of the published types. Nothing here runs: `pnpm typecheck`
 * is the test. It reads the built `.d.ts` and `.d.cts`, the files that npm users get.
 */

import type * as HeicCjs from '../../image-heic/dist/index.cjs';
import type * as HeicEsm from '../../image-heic/dist/index.js';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
  ? true
  : false;

/** decodeHeic() took one argument in 0.3.0. Code written for that must still compile. */
export function decodeHeicCalls(
  esm: typeof HeicEsm.decodeHeic,
  cjs: typeof HeicCjs.decodeHeic,
  files: Uint8Array[],
  file: Uint8Array,
): unknown[] {
  // map() also passes a number as the second argument.
  const fromEsm: Promise<ImageData>[] = files.map(esm);
  const fromCjs: Promise<ImageData>[] = files.map(cjs);
  const esmParameters: Equal<Parameters<typeof esm>, [bytes: Uint8Array | ArrayBuffer]> = true;
  const cjsParameters: Equal<Parameters<typeof cjs>, [bytes: Uint8Array | ArrayBuffer]> = true;
  return [
    fromEsm,
    fromCjs,
    esmParameters,
    cjsParameters,
    esm(file, { maxPixels: 1 }),
    cjs(file, { maxPixels: 1 }),
    // @ts-expect-error a number is not an options object
    esm(file, 1),
    // @ts-expect-error a number is not an options object
    cjs(file, 1),
  ];
}
