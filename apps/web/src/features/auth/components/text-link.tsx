import { cn } from '@tc96/utils'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

export const textLinkVariants = cva(
  'rounded-xs font-medium text-foreground decoration-foreground/40 hover:underline hover:underline-offset-4 focus-visible:outline-hidden transition-colors hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
  {
    defaultVariants: { size: 'md' },
    variants: {
      size: {
        md: 'text-sm',
        sm: 'text-xs',
      },
    },
  },
)

export interface TextLinkProps extends ComponentProps<'a'> {
  size?: VariantProps<typeof textLinkVariants>['size']
}

export function TextLink({ className, size, ...props }: TextLinkProps) {
  return <a className={cn(textLinkVariants({ size }), className)} data-slot="text-link" {...props} />
}
