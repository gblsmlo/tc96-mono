/** Server-only variables of the api and the admin server, each set to a value no real config holds. */
export const SERVER_CANARIES: Record<string, string> = {
  API_URL: 'https://tc96-leak-canary-api-url.invalid',
  WEB_URL: 'https://tc96-leak-canary-web-url.invalid',
  ADMIN_URL: 'https://tc96-leak-canary-admin-url.invalid',
  BETTER_AUTH_URL: 'https://tc96-leak-canary-better-auth-url.invalid',
  OTEL_EXPORTER_OTLP_ENDPOINT: 'https://tc96-leak-canary-otel.invalid',
  DATABASE_URL: 'postgres://canary:tc96-leak-canary-database-url@localhost/canary',
  BETTER_AUTH_SECRET: 'tc96-leak-canary-better-auth-secret-0123456789',
  RETURN_TO_COOKIE_NAME: 'tc96-leak-canary-return-to-cookie',
  CLOUDFLARE_R2_ACCESS_KEY_ID: 'tc96-leak-canary-r2-access-key-id',
  CLOUDFLARE_R2_SECRET_ACCESS_KEY: 'tc96-leak-canary-r2-secret-access-key',
  ANTHROPIC_API_KEY: 'tc96-leak-canary-anthropic-api-key',
  OPENROUTER_API_KEY: 'tc96-leak-canary-openrouter-api-key',
  RESEND_API_KEY: 'tc96-leak-canary-resend-api-key',
}

export type Leak = { file: string; variable: string }

export const findLeaks = (files: Iterable<{ path: string; content: string }>, canaries = SERVER_CANARIES): Leak[] => {
  const leaks: Leak[] = []
  for (const { path, content } of files)
    for (const [variable, value] of Object.entries(canaries))
      if (content.includes(value)) leaks.push({ file: path, variable })
  return leaks
}
