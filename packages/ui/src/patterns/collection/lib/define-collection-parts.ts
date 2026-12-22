import type { CollectionDefinition } from '../types/definition'
import type { CollectionParts, CollectionPartsInput } from '../types/parts'

export function defineCollectionParts<const D extends CollectionDefinition, TOptions = undefined>(
  view: D,
  parts: CollectionPartsInput<NoInfer<D>, TOptions>,
): CollectionParts<D, TOptions> {
  return parts as unknown as CollectionParts<D, TOptions>
}
