import { ResendConfigurationError, resendErrorFromAnswer, resendNetworkError } from './errors'

const DEFAULT_BASE_URL = 'https://api.resend.com'
const SEND_TIMEOUT_MS = 10_000

export type ResendConfig = { apiKey?: string | undefined; baseUrl?: string | undefined; fetch?: typeof fetch }

export type ResendMessage = { from: string; to: string; subject: string; html: string; text: string }

export type ResendClient = { send: (message: ResendMessage) => Promise<{ id: string }> }

const readJson = async (response: Response): Promise<unknown> => {
  try {
    return await response.json()
  } catch {
    return undefined
  }
}

/** One `POST /emails` per message, never retried: a repeated send would deliver the message twice. */
export const createResendClient = (config: ResendConfig): ResendClient => {
  const { apiKey } = config
  if (!apiKey) throw new ResendConfigurationError(['apiKey'])
  const endpoint = `${(config.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '')}/emails`
  const send = config.fetch ?? fetch

  return {
    send: async ({ from, to, subject, html, text }) => {
      let response: Response
      try {
        response = await send(endpoint, {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from, to: [to], subject, html, text }),
          signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
        })
      } catch (error) {
        throw resendNetworkError(error)
      }
      const body = await readJson(response)
      if (!response.ok) throw resendErrorFromAnswer(response.status, body)
      const id = typeof body === 'object' && body !== null ? (body as { id?: unknown }).id : undefined
      return { id: typeof id === 'string' ? id : '' }
    },
  }
}

export const createOptionalResendClient = (config: ResendConfig): ResendClient | null =>
  config.apiKey ? createResendClient(config) : null
