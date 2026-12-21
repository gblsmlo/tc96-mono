import { tasksDefinition } from '@tc96/ui/blocks/tasks'
import { extendCollection } from '@tc96/ui/patterns/collection/core'
import { tasksVocabulary } from '../vocabulary'

/**
 * The `Tasks` block of `@tc96/ui` cut to what a task of `@tc96/tasks` holds: a title, done or open, and when it last
 * changed. The api neither filters nor sorts the list, so the block offers no filter or sort; it has no priority,
 * project, assignee, due date or tag, so those columns, groupings and actions go too.
 */
// `extendCollection` changes `defaults.sort` at runtime but keeps the base's sort in its type, so its check would
// refuse to remove the sort it defaults to: the type is narrowed to what the call returns.
const unsorted = extendCollection(tasksDefinition, { change: { defaults: { sort: null } } }) as unknown as Omit<
  typeof tasksDefinition,
  'defaults'
> & { readonly defaults: Omit<(typeof tasksDefinition)['defaults'], 'sort'> & { readonly sort: null } }

export const tasksCollection = extendCollection(unsorted, {
  remove: {
    layouts: ['datatable'],
    columns: ['priority', 'due', 'assignees', 'kind', 'tags'],
    filters: ['status', 'priority', 'assignee', 'kind'],
    sorts: ['due', 'kind', 'priority', 'title', 'updated'],
    groupings: ['priority', 'kind'],
    actions: ['priority', 'kind', 'assignees', 'delete'],
    create: true,
    savePreference: true,
    savedViews: true,
  },
  change: {
    defaults: { visibleColumns: ['title', 'status', 'updated'] },
    labels: tasksVocabulary.collection.labels,
    texts: tasksVocabulary.collection.texts,
  },
})
