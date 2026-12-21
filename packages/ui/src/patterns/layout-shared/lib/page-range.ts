export interface PageWindow {
  readonly lastPage: number
  readonly page: number
}

export type PageRange = {
  readonly first: number
  readonly last: number
  readonly total: number
}

export function clampPage(page: number, pageCount: number): PageWindow {
  const lastPage = Math.max(pageCount, 1)
  return { lastPage, page: Math.min(Math.max(page, 1), lastPage) }
}

export function pageRange(page: number, pageSize: number, total: number): PageRange {
  if (total === 0) return { first: 0, last: 0, total: 0 }
  return {
    first: (page - 1) * pageSize + 1,
    last: Math.min(page * pageSize, total),
    total,
  }
}
