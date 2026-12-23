/**
 * Leaves this page for the admin once it answers, and shows the notice while it does not. The app calls it when the
 * page loads, with the address fixed at build time.
 */
globalThis.openAdmin = async (admin) => {
  const notice = document.getElementById('notice')
  document.getElementById('retry').onclick = () => globalThis.openAdmin(admin)
  try {
    // Not the admin's first page: it redirects who has no session, and this request never carries the cookie.
    const probe = new URL('/favicon.ico', admin)
    await fetch(probe, { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(10_000) })
    location.replace(admin)
  } catch {
    notice.hidden = false
  }
}
