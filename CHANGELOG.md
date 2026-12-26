# Changelog

All notable changes to `webcvt` are documented in this file. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.3.1] — 2026-12-27

A fix release. All 35 public packages move together to 0.3.1. What you will notice after upgrading from 0.3.0:

- **HEIC works in real browsers**, including 48 MP iPhone photos: the default limit is now 52 MP.
- **JPEG and WebP files are much smaller** when you don't pass `quality`: JPEG is written at 0.92, WebP at 0.80.
- **WebP without `quality` is now lossy.** It used to come out lossless; pass `quality: 1` to keep that.
- **`api-server` converts text formats** (SRT, JSON, CSV, …) that it used to refuse with 415. Broken text input now reaches the parser, so it is answered with 500 and the parser's error code.

### Fixed

- **`@catlabtech/webcvt-image-heic`** — HEIC/HEIF → PNG/JPEG/WebP failed in every real browser with `Failed to execute 'putImageData' … parameter 1 is not of type 'ImageData'`. `decodeHeic()` returned a plain object typed as `ImageData`; it now returns a real `ImageData` wherever the platform has one. Where there is no `ImageData` (Node), the result is unchanged: a plain `{ data, width, height, colorSpace }` object.
- **JPEG and WebP output far too large when `quality` is omitted** — `OffscreenCanvas` encodes an omitted quality at 1.0, so a 2.2 MB HEIC photo became a 9.0 MB JPEG. The shared `canvasToBlob()` in `@catlabtech/webcvt-image-canvas` now uses JPEG 0.92 and WebP 0.80, Chrome's own `<canvas>` defaults, on both kinds of canvas. This reaches every package that writes JPEG or WebP through a canvas: `image-canvas`, `image-heic`, `image-jsquash-avif`, `image-jsquash-jxl`, `image-jsquash-mozjpeg` (WebP) and `image-svg`, which now shares the helper instead of keeping a copy. **Behaviour change:** WebP without a `quality` used to come out lossless; pass `quality: 1` to keep that. An explicit `quality`, including `0` and `1`, is used as given, and PNG is unaffected.
- **`@catlabtech/webcvt-image-heic`** — 48 MP iPhone photos (8064×6048) were refused. The default pixel cap is now 52 MP instead of 40 MP, which also covers 50 MP phones; larger images are still refused before any pixel is decoded. `HeicBackend({ maxPixels })` can now raise the cap, not only lower it, and `decodeHeic()` takes the same option.
- **`@catlabtech/webcvt-api-server`** — Text formats without magic bytes (SRT, JSON, CSV, …) always got a 415, because the server worked out the input format but did not pass it to `convert()`. File content still wins over a wrong filename or `Content-Type`. `text/plain` alone is answered with 400: two formats use it (`.env`, `.fwf`), so it does not say which one is meant.
- **`@catlabtech/webcvt-cli`** — Small files piped in (`cat data.json | webcvt --from json --to yaml - -`) were converted from the wrong bytes: Node keeps small chunks inside a larger shared buffer, and the CLI read the whole buffer. JSON failed to parse; SRT silently came out as an empty subtitle file. Files given by path were not affected.
- **Security audit (CI)** — Upgraded `examples/nextjs` (`next` 15.5.19 → 16.5.3, `react`/`react-dom` 18.3.1 → 19.3.1, resolving `sharp` → 0.35.6, `postcss` → 8.5.23, `nanoid` → 3.3.20, `source-map-js` → 1.3.0, `baseline-browser-mapping` → 2.11.46, `semver` → 7.8.6) and `@catlabtech/webcvt-api-server` (`hono` 4.12.27 → 4.13.28 in this repo; the published range stays `^4`, so your own `hono` version decides) so `pnpm audit --prod --audit-level high` (and `--prod` across all severities) passes with zero known vulnerabilities and no ignored advisories.

### Changed

- **Docs (`README.md`, `packages/transcode/README.md`)** — Updated published status from `v0.1.0` / `v0.2.0-prep` to `v0.3.0` (35 published packages on npm), removed the stale pre-release notice, corrected verifiable claims (77 registered formats in core, Mediabunny modularity, `CanvasBackend` browser requirement, and `transcode` video/container-audio support), and listed `@catlabtech/webcvt-transcode`. `docs/supported-formats.md` and `examples/vanilla-html` no longer say the packages are unpublished; the example now imports `@0.3.1`.
- **Docs, runtime support** — The docs no longer claim that every package runs in Node.js and Cloudflare Workers. Each group listed for Node.js was run there; EPUB and `data-text`'s XML parser are called out as needing `DOMParser`, and Workers as unverified. The Node.js guide's examples now use backends that work in Node.js, and the `email` and `epub` examples pass full descriptors for `txt`/`html`, which `convert()` does not accept as strings.
- **Docs, examples that failed when copied** — The CLI guide described image, audio and video conversions that cannot run in Node.js, and a `--quality` flag that does not exist; it is rewritten from what the CLI does, and the package now has a README. The `api-server` example uses backends that work in Node.js, and its README and description no longer claim Bun, Deno and Workers support, which is unverified. The `doc-pdf`, `comic`, `subtitle` and `backend-native` examples pass the `inputFormat` they need.

### Added

- **Real-browser image tests** — `pnpm --filter @catlabtech/webcvt-integration-tests test:browser` drives every image package's public API in Chrome with real files. The unit tests mock the canvas and `ImageData`, which is how the HEIC failure went unnoticed. Runs in CI.

## [0.3.0] — 2026-09-02

### The whole 0.2.x line on npm is broken; this release is the fix

`@catlabtech/webcvt-core@0.2.0` — the newest `core` on the registry until this release —
exports only:

    BackendRegistry, NoBackendError, UnsupportedFormatError, WebcvtError,
    convert, convertBatch, defaultRegistry, detectCapabilities, detectFormat,
    detectFormatWithHint, findByExt, findByMime, knownFormats, resolveFormat

`InputTooLargeError`, `EncodeNotImplementedError`, `RoundTripBackend`,
`createLazyWasmLoader` and `Backend.priority` are missing from it, and the
published `transcode` (all of 0.2.0/0.2.1/0.2.2), `container-mp4`,
`container-ogg`, `archive-zip`, `data-text`, `font` and `codec-webcodecs` all
import them. Every one of those is unbuildable from a clean install, and there
is no combination of published versions that works.

How it happened: `pnpm -r publish` skips a package whose version is already on
the registry. `core`'s version was never bumped, so it silently did not publish
while everything built against it did. `workspace:*` then froze the mistake in
place — pnpm expands it to the workspace's *exact* version at publish time, so
those packages depend on `"webcvt-core": "0.2.0"` and no later `core` can ever
satisfy them. Both are fixed here: `workspace:^` across all 35 packages, and a
uniform version so the set can only ship together.

Found 2026-09-02 through toolboxcat, whose CI fails `npm ci` + build with
`MISSING_EXPORT: InputTooLargeError`. It had been building only on a machine
whose `node_modules` still held an unpublished `core`.

**Every public package goes to 0.3.0**, not 0.2.1: `^0.2.0` consumers must not
silently roll onto this, because what they have now does not work and moving is
a deliberate step. Consumers pinned to `^0.2.x` need their range widened.

Publishing is one command — `git tag v0.3.0 && git push origin v0.3.0` — and
`.github/workflows/release.yml` does the rest. It is deliberately left untagged;
npm versions are permanent.

### Added

- **`@catlabtech/webcvt-core`** — `convert()` can now route the text formats (JSON/CSV/YAML/…), which have no magic bytes: new `ConvertOptions.inputFormat` (explicit ext/MIME/descriptor route) and `ConvertOptions.filename` (extension fallback when magic-byte detection fails), with automatic fallback to a `File` input's `.name`; `convertBatch` threads item names as filename hints. The input blob is re-typed to the resolved format via zero-copy `Blob.slice` so `Blob.type`-dispatching backends work with typeless browser Files. `UnsupportedFormatError` gains an optional hint sentence pointing at the two explicit routes.
- **`@catlabtech/webcvt-core`** — `Backend.priority` (optional, default 0): the registry now selects the highest-priority matching backend, with ties keeping registration order — specialized codecs win over generic any-in/any-out backends regardless of registration order. MozJPEG/OxiPNG/AVIF/JXL/HEIC backends rank 10, `ffmpeg-wasm` −10, `image-canvas` stays 0.
- **`@catlabtech/webcvt-data-text`** — cross-format conversion via a new value bridge (`bridge`, `canBridge`, `toPlain`, `fromPlain`): json / yaml / toml / csv / tsv / jsonl / ini / env inter-convert, all pairs, both directions (XML and FWF are excluded — no canonical plain-value mapping / not MIME-routable). Lossiness is explicit, never silent, with typed errors (`CrossFormatNotSupportedError`, `CrossFormatShapeError`, `CrossFormatValueError`): bigint→JSON only within ±(2^53−1), NaN/±Inf rejected for JSON targets, TOML datetimes render as ISO 8601 strings, nested values are shape errors in tabular/keyed targets. `text/plain` is only treated as ENV when the descriptor's ext is `env`. Identity conversions stay byte-for-byte unchanged.
- **`@catlabtech/webcvt-archive-zip`** — zip ↔ tar cross-container conversion (`zipToTar`, `tarToZip`, `canCrossContainers`): entry paths, directory structure, mtimes, and contents preserved; documented lossiness (zip→tar defaults Unix modes, drops the archive comment; tar→zip drops owner/mode, quantises mtimes to the MS-DOS 2-second grid). Encrypted zip entries and unsupported tar entry types are rejected with the existing typed errors; all input caps, decompression-bomb caps, and zip-slip guards apply on the new path. gz stays identity-only (compression wrapper, not an archive).
- **Uniform registration helpers** — every backend package now exports a one-line `registerXxx(registry = defaultRegistry)` helper (20 added; 8 packages already had one). The playground wires its backends through them.
- **`@catlabtech/webcvt-integration-tests`** (private, unpublished) — the first cross-package suite driving core `convert()`/`convertBatch` against real backends (containers, subtitle, data-text, archive, email, font): routing truth, input-format hints end-to-end, priority selection, batch index-alignment, negative paths, and Blob-MIME alignment. 26 tests.
- **`@catlabtech/webcvt-transcode`** — new WebCodecs transcode backend (`"webcodecs-transcode"`, priority 0): hardware-accelerated cross-format audio/video conversion in the browser with **no COOP/COEP requirement** (plain HTTPS — unlike multi-threaded ffmpeg.wasm). Audio: wav/mp3/aac/flac/opus-in-ogg (+ audio tracks extracted from mp4/m4a/webm/mkv) → wav / opus-in-ogg / opus-in-webm / aac-ADTS / flac. Video: **mp4 (H.264+AAC) → webm/mkv (VP9 or VP8 + Opus)** and webm/mkv re-encode; video-only output where the platform lacks `AudioEncoder` (Safari 16.4–18.7). Two-stage `canHandle` (static matrix → cached `isConfigSupported` probes on both decode and encode sides) so unsupported pairs fall through to `ffmpeg-wasm` instead of failing; `quality` maps to per-codec bitrate ladders; four-phase progress; abort closes codecs and `VideoFrame`s. 77 tests against mocked WebCodecs plus real container round-trips. Design note: `docs/design-notes/transcode.md`.
- **`@catlabtech/webcvt-codec-webcodecs`** — decoder-side probes `probeVideoDecoder` / `probeAudioDecoder` (mirroring the encoder probes).
- **`@catlabtech/webcvt-container-ogg`** — public `buildOpusHead` / `buildOpusTags` byte builders (round-trip-tested against the package's own parsers; the OpusHead bytes double as WebM `CodecPrivate`).
- **Playground** — WebCodecs transcode wired in behind a runtime capability check (no-ops where `VideoEncoder`/`AudioEncoder` are absent): mp4/webm/mkv → webm/mkv video conversion plus the audio matrix, all client-side.
- **Playground e2e** — real-browser transcode spec (`tests/transcode.spec.ts`, system Chrome via `channel: 'chrome'`): mp4 (H.264+AAC) → webm and mp3 → ogg (Opus) through the actual UI, asserting output magic bytes and that `webcodecs-transcode` (not the ffmpeg-wasm fallback) handled the conversion — the only coverage of the real (unmocked) WebCodecs path.

### Changed

- **`@catlabtech/webcvt-core`** — new `RoundTripBackend` base class plus generic `InputTooLargeError` / `EncodeNotImplementedError` bases; all nine `container-*` backends migrated onto them (−333 lines of duplicated boilerplate). Behavior, error codes, and messages are byte-identical — every container package's error classes now extend the core bases. Also new: `createLazyWasmLoader` (module singleton, double-checked load, dispose-race generation counter), powering the image wasm backends.
- **`@catlabtech/webcvt-image-canvas`** — now exports the shared pixel helpers (`imageDataToBlob`, `blobToImageData`, `createCanvas`, `canvasToBlob`); the four jsquash packages, `image-heic`, and `image-pdf` consume them instead of private copies (≈620 duplicated lines removed; lazy-wasm semantics unchanged).
- **`@catlabtech/webcvt-backend-wasm`** — format descriptors are now derived from core's `findByMime()` instead of a private map. Five drifted descriptions unified to core's canonical strings (e.g. `'Ogg Vorbis'` → `'Ogg'`, `'Waveform Audio'` → `'Waveform Audio File'`), and 14 formats formerly private to the allowlist were promoted into core `KNOWN_FORMATS` (mov, avi, flv, 3gp, wmv, f4v, opus, wma, aiff, psd, blp, dds, eps, jp2).

### Deprecated

- **`@catlabtech/webcvt-data-text`** — `UnsupportedFormatError` is renamed `DataTextUnsupportedFormatError` (the old name shadowed core's class with a different constructor, silently breaking cross-package `instanceof`). The old export remains as a deprecated alias.

### Fixed

- **`@catlabtech/webcvt-core`** — the registry docstring claimed backends self-register at import time; they never did. It now documents explicit registration and the priority/tie-break rules.
- **`@catlabtech/webcvt-data-text`** — package docs pointed cross-format users at `@catlabtech/webcvt-convert`, a package that does not exist.
- **`@catlabtech/webcvt-container-mp3`** — `canHandle` no longer claims mp3 → any-audio conversions it could only throw on (a placeholder awaiting the transcode backend, which now owns those routes); it is identity-only like the other containers.
- **Playground** — the progress bar and download card were visible before and during every conversion: `#progress-section`/`#result-section` set `display: grid`, which overrides the UA stylesheet's `[hidden] { display: none }`. A global `[hidden] { display: none !important; }` rule restores the `el.hidden` toggling the UI code always assumed.
- **Playground e2e** — the smoke spec had been unrunnable since the package went ESM (`__dirname` is undefined in module scope) and still pointed at `public/samples/` files long since replaced by inline base64 samples; it now uses the shared repo fixtures and an inline SRT.

## [0.2.0] — 2026-06-30

> **34 packages, 4,991 tests.** Adds the modern image codecs, HEIC, image→PDF, the
> full container second passes (DRM/CENC signalling, multi-program TS, multi-track
> WebM/MKV, MKV subtitles/chapters/tags, M2TS, AV1), and the Phase 7–9 packages
> (`email`, `doc-ebook-epub`, `font`, `doc-pdf`, `comic`, `backend-native`,
> `api-server`).

### Added

- **`@catlabtech/webcvt-api-server`** — an HTTP convert API built on **Hono**, so it runs on Node, Bun, Deno, and Cloudflare Workers. `createApiServer({ registry?, maxInputBytes?, basePath? })` returns a Hono app exposing `GET /health`, `GET /formats`, and `POST /convert` (multipart `file` + `to`, or a raw body with `?to=`). Streamed input-size-cap enforcement (413), permissive CORS, and a central error→status mapping (400 / 413 / 415 / 500) returning `{ error: { code, message } }`. No backends are auto-registered — the caller wires the backends it wants into the registry. `hono@4` (zero transitive deps) is the only new external dependency. **(Phase 9 — optional server tier)**
- **`@catlabtech/webcvt-backend-native`** — a **Node-only** server-side Backend that converts files by spawning native CLI tools (ffmpeg / pandoc / libreoffice / ghostscript) when they're installed — the escape hatch for formats the browser can't do (Office, markup docs, PDF/A). Declarative ext→ext routing table; `findTool` PATH probe with `WEBCVT_*` overrides; `NativeBackend.canHandle` is true only when the required tool is present. Security: `spawn(bin, argvArray)` only — never `shell: true` or a constructed command string; `crypto.randomUUID()` temp paths sanitised to `[a-z0-9]`; `finally` cleanup on every path; SIGKILL timeout. Consolidates the planned `server-pandoc`/`server-libreoffice`/`server-ghostscript` packages into one backend. Verified with a mocked `spawn` (no real binaries run). **(Phase 9 — optional server tier)**
- **`@catlabtech/webcvt-comic`** — comic-book archives. **CBZ** (a ZIP of images) is fully supported by composing `@catlabtech/webcvt-archive-zip` (unzip) and `@catlabtech/webcvt-doc-pdf` (`imagesToPdf`): `parseComic` returns natural-sorted image pages, and `ComicBackend` converts `cbz` → `pdf`. **CBR** (RAR) and **CB7** (7z) are detected by magic and rejected with a typed error (they need a RAR/7z wasm decoder — deferred). `cbz`/`cbr`/`cb7` added to the core registry + CBR/CB7 magic-byte detection. **(Phase 7 / Wave C)**
- **`@catlabtech/webcvt-doc-pdf`** — clean-room PDF (PDF 1.7 / ISO 32000-1), self-written with no `pdfjs`/`pdf-lib`. `imagesToPdf(images)` writes a multi-page PDF (one page per image; JPEG via DCTDecode, opaque grayscale/RGB PNG via FlateDecode + PNG predictor — synchronous), the building block for cbz→PDF. `parsePdfInfo(bytes)` is a bounded read-only reader returning the version, page count, and `/Info` metadata; `DocPdfBackend` exposes it as `pdf` → `json` (opt-in). PDF text/content-stream extraction is explicitly out of scope. **(Phase 8 / Wave D)**
- **`@catlabtech/webcvt-font`** — self-written, dependency-free font-container converter for **sfnt (TTF/OTF) ↔ WOFF 1.0**, clean-room from the OpenType/ISO 14496-22 + WOFF 1.0 specs. `parseSfnt`/`serializeSfnt` (recomputing table checksums + `head.checkSumAdjustment`), `parseWoff`/`serializeWoff` (per-table zlib via `Compression`/`DecompressionStream`), and `readFontMeta`. `FontBackend` converts `ttf`/`otf` ↔ `woff` (opt-in registration); the output extension follows the sfnt flavor (`OTTO` → `.otf`). `ttf`/`otf`/`woff` added to the core registry + magic-byte detection. Security: 64 MiB input cap, ≤4096 tables, per-table + cumulative decompression-bomb caps, bounds-checked offsets. WOFF 2.0 (`wOF2`) is rejected with a typed error (needs Brotli, absent from `DecompressionStream`); ttf↔otf outline/CFF conversion is out of scope. **(Phase 7 / Wave C)**
- **`@catlabtech/webcvt-epub`** — self-written read-only EPUB (EPUB 3.3 OCF + OPF) reader that composes `@catlabtech/webcvt-archive-zip` (zip-slip + decompression-bomb-safe unzip) and `@catlabtech/webcvt-data-text` (`parseXml` with DOCTYPE/ENTITY/XXE rejection). `parseEpub` yields metadata + ordered spine + manifest; `EpubBackend` converts `epub` → `txt` / `html` / `json` (opt-in registration). `detectFormat` disambiguates an EPUB from a plain ZIP by its uncompressed `mimetype` OCF marker. Security caps: 256 MiB input, ≤10k manifest / ≤5k spine items, 64 MiB output, depth-64 XML walk, `../` path-traversal rejection. **(Phase 7 / Wave C)**
- **`@catlabtech/webcvt-email`** — self-written EML (RFC 5322 + MIME) parser with zero runtime dependencies: header folding/unfolding, RFC 2047 encoded-words, multipart (depth-capped), base64 / quoted-printable transfer encodings, address-list parsing, and HTML→text. `EmailBackend` converts `eml` → `txt` / `json` (opt-in registration). Security caps (64 MiB input, ≤1000 headers, MIME depth ≤20, ≤1000 parts) and prototype-pollution-safe header maps. `eml` (`message/rfc822`) added to the core format registry. **(Phase 7 / Wave C)**
- **`@catlabtech/webcvt-container-mp4`** — typed `sidx` (Segment Index) and `mfra`/`tfra`/`mfro` (Movie Fragment Random Access) parsing (`Mp4File.sidx[]` / `Mp4File.mfra`); **read-only Common Encryption (CENC) signalling** — `pssh` + `sinf`/`frma`/`schm`/`tenc` surfaced on `Mp4File.protection` (`encv`/`enca` unwrapped so the track stays usable; no decryption).
- **`@catlabtech/webcvt-container-ts`** — M2TS (192-byte BDAV/AVCHD) support (`.m2ts`/`.mts` detected); **multi-program PAT** — `TsFile.programs[]` (all programs; `program` kept as the first for back-compat).
- **`@catlabtech/webcvt-container-webm`** / **`@catlabtech/webcvt-container-mkv`** — AV1 (`V_AV01`) video tracks (mkv derives the `av01.…` codec string); **multi-track** (multiple video/audio tracks). **`container-mkv`** additionally: subtitle tracks (`S_TEXT/UTF8`/`ASS`/`SSA`), `Chapters` (`MkvFile.chapters`), and `Tags` (`MkvFile.tags`).
- **`@catlabtech/webcvt-image-jsquash-jxl`** — JPEG XL (JXL) decode/encode backend via `@jsquash/jxl` (libjxl WASM): lazy wasm loading, typed errors, security caps (256 MiB / 25 MP), opt-in registration. Wired into the playground (PNG/JPEG/WebP ↔ JXL) and registered in core's format table. Royalty-free modern codec.
- **`@catlabtech/webcvt-image-jsquash-mozjpeg`** — high-quality JPEG decode/encode backend via `@jsquash/jpeg` (MozJPEG WASM): smaller JPEGs (trellis quantisation, progressive). Same lazy-load / typed-error / security-cap design as the other jsquash backends. Overlaps `image-canvas` for `image/jpeg` (register one).
- **`@catlabtech/webcvt-image-jsquash-oxipng`** — lossless PNG optimisation / encoding backend via `@jsquash/oxipng` (OxiPNG WASM): re-compresses existing PNGs or encodes pixels to a smaller PNG than canvas. Overlaps `image-canvas` for `image/png` (register one).
- **`@catlabtech/webcvt-image-pdf`** — wrap an image into a one-page PDF via a clean-room PDF writer (zero runtime dependencies): JPEG embedded losslessly via `DCTDecode`, other formats via Flate-compressed `DeviceRGB` + alpha soft mask. Added `pdf`/`document` to core's format table and wired JPEG/PNG/WebP/GIF/BMP → PDF into the playground.
- **`@catlabtech/webcvt-image-heic`** — HEIC/HEIF **decode** backend via `libheif-js` (libheif WASM): turn iPhone/iPad photos into PNG/JPEG/WebP entirely client-side. Lazy wasm loading, typed errors, security caps (256 MiB / 40 MP), opt-in registration; decode-only (libheif-js has no encoder). Wired into the playground (HEIC/HEIF → JPEG/PNG/WebP) with the `libheif-js/wasm-bundle` codec lazy-loaded only on first HEIC conversion.
- **`@catlabtech/webcvt-core`** — `detectFormat` now disambiguates the shared ISOBMFF `ftyp` box by brand, so HEIC / HEIF / AVIF are no longer mis-detected as MP4; `heic`/`heif` added to the known-format registry.
- **`apps/playground`** — AVIF wired in (PNG/JPEG/WebP ↔ AVIF) alongside JXL; Vite `worker.format: 'es'` so the `@jsquash` multithreaded wasm worker bundles.
- **`.github/workflows/deploy.yml`** — auto-deploy the playground + docs to Cloudflare Pages on push to `main` (replaces the manual `scripts/release.sh` wrangler step).
- **`@catlabtech/webcvt-core`** — `avif`, `jxl`, and `pdf` added to the known-format registry so they are discoverable via `findByExt` / `detectFormatWithHint`.
- **`@catlabtech/webcvt-core`** — `convertBatch(items, options, context)`: convert many files concurrently with a configurable concurrency cap, per-item error isolation (one failure never aborts the batch), index-aligned results, an overall `AbortSignal`, and per-item progress.
- **`apps/playground`** — multi-file **batch conversion**: drop several files to enter batch mode, pick one shared target format, convert all with a bounded concurrency pool + per-file status, then **download everything as a single ZIP** (bundled via `@catlabtech/webcvt-archive-zip`). One file still uses the single-file flow.
- **`.github/workflows/release.yml`** — tag-triggered npm publish workflow (`pnpm -r publish`) using a `NPM_TOKEN` repo secret.
- **`apps/docs`** — VitePress documentation site (guides, per-package reference, error-code reference); added `image-jsquash-avif`, `image-jsquash-jxl`, and `image-heic` package pages.
- **`examples/`** — runnable integrations: `react`, `nextjs`, `cloudflare-worker`, `vanilla-html` (alongside `node-subtitle`).
- **`@catlabtech/webcvt-image-jsquash-avif`** (`0.2.0-rc.0`) — first-pass AVIF encode/decode via `@jsquash` WASM.
- **`docs/supported-formats.md`** — consolidated supported-format / conversion matrix.

### Tests

- **Real-file regression tests** for the new Phase 7–8 packages: `font` (a real Ubuntu Mono TTF → sfnt parse + lossless WOFF round-trip), `doc-pdf` (real ffmpeg JPEG/PNG → multi-page PDF read back), and `comic` (real images → CBZ → PDF). Tiny real fixtures added under `tests/fixtures/{image,font}/` (the audio/video containers already parse committed `tests/fixtures/` clips). Validated the `doc-pdf` output against real poppler tools (`pdfinfo`/`pdftoppm` read *and* render it).

### Fixed

- **`@catlabtech/webcvt-codec-webcodecs`** — `VideoEncoder`/`AudioEncoder` now close the input `VideoFrame`/`AudioData` after encoding, matching the documented WebCodecs ownership contract (prevents GPU-frame leaks in transcode loops).
- **`@catlabtech/webcvt-image-legacy`** — TIFF LZW decoder rewritten from O(n²) (per-entry `concat`) to a linear prefix/suffix + stack decoder; identical output, no per-entry allocation.

### Security

- **`apps/playground`** — added a Content-Security-Policy plus `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy`; **`apps/docs`** — added nosniff / frame / referrer headers.
- **`apps/playground`** — `escHtml()` now also escapes single quotes.

## [0.1.0] — 2026-04-23

First public release. **22 packages, 3,970 tests, ~110,000 LOC.** Published to npm as `@catlabtech/webcvt-*@0.1.0`.

### Design guarantees

- **Browser-first.** Same code in Node.js and Cloudflare Workers.
- **Privacy by default.** Files never leave the device. Zero network requests during conversion.
- **Clean-room implementation.** Every container/codec/format specification parsed from official specs; no porting from ffmpeg, gpac, MP4Box, Bento4, or any other third-party implementation.
- **Typed errors everywhere.** Every failure is a `WebcvtError` subclass with a `UPPER_SNAKE_CASE` code — zero bare `throw new Error(...)` in production code.
- **Every byte audited.** Parsers reject adversarial inputs via per-format security caps; integer overflows guarded; bounds checks before subarray; emulation bytes preserved; no silent data corruption.

### Added — foundation

- **`@catlabtech/webcvt-core`** — public API + types + format detector + backend registry + capability probe. `convert(blob, { format })` dispatches to registered backends. `detectFormat()` (magic bytes) + `detectFormatWithHint()` (filename fallback for text formats).
- **`@catlabtech/webcvt-codec-webcodecs`** — hardware-accelerated encode/decode adapter for browser + Node 24+.
- **`@catlabtech/webcvt-backend-wasm`** — ffmpeg.wasm fallback (lazy-loaded 30 MB core; ~203 curated MIME pairs).
- **`@catlabtech/webcvt-test-utils`** — shared test fixtures + byte helpers.

### Added — audio + video containers

- **`@catlabtech/webcvt-container-wav`** — RIFF/WAV with WAVEFORMATEXTENSIBLE recognition.
- **`@catlabtech/webcvt-container-mp3`** — MPEG-1/2/2.5 Layer III, ID3v2/v1, Xing/LAME/VBRI tags.
- **`@catlabtech/webcvt-container-flac`** — native FLAC demux + serialize + WebCodecs decode.
- **`@catlabtech/webcvt-container-ogg`** — Ogg transport (Vorbis, Opus) with chaining.
- **`@catlabtech/webcvt-container-aac`** — AAC ADTS + AudioSpecificConfig.
- **`@catlabtech/webcvt-container-mp4`** — Classic + fragmented MP4 (DASH/HLS-CMAF/MSE); multi-track audio+video; video codecs avc1/avc3/hev1/hvc1/vp09/av01 with WebCodecs-ready codec strings; edit lists (AAC priming trim); iTunes-style metadata (udta/meta/ilst); keyframe detection via stss + trun sample_is_non_sync_sample; byte-equivalent round-trip for any parseable input.
- **`@catlabtech/webcvt-container-webm`** — WebM (VP8/VP9 + Opus/Vorbis).
- **`@catlabtech/webcvt-container-mkv`** — Matroska (H.264/HEVC/VP9 + AAC/FLAC/Opus/Vorbis).
- **`@catlabtech/webcvt-container-ts`** — MPEG-TS / HLS with H.264 + AAC ADTS.
- **`@catlabtech/webcvt-ebml`** — shared EBML primitives (RFC 8794).

### Added — images

- **`@catlabtech/webcvt-image-canvas`** — PNG/JPG/WebP/BMP/ICO via Canvas API + hand-rolled BMP/ICO writers.
- **`@catlabtech/webcvt-image-legacy`** — 11 formats: PBM/PGM/PPM/PFM/QOI/TIFF/TGA/XBM/PCX/XPM/ICNS. All hand-rolled parsers, byte-equivalent round-trip where the spec allows.
- **`@catlabtech/webcvt-image-animation`** — GIF, APNG, animated WebP.
- **`@catlabtech/webcvt-image-svg`** — SVG parse + Canvas rasterize with aggressive security gates (XXE, billion-laughs, external entity blocks).

### Added — archives + data + subtitles

- **`@catlabtech/webcvt-archive-zip`** — ZIP + POSIX ustar TAR + gzip envelope; bz2/xz routed to backend-wasm.
- **`@catlabtech/webcvt-data-text`** — 10 formats: JSON, JSONL, CSV, TSV, INI, ENV, TOML, FWF, XML, YAML. Aggressive security gates: billion-laughs + XXE (XML/YAML), prototype pollution (INI/ENV/YAML), depth bombs.
- **`@catlabtech/webcvt-subtitle`** — SRT, WebVTT, ASS, SSA, MicroDVD. Any pair round-trips.

### Added — CLI

- **`@catlabtech/webcvt-cli`** — `npx webcvt in out` Node CLI with optional-dep backend loader (16 entries). Exit codes, stdin/stdout binary I/O, 256 MiB input cap, hand-rolled argv parser (no CLI framework dep).

### Added — apps

- **`apps/playground`** — Cloudflare Pages demo site. Vanilla TypeScript + Vite; ~9.3 KB gz landing bundle + lazy format chunks; drag-drop conversion flow; zero network requests during conversion (verified via DevTools); COEP/COOP headers for WebCodecs + SharedArrayBuffer; 5 Playwright smoke tests. Live at [`webcvt.pages.dev`](https://webcvt.pages.dev).

### Added — examples

- **`examples/node-subtitle`** — Minimal Node.js SRT → VTT conversion, ~15 LOC.

### Infrastructure

- **Monorepo**: pnpm 9 workspace + turborepo build graph + biome + vitest.
- **Test coverage**: 3,970 tests passing; per-package thresholds ≥80% branches.
- **CI**: GitHub Actions on Node 20 + Node 22; `pnpm -r test`, `biome check .`, `test:coverage`.
- **Clean-room policy** documented in `plan.md §11`. Every parser cites its primary spec source and an explicit NOT-consulted list.
- **Security review** gate on every non-trivial commit via dedicated security-reviewer agent; typed errors for every validation path.

### Known limitations (documented, not bugs)

- `apps/playground`: no JPG sample button (synthetic sample wouldn't decode in browsers; drag your own file to test JPEG).
- MP4: `sidx`/`mfra` typed parse deferred (opaque round-trip works); DRM (`cenc`) deferred.
- data-text: TOON format not shipped (spec unclear for v0.1).
- Backend-wasm: full WebCodecs fallback wiring is present but curated MIME allowlist is conservative.
- Server-side Tier 3 (Office / pandoc / Ghostscript) deferred to Phase 9 / v0.x later.

### Not yet shipped

- JPEG XL / HEIC encode (Phase 6, v0.2+). AVIF encode/decode ships as a `0.2.0-rc` preview (see Unreleased).
- Font conversion (WOFF/WOFF2), EPUB, EML (Phase 7, v0.3+).
- PDF (Phase 8, v0.4+).

### Acknowledgements

Specifications consulted (primary sources only):

- ISO/IEC 14496-12 (ISOBMFF), 14496-14 (MP4), 14496-15 (AVC/HEVC in ISOBMFF)
- W3C WebCodecs Codec Registry
- VP-Codec-ISOBMFF, AV1-ISOBMFF binding specs
- DASH-IF "ISO BMFF Live Media Profile"
- RFC 2083 (PNG), RFC 8794 (EBML), RFC 3339 (date-time), RFC 5322 (EML), RFC 6350 (vCard)
- Apple QuickTime File Format Specification
- TOML v1.0.0, YAML 1.2.2, XML 1.0 Fifth Edition
- Netpbm, QOI, TIFF 6.0, Truevision Targa, PCX 5.0, X11 XBM/XPM, Apple ICNS
- FLAC format, Xiph Ogg, Matroska/WebM, ISO 13818-1 (MPEG-TS)

No code, algorithms, or byte patterns were copied from existing implementations (ffmpeg, gpac, MP4Box, Bento4, l-smash, shaka-packager, mp4box.js, jsquash, libwebp, libjpeg, xmldom, js-yaml, fast-xml-parser, or any other).
