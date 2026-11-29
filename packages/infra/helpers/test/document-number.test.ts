import { describe, expect, test } from 'bun:test'
import { maskDocumentNumber, normalizeDocumentNumber } from '../src/document-number'

describe('normalizeDocumentNumber', () => {
  test('keeps digits and uppercase letters only', () => {
    expect(normalizeDocumentNumber('529.982.247-25')).toBe('52998224725')
    expect(normalizeDocumentNumber('12.abc.345/01de-35')).toBe('12ABC34501DE35')
  })
})

describe('maskDocumentNumber', () => {
  test('shows only the check digits', () => {
    expect(maskDocumentNumber('529.982.247-25')).toBe('•••.•••.•••-25')
    expect(maskDocumentNumber('11.222.333/0001-81')).toBe('••.•••.•••/••••-81')
  })
})
