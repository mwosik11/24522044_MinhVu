import type { SignedUpload } from '../types/post';

export class UploadError extends Error {
  readonly aborted: boolean;
  constructor(message: string, aborted = false) {
    super(message);
    this.name = 'UploadError';
    this.aborted = aborted;
  }
}

interface UploadOptions {
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

/**
 * Sends the binary straight to object storage (never through our API).
 * XMLHttpRequest is used instead of fetch because only XHR exposes upload progress.
 * Resolves with the public CDN URL of the stored image.
 */
export function uploadToStorage(signed: SignedUpload, file: File, options: UploadOptions = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    if (options.signal?.aborted) {
      reject(new UploadError('Đã hủy tải lên', true));
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open(signed.method, signed.uploadUrl);

    let body: Blob | FormData;
    if (signed.provider === 'r2') {
      // Presigned PUT: raw file body; Content-Type must equal the signed value
      for (const [name, value] of Object.entries(signed.headers)) xhr.setRequestHeader(name, value);
      body = file;
    } else {
      // Cloudinary signed upload: native browser FormData computes the multipart boundary itself
      const form = new FormData();
      for (const [name, value] of Object.entries(signed.fields)) form.append(name, value);
      form.append('file', file);
      body = form;
    }

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) options.onProgress?.(Math.round((e.loaded / e.total) * 100));
    };

    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new UploadError(`Kho lưu trữ từ chối tệp (HTTP ${xhr.status})`));
        return;
      }
      options.onProgress?.(100);
      if (signed.provider === 'r2') {
        resolve(signed.publicUrl);
        return;
      }
      try {
        const data = JSON.parse(xhr.responseText) as { secure_url?: unknown };
        if (typeof data.secure_url !== 'string') throw new Error('missing secure_url');
        resolve(data.secure_url);
      } catch {
        reject(new UploadError('Cloudinary trả về phản hồi không hợp lệ'));
      }
    };
    xhr.onerror = () => reject(new UploadError('Lỗi mạng khi tải ảnh lên'));
    xhr.onabort = () => reject(new UploadError('Đã hủy tải lên', true));

    options.signal?.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(body);
  });
}