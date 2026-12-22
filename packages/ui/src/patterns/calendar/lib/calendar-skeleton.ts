import { type CalendarDate, calendarDateKey } from '@tc96/ui/helpers/calendar-date'

export interface CalendarSkeletonBlock {
  endMinutes: number
  startMinutes: number
}

export const DEFAULT_CALENDAR_LOADING_COUNT = 3

export const CALENDAR_SKELETON_WINDOW = {
  endMinutes: 19 * 60,
  startMinutes: 7 * 60,
} as const

export const CALENDAR_SKELETON_SNAP_MINUTES = 30

const BLOCK_COUNTS = [0, 1, 1, 2, 2, 3] as const
const BLOCK_DURATIONS = [30, 60, 60, 90, 120] as const

function hashKey(key: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

function seededRandom(key: string): () => number {
  let state = hashKey(key)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(random: () => number, values: readonly T[]): T {
  return values[Math.floor(random() * values.length)] as T
}

function dayBlocks(random: () => number, count: number): CalendarSkeletonBlock[] {
  const { endMinutes, startMinutes } = CALENDAR_SKELETON_WINDOW
  const span = (endMinutes - startMinutes) / count
  const blocks: CalendarSkeletonBlock[] = []

  for (let index = 0; index < count; index += 1) {
    const from = startMinutes + index * span
    const room = span - (index < count - 1 ? CALENDAR_SKELETON_SNAP_MINUTES : 0)
    const duration = Math.min(pick(random, BLOCK_DURATIONS), room)
    const slots = Math.floor((room - duration) / CALENDAR_SKELETON_SNAP_MINUTES)
    const start = from + Math.floor(random() * (slots + 1)) * CALENDAR_SKELETON_SNAP_MINUTES
    blocks.push({ endMinutes: start + duration, startMinutes: start })
  }

  return blocks
}

export function calendarSkeletonBlocks(range: readonly CalendarDate[]): Map<string, CalendarSkeletonBlock[]> {
  const blocksByDay = new Map<string, CalendarSkeletonBlock[]>()
  const keys = range.map(calendarDateKey)

  for (const key of keys) {
    const random = seededRandom(`time-grid:${key}`)
    blocksByDay.set(key, dayBlocks(random, pick(random, BLOCK_COUNTS)))
  }

  const empty = [...blocksByDay.values()].every((blocks) => blocks.length === 0)
  if (empty && keys.length > 0) {
    const key = keys[hashKey(keys.join()) % keys.length] as string
    blocksByDay.set(key, dayBlocks(seededRandom(`time-grid-one:${key}`), 1))
  }

  return blocksByDay
}

export function calendarSkeletonDays(range: readonly CalendarDate[], count: number, month?: number): Set<string> {
  const ranked = range
    .filter((date) => month === undefined || date.month === month)
    .map((date) => {
      const key = calendarDateKey(date)
      return { key, rank: seededRandom(`month:${key}`)() }
    })
    .sort((a, b) => a.rank - b.rank || a.key.localeCompare(b.key))

  return new Set(ranked.slice(0, Math.max(0, count)).map(({ key }) => key))
}
