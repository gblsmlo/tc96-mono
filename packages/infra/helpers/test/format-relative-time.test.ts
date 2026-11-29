import { describe, expect, test } from 'bun:test'
import { formatRelativeTime } from '../src/format-relative-time'

const NOW = new Date('2026-11-15T12:00:00Z')
const ago = (seconds: number) => new Date(NOW.getTime() - seconds * 1000)

describe('formatRelativeTime', () => {
  test('answers the label under a minute', () => {
    expect(formatRelativeTime(ago(59), NOW, 'pt-BR', 'agora')).toBe('agora')
  })

  test('picks the largest whole unit', () => {
    expect(formatRelativeTime(ago(5 * 60), NOW, 'pt-BR', 'agora')).toBe('há 5 minutos')
    expect(formatRelativeTime(ago(26 * 60 * 60), NOW, 'pt-BR', 'agora')).toBe('há 1 dia')
    expect(formatRelativeTime(ago(31 * 24 * 60 * 60), NOW, 'pt-BR', 'agora')).toBe('há 1 mês')
  })

  test('reads the future and another locale', () => {
    expect(formatRelativeTime(new Date(NOW.getTime() + 2 * 60 * 60 * 1000), NOW, 'en-US', 'now')).toBe('in 2 hours')
  })
})
