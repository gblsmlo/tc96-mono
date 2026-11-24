import { describe, expect, test } from 'bun:test'
import { formatCents, toCents } from '../src/money'

describe('formatCents', () => {
  test('MNY-12: positive and negative are the Intl pt-BR standard, with no sign written by hand', () => {
    expect(formatCents(100_000)).toBe('R$\u00a01.000,00')
    expect(formatCents(-100_000)).toBe('-R$\u00a01.000,00')
    expect(formatCents(-123_456)).toBe('-R$\u00a01.234,56')
  })

  test('MNY-13: never rounds a whole number of cents', () => {
    const expected: [number, string][] = [
      [0, 'R$\u00a00,00'],
      [1, 'R$\u00a00,01'],
      [4, 'R$\u00a00,04'],
      [5, 'R$\u00a00,05'],
      [99, 'R$\u00a00,99'],
      [100, 'R$\u00a01,00'],
      [101, 'R$\u00a01,01'],
      [-4, '-R$\u00a00,04'],
      [123_456_789_012, 'R$\u00a01.234.567.890,12'],
    ]
    for (const [cents, text] of expected) expect(formatCents(cents)).toBe(text)
  })

  test('MNY-13: cuts an amount that is not a whole number of cents toward zero, never rounds it', () => {
    const expected: [number, string][] = [
      [0.4, 'R$\u00a00,00'],
      [0.9, 'R$\u00a00,00'],
      [10.5, 'R$\u00a00,10'],
      [10.99, 'R$\u00a00,10'],
      [-0.4, 'R$\u00a00,00'],
      [-10.5, '-R$\u00a00,10'],
      [-10.99, '-R$\u00a00,10'],
    ]
    for (const [cents, text] of expected) expect(formatCents(cents)).toBe(text)
  })

  test('MNY-13: a cut negative never reads -R$ 0,00 and no amount has a third decimal', () => {
    expect(formatCents(-0.4)).not.toContain('-')
    expect(formatCents(-0)).toBe('R$\u00a00,00')
    for (const cents of [0.4, 10.5, -10.5, 123_456.789]) expect(formatCents(cents)).toMatch(/,\d{2}$/)
  })

  test('writes null as null', () => {
    expect(formatCents(null)).toBeNull()
  })
})

describe('toCents', () => {
  test('MNY-14: reads the digits exactly', () => {
    expect(toCents('0,04')).toBe(4)
    expect(toCents('10,05')).toBe(1005)
    expect(toCents('1.000,50')).toBe(100_050)
    expect(toCents('1000.5')).toBe(100_050)
    expect(toCents('-0,04')).toBe(-4)
    expect(toCents('')).toBeNull()
  })

  test('MNY-14: refuses more than two decimals instead of rounding', () => {
    expect(toCents('0,004')).toBeNull()
    expect(toCents('10,005')).toBeNull()
    expect(toCents('R$ 1,999')).toBeNull()
  })

  test('reads comma and dot decimals', () => {
    expect(toCents('1.234,56')).toBe(123_456)
    expect(toCents('R$ 1.234,56')).toBe(123_456)
    expect(toCents('1234.56')).toBe(123_456)
    expect(toCents('10,5')).toBe(1050)
    expect(toCents('12.5')).toBe(1250)
    expect(toCents('R$ 10,5')).toBe(1050)
    expect(toCents('-10')).toBe(-1000)
  })

  test('reads a dot followed by three digits as a thousands separator', () => {
    expect(toCents('1.234')).toBe(123_400)
    expect(toCents('1.234.567,89')).toBe(123_456_789)
  })

  test('refuses what is not an amount', () => {
    expect(toCents('')).toBeNull()
    expect(toCents('abc')).toBeNull()
    expect(toCents('1-2')).toBeNull()
  })

  test('round-trips what formatCents writes', () => {
    for (const cents of [0, 5, 1050, 123_456, 123_456_789]) expect(toCents(formatCents(cents) ?? '')).toBe(cents)
  })
})
