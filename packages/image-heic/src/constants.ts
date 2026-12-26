/**
 * Constants for @catlabtech/webcvt-image-heic.
 */

/** MIME type for HEIC (HEVC-in-HEIF) images — the iPhone default. */
export const HEIC_MIME = 'image/heic';
/** MIME type for the broader HEIF container. */
export const HEIF_MIME = 'image/heif';

/**
 * Maximum allowed input size: 256 MiB.
 * Checked before any wasm call so a hostile input cannot exhaust memory.
 */
export const MAX_INPUT_BYTES = 256 * 1024 * 1024; // 256 MiB

/**
 * Maximum allowed pixel count (width × height): 52 million (~52 MP).
 *
 * Sized to accept full-resolution phone photos: 8064×6048 (iPhone 48 MP) up to
 * 8192×6144 (50 MP sensors). Decoding and encoding take 17–20 bytes per pixel at peak,
 * measured in Chrome: 840–950 MB for 48.8 MP, so about 1 GB at the cap. Checked on the
 * header dimensions, before any pixel memory is allocated. Override via
 * HeicBackend({ maxPixels }) or decodeHeic(bytes, { maxPixels }).
 */
export const MAX_PIXELS = 52_000_000;

/** Output formats this decode-only backend can produce (via the canvas bridge). */
export const CANVAS_ENCODABLE_MIMES: ReadonlySet<string> = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);
