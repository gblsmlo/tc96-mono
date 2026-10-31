import { Card, CardDescription, CardHeader, CardPanel, CardTitle } from '@tc96/ui/card'
import type { ReactNode } from 'react'

type AuthCardProps = {
  title: string
  description: string
  children: ReactNode
}

/** The frame both auth screens share. */
export function AuthCard({ title, description, children }: AuthCardProps) {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardPanel className="flex flex-col gap-4">{children}</CardPanel>
    </Card>
  )
}
