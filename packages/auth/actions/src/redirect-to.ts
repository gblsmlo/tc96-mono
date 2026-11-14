/** Leaves for `url` with `window.location.assign`: the only function of this package that touches `window`. */
export function redirectTo(url: string): void {
  window.location.assign(url)
}
