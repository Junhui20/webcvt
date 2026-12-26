# webcvt

> Browser-first, hardware-accelerated file conversion library. Convert anything in the browser, no upload required.

[![CI](https://github.com/Junhui20/webcvt/actions/workflows/ci.yml/badge.svg)](https://github.com/Junhui20/webcvt/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@catlabtech/webcvt-core?label=npm)](https://www.npmjs.com/package/@catlabtech/webcvt-core)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
![Node](https://img.shields.io/badge/node-%E2%89%A520-brightgreen)
![Status](https://img.shields.io/badge/status-v0.3.1-brightgreen)

![webcvt — convert files in your browser. No upload. Hardware-accelerated.](apps/playground/public/og-image.png)

## Status

**v0.3.1 is the current release on npm** (`@catlabtech/webcvt-*@0.3.1`, 2026-12-27). All **35 public packages** share the same version and use `workspace:^` so compatible patches resolve cleanly across the set (plus 2 private workspace packages: `test-utils` and `integration-tests`).

- **35 published packages** across images (10), audio/video containers (9), foundation & runtime backends (6), email/ebook/font/PDF/comic (5), archives/data/subtitles (3), and CLI/HTTP API (2)
- **v0.3.0 highlights**: WebCodecs-first `@catlabtech/webcvt-transcode` (audio + `mp4`/`webm`/`mkv` → `webm`/`mkv` video, no COOP/COEP required), `data-text` cross-format bridge, `archive-zip` ZIP ↔ TAR conversion, uniform `registerXxx()` helpers, and `ConvertOptions.inputFormat` / `filename` routing
- **v0.3.1 fixes**: HEIC conversion works in real browsers and accepts 48 MP iPhone photos, JPEG/WebP output is much smaller when `quality` is omitted, and `api-server` accepts text formats — see [`CHANGELOG.md`](./CHANGELOG.md)

See [`plan.md`](./plan.md) for the historical project plan,
[`CHANGELOG.md`](./CHANGELOG.md) for release notes, and
[`CONTRIBUTING.md`](./CONTRIBUTING.md) for how to contribute or resume work.

Try the live demo: **[webcvt.pages.dev](https://webcvt.pages.dev)** — drag a file, pick a format, download in-browser.

## What is it

A modular TypeScript library that converts files **in the browser**, using
Canvas and WebCodecs where available and `ffmpeg.wasm` only as a lazy-loaded
fallback. Canvas and WebCodecs backends target browsers.

These also run in Node.js:

- **Containers** — parse and re-mux; decoding or encoding the audio/video needs
  WebCodecs
- **Subtitles**, **archives**, **email**, and **fonts** (TTF ↔ WOFF)
- **`data-text`** — every format except XML parsing
- **PDF and comics** — `image-pdf` from JPEG; `doc-pdf` and CBZ → PDF from JPEG
  and non-interlaced grayscale or RGB PNG (no palette or alpha)
- **`api-server`** — with backends that work in Node.js
- **`backend-native`** — Node-only, drives installed CLI tools

EPUB and `data-text`'s XML parser need `DOMParser`, which browsers have and
Node.js does not. Cloudflare Workers have not been verified package by package.

`@catlabtech/webcvt-core` currently registers **77 format descriptors** across
images, audio/video containers, subtitles, data/text, archives, email, ebooks,
fonts, and PDF/comics (plus optional `backend-wasm` and Node-only
`backend-native` fallback paths).

### Browser requirements

- Pure-JS/Canvas conversions (most images, subtitles, data-text, archives) work
  in any modern browser with no special setup.
- Hardware-accelerated audio/video paths use **WebCodecs** where available.
- WASM backends that use threads / `SharedArrayBuffer` require the page to be
  **cross-origin isolated** — serve it with `Cross-Origin-Opener-Policy: same-origin`
  and `Cross-Origin-Embedder-Policy: require-corp` (see the playground's
  [`_headers`](./apps/playground/public/_headers)).

## Competitive positioning

| | ffmpeg.wasm | Transmute | Mediabunny | **webcvt** |
|---|---|---|---|---|
| Mode | browser | server (Docker) | browser | **browser-first** |
| Bundle | ~30 MB | N/A | modular (tree-shakable) | **modular per package (WASM lazy-loaded)** |
| HW accel | ❌ | ✅ native | ✅ | **✅ (WebCodecs)** |
| TS-native | ⚠️ | ❌ | ✅ | **✅** |
| Modular | ❌ | ❌ | ✅ | **✅** |
| Scope | AV only | 200+ formats (server tools) | AV only | **77 registered formats (images, AV, text, archives, docs)** |

## Packages

Live list grows as Phases complete. See [plan.md §3](./plan.md) for the full roadmap.

### Foundation

- `@catlabtech/webcvt-core` — public API, types, format detector, backend registry, capability probe
- `@catlabtech/webcvt-codec-webcodecs` — hardware-accelerated encode/decode adapter
- `@catlabtech/webcvt-transcode` — WebCodecs-first audio/video transcode backend (no COOP/COEP required)
- `@catlabtech/webcvt-backend-wasm` — ffmpeg.wasm fallback (lazy-loaded; ~203 MIME pairs)
- `@catlabtech/webcvt-backend-native` — **Node-only** server escape hatch: spawns ffmpeg/pandoc/libreoffice/ghostscript when installed (no shell; safe argv)
- `@catlabtech/webcvt-test-utils` *(workspace-private, not on npm)* — shared test fixtures + byte helpers

### Audio + video containers

- `@catlabtech/webcvt-container-wav` — RIFF/WAV
- `@catlabtech/webcvt-container-mp3` — MPEG-1/2/2.5 Layer III + ID3v2/v1 + Xing/LAME
- `@catlabtech/webcvt-container-flac` — FLAC (native)
- `@catlabtech/webcvt-container-ogg` — Ogg (Vorbis, Opus)
- `@catlabtech/webcvt-container-aac` — AAC ADTS
- `@catlabtech/webcvt-container-mp4` — M4A / MP4 (classic + fragmented; multi-track; avc1/avc3/hev1/hvc1/vp09/av01 + AAC; edit lists + iTunes metadata; sidx/mfra + CENC/DRM signalling)
- `@catlabtech/webcvt-container-webm` — WebM (VP8/VP9/AV1 + Opus/Vorbis; multi-track)
- `@catlabtech/webcvt-container-mkv` — Matroska (AVC/HEVC/VP9/AV1 + AAC/FLAC/Opus/Vorbis; multi-track + subtitle tracks + Chapters/Tags)
- `@catlabtech/webcvt-container-ts` — MPEG-TS / HLS + M2TS (H.264 + AAC ADTS; multi-program)
- `@catlabtech/webcvt-ebml` — shared EBML primitives (RFC 8794)

### Images

- `@catlabtech/webcvt-image-canvas` — PNG/JPG/WebP/BMP/ICO via Canvas API
- `@catlabtech/webcvt-image-svg` — SVG parse + Canvas rasterize (with aggressive security gates)
- `@catlabtech/webcvt-image-animation` — GIF + APNG + animated WebP
- `@catlabtech/webcvt-image-legacy` — PBM/PGM/PPM/PFM/QOI + TIFF + TGA + XBM + PCX + XPM + ICNS
- `@catlabtech/webcvt-image-jsquash-avif` — AVIF encode/decode via `@jsquash/avif` (libavif WASM)
- `@catlabtech/webcvt-image-jsquash-jxl` — JPEG XL encode/decode via `@jsquash/jxl` (libjxl WASM, royalty-free)
- `@catlabtech/webcvt-image-jsquash-mozjpeg` — smaller JPEGs via `@jsquash/jpeg` (MozJPEG WASM)
- `@catlabtech/webcvt-image-jsquash-oxipng` — lossless PNG optimise via `@jsquash/oxipng` (OxiPNG WASM)
- `@catlabtech/webcvt-image-heic` — HEIC/HEIF decode (iPhone photos → PNG/JPG/WebP) via `libheif-js` (libheif WASM)
- `@catlabtech/webcvt-image-pdf` — wrap an image into a one-page PDF (clean-room writer, zero deps)

### Archives + data + subtitles

- `@catlabtech/webcvt-archive-zip` — ZIP + POSIX ustar TAR + gzip
- `@catlabtech/webcvt-data-text` — JSON + JSONL + CSV + TSV + INI + ENV + TOML + FWF + XML + YAML
- `@catlabtech/webcvt-subtitle` — SRT/VTT/ASS/SSA/SUB/MPL

### Email + Ebook + Font

- `@catlabtech/webcvt-email` — EML (RFC 5322 + MIME) parser → text / JSON (self-written, zero deps; multipart, base64/QP, RFC 2047 encoded-words)
- `@catlabtech/webcvt-epub` — read-only EPUB (OCF + OPF) → text / HTML / JSON; composes `archive-zip` + `data-text` (no new parsing surface)
- `@catlabtech/webcvt-font` — sfnt (TTF/OTF) ↔ WOFF 1.0 container repackaging (self-written, zero deps; recomputes checksums; WOFF2 deferred)
- `@catlabtech/webcvt-doc-pdf` — clean-room multi-page image→PDF writer (`imagesToPdf`) + structural PDF read (page count + metadata); self-written, no pdfjs/pdf-lib
- `@catlabtech/webcvt-comic` — comic archives: CBZ → PDF (composes `archive-zip` + `doc-pdf`); CBR/CB7 detected, decode deferred (needs RAR/7z wasm)

### CLI + HTTP API

- `@catlabtech/webcvt-cli` — `npx @catlabtech/webcvt-cli` Node.js CLI for subtitles, data files and archives
- `@catlabtech/webcvt-api-server` — `createApiServer()` Hono app (`/convert`, `/formats`, `/health`), tested on Node.js; built on Hono's Fetch API for other runtimes (unverified)

### Planned

See [plan.md §6 Roadmap](./plan.md). Phases 1–9 are published on npm
(current version **v0.3.1**). Deferred third-party-wasm formats (MOBI/AZW ebooks, SQLite,
Parquet/Arrow, legacy-image wasm such as PSD/JP2, and RAR/7z comic decode) are
not implemented and remain optional future work.

## Quickstart

### Install

Install only the packages you need — packages are published on npm under
`@catlabtech/webcvt-*` (`v0.3.1`):

```bash
# Images in the browser (Canvas API):
npm install @catlabtech/webcvt-core @catlabtech/webcvt-image-canvas
# Subtitles (browser or Node.js):
npm install @catlabtech/webcvt-subtitle
# MP3 container parsing:
npm install @catlabtech/webcvt-core @catlabtech/webcvt-container-mp3
```

See the full [supported-formats matrix](./docs/supported-formats.md).

### Try it in the browser
[`apps/playground`](./apps/playground) — drag-drop any supported file,
pick a target format, download the result. Zero network requests. Or use the
hosted demo at **[webcvt.pages.dev](https://webcvt.pages.dev)**.

### Basic usage

```typescript
// Low-level parse/serialize API (pure JS — works in browsers and Node.js)
import { parseSrt, serializeVtt } from '@catlabtech/webcvt-subtitle';
const vtt = serializeVtt(parseSrt(srtString));
```

```typescript
// High-level convert() API (browser — CanvasBackend requires browser Canvas / OffscreenCanvas)
import { convert } from '@catlabtech/webcvt-core';
import { registerCanvasBackend } from '@catlabtech/webcvt-image-canvas';

registerCanvasBackend();
const result = await convert(pngBlob, { format: 'webp' });
```

Working examples in [`examples/`](./examples/).

## Development

```bash
pnpm install
pnpm build        # build all packages
pnpm test         # run all tests
pnpm typecheck
pnpm lint
```

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md). Every package follows the same
TDD + code-review + security-review pipeline.

## License

MIT © 2026 webcvt contributors.
