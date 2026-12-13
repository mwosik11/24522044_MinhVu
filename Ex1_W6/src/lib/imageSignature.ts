export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number]

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export const EXTENSION_BY_TYPE: Record<AllowedImageType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

function hasBytes(buffer: Uint8Array, signature: readonly number[], offset = 0): boolean {
  return signature.every((byte, i) => buffer[offset + i] === byte)
}

/**
 * Detects the real image type from the file's magic bytes.
 * The client-provided MIME type is only a claim and can be spoofed.
 */
export function detectImageType(buffer: Uint8Array): AllowedImageType | null {
  if (hasBytes(buffer, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (hasBytes(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  // WebP = "RIFF" .... "WEBP"
  if (hasBytes(buffer, [0x52, 0x49, 0x46, 0x46]) && hasBytes(buffer, [0x57, 0x45, 0x42, 0x50], 8)) {
    return 'image/webp'
  }
  return null
}