import {
  type Backend,
  BackendRegistry,
  type ConvertOptions,
  type ConvertResult,
  type FormatDescriptor,
  WebcvtError,
  findByExt,
} from '@catlabtech/webcvt-core';
import { describe, expect, it } from 'vitest';
import { createApiServer } from './server.ts';

/** Deterministic output the fake backend emits, so tests can byte-compare. */
const FAKE_OUTPUT = new Uint8Array([0xca, 0x7c, 0xa7, 0x10, 0x42]);

/** A tiny deterministic backend: only handles bmp -> png. */
class FakeBackend implements Backend {
  readonly name = 'fake-test-backend';
  async canHandle(input: FormatDescriptor, output: FormatDescriptor): Promise<boolean> {
    return input.ext === 'bmp' && output.ext === 'png';
  }
  async convert(
    _input: Blob,
    output: FormatDescriptor,
    _options: ConvertOptions,
  ): Promise<ConvertResult> {
    return {
      blob: new Blob([FAKE_OUTPUT], { type: output.mime }),
      format: output,
      durationMs: 0,
      backend: this.name,
      hardwareAccelerated: false,
    };
  }
}

/** Backend that accepts anything but throws — used to exercise 500 mapping. */
class ThrowingBackend implements Backend {
  constructor(
    readonly name: string,
    private readonly error: unknown,
  ) {}
  async canHandle(): Promise<boolean> {
    return true;
  }
  async convert(): Promise<ConvertResult> {
    throw this.error;
  }
}

/** Bytes whose magic identifies them as a BMP image ("BM"). */
function bmpBytes(): Uint8Array {
  return new Uint8Array([0x42, 0x4d, 0x10, 0x00, 0x00, 0x00, 0x00, 0x00]);
}

function makeApp(backend: Backend = new FakeBackend(), maxInputBytes?: number) {
  const registry = new BackendRegistry();
  registry.register(backend);
  return createApiServer({ registry, maxInputBytes });
}

function bmpFormData(to: string, filename = 'test.bmp'): FormData {
  const fd = new FormData();
  fd.append('file', new Blob([bmpBytes()], { type: 'image/bmp' }), filename);
  fd.append('to', to);
  return fd;
}

function toBytes(buf: ArrayBuffer): number[] {
  return Array.from(new Uint8Array(buf));
}

describe('GET /health', () => {
  it('returns 200 with an ok status and a permissive CORS header', async () => {
    const res = await makeApp().request('/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
  });
});

describe('GET /formats', () => {
  it('returns an array of known formats with ext/mime/category', async () => {
    const res = await makeApp().request('/formats');
    expect(res.status).toBe(200);
    const body = (await res.json()) as Array<{ ext: string; mime: string; category: string }>;
    expect(Array.isArray(body)).toBe(true);
    expect(body.length).toBeGreaterThan(0);
    const png = body.find((f) => f.ext === 'png');
    expect(png).toMatchObject({ ext: 'png', mime: 'image/png', category: 'image' });
  });
});

describe('POST /convert (multipart)', () => {
  it('converts bmp -> png and returns the bytes with the right headers', async () => {
    const res = await makeApp().request('/convert', { method: 'POST', body: bmpFormData('png') });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/png');
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="test.png"');
    expect(res.headers.get('x-webcvt-backend')).toBe('fake-test-backend');
    expect(toBytes(await res.arrayBuffer())).toEqual(Array.from(FAKE_OUTPUT));
  });

  it('derives the download name from a filename without an extension', async () => {
    const res = await makeApp().request('/convert', {
      method: 'POST',
      body: bmpFormData('png', 'noext'),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="noext.png"');
  });

  it('returns 400 when the file field is missing', async () => {
    const fd = new FormData();
    fd.append('to', 'png');
    const res = await makeApp().request('/convert', { method: 'POST', body: fd });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
  });

  it('returns 400 when the to field is missing', async () => {
    const fd = new FormData();
    fd.append('file', new Blob([bmpBytes()], { type: 'image/bmp' }), 'test.bmp');
    const res = await makeApp().request('/convert', { method: 'POST', body: fd });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
  });

  it('returns 415 when no backend handles the pair', async () => {
    const res = await makeApp().request('/convert', { method: 'POST', body: bmpFormData('gif') });
    expect(res.status).toBe(415);
    expect(await res.json()).toMatchObject({ error: { code: 'NO_BACKEND' } });
  });

  it('returns 415 when the target format is unknown', async () => {
    const res = await makeApp().request('/convert', { method: 'POST', body: bmpFormData('zzz') });
    expect(res.status).toBe(415);
    expect(await res.json()).toMatchObject({ error: { code: 'UNSUPPORTED_FORMAT' } });
  });
});

describe('POST /convert (raw body)', () => {
  it('converts a raw body with ?to= and Content-Type', async () => {
    const res = await makeApp().request('/convert?to=png', {
      method: 'POST',
      body: bmpBytes(),
      headers: { 'content-type': 'image/bmp' },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/png');
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="output.png"');
    expect(toBytes(await res.arrayBuffer())).toEqual(Array.from(FAKE_OUTPUT));
  });

  it('returns 400 when ?to= is missing', async () => {
    const res = await makeApp().request('/convert', {
      method: 'POST',
      body: bmpBytes(),
      headers: { 'content-type': 'image/bmp' },
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
  });

  it('returns 400 when the raw body is empty', async () => {
    const res = await makeApp().request('/convert?to=png', {
      method: 'POST',
      body: new Uint8Array(0),
      headers: { 'content-type': 'image/bmp' },
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
  });

  it('returns 400 when the input format cannot be detected', async () => {
    const res = await makeApp().request('/convert?to=png', {
      method: 'POST',
      body: new Uint8Array([0x00, 0x11, 0x22, 0x33]),
      headers: { 'content-type': 'application/octet-stream' },
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
  });

  it('returns 400 when there is no usable Content-Type and no magic match', async () => {
    // A parameter-only Content-Type carries no mime, so detection has nothing
    // to fall back to and the request is rejected as undetectable.
    const res = await makeApp().request('/convert?to=png', {
      method: 'POST',
      body: new Uint8Array([0x00, 0x11, 0x22, 0x33]),
      headers: { 'content-type': ';charset=utf-8' },
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
  });
});

describe('POST /convert (which input format reaches the backend)', () => {
  /** Accepts every pair and records how the input was routed. */
  function recordingApp() {
    const seen: Array<{ ext: string; type: string }> = [];
    let ext = '';
    const app = makeApp({
      name: 'recorder',
      async canHandle(input) {
        ext = input.ext;
        return true;
      },
      async convert(input, output) {
        seen.push({ ext, type: input.type });
        return {
          blob: new Blob([FAKE_OUTPUT]),
          format: output,
          durationMs: 0,
          backend: 'recorder',
          hardwareAccelerated: false,
        };
      },
    });
    return { app, seen };
  }

  const TEXT = new TextEncoder().encode('no magic bytes in here');

  const multipart = (bytes: Uint8Array<ArrayBuffer>, filename: string, type: string) => {
    const body = new FormData();
    body.append('file', new Blob([bytes], { type }), filename);
    body.append('to', 'png');
    return { path: '/convert', init: { method: 'POST', body } };
  };
  const raw = (bytes: Uint8Array<ArrayBuffer>, type: string) => ({
    path: '/convert?to=png',
    init: { method: 'POST', body: bytes, headers: { 'content-type': type } },
  });

  it.each([
    ['text file, by filename', multipart(TEXT, 'a.srt', 'application/octet-stream'), 'srt'],
    ['text file, by Content-Type', multipart(TEXT, 'upload', 'application/json'), 'json'],
    ['raw text body, by Content-Type', raw(TEXT, 'application/x-subrip'), 'srt'],
    ['Content-Type parameters are ignored', raw(TEXT, 'text/csv; charset=utf-8'), 'csv'],
    ['filename beats Content-Type', multipart(TEXT, 'a.srt', 'application/json'), 'srt'],
    ['content beats a wrong filename', multipart(bmpBytes(), 'a.srt', 'image/bmp'), 'bmp'],
    ['content beats a wrong Content-Type', raw(bmpBytes(), 'application/json'), 'bmp'],
    ['content beats both being wrong', multipart(bmpBytes(), 'a.json', 'text/csv'), 'bmp'],
    ['content is enough on its own', raw(bmpBytes(), 'application/octet-stream'), 'bmp'],
    ['content beats text/plain', multipart(bmpBytes(), 'a.txt', 'text/plain'), 'bmp'],
  ])('%s', async (_name, { path, init }, ext) => {
    const { app, seen } = recordingApp();
    const res = await app.request(path, init);
    expect(res.status).toBe(200);
    expect(seen).toEqual([{ ext, type: findByExt(ext)?.mime }]);
  });

  // text/plain is registered for both .env and .fwf: picking either would
  // "convert" any .txt file into nonsense and answer 200.
  it.each([
    ['multipart', multipart(TEXT, 'notes.txt', 'text/plain')],
    ['raw body', raw(TEXT, 'text/plain; charset=utf-8')],
    ['unknown label', multipart(TEXT, 'notes.xyz', 'application/x-unknown')],
  ])('refuses to guess from an ambiguous or unknown label: %s', async (_name, { path, init }) => {
    const { app, seen } = recordingApp();
    const res = await app.request(path, init);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
    expect(seen).toEqual([]);
  });

  it('still answers 415 when no backend takes the declared format', async () => {
    const { path, init } = raw(TEXT, 'application/json');
    const res = await makeApp().request(path, init);
    expect(res.status).toBe(415);
    expect(await res.json()).toMatchObject({ error: { code: 'NO_BACKEND' } });
  });
});

describe('POST /convert (input size cap)', () => {
  it('returns 413 when Content-Length exceeds the cap (fast path)', async () => {
    const res = await makeApp(new FakeBackend(), 8).request('/convert?to=png', {
      method: 'POST',
      body: new Uint8Array(64),
      headers: { 'content-type': 'image/bmp' },
    });
    expect(res.status).toBe(413);
    expect(await res.json()).toMatchObject({ error: { code: 'INPUT_TOO_LARGE' } });
  });

  it('returns 413 when a streamed body (no Content-Length) exceeds the cap', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(64));
        controller.close();
      },
    });
    const init = {
      method: 'POST',
      body: stream,
      headers: { 'content-type': 'application/octet-stream' },
      duplex: 'half',
    } as RequestInit & { duplex: 'half' };
    const res = await makeApp(new FakeBackend(), 8).request('/convert?to=png', init);
    expect(res.status).toBe(413);
    expect(await res.json()).toMatchObject({ error: { code: 'INPUT_TOO_LARGE' } });
  });
});

describe('error mapping for backend failures', () => {
  it('maps a thrown WebcvtError to 500 with its code', async () => {
    const backend = new ThrowingBackend('webcvt-thrower', new WebcvtError('BOOM', 'kaboom'));
    const res = await makeApp(backend).request('/convert', {
      method: 'POST',
      body: bmpFormData('png'),
    });
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ error: { code: 'BOOM', message: 'kaboom' } });
  });

  it('maps an unexpected Error to 500 with INTERNAL', async () => {
    const backend = new ThrowingBackend('plain-thrower', new Error('plain boom'));
    const res = await makeApp(backend).request('/convert', {
      method: 'POST',
      body: bmpFormData('png'),
    });
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ error: { code: 'INTERNAL', message: 'plain boom' } });
  });
});

describe('routing', () => {
  it('returns a JSON 404 for unknown routes', async () => {
    const res = await makeApp().request('/does-not-exist');
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('honors a custom basePath', async () => {
    const registry = new BackendRegistry();
    registry.register(new FakeBackend());
    const app = createApiServer({ registry, basePath: '/api' });

    const ok = await app.request('/api/health');
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ status: 'ok' });

    const missing = await app.request('/health');
    expect(missing.status).toBe(404);
  });

  it('mounts at the root when basePath is "/"', async () => {
    const registry = new BackendRegistry();
    registry.register(new FakeBackend());
    const app = createApiServer({ registry, basePath: '/' });
    const res = await app.request('/health');
    expect(res.status).toBe(200);
  });
});
