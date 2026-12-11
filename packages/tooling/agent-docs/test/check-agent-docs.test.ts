import { describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkAgentDocs } from '../src/check-agent-docs'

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

  const words = (count: number) => Array.from({ length: count }, (_, index) => `w${index}`).join(' ')

  const ceilingFixture = (rootWords: number, nestedWords: number) => {
    const root = fixture()
    writeFileSync(join(root, 'AGENTS.md'), `# AGENTS\n\n${words(rootWords)}\n`)
    writeFileSync(join(root, 'README.md'), '# Readme\n')
    mkdirSync(join(root, 'apps/admin'), { recursive: true })
    writeFileSync(join(root, 'apps/admin/AGENTS.md'), `# Admin\n\n${words(nestedWords)}\n`)
    return root
  }

  test('a nested AGENTS.md above 500 words fails', () => {
    const root = ceilingFixture(10, 600)
    try {
      const report = checkAgentDocs(root)
      expect(report.exitCode).toBe(1)
      expect(report.lines).toContain('ceiling\tapps/admin/AGENTS.md\t602\t500')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  test('a nested AGENTS.md below 500 words passes and is reported', () => {
    const root = ceilingFixture(10, 100)
    try {
      const report = checkAgentDocs(root)
      expect(report.exitCode).toBe(0)
      expect(report.lines).toContain('ceiling\tapps/admin/AGENTS.md\t102\t500')
      expect(report.lines).toContain('ceiling\tAGENTS.md\t12\t600')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  test('a root AGENTS.md above 600 words fails', () => {
    const root = ceilingFixture(550, 100)
    try {
      const report = checkAgentDocs(root)
      expect(report.exitCode).toBe(0)
      writeFileSync(join(root, 'AGENTS.md'), `# AGENTS\n\n${words(650)}\n`)
      const over = checkAgentDocs(root)
      expect(over.exitCode).toBe(1)
      expect(over.lines).toContain('ceiling\tAGENTS.md\t652\t600')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  test('an AGENTS.md inside node_modules is ignored', () => {
    const root = ceilingFixture(10, 100)
    try {
      mkdirSync(join(root, 'node_modules/pkg'), { recursive: true })
      writeFileSync(join(root, 'node_modules/pkg/AGENTS.md'), `# Dep\n\n${words(900)}\n`)
      const report = checkAgentDocs(root)
      expect(report.exitCode).toBe(0)
      expect(report.lines.some((line) => line.includes('node_modules'))).toBe(false)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  test('a broken link in a nested AGENTS.md fails', () => {
    const root = ceilingFixture(10, 10)
    try {
      writeFileSync(join(root, 'apps/admin/AGENTS.md'), '# Admin\n\nSee [x](../../docs/gone.md).\n')
      const report = checkAgentDocs(root)
      expect(report.exitCode).toBe(1)
      expect(report.lines.some((line) => line.startsWith('missing_file\tapps/admin/AGENTS.md\t'))).toBe(true)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})
