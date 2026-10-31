import { GlobalRegistrator } from '@happy-dom/global-registrator'

// Browser globals (window, document, ...) for component tests. Testing Library reads them at import time,
// so this preload runs first, from apps/admin/bunfig.toml.
GlobalRegistrator.register()
