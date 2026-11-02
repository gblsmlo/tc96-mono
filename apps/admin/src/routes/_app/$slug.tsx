import { createFileRoute, Outlet } from '@tanstack/react-router'
import { assertWorkspaceSlug } from '../../features/auth'

// `$slug` only echoes the session's workspace (ADR-0001 §6): any other slug is not found. No server function or
// query below takes it.
export const Route = createFileRoute('/_app/$slug')({
  beforeLoad: ({ context, params }) => assertWorkspaceSlug(params.slug, context.workspace),
  component: Outlet,
})
