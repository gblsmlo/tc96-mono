type FieldMetaWithErrors = { errors: readonly unknown[] } | undefined

/** The first of `names` (given in DOM order) whose field currently has an error. */
export function firstInvalidFieldName(
  names: Iterable<string>,
  fieldMeta: Partial<Record<string, FieldMetaWithErrors>>,
): string | undefined {
  for (const name of names) {
    if ((fieldMeta[name]?.errors.length ?? 0) > 0) return name
  }
  return undefined
}

/** Focuses the first named control of the form, in DOM order, whose field has an error. */
export function focusFirstInvalidField(
  formElement: HTMLFormElement | null,
  fieldMeta: Partial<Record<string, FieldMetaWithErrors>>,
): void {
  if (!formElement) return
  const controls = Array.from(formElement.querySelectorAll<HTMLInputElement>('input[name]'))
  const name = firstInvalidFieldName(
    controls.map((control) => control.name),
    fieldMeta,
  )
  controls.find((control) => control.name === name)?.focus()
}
