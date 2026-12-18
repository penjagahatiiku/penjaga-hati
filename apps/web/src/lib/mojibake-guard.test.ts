import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'fs'
import { join, relative } from 'path'

const SRC = join(process.cwd(), 'src')
const PATTERNS = [/â€/, /Ã‚/, /Â·/, /ðŸ/, /ï»¿/, /Ã¯Â»Â¿/]

function collect(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      if (entry === 'node_modules') continue
      out.push(...collect(full))
    } else if (/\.(ts|tsx)$/.test(entry) && !entry.endsWith('.test.ts') && !entry.endsWith('.test.tsx')) {
      out.push(full)
    }
  }
  return out
}

describe('mojibake guard (double-encoded UTF-8)', () => {
  it('no file under src contains mojibake patterns', () => {
    const offenders: string[] = []
    for (const file of collect(SRC)) {
      const text = readFileSync(file, 'utf-8')
      // ponytail: the guard test file itself contains the pattern literals;
      // it is excluded above (*.test.ts) so this self-reference never fires.
      if (PATTERNS.some((p) => p.test(text))) {
        offenders.push(relative(SRC, file))
      }
    }
    expect(offenders).toEqual([])
  })
})
