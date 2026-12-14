import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { apiRequest, ApiError } from '../src/lib/apiClient';
import { uploadToStorage, UploadError } from '../src/lib/uploadToStorage';
import type { SignedUpload } from '../src/types/post';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('apiRequest', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('attaches the Bearer token and validates the response', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ ok: 1 }));
    vi.stubGlobal('fetch', fetchMock);
    const data = await apiRequest('/api/x', {
      method: 'POST',
      body: { a: 1 },
      schema: z.object({ ok: z.number() }),
      getToken: async () => 'tok.en.x',
    });
    expect(data).toEqual({ ok: 1 });
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer tok.en.x');
    expect(init.body).toBe('{"a":1}');
  });

  it('throws ApiError with the server message when !res.ok', async () => {
    vi.stubGlobal('fetch', async () => jsonResponse({ error: 'Validation failed', issues: [{ message: 'File exceeds the 5MB limit' }] }, 400));
    const err = await apiRequest('/api/x', { schema: z.unknown() }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 400, message: 'Validation failed: File exceeds the 5MB limit' });
  });

  it('handles non-JSON error bodies', async () => {
    vi.stubGlobal('fetch', async () => new Response('<html>Bad gateway</html>', { status: 502 }));
    await expect(apiRequest('/api/x', { schema: z.unknown() })).rejects.toMatchObject({ status: 502, message: 'HTTP 502' });
  });

  it('rejects responses that do not match the schema', async () => {
    vi.stubGlobal('fetch', async () => jsonResponse({ ok: 'yes' }));
    await expect(apiRequest('/api/x', { schema: z.object({ ok: z.number() }) })).rejects.toBeInstanceOf(ApiError);
  });

  it('fails fast with 401 when a token is required but the user is signed out', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(apiRequest('/api/x', { schema: z.unknown(), getToken: async () => null })).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

// ---- XMLHttpRequest test double -----------------------------------------
class FakeXHR {
  static last: FakeXHR;
  method = '';
  url = '';
  headers: Record<string, string> = {};
  body: unknown;
  status = 0;
  responseText = '';
  upload: { onprogress: ((e: ProgressEvent) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  constructor() {
    FakeXHR.last = this;
  }
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send(body: unknown) {
    this.body = body;
  }
  abort() {
    this.onabort?.();
  }
  progress(loaded: number, total: number) {
    this.upload.onprogress?.({ lengthComputable: true, loaded, total } as ProgressEvent);
  }
  respond(status: number, text = '') {
    this.status = status;
    this.responseText = text;
    this.onload?.();
  }
}

describe('uploadToStorage', () => {
  afterEach(() => vi.unstubAllGlobals());
  const file = new File(['abc'], 'p.png', { type: 'image/png' });

  const r2: SignedUpload = {
    provider: 'r2',
    method: 'PUT',
    uploadUrl: 'https://b.r2.cloudflarestorage.com/k?sig',
    headers: { 'Content-Type': 'image/png' },
    publicUrl: 'https://cdn.example/k.png',
    key: 'k.png',
    expiresIn: 120,
  };

  it('PUTs the raw file to the presigned URL with progress and resolves the CDN URL', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXHR);
    const onProgress = vi.fn();
    const promise = uploadToStorage(r2, file, { onProgress });
    const xhr = FakeXHR.last;
    expect([xhr.method, xhr.url, xhr.headers, xhr.body]).toEqual(['PUT', r2.uploadUrl, { 'Content-Type': 'image/png' }, file]);
    xhr.progress(1, 4);
    xhr.respond(200);
    await expect(promise).resolves.toBe('https://cdn.example/k.png');
    expect(onProgress).toHaveBeenCalledWith(25);
    expect(onProgress).toHaveBeenLastCalledWith(100);
  });

  it('POSTs a native FormData to Cloudinary and resolves secure_url', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXHR);
    const promise = uploadToStorage(
      {
        provider: 'cloudinary',
        method: 'POST',
        uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload',
        fields: { api_key: '1', timestamp: '2', signature: 'sig', public_id: 'evidence-feed/u/x' },
        expiresIn: 3600,
      },
      file,
    );
    const xhr = FakeXHR.last;
    const form = xhr.body as FormData;
    expect(form).toBeInstanceOf(FormData);
    expect(form.get('signature')).toBe('sig');
    expect(form.get('file')).toBeInstanceOf(File);
    expect(xhr.headers['Content-Type']).toBeUndefined(); // browser sets the multipart boundary
    xhr.respond(200, JSON.stringify({ secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/x.png' }));
    await expect(promise).resolves.toMatch(/^https:\/\/res\.cloudinary\.com/);
  });

  it('rejects on storage errors and on abort', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXHR);
    const failing = uploadToStorage(r2, file);
    FakeXHR.last.respond(403);
    await expect(failing).rejects.toThrow(/HTTP 403/);

    const controller = new AbortController();
    const aborted = uploadToStorage(r2, file, { signal: controller.signal });
    controller.abort();
    await expect(aborted).rejects.toMatchObject({ aborted: true });
    await expect(uploadToStorage(r2, file, { signal: controller.signal })).rejects.toBeInstanceOf(UploadError);
  });
});