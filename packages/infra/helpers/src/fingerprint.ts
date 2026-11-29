import { keyBytes } from './crypto-key'

const encoder = new TextEncoder()

const toHex = (value: ArrayBuffer) => Buffer.from(value).toString('hex')

const importHmacKey = (bytes: ArrayBuffer) =>
  crypto.subtle.importKey('raw', bytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])

/**
 * HMAC-SHA256 under a subkey per workspace and label: the same value in two workspaces, or under two
 * labels, gives two fingerprints, so a unique index never correlates tenants or entities.
 */
export const createFingerprinter = (keyBase64: string, label: string) => {
  const masterKey = importHmacKey(keyBytes(keyBase64))
  const subkeys = new Map<number, Promise<CryptoKey>>()

  const subkey = (organizationId: number) => {
    const cached = subkeys.get(organizationId)
    if (cached) return cached
    const derived = masterKey
      .then((key) => crypto.subtle.sign('HMAC', key, encoder.encode(`${label}:${organizationId}`)))
      .then(importHmacKey)
    subkeys.set(organizationId, derived)
    return derived
  }

  return async (value: string, organizationId: number) =>
    toHex(await crypto.subtle.sign('HMAC', await subkey(organizationId), encoder.encode(value)))
}
