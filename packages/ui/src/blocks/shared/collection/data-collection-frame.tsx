import {
  CollectionFrame,
  CollectionFrameBody,
  CollectionFrameHeader,
  type CollectionFrameHeight,
} from '@tc96/ui/patterns/collection/composition/collection-frame'
import { cn } from '@tc96/ui/lib/cn'
import type { ComponentProps, ReactNode } from 'react'

export interface DataCollectionFrameProps extends Omit<ComponentProps<'div'>, 'title'> {
  /** Height of the element. */
  height?: CollectionFrameHeight
  /** Notice rendered above the toolbar. */
  notice?: ReactNode
  /** Content rendered under the header. */
  subheader?: ReactNode
  /** Title of the element. */
  title: string
  /** Props of the toolbar. */
  toolbar: ReactNode
}

/** Frame of a data collection: the toolbar slot, the body and the footer, with the loading and error states. Layout only. */
export function DataCollectionFrame({
  children,
  className,
  notice,
  subheader,
  title,
  toolbar,
  ...props
}: Readonly<DataCollectionFrameProps>) {
  return (
    <CollectionFrame aria-label={title} className={cn('h-full gap-4', className)} role="region" {...props}>
      <CollectionFrameHeader className="gap-4">
        {notice}
        {toolbar}
        {subheader}
      </CollectionFrameHeader>
      <CollectionFrameBody>{children}</CollectionFrameBody>
    </CollectionFrame>
  )
}
