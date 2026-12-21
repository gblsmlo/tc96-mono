import type { CollectionCheck } from '../types/checks'
import type { CollectionActionInput, CollectionColumnInput, CollectionDefinition } from '../types/definition'
import { collectionHasRowActions } from './row-actions'

function fail(member: string, reason: string): never {
  throw new Error(`defineCollection: ${member}: ${reason}`)
}

function assertUnique(member: string, ids: readonly string[]): void {
  const seen = new Set<string>()
  for (const id of ids) {
    if (seen.has(id)) fail(member, `duplicate id "${id}"`)
    seen.add(id)
  }
}

function offersSelection(action: CollectionActionInput): boolean {
  return typeof action.on === 'string' ? action.on === 'selection' : action.on.includes('selection')
}

function assertAction(id: string, action: CollectionActionInput): void {
  if (action.max === undefined) return
  const member = `actions.${id}.max`
  if (!offersSelection(action)) {
    fail(member, 'only an action offered on the selection takes a max')
  }
  if (!Number.isInteger(action.max) || action.max < 1) {
    fail(member, 'must be a positive integer')
  }
}

function assertColumnSort(column: CollectionColumnInput, sorts: readonly string[]): void {
  if (column.sort === undefined) return
  const member = `columns.${column.id}.sort`
  if (!sorts.includes(column.sort)) {
    fail(member, `"${column.sort}" is not a declared sort id`)
  }
  if (column.headerHidden) {
    fail(member, 'a column with a hidden header cannot sort')
  }
}

function assertFieldIds(
  member: string,
  fields: readonly { readonly id: string }[] | undefined,
  columnIds: readonly string[],
): void {
  if (fields === undefined) return
  const ids = fields.map((field) => field.id)
  assertUnique(member, ids)
  for (const id of ids) {
    if (!columnIds.includes(id)) fail(member, `"${id}" is not a column id`)
  }
}

function assertListFields(input: CollectionDefinition, columnIds: readonly string[]): void {
  const list = input.layouts.list
  if (list !== undefined && list !== true) {
    assertFieldIds('layouts.list.fields', list.fields, columnIds)
  }
  assertFieldIds('layouts.kanban.fields', input.layouts.kanban?.fields, columnIds)
  assertFieldIds('record.subRecords.create.fields', input.record.subRecords?.create?.fields, columnIds)
}

function assertPageSizes(input: CollectionDefinition): void {
  const sizes = input.pageSizes
  const defaultSize = input.defaults?.pageSize
  if (defaultSize !== undefined && !sizes?.includes(defaultSize)) {
    fail('defaults.pageSize', `${defaultSize} is not one of the page sizes`)
  }
  if (sizes === undefined) return
  if (input.pagination !== true) fail('pageSizes', 'page sizes need pagination')
  if (sizes.length === 0) fail('pageSizes', 'at least one page size is required')
  const seen = new Set<number>()
  for (const size of sizes) {
    if (!Number.isInteger(size) || size < 1) {
      fail('pageSizes', `${size} is not a positive integer`)
    }
    if (seen.has(size)) fail('pageSizes', `duplicate page size ${size}`)
    seen.add(size)
  }
}

export function defineCollection<const D extends CollectionDefinition>(definition: D & NoInfer<CollectionCheck<D>>): D {
  const input: CollectionDefinition = definition

  const columnIds = input.columns.map((column) => column.id)
  assertUnique('columns', columnIds)
  if (input.selection && columnIds.includes('select')) {
    fail('columns', 'the id "select" is reserved for the selection column when selection is true')
  }
  if (collectionHasRowActions(input) && columnIds.includes('actions')) {
    fail('columns', 'the id "actions" is reserved for the row menu column when an action is offered on the row')
  }
  if (input.reorder && columnIds.includes('drag')) {
    fail('columns', 'the id "drag" is reserved for the reorder column when reorder is true')
  }
  assertUnique('sorts', input.sorts ?? [])
  for (const column of input.columns) {
    assertColumnSort(column, input.sorts ?? [])
  }
  assertUnique('views.items', input.views?.items ?? [])
  for (const [id, action] of Object.entries(input.actions ?? {})) {
    assertAction(id, action)
  }
  assertPageSizes(input)
  assertListFields(input, columnIds)
  if (!Object.values(input.layouts).some(Boolean)) {
    fail('layouts', 'at least one layout is required')
  }
  if (input.reorder && !input.layouts.datatable) {
    fail('reorder', 'reorder needs the datatable layout')
  }
  if (input.reorder && input.layouts.datagrid) {
    fail('reorder', 'reorder draws on the datatable only; remove the datagrid layout')
  }
  if (input.record.subRecords !== undefined) {
    if (!input.layouts.datatable && !input.layouts.datagrid && !input.layouts.list && !input.layouts.kanban) {
      fail('record.subRecords', 'sub-records need the datatable, datagrid, list or kanban layout')
    }
    if (input.reorder) {
      fail('reorder', 'reorder cannot combine with sub-records')
    }
  }

  return definition
}
