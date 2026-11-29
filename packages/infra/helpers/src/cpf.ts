import { allSameCharacter, checkDigit, normalizeDocumentNumber } from './document-number'

export const isValidCpf = (value: string) => {
  const cpf = normalizeDocumentNumber(value)
  if (!/^\d{11}$/.test(cpf) || allSameCharacter(cpf)) return false
  const first = checkDigit(cpf.slice(0, 9), 10, 10)
  const second = checkDigit(cpf.slice(0, 10), 11, 11)
  return cpf.endsWith(`${first}${second}`)
}
