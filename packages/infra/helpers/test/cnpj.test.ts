import { describe, expect, test } from 'bun:test'
import { isValidCnpj } from '../src/cnpj'

describe('isValidCnpj', () => {
  test('accepts a numeric CNPJ and an alphanumeric one', () => {
    expect(isValidCnpj('11.222.333/0001-81')).toBe(true)
    expect(isValidCnpj('12.ABC.345/01DE-35')).toBe(true)
  })

  test('refuses a wrong check digit, repeated digits, a letter in the check digits and a CPF', () => {
    expect(isValidCnpj('11.222.333/0001-82')).toBe(false)
    expect(isValidCnpj('00.000.000/0000-00')).toBe(false)
    expect(isValidCnpj('12.ABC.345/01DE-3A')).toBe(false)
    expect(isValidCnpj('529.982.247-25')).toBe(false)
  })
})
