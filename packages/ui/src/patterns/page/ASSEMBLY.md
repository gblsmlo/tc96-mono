# Assemble page

Written by `tc96 add page`. It says which part goes inside which, and shows one complete assembly as reference code, whose values are fixtures. A later install keeps your edits to this file unless you approve the overwrite.

## Parts

| Part | Import |
| --- | --- |
| `PageMain` | `import { PageMain } from '@tc96/ui/patterns'` |
| `Stack` | `import { Stack } from '@tc96/ui/stack'` |

## Composition

### page

- `PageMain` > `Stack` (children, one)

## Reference

```tsx
import { type ReactNode } from 'react'
import { PageMain } from '@tc96/ui/patterns'
import { Stack } from '@tc96/ui/stack'

function Placeholder({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={`rounded-md border border-border bg-card px-3 py-2 text-card-foreground text-sm ${className}`}
    >
      {children}
    </div>
  )
}

const header = (
  <Placeholder>
    <h1>Page header</h1>
  </Placeholder>
)

const footer = <Placeholder>Page footer</Placeholder>

const content = (
  <Stack align="start">
    <Placeholder className="w-full">Main content</Placeholder>
  </Stack>
)

export default function HeaderContentFooter() {
  return (
    <PageMain footer={footer} header={header}>
      {content}
    </PageMain>
  )
}
```
