// Server-only (Web Crypto and Buffer), like `cipher.ts` and `fingerprint.ts`: a browser bundle never imports them.

const KEY_LENGTH = 32

export const toBuffer = (bytes: Uint8Array): ArrayBuffer =>
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer

export const keyBytes = (keyBase64: string) => {
  const bytes = Uint8Array.from(Buffer.from(keyBase64, 'base64'))
  if (bytes.byteLength !== KEY_LENGTH) throw new Error('Expected a 32-byte key, base64-encoded.')
  return toBuffer(bytes)
}
