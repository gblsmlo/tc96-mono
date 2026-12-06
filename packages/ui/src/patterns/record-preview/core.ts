import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import type { PersonPropertyOption } from '../properties/display/person/person-option-content'

/** Lookup state of the record: `"loading"` is only handled by `RecordPreviewFrame`. */
export type RecordPreviewStatus = 'error' | 'loading' | 'not-found' | 'ready'

export interface RecordPreviewStatusLabels {
  /** Sets the text under the error title. */
  errorDescription?: string
  /** Sets the title of the error state. */
  errorTitle: string
  /** Names the loading state of `RecordPreviewFrame`. */
  loading: string
  /** Sets the text under the not found title. */
  notFoundDescription?: string
  /** Sets the title of the not found state. */
  notFoundTitle: string
  /** Sets the text of the retry button. */
  retry: string
}

export interface RecordPreviewExpand {
  /** Names the open button and fills its tooltip. */
  label: string
  /** Called when the open button is pressed. */
  onClick: () => void
}

export interface RecordPreviewMoreAction {
  /** Keeps the action in the menu without calling `onAction`. */
  disabled?: boolean
  /** Identifies the action in `onAction`. */
  id: string
  /** Sets the text of the menu row. */
  label: string
}

export interface RecordPreviewMore {
  /** Lists the menu rows; with none the menu does not render. */
  actions: readonly RecordPreviewMoreAction[]
  /** Names the more button. */
  label: string
  /** Called with the `id` of the chosen action. */
  onAction: (actionId: string) => void
}

interface RecordPreviewBaseProps {
  /** Sets the content of the panel, which scrolls between the header and the footer. */
  children?: ReactNode
  /** Adds classes to the popup. */
  className?: string
  /** Sets the accessible name of the close button, which always renders. */
  closeLabel: string
  /** Sets the text under the title, which describes the sheet. */
  description?: ReactNode
  /** Renders the open button before the close button; without it no open button renders. */
  expand?: RecordPreviewExpand
  /** Returns the element that takes focus when the sheet closes; a `null` return keeps the Base UI default. Use it when the trigger unmounts while the sheet is open. */
  finalFocus?: () => HTMLElement | null
  /** Renders content in a footer below the scrolling panel, for actions that stay in view. */
  footer?: ReactNode
  /** Renders the more menu, the first header action; without actions no menu renders. */
  more?: RecordPreviewMore
  /** Called with `false` when Escape, an outside press or the close button asks to close. */
  onOpenChange: (open: boolean) => void
  /** Called by the retry button of the error state; without it the error state has no retry button. */
  onRetry?: () => void
  /** Controls whether the sheet is open. */
  open: boolean
  /** Sets the title, which names the dialog and wraps instead of truncating. */
  title: ReactNode
}

export type RecordPreviewProps = RecordPreviewBaseProps &
  (
    | {
        /** Sets the lookup state; anything but `"ready"` replaces the content with the state and hides more, open and the footer. */
        status?: 'ready'
        /** Sets the copy of the error and not found states; required when `status` is not `"ready"`. */
        statusLabels?: Omit<RecordPreviewStatusLabels, 'loading'>
      }
    | {
        /** Sets the lookup state; anything but `"ready"` replaces the content with the state and hides more, open and the footer. */
        status: 'error' | 'not-found'
        /** Sets the copy of the error and not found states; required when `status` is not `"ready"`. */
        statusLabels: Omit<RecordPreviewStatusLabels, 'loading'>
      }
  )

export interface RecordPreviewBodyProps {
  /** Sets the groups to stack, in a column with a 16px gap. */
  children?: ReactNode
  /** Adds classes after the column classes. */
  className?: string
}

interface RecordPreviewFrameBaseProps {
  /** Sets the content of the panel, which scrolls between the header and the footer. */
  children?: ReactNode
  /** Adds classes to the popup. */
  className?: string
  /** Sets the accessible name of the close button, which always renders. */
  closeLabel: string
  /** Sets the text under the title, which describes the sheet. */
  description?: ReactNode
  /** Renders the open button before the close button; without it no open button renders. */
  expand?: RecordPreviewExpand
  /** Sets the title when `title` is not passed, as while the record is not found. */
  fallbackTitle?: ReactNode
  /** Returns the element that takes focus when the sheet closes; a `null` return keeps the Base UI default. Use it when the trigger unmounts while the sheet is open. */
  finalFocus?: () => HTMLElement | null
  /** Renders content in a footer below the scrolling panel, for actions that stay in view. */
  footer?: ReactNode
  /** Renders the more menu, the first header action; without actions no menu renders. */
  more?: RecordPreviewMore
  /** Called with `false` when Escape, an outside press or the close button asks to close. */
  onOpenChange: (open: boolean) => void
  /** Called by the retry button of the error state; without it the error state has no retry button. */
  onRetry?: () => void
  /** Controls whether the sheet is open. */
  open: boolean
  /** Sets the title of the record; `fallbackTitle` is used without it. */
  title?: ReactNode
}

export type RecordPreviewFrameProps = RecordPreviewFrameBaseProps &
  (
    | {
        /** When false with `status` `"ready"`, the frame shows the not found state. */
        hasRecord?: true
        /** Sets the lookup state; anything but `"ready"` replaces the content with the state and hides more, open and the footer. */
        status?: 'ready'
        /** Sets the copy of the error and not found states; required when `status` is not `"ready"`. */
        statusLabels?: RecordPreviewStatusLabels
      }
    | {
        /** When false with `status` `"ready"`, the frame shows the not found state. */
        hasRecord: boolean
        /** Sets the lookup state; anything but `"ready"` replaces the content with the state and hides more, open and the footer. */
        status: RecordPreviewStatus
        /** Sets the copy of the error and not found states; required when `status` is not `"ready"`. */
        statusLabels: RecordPreviewStatusLabels
      }
  )

export interface RecordPreviewCoverProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  /** Sets the text alternative of the image. */
  alt: string
  /** Renders in a fixed 112px box when there is no `src`. */
  fallback: ReactNode
  /** Sets the image, shown in a 16:9 box; without it the `fallback` shows. */
  src?: string | null
}

export interface RecordPreviewDecisionsProps extends Omit<ComponentPropsWithoutRef<'fieldset'>, 'aria-label'> {
  /** Names the group of decisions. */
  label: string
}

export interface RecordPreviewRegisterField {
  /** Sets the label of the row. */
  label: string
  /** Sets the read-only value. */
  value: string
}

export interface RecordPreviewRegisterAuthor {
  /** Sets the label of the author row. */
  label: string
  /** Lists the people the author can be. */
  options: readonly PersonPropertyOption[]
  /** Sets the text shown without an author. */
  placeholder: string
  /** Sets the id of the author, or `null` without one. */
  value: string | null
}

export interface RecordPreviewRegisterProps {
  /** Renders the author row, last. */
  author?: RecordPreviewRegisterAuthor
  /** When false, the group stays open with no trigger. */
  collapsible?: boolean
  /** Names the button that copies the ID. */
  copyLabel: string
  /** Renders the created row, after the ID. */
  createdAt?: RecordPreviewRegisterField
  /** Sets whether the group starts open. */
  defaultOpen?: boolean
  /** Sets the ID row, always first. */
  id: RecordPreviewRegisterField
  /** Sets the locale of the timestamps, `pt-BR` or `en`. */
  locale: string
  /** Sets the time zone of the timestamps; without it they show in the viewer's zone. */
  timeZone?: string
  /** Sets the title of the group. */
  title: ReactNode
  /** Renders the updated row, after the created one. */
  updatedAt?: RecordPreviewRegisterField
}
