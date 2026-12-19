import { Router } from 'express';

/**
 * Simulated LLM token stream (Server-Sent Events). No API key needed: the point of the exercise
 * is the CLIENT — how it renders 300+ tokens without hurting Interaction to Next Paint.
 */
export const SUMMARY_TEXT =
  'Tóm tắt bằng chứng: ảnh được tải lên đã qua kiểm tra chữ ký tệp (magic bytes) và khớp định dạng khai báo. ' +
  'Không phát hiện mã thực thi, đoạn script hay dữ liệu bị nối thêm sau điểm kết thúc ảnh. ' +
  'Hệ thống lưu mã băm SHA-256 để đối chiếu, phục vụ tệp với tiêu đề nosniff và chính sách CSP sandbox. ' +
  'Khuyến nghị: lưu trữ bản gốc trên kho lưu trữ có ký URL ngắn hạn, ghi nhật ký kiểm duyệt bất biến, ' +
  'và yêu cầu người kiểm duyệt xác nhận trước khi công bố bằng chứng ra công chúng. ' +
  'Mọi kết luận do AI tạo ra chỉ mang tính tham khảo và cần con người thẩm định lại.';

/** Split into word-ish tokens that keep their trailing space, like real model deltas. */
export function tokenize(text: string): string[] {
  return text.match(/\S+\s*/g) ?? [];
}

export function aiStreamRouter(intervalMs: number): Router {
  const router = Router();
  router.get('/summary', (req, res) => {
    res.set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();

    const tokens = tokenize(SUMMARY_TEXT);
    let index = 0;
    let closed = false;
    const send = () => {
      if (closed) return;
      if (index >= tokens.length) {
        res.write(`event: done\ndata: ${JSON.stringify({ tokens: tokens.length })}\n\n`);
        res.end();
        return;
      }
      res.write(`data: ${JSON.stringify({ t: tokens[index] })}\n\n`);
      index += 1;
      timer = setTimeout(send, intervalMs);
    };
    let timer = setTimeout(send, 0);
    req.on('close', () => {
      closed = true;
      clearTimeout(timer);
    });
  });
  return router;
}