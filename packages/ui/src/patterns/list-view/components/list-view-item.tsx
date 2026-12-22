import { createContext, memo, type ReactNode, useContext, useMemo } from 'react'
import { type ListRowTree, ListRowTreeContext } from './list-row'

export interface ListViewTree {
  readonly expandedIds: ReadonlySet<string>
  readonly getKey: (record: unknown) => string | number
  readonly getSubRecords: (record: unknown) => readonly unknown[] | undefined
  readonly getToggleLabel: (record: unknown, expanded: boolean) => string
  readonly setExpanded: (id: string, expanded: boolean) => void
}

export const ListViewTreeContext = createContext<ListViewTree | null>(null)

interface ListViewItemProps<TRecord> {
  record: TRecord
  renderRecord: (record: TRecord) => ReactNode
}

const ListViewRecord = memo(function ListViewRecord<TRecord>({ record, renderRecord }: ListViewItemProps<TRecord>) {
  return renderRecord(record)
}) as <TRecord>(props: ListViewItemProps<TRecord>) => ReactNode

function ListViewTreeItem<TRecord>({
  depth,
  record,
  renderRecord,
  tree,
}: ListViewItemProps<TRecord> & {
  depth: number
  tree: ListViewTree
}): ReactNode {
  const subRecords = (tree.getSubRecords(record) ?? []) as readonly TRecord[]
  const id = String(tree.getKey(record))
  const expandable = subRecords.length > 0
  const expanded = expandable && tree.expandedIds.has(id)
  const label = tree.getToggleLabel(record, expanded)
  const { setExpanded } = tree
  const row = useMemo<ListRowTree>(
    () => ({
      depth,
      expandable,
      expanded,
      label,
      onExpandedChange: (next) => setExpanded(id, next),
    }),
    [depth, expandable, expanded, id, label, setExpanded],
  )

  return (
    <>
      <ListRowTreeContext.Provider value={row}>
        <ListViewRecord record={record} renderRecord={renderRecord} />
      </ListRowTreeContext.Provider>
      {expanded
        ? subRecords.map((subRecord) => (
            <ListViewTreeItem
              depth={depth + 1}
              key={tree.getKey(subRecord)}
              record={subRecord}
              renderRecord={renderRecord}
              tree={tree}
            />
          ))
        : null}
    </>
  )
}

export function ListViewItem<TRecord>({ record, renderRecord }: ListViewItemProps<TRecord>): ReactNode {
  const tree = useContext(ListViewTreeContext)

  return tree === null ? (
    <ListViewRecord record={record} renderRecord={renderRecord} />
  ) : (
    <ListViewTreeItem depth={0} record={record} renderRecord={renderRecord} tree={tree} />
  )
}
