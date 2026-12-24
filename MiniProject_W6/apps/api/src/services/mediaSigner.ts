import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export interface MediaSigner { signPut(request: { key: string; mimeType: string; size: number; expiresInSeconds: number }): Promise<string> }

/**
 * Cloudflare R2 / S3 presigned PUT. Bytes go browser → bucket directly (zero media in API RAM);
 * Content-Type and Content-Length are signed so the upload must match what the API validated.
 */
export function createS3MediaSigner(config: { endpoint: string; region: string; bucket: string; accessKeyId: string; secretAccessKey: string }): MediaSigner {
  const client = new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: true,
    // SDK ≥ 3.729 adds x-amz-checksum-crc32 (of an EMPTY body) to presigned PUTs by default; the browser then uploads
    // the real file and R2 rejects it as a checksum mismatch. Only add checksums when an operation requires them.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey }
  });
  return {
    signPut: ({ key, mimeType, size, expiresInSeconds }) =>
      getSignedUrl(client, new PutObjectCommand({ Bucket: config.bucket, Key: key, ContentType: mimeType, ContentLength: size }), {
        expiresIn: expiresInSeconds,
        signableHeaders: new Set(['content-type', 'content-length'])
      })
  };
}
