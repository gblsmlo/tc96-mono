import { cn } from '@tc96/ui/lib/cn'
import type { ReactNode } from 'react'

interface PageRootProps {
  children: ReactNode
  className?: string
}

interface PageHeaderProps {
  className?: string
  description?: ReactNode
  title: ReactNode
}

function PageRoot({ children, className }: Readonly<PageRootProps>) {
  return <section className={cn('space-y-6', className)}>{children}</section>
}

function PageHeader({ className, description, title }: Readonly<PageHeaderProps>) {
  return (
    <header className={cn('flex flex-col gap-4 py-2', className)}>
      <div className="min-w-0">
        <h1 className="font-semibold text-lg">{title}</h1>
        {description ? <p className="text-muted-foreground text-sm">{description}</p> : null}
      </div>
    </header>
  )
}

function PageBody({ children, className }: Readonly<PageRootProps>) {
  return <div className={cn('space-y-4', className)}>{children}</div>
}

function PageFooter({ children, className }: Readonly<PageRootProps>) {
  return <footer className={cn(className)}>{children}</footer>
}

export const Page = Object.assign(PageRoot, {
  Body: PageBody,
  Footer: PageFooter,
  Header: PageHeader,
})
