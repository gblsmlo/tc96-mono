import { createDocumentsViewSettings } from './documents-schema-ui'
import { defaultDocumentsLabels } from './labels'

/**
 * The default Exibição menu of `Documents`, with the default texts. A consumer
 * spreads it into its own `schema-ui.ts` and passes the result as
 * `viewSettingsSchema`.
 */
export const documentsViewSettingsSchema = createDocumentsViewSettings(defaultDocumentsLabels)
