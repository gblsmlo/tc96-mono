/**
 * The tag a saved view puts back in the URL (AC-41, AC-43). A view stores a tag id, and the tag may have been deleted
 * since: with the catalog loaded, an id that is not in it is dropped, so the filter reads "Todas" and the list shows
 * what the view's other filters match, instead of `?tag=<gone id>` and an empty list. Without the catalog (still
 * loading, or failed) the id is kept: nothing says it is gone, and the api answers for a tag it does not know.
 */
export function appliedTagId(
  tagIds: readonly number[] | undefined,
  catalog: readonly number[] | undefined,
): number | undefined {
  const id = tagIds?.[0]
  if (id === undefined) return undefined
  return catalog === undefined || catalog.includes(id) ? id : undefined
}
