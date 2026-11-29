export type Upstreams = { web: string; admin: string; api: string }

/** The production host layout on `domain`: the web on the bare domain, the admin on `app.`, the api on `api.`. */
export function edgeRoutes(domain: string, upstreams: Upstreams): Map<string, string> {
  return new Map([
    [domain, upstreams.web],
    [`app.${domain}`, upstreams.admin],
    [`api.${domain}`, upstreams.api],
  ])
}

/** The upstream origin for a `Host` header, whatever its port or case; `undefined` for a host the edge does not serve. */
export function upstreamFor(host: string | null, routes: Map<string, string>): string | undefined {
  if (!host) return undefined
  return routes.get(host.replace(/:\d+$/, '').toLowerCase())
}
