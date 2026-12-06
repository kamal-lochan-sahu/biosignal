import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// WCAG 2.2 AA asks for 4.5:1 for normal-size text.
const AA = 4.5

const appDir = fileURLToPath(new URL('../app', import.meta.url))
const css = readFileSync(join(appDir, 'globals.css'), 'utf8')

function token(name: string): string {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\b`))
  if (!m) throw new Error(`--${name} is not a 6-digit hex colour in globals.css`)
  return m[1]
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

// Surfaces text is drawn on: the design tokens plus Tailwind gray-950 (page) and gray-900 (panels).
const SURFACES: Record<string, string> = {
  'page (gray-950)': '#030712',
  'panel (gray-900)': '#111827',
  'bg-base': token('bg-base'),
  'bg-surface': token('bg-surface'),
  'bg-elevated': token('bg-elevated'),
  'bg-card': token('bg-card'),
}
const HOVER = token('bg-hover')

const TEXT_TOKENS = [
  'text-primary', 'text-secondary', 'text-muted',
  'clr-primary', 'clr-success', 'clr-warning', 'clr-critical', 'clr-ml', 'clr-info',
]
const NEUTRAL_TEXT_TOKENS = ['text-primary', 'text-secondary', 'text-muted']

describe('colour contrast of the design tokens (WCAG AA, 4.5:1)', () => {
  for (const name of TEXT_TOKENS) {
    for (const [surface, bg] of Object.entries(SURFACES)) {
      it(`--${name} on ${surface}`, () => {
        expect(contrast(token(name), bg)).toBeGreaterThanOrEqual(AA)
      })
    }
  }

  // Only the neutral text colours are drawn on the hover surface.
  for (const name of NEUTRAL_TEXT_TOKENS) {
    it(`--${name} on bg-hover`, () => {
      expect(contrast(token(name), HOVER)).toBeGreaterThanOrEqual(AA)
    })
  }
})

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(entry => {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) return sourceFiles(full)
    return /\.(tsx|css)$/.test(entry) ? [full] : []
  })
}

describe('no low-contrast text colours creep back in', () => {
  const files = sourceFiles(appDir).map(f => ({ f, text: readFileSync(f, 'utf8') }))

  it('does not use Tailwind text-gray-500 or text-gray-600 as text colours', () => {
    const hits = files.filter(({ text }) => /\btext-gray-(500|600)\b/.test(text)).map(({ f }) => f)
    expect(hits).toEqual([])
  })

  it('does not hard-code the old muted grey #475569 (about 2.3:1 on the dark cards)', () => {
    const hits = files.filter(({ text }) => /#475569/i.test(text)).map(({ f }) => f)
    expect(hits).toEqual([])
  })

  it('does not remove the keyboard focus outline on form fields', () => {
    const hits = files.filter(({ f, text }) => f.endsWith('.tsx') && /outline:\s*'?none/.test(text)).map(({ f }) => f)
    expect(hits).toEqual([])
  })
})
