import { createLinkInput } from '@tc96/documents/contract/query'
import type { z } from 'zod'

/**
 * The link form's schema: the contract's own rules for the two fields a person types, written once (ADR-0006). The
 * target and the kind are the group's, not the form's. A link opens in the user's browser, so the contract refuses
 * any scheme but `http` and `https` (AC-35).
 */
export const linkFormSchema = createLinkInput.pick({ name: true, url: true })

export type LinkFormValues = z.input<typeof linkFormSchema>
export type LinkFormInput = z.output<typeof linkFormSchema>
