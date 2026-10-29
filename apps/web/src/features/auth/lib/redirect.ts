export function redirectToAdmin(): void {
  window.location.assign(import.meta.env.PUBLIC_ADMIN_URL)
}
