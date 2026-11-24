import { keyBytes, toBuffer } from './crypto-key'

const ALGORITHM = 'AES-GCM'
const IV_LENGTH = 12
const encoder = new TextEncoder()
const decoder = new TextDecoder()

const toBase64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64')
const fromBase64 = (value: string) => toBuffer(Uint8Array.from(Buffer.from(value, 'base64')))

/** The scope and field enter the authenticated data, so a ciphertext written for one pair does not open in another. */
export type SensitiveDataContext = { scope: string; field: string; organizationId: number }

const additionalData = ({ scope, field, organizationId }: SensitiveDataContext) =>
  toBuffer(encoder.encode(`${scope}:v1:${organizationId}:${field}`))

/** AES-256-GCM; the stored form is `v1:<iv>:<ciphertext>`, and changing it makes every stored value unreadable. */
export const createSensitiveDataCipher = (keyBase64: string) => {
  const key = crypto.subtle.importKey('raw', keyBytes(keyBase64), ALGORITHM, false, ['encrypt', 'decrypt'])

  const encrypt = async (value: string, context: SensitiveDataContext) => {
    const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH))
    const ciphertext = await crypto.subtle.encrypt(
      { name: ALGORITHM, iv: toBuffer(iv), additionalData: additionalData(context) },
      await key,
      encoder.encode(value),
    )
    return `v1:${toBase64(iv)}:${toBase64(new Uint8Array(ciphertext))}`
  }

  const decrypt = async (stored: string, context: SensitiveDataContext) => {
    const [version, iv, ciphertext] = stored.split(':')
    if (version !== 'v1' || !iv || !ciphertext) throw new Error('Unable to decrypt sensitive data.')
    try {
      const plaintext = await crypto.subtle.decrypt(
        { name: ALGORITHM, iv: fromBase64(iv), additionalData: additionalData(context) },
        await key,
        fromBase64(ciphertext),
      )
      return decoder.decode(plaintext)
    } catch {
      throw new Error('Unable to decrypt sensitive data.')
    }
  }

  return { encrypt, decrypt }
}
