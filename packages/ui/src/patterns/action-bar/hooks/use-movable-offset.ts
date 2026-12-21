'use client'

import { type KeyboardEvent, type PointerEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  type ActionBarOffset,
  type ActionBarRestingBox,
  clampOffset,
  isRestingOffset,
  parseOffset,
  restingBox,
  restingOffset,
  serializeOffset,
} from '../lib/offset'

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

const keyboardStep = 8
const keyboardLeap = 40

const arrowDeltas: Record<string, ActionBarOffset> = {
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
}

function viewport() {
  return { height: window.innerHeight, width: window.innerWidth }
}

function readOffset(storageKey: string) {
  try {
    return parseOffset(window.localStorage.getItem(storageKey))
  } catch {
    return null
  }
}

function writeOffset(storageKey: string, offset: ActionBarOffset) {
  try {
    if (isRestingOffset(offset)) window.localStorage.removeItem(storageKey)
    else window.localStorage.setItem(storageKey, serializeOffset(offset))
  } catch {}
}

export function useMovableOffset<TRoot extends HTMLElement>(
  movable: boolean,
  storageKey: string | undefined,
  visible: boolean,
) {
  const rootRef = useRef<TRoot>(null)
  const renderedRef = useRef(restingOffset)
  const stopDragRef = useRef<(() => void) | null>(null)
  const [offset, setOffset] = useState(restingOffset)
  const [dragging, setDragging] = useState(false)
  const enabled = movable && visible

  useIsomorphicLayoutEffect(() => {
    renderedRef.current = offset
  }, [offset])

  const currentBox = useCallback((): ActionBarRestingBox | null => {
    const root = rootRef.current
    if (!root) return null
    return restingBox(root.getBoundingClientRect(), renderedRef.current)
  }, [])

  const fit = useCallback(
    (next: ActionBarOffset) => {
      const box = currentBox()
      return box ? clampOffset(next, box, viewport()) : next
    },
    [currentBox],
  )

  const commit = useCallback(
    (next: ActionBarOffset) => {
      setOffset(next)
      if (movable && storageKey) writeOffset(storageKey, next)
    },
    [movable, storageKey],
  )

  useIsomorphicLayoutEffect(() => {
    if (!enabled) {
      setOffset(restingOffset)
      return
    }
    if (!storageKey) return
    setOffset(fit(readOffset(storageKey) ?? restingOffset))
  }, [enabled, fit, storageKey])

  useEffect(() => {
    if (!enabled) return
    const refit = () => setOffset(fit(renderedRef.current))
    window.addEventListener('resize', refit)
    return () => window.removeEventListener('resize', refit)
  }, [enabled, fit])

  useEffect(() => () => stopDragRef.current?.(), [])

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    const box = currentBox()
    if (event.button !== 0 || !box) return
    event.preventDefault()
    const bounds: ActionBarRestingBox = box
    const origin = renderedRef.current
    const startX = event.clientX
    const startY = event.clientY
    let latest = origin

    function move(moveEvent: globalThis.PointerEvent) {
      latest = clampOffset(
        {
          x: origin.x + moveEvent.clientX - startX,
          y: origin.y + moveEvent.clientY - startY,
        },
        bounds,
        viewport(),
      )
      setOffset(latest)
    }
    function detach() {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      stopDragRef.current = null
    }
    function end() {
      detach()
      setDragging(false)
      commit(latest)
    }

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    stopDragRef.current = detach
    setDragging(true)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Home') {
      event.preventDefault()
      commit(restingOffset)
      return
    }
    const delta = arrowDeltas[event.key]
    if (!delta) return
    event.preventDefault()
    const step = event.shiftKey ? keyboardLeap : keyboardStep
    commit(
      fit({
        x: renderedRef.current.x + delta.x * step,
        y: renderedRef.current.y + delta.y * step,
      }),
    )
  }

  const onDoubleClick = () => commit(restingOffset)

  return {
    dragging,
    handleProps: { onDoubleClick, onKeyDown, onPointerDown },
    offset: enabled ? offset : restingOffset,
    rootRef,
  }
}
