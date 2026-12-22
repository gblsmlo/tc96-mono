'use client'

import { PaperclipIcon, XIcon } from '@phosphor-icons/react'
import { Button } from '@tc96/ui/button'
import { useRef } from 'react'
import { defaultPropertyLabels, type FilesPropertyLabels, resolvePropertyLabels } from '../../shared/property-labels'

const sameFile = (a: File, b: File) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified

export interface FilesPropertyProps {
  value: readonly File[]
  accept?: string
  ariaLabel?: string
  labels?: Partial<FilesPropertyLabels>
  onValueChange?: (value: readonly File[]) => void
}

/** The files chosen for a record, each with a remove button, and an attach button that opens the file picker; a file already in the list is not added twice. It never uploads: `onValueChange` receives the `File` objects. */
export function FilesProperty({
  accept,
  ariaLabel,
  labels: labelOverrides,
  onValueChange,
  value,
}: Readonly<FilesPropertyProps>) {
  const input = useRef<HTMLInputElement>(null)
  const labels = resolvePropertyLabels(defaultPropertyLabels.files, labelOverrides)

  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      {value.length > 0 ? (
        <ul className="flex w-full min-w-0 flex-col gap-0.5">
          {value.map((file, index) => (
            <li
              className="flex min-w-0 items-center gap-1 text-sm"
              key={`${file.name}-${file.size}-${file.lastModified}`}
            >
              <span className="truncate">{file.name}</span>
              {onValueChange ? (
                <Button
                  aria-label={labels.remove(file.name)}
                  onClick={() => onValueChange(value.filter((_, at) => at !== index))}
                  size="icon-xs"
                  type="button"
                  variant="ghost"
                >
                  <XIcon aria-hidden />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {onValueChange ? (
        <>
          <input
            accept={accept}
            aria-label={ariaLabel}
            className="sr-only"
            multiple
            onChange={(event) => {
              const added = Array.from(event.target.files ?? []).filter(
                (file) => !value.some((held) => sameFile(held, file)),
              )
              onValueChange([...value, ...added])
              event.target.value = ''
            }}
            ref={input}
            tabIndex={-1}
            type="file"
          />
          <Button onClick={() => input.current?.click()} size="sm" type="button" variant="ghost">
            <PaperclipIcon aria-hidden />
            {labels.add}
          </Button>
        </>
      ) : null}
    </div>
  )
}
