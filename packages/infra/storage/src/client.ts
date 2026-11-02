import { assertKey, isDocumentKey, WORKSPACES_PREFIX } from './keys'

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
  /**
   * One page of the objects stored under `org/`, in key order, after `startAfter`. Only keys of the shape
   * `documentKey` builds are returned; `next` is the cursor for the following page, `null` after the last one.
   */
  listObjects(options?: { startAfter?: string; maxKeys?: number }): Promise<{
    /** `lastModified` is `null` when the bucket sent none or an unreadable one. */
    objects: { key: string; size: number; lastModified: Date | null }[]
    next: string | null
  }>
}

/** The slice of `Bun.S3Client` this package uses; tests pass a fake. */
export interface S3Like {
  presign(
    key: string,
    options: { method: 'GET' | 'PUT'; expiresIn: number; type?: string; contentDisposition?: string },
  ): string
  stat(key: string): Promise<{ size: number }>
  delete(key: string): Promise<void>
  list(options: {
    prefix: string
    startAfter?: string
    maxKeys: number
  }): Promise<{ contents?: { key: string; size?: number; lastModified?: string | Date }[]; isTruncated?: boolean }>
}

export type S3Factory = (options: {
  accessKeyId: string
  secretAccessKey: string
  bucket: string
  endpoint: string
}) => S3Like

export const DEFAULT_EXPIRES_IN = 300
export const MAX_EXPIRES_IN = 3600
const DEFAULT_LIST_PAGE = 1000

function toDate(value: string | Date | undefined): Date | null {
  if (value === undefined) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function clampExpiry(expiresIn: number | undefined): number {
  if (expiresIn === undefined || !Number.isFinite(expiresIn) || expiresIn <= 0) return DEFAULT_EXPIRES_IN
  return Math.min(Math.floor(expiresIn) || DEFAULT_EXPIRES_IN, MAX_EXPIRES_IN)
}

const defaultFactory: S3Factory = (options) => {
  const client = new Bun.S3Client(options)
  return {
    presign: (key, o) => client.presign(key, o),
    stat: (key) => client.stat(key),
    delete: (key) => client.delete(key),
    list: (o) => client.list(o),
  }
}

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
    async listObjects({ startAfter, maxKeys = DEFAULT_LIST_PAGE } = {}) {
      const page = await s3.list({
        prefix: WORKSPACES_PREFIX,
        maxKeys: Math.min(Math.max(Math.floor(maxKeys) || DEFAULT_LIST_PAGE, 1), DEFAULT_LIST_PAGE),
        ...(startAfter === undefined ? {} : { startAfter }),
      })
      const contents = page.contents ?? []
      const last = contents[contents.length - 1]
      return {
        objects: contents
          .filter((entry) => isDocumentKey(entry.key))
          .map((entry) => ({ key: entry.key, size: entry.size ?? 0, lastModified: toDate(entry.lastModified) })),
        next: page.isTruncated && last ? last.key : null,
      }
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
