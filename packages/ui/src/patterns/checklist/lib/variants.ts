import { cva, type VariantProps } from 'class-variance-authority'
import type { EditableTextSize } from '../../properties/display/editable-text/editable-text'

export const checklistRowVariants = cva('col-span-full grid min-w-0 grid-cols-subgrid items-center', {
  compoundVariants: [
    { class: 'h-10 px-3', density: 'md', variant: 'card' },
    {
      class: 'h-[var(--record-group-row-height,calc(var(--spacing)*9))] px-2',
      density: 'md',
      variant: 'plain',
    },
  ],
  defaultVariants: {
    density: 'md',
    variant: 'card',
  },
  variants: {
    density: {
      md: null,
      sm: 'h-8 px-2',
    },
    variant: {
      card: null,
      plain: null,
    },
  },
})

export type ChecklistDensity = NonNullable<VariantProps<typeof checklistRowVariants>['density']>

export const checklistCheckboxVariants = cva("after:absolute after:content-['']", {
  defaultVariants: {
    density: 'md',
  },
  variants: {
    density: {
      md: 'after:size-11',
      sm: 'after:size-8',
    },
  },
})

export const checklistDraftInputVariants = cva(
  'col-span-4 min-w-0 flex-1 rounded-sm bg-transparent outline-none placeholder:text-foreground/40 focus-visible:outline-2 focus-visible:outline-ring',
  {
    defaultVariants: {
      density: 'md',
    },
    variants: {
      density: {
        md: 'text-base',
        sm: 'text-sm',
      },
    },
  },
)

export const checklistDueDateVariants = cva('col-start-2 max-w-none', {
  defaultVariants: {
    status: 'upcoming',
  },
  variants: {
    status: {
      overdue: 'text-destructive-foreground',
      today: 'text-warning-foreground',
      upcoming: 'text-muted-foreground',
    },
  },
})

export type ChecklistDueStatus = NonNullable<VariantProps<typeof checklistDueDateVariants>['status']>

export const CHECKLIST_TITLE_SIZE = {
  md: 'base',
  sm: 'sm',
} as const satisfies Record<ChecklistDensity, EditableTextSize>

export const CHECKLIST_ROOT_CLASSNAME = 'min-w-0 space-y-2'

export const checklistVariants = cva(CHECKLIST_ROOT_CLASSNAME, {
  defaultVariants: {
    variant: 'card',
  },
  variants: {
    variant: {
      card: 'pt-2 pb-4',
      plain: null,
    },
  },
})

export type ChecklistVariant = NonNullable<VariantProps<typeof checklistVariants>['variant']>

export const checklistListVariants = cva('grid grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] gap-x-2', {
  defaultVariants: {
    variant: 'card',
  },
  variants: {
    variant: {
      card: null,
      plain: 'gap-y-0.5',
    },
  },
})

export type ChecklistFrame = NonNullable<VariantProps<typeof checklistListVariants>['variant']>

export const checklistItemVariants = cva(
  'group relative col-span-full grid min-w-0 grid-cols-subgrid transition-colors hover:bg-muted/60 data-dragging:opacity-40 [&[data-dnd-dragging]]:grid-cols-[auto_minmax(0,1fr)_auto_auto_auto]',
  {
    defaultVariants: {
      variant: 'card',
    },
    variants: {
      variant: {
        card: "before:-left-9 before:absolute before:inset-y-0 before:w-9 before:content-[''] first:rounded-t-[calc(var(--card-surface-radius,var(--radius-2xl))-1px)] last:rounded-b-[calc(var(--card-surface-radius,var(--radius-2xl))-1px)]",
        plain:
          "before:-left-9 before:absolute before:inset-y-0 before:w-9 before:content-[''] rounded-md -mx-[var(--record-group-hover-offset,0px)]",
      },
    },
  },
)

export const checklistDragHandleVariants = cva(
  'cursor-grab touch-none opacity-0 transition-opacity focus-visible:opacity-100 active:cursor-grabbing group-hover:opacity-100',
  {
    defaultVariants: {
      variant: 'card',
    },
    variants: {
      variant: {
        card: '-left-9 -translate-y-1/2 absolute top-1/2 z-10',
        plain: '-left-9 -translate-y-1/2 absolute top-1/2 z-10',
      },
    },
  },
)

export const CHECKLIST_DELETE_BUTTON_CLASSNAME =
  'col-start-5 opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100'

export const CHECKLIST_TITLE_CLASSNAME =
  'min-w-0 flex-1 group-data-completed:text-muted-foreground group-data-completed:line-through'

export const CHECKLIST_TITLE_TEXT_CLASSNAME = `${CHECKLIST_TITLE_CLASSNAME} truncate`

export const CHECKLIST_TITLE_BUTTON_CLASSNAME = `${CHECKLIST_TITLE_TEXT_CLASSNAME} h-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-ring`

export const CHECKLIST_COUNT_CLASSNAME =
  'inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-0.5 font-normal text-muted-foreground text-xs tabular-nums'
