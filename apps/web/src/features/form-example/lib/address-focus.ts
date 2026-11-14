/**
 * Where focus goes after removing the address row at `index`: the Remove button of the row now in its place, else
 * the one before it, else (no rows left) the Add button.
 */
export function focusTargetAfterRemove(index: number, remainingRows: number): number | 'add' {
  if (remainingRows <= 0) return 'add'
  return Math.min(index, remainingRows - 1)
}
