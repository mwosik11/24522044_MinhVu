import { useId, useState, type FormEvent } from 'react';
import { CreateReelInputSchema, MEDIA_TYPES, ReelSchema, type Reel } from '@s3t/contracts';
import { useAuthActions, useAuthState } from '../../auth/useAuth';
import { api, ApiRequestError } from '../../lib/api';
import { uploadDirect } from '../../lib/uploadDirect';

const VIDEO_TYPES = ['video/mp4', 'video/webm'] as const;

/** Signed direct upload: the file goes browser → R2; the API only stores the resulting URL. */
export function UploadReel({ onCreated }: { onCreated(reel: Reel): void }) {
  const auth = useAuthState();
  const { getIdToken } = useAuthActions();
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  if (auth.status !== 'signed-in') {
    return (
      <p className="card" data-track="civic">
        Sign in to upload a Handcam reel.
      </p>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!file || !VIDEO_TYPES.includes(file.type as (typeof VIDEO_TYPES)[number])) return setError('Choose an MP4 or WebM video');
    if (file.size > MEDIA_TYPES['video/mp4'].maxBytes) return setError('Videos are limited to 80 MB');
    try {
      const token = await getIdToken();
      if (!token) return setError('Sign in again');
      setProgress(0);
      const videoUrl = await uploadDirect(file, token, setProgress);
      const input = CreateReelInputSchema.parse({ title, videoUrl, targetFps: 60, clientRequestId: crypto.randomUUID() });
      onCreated(await api.post('/reels', input, ReelSchema, { token }));
      setTitle('');
      setFile(null);
    } catch (cause) {
      setError(cause instanceof ApiRequestError || cause instanceof Error ? cause.message : 'Upload failed');
    } finally {
      setProgress(null);
    }
  }

  return (
    <form className="card" data-track="civic" onSubmit={(event) => void submit(event)} noValidate>
      <h2>Upload a Handcam reel</h2>
      <div className="field">
        <label htmlFor={`${id}-title`}>Title</label>
        <input id={`${id}-title`} value={title} maxLength={120} required onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor={`${id}-file`}>Video file</label>
        <input id={`${id}-file`} type="file" accept={VIDEO_TYPES.join(',')} aria-describedby={`${id}-file-hint`} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <p id={`${id}-file-hint`} className="hint">
          MP4 or WebM, up to 80 MB. The file goes straight to storage, not through our server.
        </p>
      </div>
      {progress !== null && (
        <progress max={1} value={progress} aria-label="Upload progress">
          {Math.round(progress * 100)}%
        </progress>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="primary" disabled={progress !== null || title.trim().length === 0}>
        Upload reel
      </button>
    </form>
  );
}
