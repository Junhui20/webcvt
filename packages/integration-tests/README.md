# @catlabtech/webcvt-integration-tests

Private, never-published package. It exists to close one gap in the monorepo's
test coverage: **`@catlabtech/webcvt-core` cannot depend on backend packages**
(dependency direction), so core's public `convert()` / `convertBatch()` is never
exercised against real backends anywhere else in CI — every other package only
unit-tests itself.

Each suite here builds a fresh `BackendRegistry`, registers **real** backends,
and drives the **real** public pipeline (`convert()` / `convertBatch()`),
asserting on parsed output content wherever feasible (not merely "did not
throw").

## Backends covered

Only backends that run under Node + vitest **without any DOM/browser API** are
registered:

| Package | Backend | Exercised conversion(s) |
| --- | --- | --- |
| `container-wav` | `WavBackend` | wav → wav (identity re-mux) |
| `subtitle` | `SubtitleBackend` | srt → vtt |
| `data-text` | `DataTextBackend` | json ↔ yaml, csv → json, cross-format value bridge |
| `archive-zip` | `ArchiveBackend` | zip → zip (identity) |
| `email` | `EmailBackend` | eml → txt, eml → json |
| `font` | `FontBackend` | ttf → woff → ttf |

## Backends excluded (and why)

- **`image-canvas`, `image-jsquash-avif/jxl/mozjpeg/oxipng`, `image-heic`,
  `image-animation`, `image-svg`, `image-pdf`** — need browser APIs. Covered by the
  real-browser suite below instead.
- **`doc-ebook-epub`** — its EPUB reader parses `container.xml` / OPF via
  `data-text`'s `parseXml`, which calls the global **`DOMParser`**. There is no
  Node-native XML DOM, and happy-dom parses XML as HTML (wrong semantics), so the
  package's own unit tests stub `DOMParser`. EPUB therefore cannot be driven
  through the *real* pipeline in a Node environment. (Not a bug — it genuinely
  needs a DOM.)
- **`comic`, `doc-pdf`** — Node-safe in principle, but require valid binary
  page-image / PDF inputs; excluded to avoid committing binary fixtures. Left for
  a follow-up.
- **`image-legacy`** — Node-safe but identity/parse-only per format with binary
  fixtures; low cross-package integration value.
- **`backend-wasm`, `backend-native`, `codec-webcodecs`** — need ffmpeg /
  native / WebCodecs runtimes.

## Fixture strategy

Everything is constructed in-memory from tiny inputs — a 48-byte PCM WAV, a ZIP
built by `archive-zip`'s own `serializeZip`, and short EML / SRT / JSON strings.
The **only** committed binary reused is `tests/fixtures/font/UbuntuMono-R.ttf`
(a real sfnt cannot be meaningfully hand-forged).

The real-browser suite below is the exception: it converts real image files from
`tests/fixtures/image/`, including five added for it (`testsrc-64x64.heic`,
`testsrc-64x64.avif`, `anim-64x64.gif`, `anim-64x64.apng`, `anim-64x64.webp`).

## Running

```bash
pnpm turbo run test --filter=@catlabtech/webcvt-integration-tests
```

## Real-browser suite

`browser/` runs every image package's public API in real Chrome (Playwright), with
real files and no mocks. Node has no canvas and no `ImageData`, so unit tests have to
fake both, and a fake `putImageData` accepts objects the real one rejects.

```bash
pnpm build
pnpm --filter @catlabtech/webcvt-integration-tests test:browser
```

It uses the installed Google Chrome and tests the packages' built `dist/`. Options:

| Variable | Effect |
| --- | --- |
| `WEBCVT_SAMPLES=/some/folder` | also convert every image in that folder, e.g. your own phone photos |
| `WEBCVT_ISOLATED=1` | serve the page cross-origin isolated, which makes `@jsquash` use its multithreaded builds |
| `WEBCVT_CHROME=/path/to/chrome` | use this Chromium build instead of the installed Chrome |
