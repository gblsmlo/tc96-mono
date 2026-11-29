import { allSameCharacter, checkDigit, normalizeDocumentNumber } from './document-number'

export const isValidCnpj = (value: string) => {
  const cnpj = normalizeDocumentNumber(value)
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || allSameCharacter(cnpj)) return false
  const first = checkDigit(cnpj.slice(0, 12), 5, 9)
  const second = checkDigit(cnpj.slice(0, 13), 6, 9)
  return cnpj.endsWith(`${first}${second}`)
}
