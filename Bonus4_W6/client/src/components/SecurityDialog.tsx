import { useRef } from 'react';

const ITEMS = [
  ['Chữ ký tệp', 'JPEG FF D8 FF, PNG 89 50 4E 47, WebP RIFF…WEBP; loại khai báo và đuôi tệp phải khớp.'],
  ['Không payload nối thêm', 'Từ chối dữ liệu sau IEND (PNG) hoặc sau EOI (JPEG): chặn tệp “polyglot”.'],
  ['Content-Security-Policy', "Chỉ cho phép script/style từ chính trang ('self'), cấm nhúng iframe, cấm plugin."],
  ['HSTS preload', 'Trình duyệt luôn dùng HTTPS trong 2 năm, kể cả tên miền con.'],
  ['nosniff', 'Trình duyệt không được đoán lại loại tệp do máy chủ khai báo.'],
  ['CORS allowlist', 'Chỉ các origin trong danh sách mới đọc được API; yêu cầu ghi từ origin lạ bị trả 403.'],
] as const;

/** Native <dialog>: focus is contained while open (not a trap: Esc and the Close button exit). */
export function SecurityDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button type="button" ref={opener} onClick={() => dialog.current?.showModal()}>
        Xem các lớp bảo vệ
      </button>
      <dialog ref={dialog} aria-labelledby="security-title" className="dialog" onClose={() => opener.current?.focus()}>
        <h2 id="security-title">Các lớp bảo vệ đang bật</h2>
        <dl className="checklist">
          {ITEMS.map(([term, detail]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{detail}</dd>
            </div>
          ))}
        </dl>
        <button type="button" className="primary" onClick={() => dialog.current?.close()}>
          Đóng
        </button>
      </dialog>
    </>
  );
}