import type { ReactNode } from 'react'

/** Shape a column draws in each cell while the rows load: `text` (one 16px line in a 20px box), `title` (one 16px line in the 32px box of a two-line cell), `control` (one 16px line in a 24px box, the height of a control), `badge` (a 24px pill), `avatar` (a 24px circle) or `none` (an empty cell). */
export type CellSkeletonKind = 'avatar' | 'badge' | 'control' | 'none' | 'text' | 'title'

/** A `CellSkeletonKind`, or a function that returns the placeholder for a cell no kind describes, such as the box of a checkbox. */
export type CellSkeletonShape = CellSkeletonKind | (() => ReactNode)
