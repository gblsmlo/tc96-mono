import { useState } from 'react'
import { Page } from '../../../components/page'
import { FormExampleForm } from '../components/form-example-form'
import { SuccessPanel } from '../components/success-panel'
import { useFormExampleForm } from '../hooks/use-form-example-form'
import type { FormExampleValues } from '../lib/form-example-schema'

/**
 * The template's reference form that is not auth: TanStack Form validated by one Zod schema (Standard Schema), with
 * nested objects, an array field, a debounced async check and the submit state. The values never leave the browser.
 */
export function FormExamplePage() {
  const [submitted, setSubmitted] = useState<FormExampleValues | null>(null)
  const form = useFormExampleForm(setSubmitted)

  return (
    <Page>
      <Page.Header
        description="TanStack Form validated by a Zod schema: nested fields, an address list and a debounced async check."
        title="Form example"
      />
      <Page.Body>
        {submitted ? (
          <SuccessPanel
            onReset={() => {
              form.reset()
              setSubmitted(null)
            }}
            values={submitted}
          />
        ) : (
          <FormExampleForm form={form} />
        )}
      </Page.Body>
    </Page>
  )
}
