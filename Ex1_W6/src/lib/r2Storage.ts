import {
  HeadObjectCommand,
  NotFound,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import type { MediaStorage } from '../types/domain.js'

export type R2Config = {
  accountId: string
  accessKeyId: string
  secretAccessKey: string
  bucket: string
  publicBaseUrl: string
  uploadTtlSeconds: number
}

/** Cloudflare R2 through its S3-compatible API. */
export function createR2Storage(config: R2Config): MediaStorage {
  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    // https://<account>.r2.cloudflarestorage.com/<bucket>/<key> — avoids per-bucket DNS/TLS issues
    forcePathStyle: true,
    // Recent AWS SDK versions add CRC32 checksums to every PUT by default;
    // a presigned URL cannot carry a checksum of a body it has not seen yet.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  })

  const publicUrlFor = (key: string) => `${config.publicBaseUrl}/${key}`

  return {
    async signUpload({ key, contentType, contentLength }) {
      const command = new PutObjectCommand({
        Bucket: config.bucket,
        Key: key,
        ContentType: contentType,
        ContentLength: contentLength,
      })
      // Content-Type and Content-Length become part of the signature:
      // the client cannot upload a different type or a bigger file with this URL.
      const uploadUrl = await getSignedUrl(client, command, {
        expiresIn: config.uploadTtlSeconds,
        signableHeaders: new Set(['content-type', 'content-length']),
      })
      return {
        key,
        uploadUrl,
        publicUrl: publicUrlFor(key),
        expiresIn: config.uploadTtlSeconds,
        requiredHeaders: { 'Content-Type': contentType },
      }
    },

    async putObject({ key, body, contentType }) {
      await client.send(
        new PutObjectCommand({ Bucket: config.bucket, Key: key, Body: body, ContentType: contentType }),
      )
      return publicUrlFor(key)
    },

    keyFromPublicUrl(url) {
      const prefix = `${config.publicBaseUrl}/`
      return url.startsWith(prefix) ? url.slice(prefix.length) : null
    },

    async exists(key) {
      try {
        await client.send(new HeadObjectCommand({ Bucket: config.bucket, Key: key }))
        return true
      } catch (err) {
        if (err instanceof NotFound) return false
        if (err instanceof S3ServiceException && err.$metadata.httpStatusCode === 404) return false
        throw err
      }
    },
  }
}