import type { ReactNode } from 'react'
import { Page } from '../../../components/page'

type AuthCardProps = {
  title: string
  description: string
  children: ReactNode
}

/** The frame both auth screens share. */
export function AuthCard({ title, description, children }: AuthCardProps) {
  return (
    <Page>
      <Page.Header description={description} title={title} />
      <Page.Body>{children}</Page.Body>
    </Page>
  )
}
