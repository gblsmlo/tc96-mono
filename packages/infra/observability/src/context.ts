import { redactPath } from './redact'

/**
 * Infra knows no domain: anything specific to a product (a workspace, a tenant) goes in
 * `attributes`, not as a field here.
 */
export type ObservabilityContext = {
  requestId: string
  actorId?: string
  route?: string
  attributes?: Record<string, string>
}

export const createRequestId = () => crypto.randomUUID()

export const createObservabilityContext = (context: Partial<ObservabilityContext> = {}): ObservabilityContext => ({
  requestId: context.requestId || createRequestId(),
  ...(context.actorId ? { actorId: context.actorId } : {}),
  ...(context.route ? { route: context.route } : {}),
  ...(context.attributes ? { attributes: context.attributes } : {}),
})

export const createHttpContext = (request: Request): ObservabilityContext => {
  const url = new URL(request.url)

  return createObservabilityContext({
    requestId: request.headers.get('x-request-id')?.trim(),
    route: `${request.method} ${redactPath(url.pathname)}`,
  })
}
