import { randomUUID } from 'node:crypto';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v2 as cloudinary } from 'cloudinary';
import { EXTENSION_BY_MIME, type AllowedMimeType } from '../schemas/media.js';

export interface SignParams {
  uid: string;
  mimeType: AllowedMimeType;
  size: number;
}

/** Browser PUTs the raw File to uploadUrl, then stores publicUrl in the post. */
export interface PresignedPutUpload {
  provider: 'r2';
  method: 'PUT';
  uploadUrl: string;
  headers: { 'Content-Type': AllowedMimeType };
  publicUrl: string;
  key: string;
  expiresIn: number;
}

/** Browser POSTs a native FormData (fields + file) to uploadUrl; Cloudinary returns secure_url. */
export interface SignedFormUpload {
  provider: 'cloudinary';
  method: 'POST';
  uploadUrl: string;
  fields: Record<string, string>;
  expiresIn: number;
}

export type SignedUpload = PresignedPutUpload | SignedFormUpload;

export interface MediaSigner {
  readonly provider: SignedUpload['provider'];
  sign(params: SignParams): Promise<SignedUpload>;
  /** True only for URLs this signer could have issued to this user. */
  isOwnedMediaUrl(url: string, uid: string): boolean;
}

const EXT_PATTERN = '(?:jpg|png|webp)';
const UUID_PATTERN = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ---------------------------------------------------------------- R2 / S3

export interface R2SignerOptions {
  bucket: string;
  cdnBaseUrl: string;
  accessKeyId: string;
  secretAccessKey: string;
  accountId?: string | undefined;
  endpoint?: string | undefined;
  region?: string;
  /** Presigned URL lifetime in seconds (short-lived on purpose). */
  expiresIn?: number;
}

export const R2_URL_TTL_SECONDS = 120;

export function createR2Signer(opts: R2SignerOptions): MediaSigner {
  const endpoint =
    opts.endpoint ?? (opts.accountId ? `https://${opts.accountId}.r2.cloudflarestorage.com` : undefined);
  const s3 = new S3Client({
    region: opts.region ?? 'auto',
    ...(endpoint ? { endpoint } : {}),
    credentials: { accessKeyId: opts.accessKeyId, secretAccessKey: opts.secretAccessKey },
  });
  const expiresIn = opts.expiresIn ?? R2_URL_TTL_SECONDS;
  const cdn = opts.cdnBaseUrl.replace(/\/+$/, '');

  return {
    provider: 'r2',

    async sign({ uid, mimeType, size }) {
      const key = `evidence/${uid}/${randomUUID()}.${EXTENSION_BY_MIME[mimeType]}`;
      // ContentType + ContentLength are part of the signature: the browser can only
      // upload exactly this kind and size of file to exactly this key.
      const command = new PutObjectCommand({
        Bucket: opts.bucket,
        Key: key,
        ContentType: mimeType,
        ContentLength: size,
      });
      const uploadUrl = await getSignedUrl(s3, command, {
        expiresIn,
        signableHeaders: new Set(['content-type', 'content-length']),
      });
      return {
        provider: 'r2',
        method: 'PUT',
        uploadUrl,
        headers: { 'Content-Type': mimeType },
        publicUrl: `${cdn}/${key}`,
        key,
        expiresIn,
      };
    },

    isOwnedMediaUrl(url, uid) {
      const pattern = new RegExp(
        `^${escapeRegExp(`${cdn}/evidence/${uid}/`)}${UUID_PATTERN}\\.${EXT_PATTERN}$`,
      );
      return pattern.test(url);
    },
  };
}

// ---------------------------------------------------------------- Cloudinary

export interface CloudinarySignerOptions {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  /** Unix seconds; injectable for deterministic tests. */
  now?: () => number;
}

/** Cloudinary rejects signatures whose timestamp is older than one hour. */
export const CLOUDINARY_SIGNATURE_TTL_SECONDS = 3600;
export const CLOUDINARY_FOLDER = 'evidence-feed';

export function createCloudinarySigner(opts: CloudinarySignerOptions): MediaSigner {
  const now = opts.now ?? (() => Math.round(Date.now() / 1000));

  return {
    provider: 'cloudinary',

    async sign({ uid }) {
      // Every signed parameter is fixed by the server: the client cannot change
      // the destination path or the allowed formats without breaking the signature.
      const params = {
        timestamp: now(),
        public_id: `${CLOUDINARY_FOLDER}/${uid}/${randomUUID()}`,
        allowed_formats: 'jpg,png,webp',
      };
      const signature = cloudinary.utils.api_sign_request(params, opts.apiSecret);
      return {
        provider: 'cloudinary',
        method: 'POST',
        uploadUrl: `https://api.cloudinary.com/v1_1/${opts.cloudName}/image/upload`,
        fields: {
          api_key: opts.apiKey,
          timestamp: String(params.timestamp),
          public_id: params.public_id,
          allowed_formats: params.allowed_formats,
          signature,
        },
        expiresIn: CLOUDINARY_SIGNATURE_TTL_SECONDS,
      };
    },

    isOwnedMediaUrl(url, uid) {
      const pattern = new RegExp(
        `^https://res\\.cloudinary\\.com/${escapeRegExp(opts.cloudName)}/image/upload/(?:v\\d+/)?` +
          `${escapeRegExp(`${CLOUDINARY_FOLDER}/${uid}/`)}${UUID_PATTERN}\\.${EXT_PATTERN}$`,
      );
      return pattern.test(url);
    },
  };
}