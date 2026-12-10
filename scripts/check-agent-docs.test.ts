import { describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkAgentDocs } from './check-agent-docs'

const sentence = 'alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima'

const fixture = () => {
  const root = mkdtempSync(join(tmpdir(), 'agent-docs-'))
  mkdirSync(join(root, 'docs'))
  return root
}

describe('checkAgentDocs', () => {
  test('a link to a missing file fails', () => {
    const root = fixture()
    try {
      writeFileSync(join(root, 'AGENTS.md'), '# AGENTS\n\nSee [the rules](docs/gone.md).\n')
      writeFileSync(join(root, 'README.md'), '# Readme\n')
      const report = checkAgentDocs(root)
      expect(report.exitCode).toBe(1)
      expect(report.lines.some((line) => line.startsWith('missing_file\tAGENTS.md\tdocs/gone.md'))).toBe(true)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  test('twelve tokens of prose copied into a linked doc fail', () => {
    const root = fixture()
    try {
      writeFileSync(join(root, 'AGENTS.md'), `# AGENTS\n\n${sentence} [more](docs/rules.md).\n`)
      writeFileSync(join(root, 'README.md'), '# Readme\n')
      writeFileSync(join(root, 'docs/rules.md'), `# Rules\n\n${sentence} stays here.\n`)
      const report = checkAgentDocs(root)
      expect(report.exitCode).toBe(1)
      expect(report.lines.some((line) => line.startsWith('overlap12\tdocs/rules.md\t') && !line.endsWith('\t0'))).toBe(
        true,
      )
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  test('the same words inside a link label do not count as copied prose', () => {
    const root = fixture()
    try {
      writeFileSync(join(root, 'AGENTS.md'), `# AGENTS\n\n[${sentence}](docs/rules.md#rules)\n`)
      writeFileSync(join(root, 'README.md'), '# Readme\n')
      writeFileSync(join(root, 'docs/rules.md'), `# Rules\n\n[${sentence}](../AGENTS.md)\n`)
      const report = checkAgentDocs(root)
      expect(report.lines.find((line) => line.startsWith('overlap12_total'))).toBe('overlap12_total\t0')
      expect(report.exitCode).toBe(0)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})
