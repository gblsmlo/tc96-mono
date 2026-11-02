import { assertKey } from './keys'

export interface StorageConfig {
  accountId: string
  accessKeyId: string
  secretAccessKey: string
  bucket: string
}

export interface StorageClient {
  presignUpload(key: string, options: { contentType: string; expiresIn?: number }): string
  /** The URL always answers `Content-Disposition: attachment`; `contentType` is the content type it forces. */
  presignDownload(key: string, options?: { fileName?: string; expiresIn?: number; contentType?: string }): string
  stat(key: string): Promise<{ size: number } | null>
  deleteObject(key: string): Promise<void>
}

/** The slice of `Bun.S3Client` this package uses; tests pass a fake. */
export interface S3Like {
  presign(
    key: string,
    options: { method: 'GET' | 'PUT'; expiresIn: number; type?: string; contentDisposition?: string },
  ): string
  stat(key: string): Promise<{ size: number }>
  delete(key: string): Promise<void>
}

export type S3Factory = (options: {
  accessKeyId: string
  secretAccessKey: string
  bucket: string
  endpoint: string
}) => S3Like

export const DEFAULT_EXPIRES_IN = 300
export const MAX_EXPIRES_IN = 3600

function clampExpiry(expiresIn: number | undefined): number {
  if (expiresIn === undefined || !Number.isFinite(expiresIn) || expiresIn <= 0) return DEFAULT_EXPIRES_IN
  return Math.min(Math.floor(expiresIn) || DEFAULT_EXPIRES_IN, MAX_EXPIRES_IN)
}

const defaultFactory: S3Factory = (options) => new Bun.S3Client(options)

// `S3File.stat()` rejects with an `S3Error` whose `code` is `NoSuchKey` for a missing key (probed against a local
// 404 server; confirmed against R2 in L6, gap Q20).
function isMissing(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code
  return code === 'NoSuchKey' || code === 'NotFound'
}

export function createStorageClient(config: StorageConfig, s3Factory: S3Factory = defaultFactory): StorageClient {
  const s3 = s3Factory({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    bucket: config.bucket,
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
  })

  return {
    presignUpload(key, { contentType, expiresIn }) {
      return s3.presign(assertKey(key), { method: 'PUT', expiresIn: clampExpiry(expiresIn), type: contentType })
    },
    presignDownload(key, options = {}) {
      const { fileName, expiresIn, contentType } = options
      // Always an attachment, so a browser saves the object instead of rendering it; `contentType` is the type the
      // bucket answers with (`response-content-type`), whatever the object was stored with.
      return s3.presign(assertKey(key), {
        method: 'GET',
        expiresIn: clampExpiry(expiresIn),
        contentDisposition: fileName ? contentDisposition(fileName) : 'attachment',
        ...(contentType ? { type: contentType } : {}),
      })
    },
    async stat(key) {
      const checked = assertKey(key)
      try {
        const { size } = await s3.stat(checked)
        return { size }
      } catch (error) {
        if (isMissing(error)) return null
        throw error
      }
    },
    async deleteObject(key) {
      await s3.delete(assertKey(key))
    },
  }
}

function contentDisposition(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]|["\\;]/g, '_')
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
}

/** `null` unless all four values are set, so an api without R2 variables boots and its file routes answer 503. */
export function createOptionalStorageClient(config: Partial<StorageConfig>): StorageClient | null {
  const { accountId, accessKeyId, secretAccessKey, bucket } = config
  if (!accountId?.trim() || !accessKeyId?.trim() || !secretAccessKey?.trim() || !bucket?.trim()) return null
  return createStorageClient({ accountId, accessKeyId, secretAccessKey, bucket })
}
