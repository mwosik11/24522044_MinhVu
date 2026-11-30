// [LAB5][Ex 3.2] Human-in-the-loop: <dialog> native thay window.confirm; nội dung hiển thị qua JSX (tự escape, chống XSS)
import { useEffect, useId, useRef, useState } from 'react';
import { subscribeConsent } from '../lib/consent.js';
import './ConsentDialog.css';

export function ConsentDialog() {
  const titleId = useId();
  const dialogRef = useRef(null);
  const [request, setRequest] = useState(null);

  useEffect(
    () =>
      subscribeConsent((incoming) => {
        setRequest((current) => {
          if (current) {
            incoming.resolve(false); // đang có yêu cầu khác thì từ chối yêu cầu mới
            return current;
          }
          return incoming;
        });
      }),
    [],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (request && !dialog.open) dialog.showModal();
    if (!request && dialog.open) dialog.close();
  }, [request]);

  const settle = (approved) => {
    request?.resolve(approved);
    setRequest(null);
  };

  return (
    <dialog
      ref={dialogRef}
      className="consent"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        settle(false); // phím Esc = từ chối
      }}
    >
      <h2 id={titleId}>AI agent cần bạn xác nhận</h2>
      <p className="consent__message">{request?.message}</p>
      <p className="consent__actions">
        <button type="button" className="btn" autoFocus onClick={() => settle(false)}>Từ chối</button>
        <button type="button" className="btn consent__approve" onClick={() => settle(true)}>Đồng ý gửi</button>
      </p>
    </dialog>
  );
}