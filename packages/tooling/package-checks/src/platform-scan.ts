import { importsOf, isBunModule, isNodeBuiltin, packageOf } from './import-scan'
import type { Tc96Platform } from './manifest'

/**
 * B9, the platform of an entry (the platform table of `docs/ARCHITECTURE.md` section 4): `isomorphic` uses no `node:*`,
 * `bun`, `Bun.*`, `window`, `document` nor React (decided in the wave 1 review: a core stays framework-free);
 * `browser` no `node:*`, `bun` nor `Bun.*`; `server` no `window`, `document` nor React. A Node built-in without the
 * prefix (`fs`) counts as `node:*`. One scan for two callers (CORE-04, decision 1): `@tc96/boundaries` runs it over
 * every entry of the repository (B9), and `checkEntries` over the entries of one package.
 */

export type PlatformOffence = { token: string; reason: string }

const NO_NODE = 'no node:* or Node built-ins'
const NO_BUN = 'no bun or Bun.*'
const NO_DOM = 'no window or document'
const NO_REACT = 'no React'

const mayUseNode = (platform: Tc96Platform) => platform === 'server'
const mayUseDom = (platform: Tc96Platform) => platform === 'browser'
// React is the browser's: a server entry never renders, and an isomorphic one (a core) stays framework-free.
const mayUseReact = (platform: Tc96Platform) => platform === 'browser'

const isReact = (specifier: string) => ['react', 'react-dom'].includes(packageOf(specifier))

// A global read, not a property: `window.location` and `globalThis.document` count, `event.window` does not.
const DOM_GLOBAL = /(?<![\w$.])(window|document)(?![\w$])|\bglobalThis\.(window|document)(?![\w$])/g
const BUN_GLOBAL = /(?<![\w$.])Bun\.([\w$]+)/g

const transpilers = {
  ts: new Bun.Transpiler({ loader: 'ts' }),
  tsx: new Bun.Transpiler({ loader: 'tsx' }),
}

// The globals are read from the code without its comments and types (a comment that says "the OpenAPI document" is
// no use of `document`); a string still counts. Code the transpiler cannot read is scanned as written.
const codeOf = (source: string, loader: keyof typeof transpilers) => {
  try {
    return transpilers[loader].transformSync(source)
  } catch {
    return source
  }
}

/** What `source` uses that `platform` forbids. `loader` is `tsx` for a `.tsx` file. */
export const platformOffences = (
  platform: Tc96Platform,
  source: string,
  loader: keyof typeof transpilers = 'ts',
): PlatformOffence[] => {
  const offences: PlatformOffence[] = []
  for (const { specifier } of importsOf(source)) {
    if (!mayUseNode(platform) && isNodeBuiltin(specifier)) offences.push({ token: specifier, reason: NO_NODE })
    if (!mayUseNode(platform) && isBunModule(specifier)) offences.push({ token: specifier, reason: NO_BUN })
    if (!mayUseReact(platform) && isReact(specifier)) offences.push({ token: specifier, reason: NO_REACT })
  }
  const code = codeOf(source, loader)
  if (!mayUseNode(platform)) {
    for (const match of code.matchAll(BUN_GLOBAL)) offences.push({ token: `Bun.${match[1]}`, reason: NO_BUN })
  }
  if (!mayUseDom(platform)) {
    for (const match of code.matchAll(DOM_GLOBAL)) offences.push({ token: match[1] ?? match[2] ?? '', reason: NO_DOM })
  }
  return offences
}
