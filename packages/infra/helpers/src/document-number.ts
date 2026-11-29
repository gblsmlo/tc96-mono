// CPF and CNPJ: what the caller types becomes the canonical characters, which the fingerprint, the cipher
// and the mask all read. A CNPJ may carry letters in its first 12 positions (Receita Federal, IN RFB 2.229/2024).

export const normalizeDocumentNumber = (value: string) => value.toUpperCase().replace(/[^0-9A-Z]/g, '')

// The CNPJ rule reads a character as its char code minus 48, which keeps a digit's own value.
const valueOf = (char: string) => char.charCodeAt(0) - 48

export const checkDigit = (body: string, firstWeight: number, cycle: number) => {
  let weight = firstWeight
  let sum = 0
  for (const char of body) {
    sum += valueOf(char) * weight
    weight = weight === 2 ? cycle : weight - 1
  }
  const rest = sum % 11
  return rest < 2 ? 0 : 11 - rest
}

export const allSameCharacter = (value: string) => /^(.)\1*$/.test(value)

export const maskDocumentNumber = (value: string) => {
  const document = normalizeDocumentNumber(value)
  const check = document.slice(-2)
  return document.length === 11 ? `•••.•••.•••-${check}` : `••.•••.•••/••••-${check}`
}
