/**
 * Instant client-side feedback only. The server re-checks the full file and is the authority:
 * anything here can be bypassed with curl.
 */
export type ClientImageType = 'image/jpeg' | 'image/png' | 'image/webp';

export function detectSignature(head: Uint8Array): ClientImageType | null {
  const b = (i: number) => head[i];
  if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47) return 'image/png';
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return 'image/jpeg';
  const text = String.fromCharCode(...head.subarray(0, 12));
  if (text.startsWith('RIFF') && text.slice(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export const MAX_BYTES = 5 * 1024 * 1024;

export async function precheck(file: File): Promise<string | null> {
  if (file.size === 0) return 'Tệp rỗng.';
  if (file.size > MAX_BYTES) return 'Tệp lớn hơn 5 MB.';
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const detected = detectSignature(head);
  if (!detected) return 'Nội dung tệp không phải ảnh JPEG, PNG hay WebP (kiểm tra theo chữ ký tệp, không theo tên).';
  if (file.type && file.type !== detected) return `Tệp khai báo là ${file.type} nhưng nội dung là ${detected}.`;
  return null;
}