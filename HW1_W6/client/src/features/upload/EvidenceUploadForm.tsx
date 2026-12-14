import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useAuth } from '../auth/authContext';
import {
  ACCEPTED_TYPES,
  formatBytes,
  validateImageFile,
  type AcceptedType,
} from '../../lib/imageValidation';
import type { PublishState } from './usePublishEvidence';
import styles from './EvidenceUploadForm.module.css';

export const CAPTION_MAX = 500;

interface Props {
  state: PublishState;
  busy: boolean;
  onPublish: (file: File, type: AcceptedType, caption: string) => void;
  onCancel: () => void;
}

interface Selected {
  file: File;
  type: AcceptedType;
  previewUrl: string;
}

export function EvidenceUploadForm({ state, busy, onPublish, onCancel }: Props) {
  const { enabled, ready, user, signIn } = useAuth();
  const fileId = useId();
  const fileHintId = useId();
  const fileErrorId = useId();
  const captionId = useId();
  const captionCountId = useId();
  const progressLabelId = useId();

  const formRef = useRef<HTMLFormElement>(null);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const previewUrl = selected?.previewUrl;

  // The blob: URL is created in the change handler; this effect only frees it
  // when the selection changes or the form unmounts (no setState in the effect).
  useEffect(() => {
    if (!previewUrl) return undefined;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  async function onFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setSelected(null);
    setFileError(null);
    if (!file) return;
    const result = await validateImageFile(file);
    if (result.ok) setSelected({ file, type: result.type, previewUrl: URL.createObjectURL(file) });
    else {
      setFileError(result.message);
      e.target.value = '';
    }
  }

  const trimmed = caption.trim();
  const canSubmit = !!user && !!selected && trimmed.length > 0 && !busy;

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit || !selected) return;
    onPublish(selected.file, selected.type, trimmed);
    // The optimistic card now owns the draft: clear the form for the next post
    formRef.current?.reset();
    setSelected(null);
    setCaption('');
  }

  if (!enabled) {
    return (
      <section className={styles.panel} aria-labelledby="upload-heading">
        <h2 id="upload-heading" className={styles.heading}>
          Gửi bằng chứng
        </h2>
        <p className={styles.note}>Cần cấu hình Firebase (VITE_FIREBASE_*) để đăng nhập và tải ảnh lên.</p>
      </section>
    );
  }

  return (
    <section className={styles.panel} aria-labelledby="upload-heading">
      <h2 id="upload-heading" className={styles.heading}>
        Gửi bằng chứng
      </h2>

      {!ready ? (
        <p className={styles.note}>Đang kiểm tra phiên đăng nhập…</p>
      ) : !user ? (
        <div className={styles.signedOut}>
          <p className={styles.note}>Đăng nhập để đóng góp ảnh bằng chứng cho cộng đồng.</p>
          <button type="button" className={styles.primary} onClick={() => void signIn().catch(() => undefined)}>
            Đăng nhập với Google
          </button>
        </div>
      ) : (
        <form ref={formRef} className={styles.form} onSubmit={onSubmit} noValidate>
          <div className={styles.field}>
            <label htmlFor={fileId} className={styles.label}>
              Ảnh bằng chứng
            </label>
            <input
              id={fileId}
              name="evidence"
              type="file"
              accept={ACCEPTED_TYPES.join(',')}
              className={styles.file}
              onChange={(e) => void onFileChange(e)}
              disabled={busy}
              aria-describedby={fileError ? `${fileHintId} ${fileErrorId}` : fileHintId}
              aria-invalid={fileError ? true : undefined}
            />
            <p id={fileHintId} className={styles.hint}>
              JPEG, PNG hoặc WebP, tối đa 5MB. Ảnh được tải thẳng lên kho lưu trữ.
            </p>
            {fileError && (
              <p id={fileErrorId} className={styles.error} role="alert">
                {fileError}
              </p>
            )}
          </div>

          {selected && (
            <figure className={styles.preview}>
              <img src={selected.previewUrl} alt="Xem trước ảnh đã chọn" width={320} height={240} />
              <figcaption className={styles.hint}>
                {selected.file.name} · {formatBytes(selected.file.size)}
              </figcaption>
            </figure>
          )}

          <div className={styles.field}>
            <label htmlFor={captionId} className={styles.label}>
              Mô tả bằng chứng
            </label>
            <textarea
              id={captionId}
              name="caption"
              rows={3}
              maxLength={CAPTION_MAX}
              required
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              aria-describedby={captionCountId}
              disabled={busy}
              placeholder="Ví dụ: Clip handcam vòng bo 5, trận 3 — góc nhìn rõ tay cầm chuột"
            />
            <p id={captionCountId} className={styles.hint}>
              {caption.length}/{CAPTION_MAX} ký tự
            </p>
          </div>

          <div className={styles.actions}>
            <button type="submit" className={styles.primary} disabled={!canSubmit}>
              Đăng bằng chứng
            </button>
            {busy && (
              <button type="button" className={styles.secondary} onClick={onCancel}>
                Hủy tải lên
              </button>
            )}
          </div>

          {(state.phase === 'uploading' || state.phase === 'saving' || state.phase === 'signing') && (
            <div className={styles.progress}>
              <span id={progressLabelId} className={styles.hint}>
                Tiến độ tải lên: {state.progress}%
              </span>
              <progress aria-labelledby={progressLabelId} value={state.progress} max={100} />
            </div>
          )}

          <p className={styles.status} role="status">
            {state.phase === 'error' ? '' : (state.message ?? '')}
          </p>
          {state.phase === 'error' && (
            <p className={styles.error} role="alert">
              {state.message}
            </p>
          )}
        </form>
      )}
    </section>
  );
}