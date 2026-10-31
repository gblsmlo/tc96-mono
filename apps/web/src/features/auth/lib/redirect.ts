/**
 * Where the visitor goes after sign-in or sign-up. `?redirect=` is followed only when it resolves
 * to the admin's origin (port included); anything else (another origin, protocol-relative,
 * `javascript:`, empty, unparsable) falls back to the admin's home (ADR-0004, AC-02, AC-03).
 */
export function adminRedirectTarget(redirect: string | null, adminUrl: string): string {
  if (!redirect) return adminUrl

  try {
    const admin = new URL(adminUrl)
    const target = new URL(redirect, admin)
    return target.origin === admin.origin ? target.href : adminUrl
  } catch {
    return adminUrl
  }
}
