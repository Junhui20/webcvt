# @catlabtech/webcvt-api-server

An HTTP convert API for [webcvt](https://github.com/Junhui20/webcvt), built on [Hono](https://hono.dev). Tested on **Node.js**. Hono itself also supports Bun, Deno and Cloudflare Workers, but this package has not been verified there.

It's a library that exports a Hono app factory; you mount/serve it and register the backends you want.

## Install

```bash
npm install @catlabtech/webcvt-core @catlabtech/webcvt-api-server \
  @catlabtech/webcvt-subtitle @catlabtech/webcvt-data-text \
  hono @hono/node-server
```

## Usage

Save as `server.mjs` and run `node server.mjs`:

```typescript
import { serve } from '@hono/node-server';
import { defaultRegistry } from '@catlabtech/webcvt-core';
import { DataTextBackend } from '@catlabtech/webcvt-data-text';
import { SubtitleBackend } from '@catlabtech/webcvt-subtitle';
import { createApiServer } from '@catlabtech/webcvt-api-server';

// Register the backends you need. They must work in Node.js: the Canvas and
// WebCodecs backends (images, audio/video) need a browser.
defaultRegistry.register(new SubtitleBackend());
defaultRegistry.register(new DataTextBackend());

const app = createApiServer(); // uses defaultRegistry, 256 MiB cap
serve({ fetch: app.fetch, port: 8787 });
```

`createApiServer(options?)` — `options = { registry?, maxInputBytes?, basePath? }`.

Then, from another terminal:

```bash
printf '1\n00:00:01,000 --> 00:00:02,500\nHello\n' > in.srt
curl -F file=@in.srt -F to=vtt http://localhost:8787/convert -o out.vtt

# Or send the file as the request body
curl -H 'Content-Type: application/json' --data-binary '{"a":1}' 'http://localhost:8787/convert?to=yaml'
```

## Routes

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | `{ status: 'ok' }` |
| `GET` | `/formats` | Known formats (`ext`, `mime`, `category`, `description`) |
| `POST` | `/convert` | Convert a file — `multipart/form-data` with `file` + `to`, **or** a raw body with `?to=<ext>` and the input `Content-Type` |

The response is the converted bytes with the output `Content-Type` and a `Content-Disposition` attachment header.

The input format is worked out from the file's content first, then its filename, then its `Content-Type`. Text formats such as SRT and JSON have no signature in their content, so they need a filename or a specific `Content-Type`. `text/plain` alone is not enough: more than one format uses it.

## Errors

Errors are returned as `{ error: { code, message } }`:

| Status | When |
|---|---|
| **400** | `file` or `to` is missing, or the input format can't be worked out (including `text/plain` with no usable filename) |
| **413** | The input is over `maxInputBytes`. Enforced while streaming, so a lying `Content-Length` can't smuggle a large payload |
| **415** | The `to` format is unknown, or no registered backend handles the pair |
| **500** | The conversion failed. This includes damaged input: broken JSON sent as `application/json` returns 500 with code `JSON_PARSE_ERROR` |

> No backends are registered by default — every conversion returns 415 until you register backends into the registry you pass (or `defaultRegistry`).

## License

MIT
