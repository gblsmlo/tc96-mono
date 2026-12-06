export interface ActionBarOffset {
  x: number
  y: number
}

export interface ActionBarRestingBox {
  bottom: number
  left: number
  right: number
  top: number
}

export interface ActionBarViewport {
  height: number
  width: number
}

export const restingOffset: ActionBarOffset = { x: 0, y: 0 }

function clampAxis(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max))
}

export function clampOffset(
  offset: ActionBarOffset,
  box: ActionBarRestingBox,
  viewport: ActionBarViewport,
): ActionBarOffset {
  return {
    x: clampAxis(offset.x, -box.left, viewport.width - box.right),
    y: clampAxis(offset.y, -box.top, viewport.height - box.bottom),
  }
}

export function restingBox(rect: ActionBarRestingBox, offset: ActionBarOffset): ActionBarRestingBox {
  return {
    bottom: rect.bottom - offset.y,
    left: rect.left - offset.x,
    right: rect.right - offset.x,
    top: rect.top - offset.y,
  }
}

export function isRestingOffset(offset: ActionBarOffset) {
  return offset.x === 0 && offset.y === 0
}

export function parseOffset(raw: string | null): ActionBarOffset | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return null
    const { x, y } = value as Record<string, unknown>
    if (typeof x !== 'number' || typeof y !== 'number') return null
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null
    return { x, y }
  } catch {
    return null
  }
}

export function serializeOffset(offset: ActionBarOffset) {
  return JSON.stringify({ x: Math.round(offset.x), y: Math.round(offset.y) })
}
