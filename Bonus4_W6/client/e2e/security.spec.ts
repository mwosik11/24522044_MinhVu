import { expect, test } from '@playwright/test';
import { HTML_AS_PNG, makePng } from './helpers';

test.describe('security headers & CSP', () => {
  test('document ships the strict header set and no CSP violations occur', async ({ page }) => {
    const violations: string[] = [];
    page.on('console', (msg) => {
      if (/Content Security Policy|Refused to/i.test(msg.text())) violations.push(msg.text());
    });
    const response = await page.goto('/');
    const h = response?.headers() ?? {};
    expect(h['content-security-policy']).toContain("default-src 'self'");
    expect(h['content-security-policy']).toContain("script-src 'self'");
    expect(h['content-security-policy']).toContain("object-src 'none'");
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(h['content-security-policy']).not.toContain('unsafe-inline');
    expect(h['strict-transport-security']).toBe('max-age=63072000; includeSubDomains; preload');
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['referrer-policy']).toBe('no-referrer');
    expect(h['permissions-policy']).toContain('camera=()');
    expect(h['x-powered-by']).toBeUndefined();

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Tạo tóm tắt' }).click();
    await expect(page.getByTestId('ai-status')).toHaveText('Đã tạo xong tóm tắt.', { timeout: 15_000 });
    expect(violations).toEqual([]);
  });

  test('inline script injected into the page is blocked by CSP', async ({ page }) => {
    await page.goto('/');
    const ran = await page.evaluate(async () => {
      const w = window as unknown as { __pwned?: boolean };
      const s = document.createElement('script');
      s.textContent = 'window.__pwned = true';
      document.body.append(s);
      await new Promise((r) => setTimeout(r, 50));
      return w.__pwned === true;
    });
    expect(ran).toBe(false);
  });

  test('foreign-origin writes are refused and not granted CORS', async ({ request }) => {
    const res = await request.post('/api/v1/evidence', {
      headers: { Origin: 'https://evil.example' },
      multipart: { image: { name: 'a.png', mimeType: 'image/png', buffer: makePng(2, 2) } },
    });
    expect(res.status()).toBe(403);
    expect(res.headers()['access-control-allow-origin']).toBeUndefined();
  });
});

test.describe('magic-byte upload validation', () => {
  test('a real PNG uploads, is re-served with its sniffed type and a sandbox CSP', async ({ page, request }) => {
    await page.goto('/');
    await page.getByLabel('Ảnh (JPEG, PNG hoặc WebP)').setInputFiles({ name: 'evidence.png', mimeType: 'image/png', buffer: makePng(64, 48) });
    await page.getByRole('button', { name: 'Tải lên' }).click();
    const status = page.getByTestId('upload-status');
    await expect(status).toContainText('image/png');
    await expect(status).toContainText('64×48px');

    const img = page.getByRole('img', { name: 'Ảnh bằng chứng vừa tải lên' });
    await expect(img).toBeVisible();
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(64);

    const src = await img.getAttribute('src');
    const served = await request.get(src ?? '');
    expect(served.headers()['content-type']).toBe('image/png');
    expect(served.headers()['content-security-policy']).toContain('sandbox');
    expect(served.headers()['x-content-type-options']).toBe('nosniff');
  });

  test('HTML renamed to .png is stopped in the browser AND by the server', async ({ page, request }) => {
    await page.goto('/');
    let uploadRequests = 0;
    page.on('request', (r) => {
      if (r.url().endsWith('/api/v1/evidence') && r.method() === 'POST') uploadRequests += 1;
    });
    await page.getByLabel('Ảnh (JPEG, PNG hoặc WebP)').setInputFiles({ name: 'cat.png', mimeType: 'image/png', buffer: HTML_AS_PNG });
    await page.getByRole('button', { name: 'Tải lên' }).click();
    await expect(page.getByTestId('upload-status')).toContainText('không phải ảnh');
    expect(uploadRequests).toBe(0);

    // Bypassing the UI entirely (curl-style) must still fail: the server is the authority.
    const direct = await request.post('/api/v1/evidence', {
      multipart: { image: { name: 'cat.png', mimeType: 'image/png', buffer: HTML_AS_PNG } },
    });
    expect(direct.status()).toBe(415);
  });

  test('a PNG with a ZIP appended (polyglot) is rejected by the server', async ({ request }) => {
    const polyglot = Buffer.concat([makePng(4, 4), Buffer.from('PK\u0003\u0004payload')]);
    const res = await request.post('/api/v1/evidence', {
      multipart: { image: { name: 'poly.png', mimeType: 'image/png', buffer: polyglot } },
    });
    expect(res.status()).toBe(415);
    expect((await res.json()).error).toMatch(/IEND/);
  });
});