import { Documents, type DocumentsRecord } from '@tc96/ui/blocks/documents'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { documentsVocabulary } from '../vocabulary'

const noRecords: DocumentsRecord[] = []

/**
 * The documents of the active organization (`/documents`), in the `Documents` block of `@tc96/ui`. No capability
 * stores documents yet, so the screen opens on the block's empty state and offers no way to create one.
 */
export function DocumentsPage() {
  return (
    <WorkspaceLayout description={documentsVocabulary.description} title={documentsVocabulary.title}>
      <Documents records={noRecords} />
    </WorkspaceLayout>
  )
}
