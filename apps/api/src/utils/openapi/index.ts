import { openapi } from '@elysia/openapi'
import { z } from 'zod'

export const sessionSecurity = [{ sessionCookie: [] }]

// The plugin's mapper is told no direction: the input view fits the requests, and no response schema has a transform.
const zodToJsonSchema = (schema: z.ZodType) =>
  z.toJSONSchema(schema, {
    io: 'input',
    unrepresentable: ({ zodSchema }) => {
      if (zodSchema._zod.def.type === 'date') return { type: 'string', format: 'date-time' }
      if (zodSchema._zod.def.type === 'undefined') return { description: 'No Content' }
      return 'throw'
    },
  })

// Better Auth's /api/auth/* stays out: its schema comes only from its openAPI() plugin, which createAuth does not register.
export const apiDocs = () =>
  openapi({
    path: '/openapi',
    specPath: '/openapi/json',
    mapJsonSchema: { zod: zodToJsonSchema },
    documentation: {
      info: { title: 'API', version: '0.0.0', description: 'The domain packages behind HTTP.' },
      tags: [
        { name: 'health', description: 'Liveness' },
        { name: 'auth', description: 'The session of the caller' },
        { name: 'users', description: 'The members of the active organization' },
      ],
      components: {
        securitySchemes: {
          sessionCookie: {
            type: 'apiKey',
            in: 'cookie',
            name: 'better-auth.session_token',
            description: 'The Better Auth session cookie; on https its name carries the __Secure- prefix.',
          },
        },
      },
    },
  })
