import { z } from 'zod'

/** The theme choices, in the order the form lists them. */
export const formExampleThemes = ['light', 'dark', 'system'] as const

export const formExampleNameSchema = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters.')
  .max(120, 'Name must be at most 120 characters.')

export const formExampleEmailSchema = z.string().trim().pipe(z.email('Enter a valid email address.'))

export const formExampleAddressSchema = z.object({
  label: z.string(),
  street: z.string(),
  city: z.string(),
  zip: z
    .string()
    .trim()
    .regex(/^\d{4,10}$/, 'ZIP must be 4 to 10 digits.'),
})

/**
 * The one source of the form example's rules: TanStack Form validates through it (Standard Schema), the values type
 * is inferred from it, and the submit handler parses with it to get the trimmed values.
 */
export const formExampleSchema = z.object({
  name: formExampleNameSchema,
  email: formExampleEmailSchema,
  preferences: z.object({
    theme: z.enum(formExampleThemes),
    notifications: z.object({
      email: z.boolean(),
      sms: z.boolean(),
    }),
  }),
  addresses: z.array(formExampleAddressSchema),
})

export type FormExampleValues = z.infer<typeof formExampleSchema>
export type FormExampleAddress = z.infer<typeof formExampleAddressSchema>
export type FormExampleTheme = FormExampleValues['preferences']['theme']

export const emptyFormExampleAddress: FormExampleAddress = { label: '', street: '', city: '', zip: '' }

export const defaultFormExampleValues: FormExampleValues = {
  name: '',
  email: '',
  preferences: {
    theme: 'system',
    notifications: {
      email: true,
      sms: false,
    },
  },
  addresses: [],
}
