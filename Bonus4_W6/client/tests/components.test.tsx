import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { AiSummary } from '../src/components/AiSummary';
import { SecurityDialog } from '../src/components/SecurityDialog';
import { UploadForm } from '../src/components/UploadForm';

const PNG_HEAD = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0]);
const okResult = {
  id: '3f0b6c1e-2f4a-4c8e-9d7a-1b2c3d4e5f60',
  type: 'image/png',
  bytes: 18,
  width: 4,
  height: 3,
  sha256: 'a'.repeat(64),
  url: '/api/v1/evidence/3f0b6c1e-2f4a-4c8e-9d7a-1b2c3d4e5f60',
};

function sseResponse(tokens: string[]): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const t of tokens) controller.enqueue(encoder.encode(`data: ${JSON.stringify({ t })}\n\n`));
      controller.enqueue(encoder.encode('event: done\ndata: {}\n\n'));
      controller.close();
    },
  });
  return new Response(body, { headers: { 'Content-Type': 'text/event-stream' } });
}

describe('<UploadForm />', () => {
  it('blocks a spoofed file before any network request and explains why', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<UploadForm />);
    const input = screen.getByLabelText('Ảnh (JPEG, PNG hoặc WebP)');
    await userEvent.upload(input, new File(['<html><script>alert(1)</script></html>'], 'cat.png', { type: 'image/png' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tải lên' }));
    expect(await screen.findByText(/không phải ảnh JPEG, PNG hay WebP/)).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveFocus();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('uploads a real image and shows what the server detected', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(okResult), { status: 201 }));
    const onUploaded = vi.fn();
    render(<UploadForm onUploaded={onUploaded} />);
    await userEvent.upload(screen.getByLabelText('Ảnh (JPEG, PNG hoặc WebP)'), new File([PNG_HEAD], 'ok.png', { type: 'image/png' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tải lên' }));
    expect(await screen.findByText('image/png')).toBeInTheDocument();
    expect(screen.getByText(/4×3px/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Ảnh bằng chứng vừa tải lên' })).toHaveAttribute('src', okResult.url);
    expect(onUploaded).toHaveBeenCalledWith(okResult);
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/evidence');
    expect(init.body).toBeInstanceOf(FormData);
  });

  it('shows the server rejection message (server is the authority)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ error: 'Rejected: 12 unexpected byte(s) after PNG IEND (polyglot payload)' }), { status: 415 }));
    render(<UploadForm />);
    await userEvent.upload(screen.getByLabelText('Ảnh (JPEG, PNG hoặc WebP)'), new File([PNG_HEAD], 'poly.png', { type: 'image/png' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tải lên' }));
    expect(await screen.findByText(/polyglot payload/)).toBeInTheDocument();
  });

  it('asks for a file when none is chosen', async () => {
    render(<UploadForm />);
    await userEvent.click(screen.getByRole('button', { name: 'Tải lên' }));
    expect(screen.getByText('Hãy chọn một ảnh trước.')).toBeInTheDocument();
  });
});

describe('<AiSummary /> — INP-safe streaming', () => {
  const tokens = Array.from({ length: 120 }, (_, i) => `từ${i} `);

  it('batched mode: all tokens arrive, with far fewer UI updates than tokens', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(sseResponse(tokens));
    render(<AiSummary />);
    await userEvent.click(screen.getByRole('button', { name: 'Tạo tóm tắt' }));
    await waitFor(() => expect(screen.getByTestId('ai-status')).toHaveTextContent('Đã tạo xong tóm tắt.'));
    expect(screen.getByTestId('ai-output')).toHaveTextContent(`từ0 từ1`);
    expect(screen.getByTestId('ai-output').textContent).toContain('từ119');
    const stats = screen.getByTestId('ai-stats');
    expect(Number(stats.dataset.tokens)).toBe(120);
    expect(Number(stats.dataset.updates)).toBeLessThan(20);
  });

  it('naive mode (comparison) costs one update per token', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(sseResponse(tokens));
    render(<AiSummary />);
    await userEvent.click(screen.getByRole('checkbox', { name: /từng token/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Tạo tóm tắt' }));
    await waitFor(() => expect(screen.getByTestId('ai-status')).toHaveTextContent('Đã tạo xong tóm tắt.'));
    expect(Number(screen.getByTestId('ai-stats').dataset.updates)).toBe(120);
  });

  it('the output is not a live region (no token-by-token announcements) and is aria-busy while streaming', () => {
    render(<AiSummary />);
    const output = screen.getByTestId('ai-output');
    expect(output).not.toHaveAttribute('aria-live');
    expect(output).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByTestId('ai-status')).toHaveAttribute('role', 'status');
  });

  it('reports HTTP errors', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('nope', { status: 503 }));
    render(<AiSummary />);
    await userEvent.click(screen.getByRole('button', { name: 'Tạo tóm tắt' }));
    expect(await screen.findByText(/Lỗi khi tạo tóm tắt\. HTTP 503/)).toBeInTheDocument();
  });

  it('aborts the request on unmount', async () => {
    let signal: AbortSignal | undefined;
    vi.spyOn(globalThis, 'fetch').mockImplementation((_u, init) => {
      signal = init?.signal ?? undefined;
      return new Promise(() => {});
    });
    const { unmount } = render(<AiSummary />);
    await userEvent.click(screen.getByRole('button', { name: 'Tạo tóm tắt' }));
    unmount();
    expect(signal?.aborted).toBe(true);
  });
});

describe('<SecurityDialog /> — no keyboard trap', () => {
  it('opens, closes with the button and returns focus to the opener', async () => {
    render(<SecurityDialog />);
    const opener = screen.getByRole('button', { name: 'Xem các lớp bảo vệ' });
    await userEvent.click(opener);
    const dialog = screen.getByRole('dialog', { hidden: true });
    expect(dialog).toHaveAttribute('open');
    expect(dialog).toHaveAccessibleName('Các lớp bảo vệ đang bật');
    await userEvent.click(screen.getByRole('button', { name: 'Đóng', hidden: true }));
    expect(dialog).not.toHaveAttribute('open');
    expect(opener).toHaveFocus();
  });
});

describe('<App />', () => {
  it('has a skip link, one h1 and a main landmark', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: 'Bỏ qua đến nội dung chính' })).toHaveAttribute('href', '#main');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('main')).toBeInTheDocument();
  });
});