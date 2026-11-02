import { useQuery } from '@tanstack/react-query'
import type { SavedViewResponse } from '@tc96/saved-views/contract'
import { type SavedViewConfiguration, savedViewFieldRules } from '@tc96/saved-views/contract/query'
import { Button } from '@tc96/ui/button'
import { Input } from '@tc96/ui/input'
import { type FormEvent, useId, useState } from 'react'
import { problemMessage, toProblem } from '../../core'
import { type SavedViewCollection, useSavedViewsApi } from '../api/saved-views-api'
import { savedViewsQueries } from '../api/saved-views-queries'
import { useSavedViewMutations } from '../api/use-saved-view-mutations'
import {
  deleteViewQuestion,
  savedViewMessages,
  VIEWS_CANCEL_LABEL,
  VIEWS_CONFIRM_DELETE_LABEL,
  VIEWS_CONFIRM_RENAME_LABEL,
  VIEWS_CONFIRM_SAVE_LABEL,
  VIEWS_DELETE_LABEL,
  VIEWS_LABEL,
  VIEWS_LOAD_ERROR_MESSAGE,
  VIEWS_NAME_LABEL,
  VIEWS_NAME_MESSAGE,
  VIEWS_PLACEHOLDER,
  VIEWS_RENAME_LABEL,
  VIEWS_RETRY_LABEL,
  VIEWS_SAVE_LABEL,
} from '../config/messages'

type Mode = 'idle' | 'saving' | 'renaming' | 'deleting'

type SavedViewsPickerProps = {
  collection: SavedViewCollection
  /** The configuration of the list on screen, which "Salvar visão" stores: the screen maps its search params to it. */
  current: SavedViewConfiguration
  /** A view was picked: the screen maps its configuration back to search params. */
  onApply: (configuration: SavedViewConfiguration) => void
}

const selectClass =
  'h-9 min-w-0 rounded-lg border border-input bg-background px-3 text-base text-foreground shadow-xs/5 outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/24 disabled:cursor-not-allowed disabled:opacity-64 sm:h-8 sm:text-sm dark:bg-input/32'

/**
 * The member's own named views of one collection (AC-43, AC-65): a picker that restores a view's filters, sort and
 * layout, and the actions that save the list on screen under a name, rename the picked view and delete it. The screen
 * owns the mapping between its search params and a configuration; this component only stores and returns it. The list
 * is a plain query with its own loading and failure lines, so the picker never blocks the screen it sits in.
 */
export function SavedViewsPicker({ collection, current, onApply }: SavedViewsPickerProps) {
  const api = useSavedViewsApi()
  const selectId = useId()
  const nameId = useId()
  const { data, isPending, isError, refetch } = useQuery(savedViewsQueries.list(collection, api))
  const { create, rename, remove } = useSavedViewMutations(collection)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [mode, setMode] = useState<Mode>('idle')
  const [name, setName] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  const views: SavedViewResponse[] = data ?? []
  const selected = views.find((view) => view.id === selectedId) ?? null

  const open = (next: Mode, initialName = '') => {
    setMessage(null)
    setName(initialName)
    setMode(next)
  }
  const close = () => {
    setMessage(null)
    setMode('idle')
  }
  const fail = (error: unknown) => setMessage(problemMessage(toProblem(error), savedViewMessages))

  const submitName = async (event: FormEvent) => {
    event.preventDefault()
    const parsed = savedViewFieldRules.name.safeParse(name)
    if (!parsed.success) return setMessage(VIEWS_NAME_MESSAGE)
    try {
      if (mode === 'renaming' && selected) {
        await rename.mutateAsync({ id: selected.id, name: parsed.data })
      } else {
        const created = await create.mutateAsync({ name: parsed.data, collection, configuration: current })
        setSelectedId(created.id)
      }
      close()
    } catch (error) {
      fail(error)
    }
  }

  const confirmDelete = async () => {
    if (!selected) return
    try {
      await remove.mutateAsync(selected.id)
      setSelectedId(null)
      close()
    } catch (error) {
      fail(error)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col items-start gap-2">
          <label className="font-medium text-base/4.5 text-foreground sm:text-sm/4" htmlFor={selectId}>
            {VIEWS_LABEL}
          </label>
          <select
            className={selectClass}
            disabled={isPending || isError}
            id={selectId}
            onChange={(event) => {
              const view = views.find((candidate) => String(candidate.id) === event.target.value) ?? null
              setSelectedId(view?.id ?? null)
              close()
              if (view) onApply(view.configuration)
            }}
            value={selected ? String(selected.id) : ''}
          >
            <option value="">{VIEWS_PLACEHOLDER}</option>
            {views.map((view) => (
              <option key={view.id} value={String(view.id)}>
                {view.name}
              </option>
            ))}
          </select>
        </div>

        {mode === 'idle' ? (
          <>
            <Button disabled={isPending || isError} onClick={() => open('saving')} size="sm" variant="outline">
              {VIEWS_SAVE_LABEL}
            </Button>
            {selected ? (
              <>
                <Button onClick={() => open('renaming', selected.name)} size="sm" variant="ghost">
                  {VIEWS_RENAME_LABEL}
                </Button>
                <Button onClick={() => open('deleting')} size="sm" variant="ghost">
                  {VIEWS_DELETE_LABEL}
                </Button>
              </>
            ) : null}
          </>
        ) : null}
      </div>

      {mode === 'saving' || mode === 'renaming' ? (
        <form className="flex flex-wrap items-center gap-2" noValidate onSubmit={submitName}>
          <Input
            aria-invalid={message === VIEWS_NAME_MESSAGE}
            aria-label={VIEWS_NAME_LABEL}
            className="max-w-64"
            id={nameId}
            onChange={(event) => setName(event.target.value)}
            type="text"
            value={name}
          />
          <Button loading={create.isPending || rename.isPending} size="sm" type="submit">
            {mode === 'renaming' ? VIEWS_CONFIRM_RENAME_LABEL : VIEWS_CONFIRM_SAVE_LABEL}
          </Button>
          <Button onClick={close} size="sm" type="button" variant="ghost">
            {VIEWS_CANCEL_LABEL}
          </Button>
        </form>
      ) : null}

      {mode === 'deleting' && selected ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm">{deleteViewQuestion(selected.name)}</p>
          <Button loading={remove.isPending} onClick={confirmDelete} size="sm" variant="destructive">
            {VIEWS_CONFIRM_DELETE_LABEL}
          </Button>
          <Button onClick={close} size="sm" variant="ghost">
            {VIEWS_CANCEL_LABEL}
          </Button>
        </div>
      ) : null}

      {isError ? (
        <div className="flex items-center gap-2">
          <p className="text-destructive-foreground text-sm" role="alert">
            {VIEWS_LOAD_ERROR_MESSAGE}
          </p>
          <Button onClick={() => refetch()} size="xs" variant="outline">
            {VIEWS_RETRY_LABEL}
          </Button>
        </div>
      ) : null}

      {message ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {message}
        </p>
      ) : null}
    </div>
  )
}
