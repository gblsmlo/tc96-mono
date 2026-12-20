const MAX_BASE_LENGTH = 40

/**
 * The slug of a new organization: its name without accents, in lowercase, with every run of other characters as one
 * hyphen, cut to 40 characters, then `suffix`. Better Auth refuses a slug already taken, and two organizations may
 * share a name, so the caller passes a random suffix. A name with no letter or digit gives the suffix alone.
 */
export function organizationSlug(name: string, suffix: string): string {
  const base = name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_BASE_LENGTH)
    .replace(/^-+|-+$/g, '')
  return base === '' ? suffix : `${base}-${suffix}`
}
