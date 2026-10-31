export class StorageKeyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StorageKeyError'
  }
}

const KEY_PREFIX = 'org/'
const KEY_SHAPE = /^org\/[0-9]+\/[0-9]+$/

function assertSegment(name: string, value: string | number): string {
  const segment = String(value)
  if (!/^[0-9]+$/.test(segment)) {
    throw new StorageKeyError(`${name} must be a non-negative integer`)
  }
  return segment
}

/** The object key of a document: `org/<organizationId>/<documentId>`. The user's file name never enters it. */
export function documentKey(organizationId: number, documentId: number): string {
  return `${KEY_PREFIX}${assertSegment('organizationId', organizationId)}/${assertSegment('documentId', documentId)}`
}

/** Every client call goes through this: a key outside a workspace prefix is refused before signing or any request. */
export function assertKey(key: string): string {
  if (typeof key !== 'string' || !KEY_SHAPE.test(key)) {
    throw new StorageKeyError(`key must match ${KEY_PREFIX}<organizationId>/<documentId>`)
  }
  return key
}
