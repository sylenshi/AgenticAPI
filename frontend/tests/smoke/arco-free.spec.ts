import { readFileSync, readdirSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

function collectSourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return collectSourceFiles(path)
    return ['.vue', '.ts', '.css'].includes(extname(path)) ? [path] : []
  })
}

describe('Arco runtime removal', () => {
  it('keeps frontend source free of Arco imports, tags, icons, and classes', () => {
    const root = resolve(process.cwd(), 'src')
    const forbidden = [/@arco-design/, /<a-[\w-]+/, /<icon-[\w-]+/, /arco-/i]
    const violations: string[] = []

    for (const file of collectSourceFiles(root)) {
      const content = readFileSync(file, 'utf8')
      if (forbidden.some((pattern) => pattern.test(content))) violations.push(file)
    }

    expect(violations).toEqual([])
  })

  it('removes the Arco package from the manifest and lockfile', () => {
    for (const file of ['package.json', 'package-lock.json']) {
      const content = readFileSync(resolve(process.cwd(), file), 'utf8')
      expect(content).not.toContain('@arco-design/web-vue')
    }
  })
})
