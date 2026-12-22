import { Badge } from '@tc96/ui/badge'
import type { CSSProperties, ReactElement, ReactNode } from 'react'

export interface CollectionGroupLabelProps {
  count: ReactNode
  icon?: ReactNode
  label: ReactNode
  /** Prefix of the part names: `<slot>-icon`, `<slot>-label` and `<slot>-count`. */
  slot: string
  toggle?: ReactNode
  /** `h2` when the label titles a section of its own. Defaults to `span`. */
  labelAs?: 'h2' | 'span'
  labelId?: string
  labelStyle?: CSSProperties
  bodyStyle?: CSSProperties
}

/**
 * The label of a group row shared by the collection layouts: the toggle, the
 * optional icon, the label and the count badge, at the same gaps in every
 * layout.
 */
export function CollectionGroupLabel({
  bodyStyle,
  count,
  icon,
  label,
  labelAs: Label = 'span',
  labelId,
  labelStyle,
  slot,
  toggle,
}: CollectionGroupLabelProps): ReactElement {
  return (
    <div className="flex min-w-0 items-center gap-2">
      {toggle}
      <div className="flex min-w-0 items-center gap-2" style={bodyStyle}>
        {icon ? (
          <span
            className="flex size-4 shrink-0 items-center justify-center text-muted-foreground [&_svg]:size-4"
            data-slot={`${slot}-icon`}
          >
            {icon}
          </span>
        ) : null}
        <Label className="truncate font-medium text-sm" data-slot={`${slot}-label`} id={labelId} style={labelStyle}>
          {label}
        </Label>
      </div>
      <Badge className="shrink-0 tabular-nums" data-slot={`${slot}-count`} variant="secondary">
        {count}
      </Badge>
    </div>
  )
}
