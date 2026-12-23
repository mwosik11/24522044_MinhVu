import { MediaSignResultSchema, MediaTypeSchema, type MediaSignResult } from '@s3t/contracts';
import { api } from './api';

/**
 * Zero-RAM media: ask the API for a presigned PUT, then send the bytes straight to R2.
 * The signed Content-Type / Content-Length must match the file, so the browser sends exactly those headers.
 */
export async function uploadDirect(file: File, token: string, onProgress?: (fraction: number) => void): Promise<string> {
  const mimeType = MediaTypeSchema.parse(file.type);
  const signed: MediaSignResult = await api.post('/media/sign', { mimeType, size: file.size }, MediaSignResultSchema, { token });
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest(); // XHR (not fetch) for upload progress events
    xhr.open('PUT', signed.uploadUrl);
    xhr.setRequestHeader('Content-Type', signed.headers['Content-Type']);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error('Upload failed: check the bucket CORS rules for this origin'));
    xhr.send(file);
  });
  return signed.publicUrl;
}
