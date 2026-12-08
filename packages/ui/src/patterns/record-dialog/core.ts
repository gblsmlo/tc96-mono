import type { FormEvent, ReactNode } from 'react'

export type RecordDialogSettlement = boolean | Promise<boolean>

export type RecordDialogSize = 'small' | 'default' | 'large'

export type RecordDialogBodyWidth = 'fill' | 'readable'

export interface RecordDialogProps {
  /** Renders consumer shortcuts at the top end of the popup, left of the close button. */
  actions?: ReactNode
  /** Sets the width of the form: the whole panel, or a centered 672px column, which shows at `"large"` size. */
  bodyWidth?: RecordDialogBodyWidth
  /** Sets the text of a ghost cancel button before the submit; without it there is no cancel button. */
  cancelLabel?: string
  /** Sets the fields inside the form; without it no panel renders. */
  children?: ReactNode
  /** Adds classes to the popup. */
  className?: string
  /** Sets the text under the title, which describes the dialog. */
  description?: ReactNode
  /** Renders an alert above the footer. */
  errorMessage?: ReactNode
  /** Renders content before the footer buttons, such as `RecordDialogCreateMore`. */
  footerStart?: ReactNode
  /** When true, an accepted save resets the form and focuses its first field instead of closing. */
  keepOpenOnSuccess?: boolean
  /** Called with `false` when the dialog asks to close, an accepted save included unless `keepOpenOnSuccess`. */
  onOpenChange: (open: boolean) => void
  /** Called on submit, after `preventDefault`; `true` accepts the save, `false`, a rejection or a throw keeps the dialog open. */
  onSubmit: (event: FormEvent<HTMLFormElement>) => RecordDialogSettlement
  /** Controls whether the dialog is open. */
  open: boolean
  /** Renders a bar of property chips in the header, under the description, or under the title without one. */
  properties?: ReactNode
  /** Controls the width of the popup: 448px, 672px or 896px, with a 544px minimum height for `"large"`. */
  size?: RecordDialogSize
  /** When true, the panel and the form become a flex column that fills the popup. */
  stretchBody?: boolean
  /** When true, disables the submit button and Mod+Enter. */
  submitDisabled?: boolean
  /** When true, Cmd+Enter or Ctrl+Enter inside the form submits it, and the submit button shows the key hint. */
  submitOnModEnter?: boolean
  /** Sets the text of the submit button. */
  submitLabel: string
  /** Sets the text of the submit button while the save has not settled. */
  submittingLabel?: string
  /** Sets the title, which names the dialog. */
  title: ReactNode
  /** Sets a muted ancestor before a chevron, as `ancestor › title`; without it only the title shows. */
  titleAncestor?: string
}

export interface RecordDialogHeadlineProps {
  /** Sets the value of the description, which makes it controlled. */
  description?: string
  /** Sets the hidden label of the description field; without it there is no description field. */
  descriptionLabel?: string
  descriptionMinHeight?: boolean
  /** Sets the `name` of the description field. */
  descriptionName?: string
  /** Sets the placeholder of the description. */
  descriptionPlaceholder?: string
  /** Called on every change of the description. */
  onDescriptionChange?: (description: string) => void
  /** Called on every change of the title. */
  onTitleChange: (title: string) => void
  /** Sets the value of the title field. */
  title: string
  /** Sets the hidden label of the title field. */
  titleLabel: string
  /** Sets the `name` of the title field. */
  titleName?: string
  /** Sets the placeholder of the title field. */
  titlePlaceholder?: string
}

export interface RecordDialogInlineShellProps {
  /** The chips (inline), the `RecordGroupRow` list (row) or the body under the bar (bar), which grows to fill the popup. */
  children?: ReactNode
  /** Rendered first, usually a `RecordDialogHeadline`. Without it the inline and row shells add top padding. */
  headline?: ReactNode
}

export interface RecordDialogRowShellProps {
  /** The chips (inline), the `RecordGroupRow` list (row) or the body under the bar (bar), which grows to fill the popup. */
  children?: ReactNode
  /** Rendered first, usually a `RecordDialogHeadline`. Without it the inline and row shells add top padding. */
  headline?: ReactNode
}

export interface RecordDialogBarShellProps {
  /** Bar shell only: the chips under the headline. */
  bar?: ReactNode
  /** The chips (inline), the `RecordGroupRow` list (row) or the body under the bar (bar), which grows to fill the popup. */
  children?: ReactNode
  /** Rendered first, usually a `RecordDialogHeadline`. Without it the inline and row shells add top padding. */
  headline?: ReactNode
}

export interface RecordDialogCreateMoreProps {
  /** Controls whether the switch is on. */
  checked: boolean
  /** When true, disables the switch. */
  disabled?: boolean
  /** Sets the label, which names the switch. */
  label: string
  /** Called when the switch or its label is clicked, with the new state. */
  onCheckedChange: (checked: boolean) => void
}
