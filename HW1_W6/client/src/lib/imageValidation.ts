export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AcceptedType = (typeof ACCEPTED_TYPES)[number];

export type ValidationResult = { ok: true; type: AcceptedType } | { ok: false; message: string };

const SIGNATURES: Record<AcceptedType, (b: Uint8Array) => boolean> = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v),
  // "RIFF"....“WEBP”
  'image/webp': (b) =>
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
};

function isAccepted(type: string): type is AcceptedType {
  return (ACCEPTED_TYPES as readonly string[]).includes(type);
}

async function readHeader(file: Blob): Promise<Uint8Array> {
  const slice = file.slice(0, 12);
  // FileReader fallback keeps this working in older engines and jsdom
  if (typeof slice.arrayBuffer === 'function') return new Uint8Array(await slice.arrayBuffer());
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error('read failed'));
    reader.readAsArrayBuffer(slice);
  });
}

/**
 * First-tier guard before asking for a signature: MIME allowlist, 5MB ceiling,
 * and magic bytes so a renamed .exe cannot pose as photo.jpg.
 */
export async function validateImageFile(file: File): Promise<ValidationResult> {
  if (!isAccepted(file.type)) return { ok: false, message: 'Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP.' };
  if (file.size === 0) return { ok: false, message: 'Tệp rỗng.' };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, message: 'Ảnh vượt quá giới hạn 5MB.' };

  const header = await readHeader(file);
  if (!SIGNATURES[file.type](header)) {
    return { ok: false, message: 'Nội dung tệp không khớp với định dạng ảnh đã khai báo.' };
  }
  return { ok: true, type: file.type };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}