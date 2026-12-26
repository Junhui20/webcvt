#!/usr/bin/env node
/**
 * Regenerate canonical reference fixtures using a pinned ffmpeg binary.
 *
 * Usage:
 *   pnpm fixtures              # everything
 *   pnpm fixtures image/       # only outputs whose path starts with "image/"
 *
 * Outputs go under tests/fixtures/. Existing files are overwritten. After
 * running, commit the changes — fixtures are part of the repo so CI does
 * not need ffmpeg installed.
 *
 * Why a pinned ffmpeg via ffmpeg-static instead of the system ffmpeg:
 *  - System ffmpeg version drift would silently change golden bytes
 *  - Contributors don't need to install ffmpeg locally to verify tests
 *  - Same version on Linux / macOS / Windows
 */
import { spawn } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..');
const fixturesRoot = join(repoRoot, 'tests', 'fixtures');

let ffmpegPath;
try {
  // ffmpeg-static is a devDep that ships a pinned native binary per platform.
  ({ default: ffmpegPath } = await import('ffmpeg-static'));
} catch (err) {
  console.error('ffmpeg-static is not installed. Run: pnpm add -Dw ffmpeg-static');
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}

if (!ffmpegPath) {
  console.error('ffmpeg-static did not resolve a binary path on this platform.');
  process.exit(1);
}

/**
 * Synthetic fixture catalog. Keep small — tens of KB total. Each fixture is
 * a 1-second 440 Hz sine wave at 44100 Hz mono, in various containers.
 *
 * Bumping ffmpeg-static version may change byte output for lossy formats.
 * Re-run this script and commit the new bytes when that happens.
 *
 * Platform note: AAC (`aac` encoder) and Ogg Vorbis (`libvorbis`) bytes can
 * also drift across host OS / arch because their psychoacoustic loops are
 * float-heavy and ffmpeg-static ships a different native binary per
 * platform. Tests that consume *.aac / *.ogg fixtures must therefore
 * structurally validate (ADTS sync word, Ogg page magic) rather than rely
 * on byte-equals comparisons against the committed bytes.
 */
const TESTSRC_PNG = join(fixturesRoot, 'image', 'testsrc-64x64.png');

/** Three 64x64 testsrc frames — input args shared by the animated image fixtures. */
const ANIMATED_INPUT = ['-f', 'lavfi', '-i', 'testsrc=duration=3:size=64x64:rate=1'];

const FIXTURES = [
  {
    out: 'audio/sine-1s-44100-mono.wav',
    args: [
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=1:sample_rate=44100',
      '-ac',
      '1',
      '-c:a',
      'pcm_s16le',
    ],
  },
  {
    out: 'audio/sine-1s-44100-mono.mp3',
    args: [
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=1:sample_rate=44100',
      '-ac',
      '1',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '128k',
    ],
  },
  {
    out: 'audio/sine-1s-44100-mono.flac',
    args: [
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=1:sample_rate=44100',
      '-ac',
      '1',
      '-c:a',
      'flac',
    ],
  },
  {
    out: 'audio/sine-1s-48000-stereo.wav',
    args: [
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=1:sample_rate=48000',
      '-ac',
      '2',
      '-c:a',
      'pcm_s16le',
    ],
  },
  {
    out: 'audio/sine-1s-44100-mono.aac',
    args: [
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=1:sample_rate=44100',
      '-ac',
      '1',
      '-c:a',
      'aac',
      '-profile:a',
      'aac_low',
      '-b:a',
      '96k',
    ],
  },
  {
    out: 'audio/sine-1s-44100-mono.ogg',
    args: [
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=1:sample_rate=44100',
      '-ac',
      '1',
      '-c:a',
      'libvorbis',
      '-b:a',
      '96k',
    ],
  },
  {
    out: 'audio/sine-1s-44100-mono.m4a',
    args: [
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=1:sample_rate=44100',
      '-ac',
      '1',
      '-c:a',
      'aac',
      '-profile:a',
      'aac_low',
      '-b:a',
      '96k',
      '-movflags',
      '+faststart',
    ],
  },
  {
    out: 'video/testsrc-1s-160x120-vp8-vorbis.webm',
    args: [
      '-f',
      'lavfi',
      '-i',
      'testsrc=duration=1:size=160x120:rate=10',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=1:sample_rate=44100',
      '-c:v',
      'libvpx',
      '-b:v',
      '100k',
      '-c:a',
      'libvorbis',
      '-b:a',
      '64k',
      '-shortest',
    ],
  },
  {
    out: 'video/testsrc-1s-160x120-h264-aac.mkv',
    args: [
      '-f',
      'lavfi',
      '-i',
      'testsrc=duration=1:size=160x120:rate=10',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=1:sample_rate=44100',
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-crf',
      '30',
      '-c:a',
      'aac',
      '-b:a',
      '64k',
      '-shortest',
      '-f',
      'matroska',
    ],
  },
  {
    out: 'video/testsrc-1s-160x120-h264-aac.mp4',
    args: [
      '-f',
      'lavfi',
      '-i',
      'testsrc=duration=1:size=160x120:rate=10',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=1:sample_rate=44100',
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-crf',
      '30',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '64k',
      '-shortest',
      '-movflags',
      '+faststart',
      '-f',
      'mp4',
    ],
  },
  {
    out: 'video/testsrc-1s-160x120-h264-aac.ts',
    args: [
      '-f',
      'lavfi',
      '-i',
      'testsrc=duration=1:size=160x120:rate=10',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=1:sample_rate=44100',
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-crf',
      '30',
      '-c:a',
      'aac',
      '-b:a',
      '64k',
      '-shortest',
      '-f',
      'mpegts',
    ],
  },
  // The still images are encoded FROM testsrc-64x64.png, so browser tests can
  // compare decoded pixels against that PNG.
  {
    out: 'image/testsrc-64x64.avif',
    args: ['-i', TESTSRC_PNG, '-c:v', 'libaom-av1', '-crf', '10', '-pix_fmt', 'yuv420p'],
  },
  {
    // ffmpeg has no HEIF muxer: encode one HEVC frame to MP4, then re-wrap it.
    out: 'image/testsrc-64x64.heic',
    args: [
      '-i',
      TESTSRC_PNG,
      '-c:v',
      'libx265',
      '-x265-params',
      'log-level=error:info=0',
      '-crf',
      '10',
      '-pix_fmt',
      'yuv420p',
      '-tag:v',
      'hvc1',
      '-f',
      'mp4',
    ],
    transform: (mp4) => hevcMp4ToHeic(mp4, 64, 64),
  },
  { out: 'image/anim-64x64.gif', args: ANIMATED_INPUT },
  { out: 'image/anim-64x64.apng', args: [...ANIMATED_INPUT, '-plays', '0'] },
  {
    out: 'image/anim-64x64.webp',
    args: [...ANIMATED_INPUT, '-c:v', 'libwebp_anim', '-lossless', '1', '-loop', '0'],
  },
];

// ---------------------------------------------------------------------------
// Minimal HEIF writer (ISO/IEC 23008-12): one hvc1 item, no tiles, no alpha
// ---------------------------------------------------------------------------

const u16 = (n) => Buffer.from([(n >> 8) & 0xff, n & 0xff]);
const u32 = (n) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
const box = (type, ...parts) => {
  const body = Buffer.concat(parts);
  return Buffer.concat([u32(body.length + 8), Buffer.from(type, 'latin1'), body]);
};
const fullBox = (type, flags, ...parts) => box(type, u32(flags), ...parts);

/** Payload of the first box with this type, found by its fourcc. */
function boxPayload(bytes, type) {
  const at = bytes.indexOf(type, 0, 'latin1');
  if (at < 4) throw new Error(`no ${type} box in ffmpeg output`);
  return bytes.subarray(at + 4, at - 4 + bytes.readUInt32BE(at - 4));
}

/** Re-wrap a single-frame HEVC MP4 (hvc1) as a HEIC still image. */
function hevcMp4ToHeic(mp4, width, height) {
  const hvcC = boxPayload(mp4, 'hvcC');
  const frame = boxPayload(mp4, 'mdat'); // already length-prefixed NAL units
  const ftyp = box('ftyp', Buffer.from('heic'), u32(0), Buffer.from('mif1heic'));
  const meta = (frameOffset) =>
    fullBox(
      'meta',
      0,
      fullBox('hdlr', 0, u32(0), Buffer.from('pict'), Buffer.alloc(12), Buffer.from([0])),
      fullBox('pitm', 0, u16(1)),
      // offset_size=4, length_size=4, base_offset_size=0; one item, one extent
      fullBox(
        'iloc',
        0,
        Buffer.from([0x44, 0x00]),
        u16(1),
        u16(1),
        u16(0),
        u16(1),
        u32(frameOffset),
        u32(frame.length),
      ),
      fullBox(
        'iinf',
        0,
        u16(1),
        box('infe', u32(0x02000000), u16(1), u16(0), Buffer.from('hvc1'), Buffer.from([0])),
      ),
      box(
        'iprp',
        box('ipco', box('hvcC', hvcC), fullBox('ispe', 0, u32(width), u32(height))),
        // item 1 -> property 1 (hvcC, essential) + property 2 (ispe)
        fullBox('ipma', 0, u32(1), u16(1), Buffer.from([2, 0x81, 0x02])),
      ),
    );
  const mdatStart = ftyp.length + meta(0).length + 8;
  return Buffer.concat([ftyp, meta(mdatStart), box('mdat', frame)]);
}

async function runFfmpeg(outputPath, args) {
  await mkdir(dirname(outputPath), { recursive: true });
  await rm(outputPath, { force: true });
  return new Promise((resolveFn, rejectFn) => {
    const proc = spawn(
      ffmpegPath,
      ['-y', '-hide_banner', '-loglevel', 'error', ...args, outputPath],
      {
        stdio: ['ignore', 'inherit', 'inherit'],
      },
    );
    proc.on('error', rejectFn);
    proc.on('exit', (code) => {
      if (code === 0) resolveFn();
      else rejectFn(new Error(`ffmpeg exited with code ${code} for ${outputPath}`));
    });
  });
}

console.log(`ffmpeg binary: ${ffmpegPath}`);
console.log(`fixtures root: ${fixturesRoot}\n`);

const only = process.argv[2] ?? '';
const selected = FIXTURES.filter((fixture) => fixture.out.startsWith(only));

for (const fixture of selected) {
  const outPath = join(fixturesRoot, fixture.out);
  console.log(`→ ${fixture.out}`);
  await runFfmpeg(outPath, fixture.args);
  if (fixture.transform) {
    await writeFile(outPath, fixture.transform(await readFile(outPath)));
  }
}

console.log(`\nGenerated ${selected.length} fixture(s). Commit changes if any.`);
