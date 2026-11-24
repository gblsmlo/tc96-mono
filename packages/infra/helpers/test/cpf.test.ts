import { describe, expect, test } from 'bun:test'
import { isValidCpf } from '../src/cpf'

describe('isValidCpf', () => {
  test('accepts a CPF with or without punctuation', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true)
    expect(isValidCpf('52998224725')).toBe(true)
  })

  test('refuses a wrong check digit, repeated digits, a wrong length and letters', () => {
    expect(isValidCpf('529.982.247-24')).toBe(false)
    expect(isValidCpf('111.111.111-11')).toBe(false)
    expect(isValidCpf('5299822472')).toBe(false)
    expect(isValidCpf('52998224A25')).toBe(false)
  })
})
