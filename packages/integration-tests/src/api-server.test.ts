/**
 * The HTTP API over real backends: the text formats have no magic bytes, so they
 * only convert if the server hands core the format it worked out from the request.
 */

import { createApiServer } from '@catlabtech/webcvt-api-server';
import { describe, expect, it } from 'vitest';

import { makeRegistry } from './_helpers.ts';

const SRT = '1\n00:00:01,000 --> 00:00:02,500\nHello\n';

const post = (contents: string, filename: string, type: string, to: string) => {
  const body = new FormData();
  body.append('file', new Blob([contents], { type }), filename);
  body.append('to', to);
  return createApiServer({ registry: makeRegistry() }).request('/convert', {
    method: 'POST',
    body,
  });
};

describe('api-server with real backends', () => {
  // application/octet-stream is what curl -F sends for both of these.
  it('srt → vtt', async () => {
    const res = await post(SRT, 'movie.srt', 'application/octet-stream', 'vtt');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/vtt');
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="movie.vtt"');
    expect(await res.text()).toMatch(/^WEBVTT[\s\S]*00:00:01\.000 --> 00:00:02\.500\nHello/);
  });

  it('json → yaml', async () => {
    const res = await post('{"name":"webcvt"}', 'data.json', 'application/octet-stream', 'yaml');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/yaml');
    expect((await res.text()).trim()).toMatch(/^"?name"?: "?webcvt"?$/);
  });

  it('a .txt file is refused instead of being read as .env', async () => {
    const res = await post('KEY=value', 'notes.txt', 'text/plain', 'json');
    expect(res.status).toBe(400);
  });
});
