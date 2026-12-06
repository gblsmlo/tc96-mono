import {
  CaretDownIcon,
  FileTextIcon,
  LinkSimpleIcon,
  NotePencilIcon,
  PlusIcon,
  UploadSimpleIcon,
} from '@phosphor-icons/react'
import { Button } from '@tc96/ui/button'
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from '@tc96/ui/menu'
import { ToolbarButton } from '@tc96/ui/toolbar'
import { useRef } from 'react'
import type { DocumentsLabels } from './types'

export interface DocumentsCreateMenuProps {
  /** File types the upload picker accepts, as an `accept` attribute value. */
  accept?: string
  /** Texts the component shows; any key left out keeps its pt-BR default. */
  labels: DocumentsLabels
  /** Called when the user chooses to create a link; the entry shows only when set. */
  onCreateLink?: () => void
  /** Called when the user chooses to create a note; the entry shows only when set. */
  onCreateNote?: () => void
  /** Called when the user chooses to create a page; the entry shows only when set. */
  onCreatePage?: () => void
  /** Called with the files the user picked or dropped; the upload entry shows only when set. */
  onUpload?: (files: File[]) => void
}

export const hasDocumentsCreate = ({
  onCreateLink,
  onCreateNote,
  onCreatePage,
  onUpload,
}: Omit<DocumentsCreateMenuProps, 'labels'>) => Boolean(onCreateLink || onCreateNote || onCreatePage || onUpload)

/** Menu of `Documents` that creates a document: a link, a note, a page or an upload. Each entry reports through its callback; it never creates anything. */
export function DocumentsCreateMenu({
  accept,
  labels,
  onCreateLink,
  onCreateNote,
  onCreatePage,
  onUpload,
}: Readonly<DocumentsCreateMenuProps>) {
  const input = useRef<HTMLInputElement>(null)
  const creates = Boolean(onCreatePage || onCreateNote || onCreateLink)

  return (
    <>
      <Menu>
        <MenuTrigger render={<ToolbarButton render={<Button type="button" />} />}>
          <PlusIcon aria-hidden="true" />
          {labels.create}
          <CaretDownIcon aria-hidden="true" />
        </MenuTrigger>
        <MenuPopup align="end">
          {onCreatePage ? (
            <MenuItem onClick={onCreatePage}>
              <FileTextIcon aria-hidden="true" />
              {labels.createPage}
            </MenuItem>
          ) : null}
          {onCreateNote ? (
            <MenuItem onClick={onCreateNote}>
              <NotePencilIcon aria-hidden="true" />
              {labels.createNote}
            </MenuItem>
          ) : null}
          {onCreateLink ? (
            <MenuItem onClick={onCreateLink}>
              <LinkSimpleIcon aria-hidden="true" />
              {labels.createLink}
            </MenuItem>
          ) : null}
          {creates && onUpload ? <MenuSeparator /> : null}
          {onUpload ? (
            <MenuItem onClick={() => input.current?.click()}>
              <UploadSimpleIcon aria-hidden="true" />
              {labels.upload}
            </MenuItem>
          ) : null}
        </MenuPopup>
      </Menu>
      {onUpload ? (
        <input
          accept={accept}
          data-slot="documents-upload-input"
          hidden
          multiple
          onChange={(event) => {
            const files = Array.from(event.target.files ?? [])
            event.target.value = ''
            if (files.length > 0) onUpload(files)
          }}
          ref={input}
          tabIndex={-1}
          type="file"
        />
      ) : null}
    </>
  )
}
