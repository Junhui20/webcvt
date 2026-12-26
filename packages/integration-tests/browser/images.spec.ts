/**
 * Every image package, driven through its public API in real Chrome.
 *
 * Why this exists: Node has no canvas and no ImageData, so the packages' unit
 * tests mock both, and a mocked putImageData accepts any object. The real one
 * throws on anything that is not an ImageData instance — which is how HEIC
 * conversion shipped broken with a green suite. Do not mock browser APIs here.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { type Page, expect, test } from '@playwright/test';
import type { DecoderName, Harness, PackageName } from './main.ts';

const FIXTURES = resolve(import.meta.dirname, '../../../tests/fixtures/image');

const read = (path: string): string => readFileSync(path).toString('base64');
const fixture = (name: string): string => read(join(FIXTURES, name));

const PNG = fixture('testsrc-64x64.png');
const JPEG = fixture('testsrc-64x64.jpg');
const HEIC = fixture('testsrc-64x64.heic');
const AVIF = fixture('testsrc-64x64.avif');

const MIME: Record<string, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
};

type Win = { webcvt: Harness };

const convert = (page: Page, pkg: PackageName, input: string, from: string, to: string) =>
  page.evaluate((args) => (globalThis as unknown as Win).webcvt.convert(...args), [
    pkg,
    input,
    from,
    to,
  ] as [PackageName, string, string, string]);

/** Chrome must decode the output to the same 64×64 picture. */
async function expectSamePicture(page: Page, output: string, format: string): Promise<void> {
  const result = await page.evaluate(
    (args) => (globalThis as unknown as Win).webcvt.compare(...args),
    [output, MIME[format] ?? '', PNG] as [string, string, string],
  );
  expect(result).toMatchObject({ width: 64, height: 64 });
  expect(result.meanDiff).toBeLessThan(MAX_MEAN_DIFF);
}

/** Lossy 4:2:0 codecs smear testsrc's hard colour edges; a wrong or blank picture is far above this. */
const MAX_MEAN_DIFF = 16;

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => 'webcvt' in globalThis);
  const isolated = await page.evaluate(() => (globalThis as unknown as Win).webcvt.isolated);
  expect(isolated).toBe(!!process.env.WEBCVT_ISOLATED);
});

// ---------------------------------------------------------------------------
// Conversions whose output Chrome can decode itself
// ---------------------------------------------------------------------------

const CONVERSIONS: ReadonlyArray<readonly [PackageName, string, string, readonly string[]]> = [
  ['image-heic', HEIC, 'heic', ['png', 'jpeg', 'webp']],
  ['image-jsquash-avif', AVIF, 'avif', ['png', 'jpeg', 'webp', 'avif']],
  ['image-jsquash-avif', PNG, 'png', ['avif']],
  ['image-jsquash-mozjpeg', JPEG, 'jpeg', ['png', 'webp', 'jpeg']],
  ['image-jsquash-mozjpeg', PNG, 'png', ['jpeg']],
  ['image-jsquash-oxipng', PNG, 'png', ['png']],
  ['image-jsquash-oxipng', JPEG, 'jpeg', ['png']],
  ['image-canvas', PNG, 'png', ['jpeg', 'webp', 'bmp', 'ico']],
  ['image-canvas', JPEG, 'jpeg', ['png']],
];

for (const [pkg, input, from, targets] of CONVERSIONS) {
  for (const to of targets) {
    test(`${pkg}: ${from} → ${to}`, async ({ page }) => {
      await expectSamePicture(page, await convert(page, pkg, input, from, to), to);
    });
  }
}

// Chrome cannot be relied on to decode JXL, so encode is checked by decoding back.
test('image-jsquash-jxl: png → jxl → png, jpeg, webp, jxl', async ({ page }) => {
  const jxl = await convert(page, 'image-jsquash-jxl', PNG, 'png', 'jxl');
  for (const to of ['png', 'jpeg', 'webp']) {
    await expectSamePicture(page, await convert(page, 'image-jsquash-jxl', jxl, 'jxl', to), to);
  }
  const reencoded = await convert(page, 'image-jsquash-jxl', jxl, 'jxl', 'jxl');
  const png = await convert(page, 'image-jsquash-jxl', reencoded, 'jxl', 'png');
  await expectSamePicture(page, png, 'png');
});

for (const to of ['png', 'jpeg', 'webp']) {
  test(`image-svg: svg → ${to}`, async ({ page }) => {
    const output = await convert(page, 'image-svg', fixture('with-viewbox.svg'), 'svg', to);
    const size = await page.evaluate(
      (args) => (globalThis as unknown as Win).webcvt.compare(...args),
      [output, MIME[to] ?? '', output] as [string, string, string],
    );
    expect(size.width).toBeGreaterThan(0);
  });
}

// ---------------------------------------------------------------------------
// Omitted quality: OffscreenCanvas would use 1.0 (3× the bytes) and <canvas> 0.92 / 0.80
// ---------------------------------------------------------------------------

test('omitted quality means JPEG 0.92 and WebP 0.80, on either kind of canvas', async ({
  page,
}) => {
  const jxl = await convert(page, 'image-jsquash-jxl', PNG, 'png', 'jxl');
  const cases: ReadonlyArray<readonly [PackageName, string, string, string]> = [
    ['image-canvas', PNG, 'png', 'jpeg'],
    ['image-canvas', PNG, 'png', 'webp'],
    ['image-heic', HEIC, 'heic', 'jpeg'],
    ['image-heic', HEIC, 'heic', 'webp'],
    ['image-jsquash-avif', AVIF, 'avif', 'jpeg'],
    ['image-jsquash-avif', AVIF, 'avif', 'webp'],
    ['image-jsquash-jxl', jxl, 'jxl', 'jpeg'],
    ['image-jsquash-jxl', jxl, 'jxl', 'webp'],
    ['image-jsquash-mozjpeg', JPEG, 'jpeg', 'webp'],
    ['image-svg', fixture('with-viewbox.svg'), 'svg', 'jpeg'],
    ['image-svg', fixture('with-viewbox.svg'), 'svg', 'webp'],
  ];
  for (const [pkg, input, from, to] of cases) {
    const run = (quality?: number, offscreen = true) =>
      page.evaluate(
        ([offscreen, args]) => {
          const { webcvt } = globalThis as unknown as Win;
          return offscreen
            ? webcvt.convert(...args)
            : webcvt.convertWithoutOffscreenCanvas(...args);
        },
        [offscreen, [pkg, input, from, to, quality]] as [boolean, Parameters<Harness['convert']>],
      );
    const label = `${pkg} → ${to}`;
    const expected = await run(to === 'jpeg' ? 0.92 : 0.8);
    expect(await run(), label).toBe(expected);
    expect(await run(undefined, false), `${label}, <canvas>`).toBe(expected);
    // Explicit extremes are honoured, not replaced by the default. Size only tells for
    // JPEG: WebP is lossless at 1, and these flat pictures barely shrink at 0.
    const [lowest, highest] = [await run(0), await run(1)];
    expect(lowest, label).not.toBe(expected);
    expect(highest, label).not.toBe(expected);
    if (to === 'jpeg') {
      expect(lowest.length, label).toBeLessThan(expected.length);
      expect(highest.length, label).toBeGreaterThan(expected.length);
    }
  }
});

// ---------------------------------------------------------------------------
// Decoders promise ImageData — it has to be the browser's own
// ---------------------------------------------------------------------------

test('decodeXxx() returns a real ImageData', async ({ page }) => {
  const jxl = await convert(page, 'image-jsquash-jxl', PNG, 'png', 'jxl');
  const inputs: Record<DecoderName, string> = { avif: AVIF, heic: HEIC, jpeg: JPEG, jxl };
  for (const [codec, input] of Object.entries(inputs) as [DecoderName, string][]) {
    const image = await page.evaluate(
      (args) => (globalThis as unknown as Win).webcvt.decode(...args),
      [codec, input] as [DecoderName, string],
    );
    expect(image, codec).toEqual({
      isImageData: true,
      width: 64,
      height: 64,
      colorSpace: 'srgb',
    });
  }
});

// ---------------------------------------------------------------------------
// PDF writers
// ---------------------------------------------------------------------------

function expectPdfWithImage(output: string): void {
  const pdf = Buffer.from(output, 'base64').toString('latin1');
  expect(pdf.startsWith('%PDF-')).toBe(true);
  expect(pdf).toMatch(/\/Subtype\s*\/Image/);
  expect(pdf).toMatch(/\/Width 64\b/);
}

test('image-pdf: png, jpeg → pdf', async ({ page }) => {
  expectPdfWithImage(await convert(page, 'image-pdf', PNG, 'png', 'pdf'));
  expectPdfWithImage(await convert(page, 'image-pdf', JPEG, 'jpeg', 'pdf'));
});

test('doc-pdf: imagesToPdf(png), imagesToPdf(jpeg)', async ({ page }) => {
  for (const [input, mime] of [
    [PNG, 'image/png'],
    [JPEG, 'image/jpeg'],
  ] as [string, string][]) {
    expectPdfWithImage(
      await page.evaluate((args) => (globalThis as unknown as Win).webcvt.imagesToPdf(...args), [
        input,
        mime,
      ] as [string, string]),
    );
  }
});

// ---------------------------------------------------------------------------
// Same-format packages: no canvas involved, but they must run in a browser
// ---------------------------------------------------------------------------

for (const ext of ['gif', 'apng', 'webp']) {
  test(`image-animation: ${ext} → ${ext}`, async ({ page }) => {
    const output = await convert(page, 'image-animation', fixture(`anim-64x64.${ext}`), ext, ext);
    const type = ext === 'apng' ? 'image/apng' : `image/${ext}`;
    // Chrome's own decoder counts the frames.
    const frames = await page.evaluate(
      async ([b64, mime]) => {
        const data = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const decoder = new ImageDecoder({ data, type: mime });
        await decoder.completed;
        await decoder.tracks.ready;
        return decoder.tracks.selectedTrack?.frameCount;
      },
      [output, type] as [string, string],
    );
    expect(frames).toBe(3);
  });
}

test('image-legacy: ppm → ppm', async ({ page }) => {
  const pixels = Buffer.from(Array.from({ length: 4 * 4 * 3 }, (_, i) => i * 5));
  const ppm = Buffer.concat([Buffer.from('P6\n4 4\n255\n'), pixels]);
  const output = await convert(page, 'image-legacy', ppm.toString('base64'), 'ppm', 'ppm');
  expect(Buffer.from(output, 'base64').subarray(-pixels.length)).toEqual(pixels);
});

// ---------------------------------------------------------------------------
// Optional: your own photos. WEBCVT_SAMPLES=/some/folder pnpm test:browser
// ---------------------------------------------------------------------------

const SAMPLES = process.env.WEBCVT_SAMPLES;
const DECODER_FOR: Record<string, PackageName> = {
  heic: 'image-heic',
  heif: 'image-heic',
  avif: 'image-jsquash-avif',
  jxl: 'image-jsquash-jxl',
  cbz: 'comic',
  svg: 'image-svg',
};
for (const name of SAMPLES && existsSync(SAMPLES) ? readdirSync(SAMPLES) : []) {
  const ext = extname(name).slice(1).toLowerCase();
  const pkg =
    DECODER_FOR[ext] ??
    (['pgm', 'ppm', 'pbm', 'pfm', 'qoi', 'tiff', 'tga', 'pcx', 'xbm', 'xpm', 'icns'].includes(ext)
      ? 'image-legacy'
      : undefined);
  if (!pkg) continue;
  test(`sample ${name}`, async ({ page }, info) => {
    const to = pkg === 'comic' ? 'pdf' : pkg === 'image-legacy' ? ext : 'png';
    const output = await convert(page, pkg, read(join(SAMPLES as string, name)), ext, to);
    await info.attach(`${name}.${to}`, { body: Buffer.from(output, 'base64') });
    if (to === 'png') {
      const size = await page.evaluate(
        (args) => (globalThis as unknown as Win).webcvt.compare(...args),
        [output, 'image/png', output] as [string, string, string],
      );
      info.annotations.push({ type: 'size', description: `${size.width}×${size.height}` });
      console.log(`${name} → ${to}: ${size.width}×${size.height}`);
    }
  });
}
