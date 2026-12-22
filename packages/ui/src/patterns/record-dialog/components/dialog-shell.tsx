'use client'

import { CaretRightIcon } from '@phosphor-icons/react'
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from '@tc96/ui/dialog'
import { cn } from '@tc96/ui/lib/cn'
import { type ReactNode, useRef } from 'react'
import type { RecordDialogBodyWidth, RecordDialogSize } from '../core'
import { recordDialogReadableColumn } from '../lib/variants'
import { DialogError } from './dialog-error'

const SIZE_CLASS: Record<RecordDialogSize, string> = {
  small: 'max-w-md',
  default: 'max-w-2xl',
  large: 'max-w-4xl',
}

const STRETCH_MIN_HEIGHT: Record<RecordDialogSize, string | undefined> = {
  small: undefined,
  default: 'sm:min-h-96',
  large: 'sm:min-h-136',
}

const TITLE_CLASS = 'min-w-0 truncate font-medium font-sans text-foreground text-sm'

interface DialogShellProps {
  actions?: ReactNode
  bodyWidth?: RecordDialogBodyWidth
  children?: ReactNode
  className?: string
  description?: ReactNode
  dismissible?: boolean
  errorMessage?: ReactNode
  footer?: ReactNode
  footerStart?: ReactNode
  footerStatus?: ReactNode
  formHost?: ReactNode
  onOpenChange: (open: boolean) => void
  open: boolean
  pending?: boolean
  properties?: ReactNode
  size?: RecordDialogSize
  stretchBody?: boolean
  title: ReactNode
  titleAncestor?: string
}

function TitleTrail({ ancestor, children }: Readonly<{ ancestor?: string; children: ReactNode }>) {
  if (!ancestor) return children

  return (
    <div className="flex min-w-0 items-center gap-1.5 text-sm" data-slot="dialog-title-trail">
      <span className="shrink-0 text-muted-foreground">{ancestor}</span>
      <CaretRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      {children}
    </div>
  )
}

export function DialogShell({
  actions,
  bodyWidth = 'fill',
  children,
  className,
  description,
  dismissible = true,
  errorMessage,
  footer,
  footerStart,
  footerStatus,
  formHost,
  onOpenChange,
  open,
  pending,
  properties,
  size = 'default',
  stretchBody = false,
  title,
  titleAncestor,
}: DialogShellProps) {
  const readable = bodyWidth === 'readable'
  const opener = useRef<HTMLElement | null>(null)
  const wasOpen = useRef(false)

  if (open && !wasOpen.current && typeof document !== 'undefined') {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
  }
  wasOpen.current = open

  const handleOpenChange = (next: boolean) => {
    if (!next && !dismissible) return
    onOpenChange(next)
  }

  const actionsRow = actions ? (
    <div className="absolute end-11 top-2 flex items-center gap-1" data-slot="dialog-actions">
      {actions}
    </div>
  ) : null

  const footerContent = footer ? (
    <>
      {footerStatus ? (
        <div className="text-muted-foreground text-sm max-sm:order-last sm:me-auto" data-slot="dialog-footer-status">
          {footerStatus}
        </div>
      ) : null}
      {footerStart ? (
        <div className="flex items-center gap-2 max-sm:order-last sm:me-2" data-slot="dialog-footer-start">
          {footerStart}
        </div>
      ) : null}
      {footer}
    </>
  ) : null

  return (
    <Dialog onOpenChange={handleOpenChange} open={open}>
      <DialogPopup
        className={cn(SIZE_CLASS[size], stretchBody && STRETCH_MIN_HEIGHT[size], className)}
        closeProps={{ disabled: !dismissible }}
        data-size={size}
        finalFocus={() => (opener.current?.isConnected ? opener.current : true)}
        data-pending={pending ? '' : undefined}
      >
        {actionsRow}
        <DialogHeader>
          <div
            className={cn('flex min-w-0 flex-col gap-2', readable && recordDialogReadableColumn)}
            data-slot="dialog-heading"
          >
            <TitleTrail ancestor={titleAncestor}>
              <DialogTitle className={TITLE_CLASS}>{title}</DialogTitle>
            </TitleTrail>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </div>
          {properties ? (
            <div
              className={cn('flex flex-wrap items-center gap-2', readable && recordDialogReadableColumn)}
              data-slot="dialog-properties"
            >
              {properties}
            </div>
          ) : null}
        </DialogHeader>
        {formHost}
        {children ? (
          stretchBody ? (
            <div
              className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pt-1 pb-6"
              data-slot="dialog-panel"
              data-stretch=""
            >
              {children}
            </div>
          ) : (
            <DialogPanel>{children}</DialogPanel>
          )
        ) : null}
        {errorMessage ? <DialogError>{errorMessage}</DialogError> : null}
        {footerContent ? <DialogFooter className="sm:items-center">{footerContent}</DialogFooter> : null}
      </DialogPopup>
    </Dialog>
  )
}
