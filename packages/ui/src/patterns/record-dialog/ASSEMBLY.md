# Assemble record-dialog

Written by `tc96 add record-dialog`. It says which part goes inside which, and shows one complete assembly as reference code, whose values are fixtures. A later install keeps your edits to this file unless you approve the overwrite.

## Parts

| Part | Import |
| --- | --- |
| `RecordDialog` | `import { RecordDialog } from '@tc96/ui/patterns'` |
| `RecordDialogHeadline` | `import { RecordDialogHeadline } from '@tc96/ui/patterns'` |
| `RecordDialogCreateMore` | `import { RecordDialogCreateMore } from '@tc96/ui/patterns'` |
| `RecordDialogInlineShell` | `import { RecordDialogInlineShell } from '@tc96/ui/patterns'` |
| `RecordDialogRowShell` | `import { RecordDialogRowShell } from '@tc96/ui/patterns'` |
| `RecordDialogBarShell` | `import { RecordDialogBarShell } from '@tc96/ui/patterns'` |
| `RecordGroupRow` | `import { RecordGroupRow } from '@tc96/ui/patterns'` |

## Composition

### record-dialog

- `RecordDialog` > `RecordDialogHeadline` (children, one)
- `RecordDialog` > `RecordDialogCreateMore` (footerStart, one)
- `RecordDialog` > `RecordDialogInlineShell` (children, one)
- `RecordDialog` > `RecordDialogRowShell` (children, one)
- `RecordDialog` > `RecordDialogBarShell` (children, one)
- `RecordDialogRowShell` > `RecordGroupRow` (children, many)

## Reference

```tsx
import { useState } from 'react'
import { Button } from '@tc96/ui/button'
import {
  RecordDialog,
  RecordDialogCreateMore,
  RecordDialogHeadline,
} from '@tc96/ui/patterns'

export default function Default() {
  const [open, setOpen] = useState(true)
  const [title, setTitle] = useState('')
  const [keepOpen, setKeepOpen] = useState(false)

  return (
    <>
      <Button onClick={() => setOpen(true)} variant="outline">
        New project
      </Button>
      <RecordDialog
        cancelLabel="Cancel"
        footerStart={
          <RecordDialogCreateMore
            checked={keepOpen}
            label="Create more"
            onCheckedChange={setKeepOpen}
          />
        }
        keepOpenOnSuccess={keepOpen}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setTitle('')
        }}
        onSubmit={async () => {
          await new Promise((resolve) => setTimeout(resolve, 1000))
          if (keepOpen) setTitle('')
          return true
        }}
        open={open}
        submitLabel="Create project"
        submittingLabel="Creating"
        title="New project"
        titleAncestor="Projects"
      >
        <RecordDialogHeadline
          descriptionLabel="Description"
          descriptionPlaceholder="Add description..."
          onTitleChange={setTitle}
          title={title}
          titleLabel="Project title"
          titlePlaceholder="Project title"
        />
      </RecordDialog>
    </>
  )
}
```
