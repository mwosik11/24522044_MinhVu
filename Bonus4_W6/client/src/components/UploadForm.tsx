import { useId, useRef, useState, type FormEvent } from 'react';
import { uploadEvidence, type UploadResult } from '../lib/api';
import { precheck } from '../lib/clientSniff';

type Status =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'uploading' }
  | { kind: 'error'; message: string }
  | { kind: 'done'; result: UploadResult };

export function UploadForm({ onUploaded }: { onUploaded?: (result: UploadResult) => void }) {
  const inputId = useId();
  const hintId = useId();
  const messageId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const busy = status.kind === 'checking' || status.kind === 'uploading';

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = input.current?.files?.[0];
    if (!file) {
      setStatus({ kind: 'error', message: 'Hãy chọn một ảnh trước.' });
      input.current?.focus();
      return;
    }
    setStatus({ kind: 'checking' });
    const problem = await precheck(file);
    if (problem) {
      setStatus({ kind: 'error', message: problem });
      input.current?.focus();
      return;
    }
    setStatus({ kind: 'uploading' });
    try {
      const result = await uploadEvidence(file);
      setStatus({ kind: 'done', result });
      onUploaded?.(result);
    } catch (err) {
      setStatus({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
      input.current?.focus();
    }
  }

  const invalid = status.kind === 'error';
  return (
    <section className="card" aria-labelledby="upload-title">
      <h2 id="upload-title">Tải ảnh bằng chứng</h2>
      <form onSubmit={(e) => void onSubmit(e)} noValidate>
        <label htmlFor={inputId} className="field-label">
          Ảnh (JPEG, PNG hoặc WebP)
        </label>
        <input
          id={inputId}
          ref={input}
          className="file-input"
          type="file"
          name="image"
          accept="image/jpeg,image/png,image/webp"
          aria-describedby={`${hintId} ${messageId}`}
          aria-invalid={invalid || undefined}
          onChange={() => setStatus({ kind: 'idle' })}
        />
        <p id={hintId} className="hint">
          Tối đa 5 MB. Máy chủ kiểm tra chữ ký tệp (magic bytes), không tin tên hay loại tệp do trình duyệt khai báo.
        </p>
        <button type="submit" className="primary" aria-disabled={busy || undefined} onClick={(e) => busy && e.preventDefault()}>
          {status.kind === 'uploading' ? 'Đang tải lên…' : status.kind === 'checking' ? 'Đang kiểm tra…' : 'Tải lên'}
        </button>
      </form>

      <div id={messageId} role="status" className="upload-status" data-testid="upload-status">
        {status.kind === 'error' ? (
          <p className="error">
            <span aria-hidden="true">⚠ </span>
            {status.message}
          </p>
        ) : null}
        {status.kind === 'done' ? (
          <dl className="result">
            <div>
              <dt>Định dạng thật</dt>
              <dd>{status.result.type}</dd>
            </div>
            <div>
              <dt>Kích thước</dt>
              <dd>
                {status.result.width}×{status.result.height}px · {status.result.bytes.toLocaleString('vi-VN')} byte
              </dd>
            </div>
            <div>
              <dt>SHA-256</dt>
              <dd className="hash">{status.result.sha256}</dd>
            </div>
          </dl>
        ) : null}
      </div>
      {status.kind === 'done' ? (
        <img className="preview" src={status.result.url} alt="Ảnh bằng chứng vừa tải lên" width={status.result.width} height={status.result.height} />
      ) : null}
    </section>
  );
}