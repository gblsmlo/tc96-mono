// Preload (`bunfig.toml [test] preload` of a package that renders): registers happy-dom's window, document and the
// rest of the browser globals before any test file runs (BUN-TEST-07). A test file never registers the DOM itself,
// and a package that does not render never preloads this.
import { GlobalRegistrator } from '@happy-dom/global-registrator'

GlobalRegistrator.register()
