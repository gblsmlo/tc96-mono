import { useEffect, useRef } from 'react'

interface UseLoadingRowCountOptions {
  explicit: number | undefined
  fallback: number
  pageSize: number | undefined
  rowCount: number
}

const MAX_REMEMBERED_ROWS = 20

export function useLoadingRowCount({ explicit, fallback, pageSize, rowCount }: UseLoadingRowCountOptions): number {
  const lastRowCount = useRef(0)

  useEffect(() => {
    if (rowCount > 0) lastRowCount.current = Math.min(rowCount, MAX_REMEMBERED_ROWS)
  }, [rowCount])

  return explicit ?? pageSize ?? (lastRowCount.current || fallback)
}
