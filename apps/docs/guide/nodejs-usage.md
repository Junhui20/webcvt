# Node.js Usage

webcvt's pure-JS packages work in Node.js ≥ 20 — you register their backends against the same `defaultRegistry` as in the browser. Conversions that need a browser API do not work: Canvas (most image conversions), WebCodecs (audio/video decode and encode), and `DOMParser` (EPUB and XML parsing).

## Installation

```bash
npm i @catlabtech/webcvt-core @catlabtech/webcvt-subtitle
# Or with pnpm:
pnpm add @catlabtech/webcvt-core @catlabtech/webcvt-subtitle
```

## Basic conversion

```ts
import { readFile, writeFile } from 'node:fs/promises';
import { convert, defaultRegistry } from '@catlabtech/webcvt-core';
import { SubtitleBackend } from '@catlabtech/webcvt-subtitle';

// Register backend once
defaultRegistry.register(new SubtitleBackend());

// Read input file as a Blob
const input = new Blob([await readFile('subtitles.srt')]);

// Text formats have no magic bytes, so name the input format
const result = await convert(input, { inputFormat: 'srt', format: 'vtt' });

// Write output
await writeFile('subtitles.vtt', Buffer.from(await result.blob.arrayBuffer()));

console.log(`Done in ${result.durationMs}ms via ${result.backend}`);
```

## Multiple backends

Register several backends and the registry picks the first one that reports `canHandle()` as `true`:

```ts
import { readFile } from 'node:fs/promises';
import { convert, defaultRegistry } from '@catlabtech/webcvt-core';
import { DataTextBackend } from '@catlabtech/webcvt-data-text';
import { FontBackend } from '@catlabtech/webcvt-font';

defaultRegistry.register(new DataTextBackend());
defaultRegistry.register(new FontBackend());

const yaml = await convert(new Blob(['{"a":1}']), { inputFormat: 'json', format: 'yaml' });
const woff = await convert(new Blob([await readFile('font.ttf')]), { format: 'woff' });
```

## Direct parser / serializer usage

For subtitle and data-text packages, you can bypass the registry and call parsers directly:

```ts
import { parseSrt, serializeVtt } from '@catlabtech/webcvt-subtitle';
import { readFileSync } from 'node:fs';

const srtText = readFileSync('subtitles.srt', 'utf-8');
const track = parseSrt(srtText);
const vttText = serializeVtt(track);
```

## When to use the CLI instead

For simple one-off conversions in shell scripts, the CLI is more ergonomic than writing a Node.js script:

```bash
npx @catlabtech/webcvt-cli --from srt subtitles.srt subtitles.vtt
```

See [CLI usage](/guide/cli-usage) for details.

## Error handling

All webcvt errors extend `WebcvtError` and carry a `.code` property for programmatic handling:

```ts
import { convert, defaultRegistry, UnsupportedFormatError, NoBackendError } from '@catlabtech/webcvt-core';

try {
  const result = await convert(input, { format: 'xyz' });
} catch (err) {
  if (err instanceof UnsupportedFormatError) {
    console.error(`Format not supported: ${err.code}`);
  } else if (err instanceof NoBackendError) {
    console.error('No backend registered for this conversion');
  } else {
    throw err;
  }
}
```

See the [Error Codes reference](/reference/error-codes) for a full list.
