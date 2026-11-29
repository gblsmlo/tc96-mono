import { APICallError, type EmbeddingModel } from 'ai'
import { z } from 'zod'
import type { AiEmbeddingsConfig } from './types'

export const OPENROUTER_EMBEDDINGS_URL = 'https://openrouter.ai/api/v1/embeddings'

type EmbeddingModelV4 = Extract<EmbeddingModel, { specificationVersion: 'v4' }>

const response = z.object({
  data: z.array(z.object({ index: z.number(), embedding: z.array(z.number()) })),
  usage: z.object({ prompt_tokens: z.number().optional(), total_tokens: z.number().optional() }).optional(),
})

const isRetryable = (status: number) => status === 408 || status === 409 || status === 429 || status >= 500

/** The request carries the publication text, so no error built here quotes the body or the answer. */
export const createOpenRouterEmbeddingModel = ({
  apiKey,
  model,
  providerOnly,
  fetch = globalThis.fetch,
}: AiEmbeddingsConfig): EmbeddingModelV4 => ({
  specificationVersion: 'v4',
  provider: 'openrouter',
  modelId: model,
  maxEmbeddingsPerCall: undefined,
  supportsParallelCalls: false,
  async doEmbed({ values, abortSignal }) {
    const answer = await fetch(OPENROUTER_EMBEDDINGS_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      // zdr is always on: only endpoints that keep no prompt, since the values are court publications.
      body: JSON.stringify({
        model,
        input: values,
        encoding_format: 'float',
        provider: { zdr: true, ...(providerOnly ? { only: providerOnly } : {}) },
      }),
      ...(abortSignal ? { signal: abortSignal } : {}),
    })
    if (!answer.ok)
      throw new APICallError({
        message: `OpenRouter answered ${answer.status}`,
        url: OPENROUTER_EMBEDDINGS_URL,
        requestBodyValues: {},
        statusCode: answer.status,
        isRetryable: isRetryable(answer.status),
      })
    const parsed = response.safeParse(await answer.json())
    if (!parsed.success || parsed.data.data.length !== values.length)
      throw new APICallError({
        message: 'OpenRouter answered an unexpected body',
        url: OPENROUTER_EMBEDDINGS_URL,
        requestBodyValues: {},
        statusCode: answer.status,
        isRetryable: false,
      })
    const { data, usage } = parsed.data
    return {
      embeddings: [...data].sort((a, b) => a.index - b.index).map(({ embedding }) => embedding),
      usage: { tokens: usage?.prompt_tokens ?? usage?.total_tokens ?? 0 },
      warnings: [],
    }
  },
})
