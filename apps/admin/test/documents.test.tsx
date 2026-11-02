import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { DocumentResponse, ReservedDocumentResponse } from '@tc96/documents/contract'
import { ApiProblemError, coreMessages, type Problem } from '../src/features/core'
import {
  documentKeys,
  type DocumentsApi,
  DocumentsApiProvider,
  DocumentsRecordGroup,
  type DocumentTarget,
  RemoveDocumentAction,
  uploadDocumentFile,
} from '../src/features/documents'
import { testQueryClient } from './tasks-fixtures'

afterEach(cleanup)

const TARGET: DocumentTarget = { type: 'task', id: 1 }
const at = new Date('2026-10-30T12:00:00')

const problem = (status: number, code?: string): Problem => ({
  type: code ? `urn:tc96:problem:${code}` : 'about:blank',
  title: 'English title',
  status,
})

const makeDocument = (fields: Partial<DocumentResponse> = {}): DocumentResponse => ({
  id: 1,
  kind: 'file',
  status: 'available',
  name: 'contrato.pdf',
  url: null,
  sizeBytes: 4,
  contentType: 'application/pdf',
  target: TARGET,
  createdBy: { id: 1, name: 'Ana' },
  confirmedAt: at,
  createdAt: at,
  ...fields,
})

type Refusal = {
  on: 'list' | 'reserve' | 'put' | 'confirm' | 'attachLink' | 'download' | 'remove'
  problem: Problem
}

/** An in-memory api that keeps state as the api does: a reserve adds a `pending` row, a confirm makes it available. */
function fakeDocumentsApi(state: { documents?: DocumentResponse[]; refuse?: Refusal } = {}) {
  let documents = state.documents ?? []
  const calls: unknown[][] = []
  const refuse = (on: Refusal['on']) => {
    if (state.refuse?.on === on) throw new ApiProblemError(state.refuse.problem)
  }
  let next = Math.max(0, ...documents.map((document) => document.id)) + 1

  const api: DocumentsApi = {
    list: async (target) => {
      calls.push(['list', target])
      refuse('list')
      return documents.filter((document) => document.target.id === target.id && document.target.type === target.type)
    },
    attachLink: async (input) => {
      calls.push(['attachLink', input])
      refuse('attachLink')
      const created = makeDocument({ id: next++, kind: 'link', name: input.name, url: input.url, target: input.target })
      documents = [...documents, created]
      return created
    },
    reserve: async (input) => {
      calls.push(['reserve', input])
      refuse('reserve')
      const reserved: ReservedDocumentResponse = {
        ...makeDocument({ id: next++, status: 'pending', name: input.name, confirmedAt: null, target: input.target }),
        uploadUrl: 'https://r2.test/put',
      }
      documents = [...documents, reserved]
      return reserved
    },
    put: async (url, _file, contentType) => {
      calls.push(['put', url, contentType])
      return new Response(null, { status: state.refuse?.on === 'put' ? 403 : 200 })
    },
    confirm: async (id) => {
      calls.push(['confirm', id])
      refuse('confirm')
      const found = documents.find((document) => document.id === id)
      if (!found) throw new ApiProblemError(problem(404))
      const confirmed = { ...found, status: 'available' as const, confirmedAt: new Date() }
      documents = documents.map((document) => (document.id === id ? confirmed : document))
      return confirmed
    },
    download: async (id) => {
      calls.push(['download', id])
      refuse('download')
      return { url: `https://r2.test/get/${id}` }
    },
    remove: async (id) => {
      calls.push(['remove', id])
      refuse('remove')
      documents = documents.filter((document) => document.id !== id)
    },
  }
  return { api, calls, names: () => documents.filter((d) => d.status === 'available').map((d) => d.name) }
}

function renderGroup(api: DocumentsApi, target: DocumentTarget = TARGET) {
  const client = testQueryClient()
  const view = render(
    <QueryClientProvider client={client}>
      <DocumentsApiProvider api={api}>
        <DocumentsRecordGroup target={target} />
      </DocumentsApiProvider>
    </QueryClientProvider>,
  )
  return { ...view, client }
}

const pdf = () => new File(['%PDF'], 'proposta.pdf', { type: 'application/pdf' })
const pickFile = async (file = pdf()) =>
  fireEvent.change(await screen.findByLabelText('Enviar arquivo'), { target: { files: [file] } })
const attach = async (name: string, url: string) => {
  fireEvent.change(await screen.findByLabelText('Nome do link'), { target: { value: name } })
  fireEvent.change(screen.getByLabelText('Endereço do link'), { target: { value: url } })
  fireEvent.click(screen.getByRole('button', { name: 'Anexar link' }))
}
const list = () => screen.findByRole('list')

describe('uploadDocumentFile (C151, C152, AC-32, AC-33)', () => {
  const file = new File(['%PDF'], 'contract.pdf', { type: 'application/pdf' })
  const reserved = { ...makeDocument({ id: 7, status: 'pending' }), uploadUrl: 'https://r2.test/put' }

  const deps = (putStatus = 200) => {
    const calls: unknown[][] = []
    return {
      calls,
      deps: {
        reserve: async (input: unknown) => (calls.push(['reserve', input]), reserved),
        put: async (url: string, sent: File, contentType: string) => (
          calls.push(['put', url, sent, contentType]),
          new Response(null, { status: putStatus })
        ),
        confirm: async (id: number) => (calls.push(['confirm', id]), makeDocument({ id })),
      },
    }
  }

  test('C151: reserves with the file metadata, PUTs the file to uploadUrl with the same content type, then confirms', async () => {
    const { calls, deps: upload } = deps()
    const document = await uploadDocumentFile(file, TARGET, upload)
    expect(document.status).toBe('available')
    expect(calls).toEqual([
      ['reserve', { kind: 'file', target: TARGET, name: 'contract.pdf', sizeBytes: 4, contentType: 'application/pdf' }],
      ['put', 'https://r2.test/put', file, 'application/pdf'],
      ['confirm', 7],
    ])
  })

  test('falls back to a generic content type, the same one on the reserve and on the PUT', async () => {
    const { calls, deps: upload } = deps()
    await uploadDocumentFile(new File(['x'], 'notes'), TARGET, upload)
    expect(calls[0]).toEqual([
      'reserve',
      { kind: 'file', target: TARGET, name: 'notes', sizeBytes: 1, contentType: 'application/octet-stream' },
    ])
    expect(calls[1]?.[3]).toBe('application/octet-stream')
  })

  test('C152: a PUT the bucket refuses never reaches the confirm', async () => {
    const { calls, deps: upload } = deps(403)
    await expect(uploadDocumentFile(file, TARGET, upload)).rejects.toMatchObject({ problem: { status: 502 } })
    expect(calls.map((call) => call[0])).toEqual(['reserve', 'put'])
  })

  test('C152: a PUT that cannot be sent never reaches the confirm', async () => {
    const { calls, deps: upload } = deps()
    const failing = {
      ...upload,
      put: async () => {
        throw new TypeError('network')
      },
    }
    await expect(uploadDocumentFile(file, TARGET, failing)).rejects.toMatchObject({ problem: { status: 502 } })
    expect(calls.map((call) => call[0])).toEqual(['reserve'])
  })
})

describe('the documents group (C151, AC-32)', () => {
  test('lists the available documents with a download action and opens the signed URL', async () => {
    const open = spyOn(window, 'open').mockImplementation(() => null)
    const fake = fakeDocumentsApi({ documents: [makeDocument()] })
    renderGroup(fake.api)

    expect(within(await list()).getByText('contrato.pdf')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Baixar contrato.pdf' }))

    await waitFor(() => expect(open).toHaveBeenCalledWith('https://r2.test/get/1', '_blank', 'noopener'))
    open.mockRestore()
  })

  test('an uploaded file is listed as available only after the confirm, with a download action', async () => {
    const fake = fakeDocumentsApi()
    renderGroup(fake.api)
    expect(await screen.findByText('Nenhum documento ainda.')).toBeTruthy()

    await pickFile()

    expect(await screen.findByRole('button', { name: 'Baixar proposta.pdf' })).toBeTruthy()
    expect(fake.calls.map((call) => call[0])).toEqual(['list', 'reserve', 'put', 'confirm', 'list'])
    expect(screen.queryByText('Envio pendente')).toBeNull()
  })

  test('shows a pending document without a download action', async () => {
    const fake = fakeDocumentsApi({ documents: [makeDocument({ status: 'pending', confirmedAt: null })] })
    renderGroup(fake.api)
    expect(await screen.findByText('Envio pendente')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Baixar/ })).toBeNull()
  })

  test('says so when the list cannot be read, and retries', async () => {
    const state = { refuse: { on: 'list', problem: problem(500) } satisfies Refusal } as { refuse?: Refusal }
    const fake = fakeDocumentsApi(state)
    renderGroup(fake.api)
    expect(await screen.findByText('Não foi possível carregar os documentos.')).toBeTruthy()

    state.refuse = undefined
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Nenhum documento ainda.')).toBeTruthy()
  })

  test('a download that fails says so in pt-BR', async () => {
    const fake = fakeDocumentsApi({
      documents: [makeDocument()],
      refuse: { on: 'download', problem: problem(404) },
    })
    renderGroup(fake.api)
    fireEvent.click(await screen.findByRole('button', { name: 'Baixar contrato.pdf' }))
    expect(await screen.findByText('Não foi possível abrir o documento. Tente de novo.')).toBeTruthy()
  })

  test('fills the per-row action slot', async () => {
    const fake = fakeDocumentsApi({ documents: [makeDocument()] })
    const client = testQueryClient()
    render(
      <QueryClientProvider client={client}>
        <DocumentsApiProvider api={fake.api}>
          <DocumentsRecordGroup
            rowAction={(document) => <button type="button">Remover {document.name}</button>}
            target={TARGET}
          />
        </DocumentsApiProvider>
      </QueryClientProvider>,
    )
    expect(await screen.findByRole('button', { name: 'Remover contrato.pdf' })).toBeTruthy()
  })
})

describe('a file refused, in pt-BR (C153, C155, C210; AC-33, AC-34, AC-36)', () => {
  test('C153: a 503 on reserve shows the unavailable message and lists nothing new', async () => {
    const fake = fakeDocumentsApi({ refuse: { on: 'reserve', problem: problem(503, 'storage-unavailable') } })
    renderGroup(fake.api)

    await pickFile()

    expect(await screen.findByText(/Arquivos indisponíveis/)).toBeTruthy()
    expect(fake.names()).toEqual([])
    expect(screen.queryByRole('button', { name: /Baixar/ })).toBeNull()
    expect(fake.calls.some((call) => call[0] === 'put' || call[0] === 'confirm')).toBe(false)
  })

  test('C155: a 409 quota-exceeded on reserve shows the quota message and nothing new is available', async () => {
    const fake = fakeDocumentsApi({ refuse: { on: 'reserve', problem: problem(409, 'quota-exceeded') } })
    renderGroup(fake.api)

    await pickFile()

    expect(await screen.findByText(/espaço de armazenamento do workspace acabou/)).toBeTruthy()
    expect(fake.names()).toEqual([])
    expect(screen.queryByRole('button', { name: /Baixar/ })).toBeNull()
  })

  test('C155: a 409 quota-exceeded on confirm shows the quota message and nothing new is available', async () => {
    const fake = fakeDocumentsApi({ refuse: { on: 'confirm', problem: problem(409, 'quota-exceeded') } })
    renderGroup(fake.api)

    await pickFile()

    expect(await screen.findByText(/espaço de armazenamento do workspace acabou/)).toBeTruthy()
    expect(fake.names()).toEqual([])
    expect(screen.queryByRole('button', { name: /Baixar/ })).toBeNull()
  })

  test('C210: a 409 upload-missing on confirm shows "envio não concluído" and the document is not available', async () => {
    const fake = fakeDocumentsApi({ refuse: { on: 'confirm', problem: problem(409, 'upload-missing') } })
    renderGroup(fake.api)

    await pickFile()

    expect(await screen.findByText(/Envio não concluído/)).toBeTruthy()
    expect(fake.names()).toEqual([])
    expect(screen.queryByRole('button', { name: /Baixar/ })).toBeNull()
    expect(await screen.findByText('Envio pendente')).toBeTruthy()
  })

  test('C152: a PUT failure shows an error, never confirms and lists nothing as available', async () => {
    const fake = fakeDocumentsApi({ refuse: { on: 'put', problem: problem(403) } })
    renderGroup(fake.api)

    await pickFile()

    expect(await screen.findByText('Não foi possível enviar o arquivo. Tente de novo.')).toBeTruthy()
    expect(fake.calls.some((call) => call[0] === 'confirm')).toBe(false)
    expect(fake.names()).toEqual([])
    expect(screen.queryByRole('button', { name: /Baixar/ })).toBeNull()
  })

  test('never shows the api English title', async () => {
    const fake = fakeDocumentsApi({ refuse: { on: 'reserve', problem: problem(409, 'quota-exceeded') } })
    renderGroup(fake.api)
    await pickFile()
    await screen.findByRole('alert')
    expect(screen.queryByText('English title')).toBeNull()
  })
})

describe('a link (C154, AC-35)', () => {
  test('attaching https://exemplo.com/doc lists a link that opens in a new tab with rel="noopener"', async () => {
    const fake = fakeDocumentsApi()
    renderGroup(fake.api)

    await attach('Proposta', 'https://exemplo.com/doc')

    const link = (await screen.findByRole('link', { name: 'Proposta' })) as HTMLAnchorElement
    expect(link.getAttribute('href')).toBe('https://exemplo.com/doc')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')?.split(' ')).toContain('noopener')
    expect(fake.calls.find((call) => call[0] === 'attachLink')?.[1]).toEqual({
      kind: 'link',
      target: TARGET,
      name: 'Proposta',
      url: 'https://exemplo.com/doc',
    })
  })

  test('a link attaches while files are off', async () => {
    const fake = fakeDocumentsApi({ refuse: { on: 'reserve', problem: problem(503, 'storage-unavailable') } })
    renderGroup(fake.api)

    await pickFile()
    expect(await screen.findByText(/Arquivos indisponíveis/)).toBeTruthy()
    await attach('Drive', 'https://drive.exemplo.com/a')

    expect(await screen.findByRole('link', { name: 'Drive' })).toBeTruthy()
  })

  test('refuses a name left empty and an address that is not http or https, before any request', async () => {
    const fake = fakeDocumentsApi()
    renderGroup(fake.api)

    await attach('', 'javascript:alert(1)')

    expect(await screen.findByText('Informe um nome para o link.')).toBeTruthy()
    expect(screen.getByText('Informe um endereço http ou https válido.')).toBeTruthy()
    expect(fake.calls.some((call) => call[0] === 'attachLink')).toBe(false)
  })

  test('a refused attach shows pt-BR text and keeps what was typed', async () => {
    const fake = fakeDocumentsApi({ refuse: { on: 'attachLink', problem: problem(404) } })
    renderGroup(fake.api)

    await attach('Proposta', 'https://exemplo.com/doc')

    expect(await screen.findByText('O registro não existe mais ou você não tem acesso a ele.')).toBeTruthy()
    expect((screen.getByLabelText('Nome do link') as HTMLInputElement).value).toBe('Proposta')
  })
})

describe('removing a document (C214, AC-63, AC-34)', () => {
  const ME = 1
  const OTHER = 2

  function renderRemovable(api: DocumentsApi, viewerId: number) {
    const client = testQueryClient()
    const view = render(
      <QueryClientProvider client={client}>
        <DocumentsApiProvider api={api}>
          <DocumentsRecordGroup
            rowAction={(document) => <RemoveDocumentAction document={document} viewerId={viewerId} />}
            target={TARGET}
          />
        </DocumentsApiProvider>
      </QueryClientProvider>,
    )
    return { ...view, client }
  }
  const remove = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Remover contrato.pdf' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar remoção' }))
  }

  test('the uploader confirms, then the document leaves the group', async () => {
    const fake = fakeDocumentsApi({ documents: [makeDocument()] })
    renderRemovable(fake.api, ME)

    fireEvent.click(await screen.findByRole('button', { name: 'Remover contrato.pdf' }))
    expect(await screen.findByText('Remover este documento?')).toBeTruthy()
    expect(fake.calls.some((call) => call[0] === 'remove')).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar remoção' }))

    expect(await screen.findByText('Nenhum documento ainda.')).toBeTruthy()
    expect(fake.calls.filter((call) => call[0] === 'remove')).toEqual([['remove', 1]])
  })

  test('declining the confirmation sends nothing', async () => {
    const fake = fakeDocumentsApi({ documents: [makeDocument()] })
    renderRemovable(fake.api, ME)

    fireEvent.click(await screen.findByRole('button', { name: 'Remover contrato.pdf' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Manter documento' }))

    expect(fake.calls.some((call) => call[0] === 'remove')).toBe(false)
    expect(screen.getByText('contrato.pdf')).toBeTruthy()
  })

  test('another member has no "Remover"', async () => {
    const fake = fakeDocumentsApi({ documents: [makeDocument()] })
    renderRemovable(fake.api, OTHER)

    expect(await screen.findByText('contrato.pdf')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Remover/ })).toBeNull()
  })

  test('a 503 says files are unavailable and the row stays', async () => {
    const fake = fakeDocumentsApi({
      documents: [makeDocument()],
      refuse: { on: 'remove', problem: problem(503, 'storage-unavailable') },
    })
    renderRemovable(fake.api, ME)

    await remove()

    expect(await screen.findByText(/Arquivos indisponíveis/)).toBeTruthy()
    expect(screen.getByText('contrato.pdf')).toBeTruthy()
  })

  test('a 502 shows the retry message, keeps the row, and a second try that answers 204 removes it', async () => {
    const state = {
      documents: [makeDocument()],
      refuse: { on: 'remove', problem: problem(502, 'storage-failed') } as Refusal | undefined,
    }
    const fake = fakeDocumentsApi(state)
    renderRemovable(fake.api, ME)

    await remove()
    expect(await screen.findByText('Não foi possível remover, tente de novo.')).toBeTruthy()
    expect(screen.getByText('contrato.pdf')).toBeTruthy()

    state.refuse = undefined
    await remove()

    expect(await screen.findByText('Nenhum documento ainda.')).toBeTruthy()
    expect(fake.calls.filter((call) => call[0] === 'remove')).toEqual([
      ['remove', 1],
      ['remove', 1],
    ])
  })

  test('a 500 shows the same retry message and keeps the row', async () => {
    const fake = fakeDocumentsApi({ documents: [makeDocument()], refuse: { on: 'remove', problem: problem(500) } })
    renderRemovable(fake.api, ME)

    await remove()

    expect(await screen.findByText('Não foi possível remover, tente de novo.')).toBeTruthy()
    expect(screen.getByText('contrato.pdf')).toBeTruthy()
  })

  test('a 403 shows the permission surface', async () => {
    const fake = fakeDocumentsApi({ documents: [makeDocument()], refuse: { on: 'remove', problem: problem(403) } })
    renderRemovable(fake.api, ME)

    await remove()

    expect(await screen.findByText('Sem permissão')).toBeTruthy()
  })

  test('C226: a 404 shows "O documento não existe mais.", and it is still there after the list refetch drops the row', async () => {
    const fake = fakeDocumentsApi({ documents: [makeDocument()] })
    // Someone else removed it first: the api answers 404 and the list no longer holds it.
    const api: DocumentsApi = {
      ...fake.api,
      remove: async (id) => {
        await fake.api.remove(id)
        throw new ApiProblemError(problem(404))
      },
    }
    renderRemovable(api, ME)

    await remove()

    expect(await screen.findByText('Nenhum documento ainda.')).toBeTruthy()
    expect(screen.queryByText('contrato.pdf')).toBeNull()
    expect(screen.getByText('O documento não existe mais.')).toBeTruthy()
    expect(fake.calls.filter((call) => call[0] === 'list').length).toBeGreaterThan(1)
    expect(screen.queryByText('English title')).toBeNull()
  })

  test('the next removal clears the 404 line', async () => {
    const fake = fakeDocumentsApi({ documents: [makeDocument(), makeDocument({ id: 2, name: 'outro.pdf' })] })
    const api: DocumentsApi = {
      ...fake.api,
      remove: async (id) => {
        await fake.api.remove(id)
        if (id === 1) throw new ApiProblemError(problem(404))
      },
    }
    renderRemovable(api, ME)

    await remove()
    expect(await screen.findByText('O documento não existe mais.')).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', { name: 'Remover outro.pdf' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar remoção' }))

    expect(await screen.findByText('Nenhum documento ainda.')).toBeTruthy()
    expect(screen.queryByText('O documento não existe mais.')).toBeNull()
  })
})

describe('too many uploads in progress (AC-33, L6.1)', () => {
  test('a 409 upload-limit says to finish or wait, and is not the generic 409 line', async () => {
    const fake = fakeDocumentsApi({ refuse: { on: 'reserve', problem: problem(409, 'upload-limit') } })
    renderGroup(fake.api)

    await pickFile()

    expect(await screen.findByText(/Há envios demais em andamento/)).toBeTruthy()
    expect(screen.queryByText(coreMessages.status[409] ?? '')).toBeNull()
    expect(screen.queryByText('English title')).toBeNull()
    expect(fake.calls.some((call) => call[0] === 'put')).toBe(false)
  })
})

describe('the keys (I39)', () => {
  test('a removal invalidates that target list and the activity, and no other target list (I53)', async () => {
    const fake = fakeDocumentsApi({ documents: [makeDocument()] })
    const client = testQueryClient()
    render(
      <QueryClientProvider client={client}>
        <DocumentsApiProvider api={fake.api}>
          <DocumentsRecordGroup
            rowAction={(document) => <RemoveDocumentAction document={document} viewerId={1} />}
            target={TARGET}
          />
        </DocumentsApiProvider>
      </QueryClientProvider>,
    )
    const other = documentKeys.list({ type: 'agenda_entry', id: 9 })
    client.setQueryData(other, [])
    client.setQueryData(['activity', 'task', 1], [])
    const stale = (key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated

    fireEvent.click(await screen.findByRole('button', { name: 'Remover contrato.pdf' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar remoção' }))
    await screen.findByText('Nenhum documento ainda.')

    expect(stale(['activity', 'task', 1])).toBe(true)
    expect(stale(other)).toBe(false)
    expect(fake.calls.filter((call) => call[0] === 'list').length).toBe(2)
  })

  test('document keys are rooted [documents] and include the target', () => {
    expect(documentKeys.list({ type: 'task', id: 1 })).toEqual(['documents', 'list', 'task', 1])
    expect(documentKeys.list({ type: 'agenda_entry', id: 1 })).not.toEqual(documentKeys.list({ type: 'task', id: 1 }))
  })

  test('a confirm invalidates that target list and the activity, and no other target list', async () => {
    const fake = fakeDocumentsApi()
    const view = renderGroup(fake.api)
    await screen.findByText('Nenhum documento ainda.')

    const other = documentKeys.list({ type: 'agenda_entry', id: 9 })
    view.client.setQueryData(other, [])
    view.client.setQueryData(['activity', 'task', 1], [])
    const stale = (key: readonly unknown[]) => view.client.getQueryState(key)?.isInvalidated

    await pickFile()
    await screen.findByRole('button', { name: 'Baixar proposta.pdf' })

    expect(stale(['activity', 'task', 1])).toBe(true)
    expect(stale(other)).toBe(false)
    expect(fake.calls.filter((call) => call[0] === 'list' && (call[1] as DocumentTarget).id === 1).length).toBe(2)
  })

  test('creating a link invalidates that target list and the activity', async () => {
    const fake = fakeDocumentsApi()
    const view = renderGroup(fake.api)
    await screen.findByText('Nenhum documento ainda.')
    view.client.setQueryData(['activity', 'task', 1], [])

    await attach('Proposta', 'https://exemplo.com/doc')
    await screen.findByRole('link', { name: 'Proposta' })

    expect(view.client.getQueryState(['activity', 'task', 1])?.isInvalidated).toBe(true)
  })
})
