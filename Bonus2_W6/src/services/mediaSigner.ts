import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export interface SignRequest { key: string; mimeType: string; size: number; expiresInSeconds: number }
export interface MediaSigner { signPut(request: SignRequest): Promise<string> }

export interface S3SignerConfig { endpoint: string; region: string; bucket: string; accessKeyId: string; secretAccessKey: string }

/**
 * Presigned PUT for Cloudflare R2 / AWS S3. Content-Type and Content-Length are signed headers, so the
 * client can only upload the exact type and byte size that the API validated. Credentials never leave the server.
 */
export function createS3MediaSigner(config: S3SignerConfig): MediaSigner {
  const client = new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: true,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey }
  });
  return {
    signPut({ key, mimeType, size, expiresInSeconds }) {
      const command = new PutObjectCommand({ Bucket: config.bucket, Key: key, ContentType: mimeType, ContentLength: size });
      return getSignedUrl(client, command, {
        expiresIn: expiresInSeconds,
        signableHeaders: new Set(['content-type', 'content-length'])
      });
    }
  };
}
