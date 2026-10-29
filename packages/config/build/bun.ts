export type BunAppBuild = {
  /** The app's folder, from its own `import.meta.dir`: every path below is relative to it — MONO-08. */
  dir: string
  /** Under `src/`, for example `src/index.ts`. */
  entrypoints: string[]
  /** Defaults to `<dir>/dist`. */
  outdir?: string
}

/**
 * Bundles a server app for the Bun runtime. `root` is `src`, so the output keeps the folder depth
 * of the source: code that finds a sibling folder through `import.meta.dir` still finds it.
 *
 * A failed build rejects with Bun's own `AggregateError` ("Bundle failed"), which carries the logs.
 */
export const buildBunApp = async ({ dir, entrypoints, outdir = `${dir}/dist` }: BunAppBuild) => {
  const result = await Bun.build({
    entrypoints: entrypoints.map((entrypoint) => `${dir}/${entrypoint}`),
    target: 'bun',
    root: `${dir}/src`,
    outdir,
  })
  return result.outputs.map((output) => output.path)
}
