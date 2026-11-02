import type { TagResponse } from '@tc96/tags/contract'
import { cn } from '@tc96/utils'
import { tagSwatchClasses } from '../config/messages'

/** The colour dot of a tag. Decorative: the tag's name and the colour's name say the same thing in text. */
export function TagSwatch({ color }: { color: TagResponse['color'] }) {
  return <span aria-hidden="true" className={cn('size-3 shrink-0 rounded-full', tagSwatchClasses[color])} />
}
