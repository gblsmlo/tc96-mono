import { type FormExampleValues, formExampleEmailSchema, formExampleNameSchema } from './form-example-schema'

/** The fields the progress line counts: the ones with a rule that an empty value breaks. */
export const REQUIRED_FIELD_COUNT = 2

/** How many required fields already pass their rule in the schema. */
export function countCompletedRequiredFields(values: Pick<FormExampleValues, 'name' | 'email'>): number {
  return [formExampleNameSchema.safeParse(values.name), formExampleEmailSchema.safeParse(values.email)].filter(
    (result) => result.success,
  ).length
}
