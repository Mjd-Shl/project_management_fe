import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8')
function token(name: string) {
  const match = source.match(new RegExp(`--c-${name}:\\s*#([\\da-f]{6})`, 'i'))
  if (!match) throw new Error(`Missing color token ${name}`)
  return match[1]
}
function luminance(hex: string) {
  const channels = [0, 2, 4].map(index => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
}
function contrast(foreground: string, background: string) {
  const a = luminance(token(foreground)), b = luminance(token(background))
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

describe('auth theme contrast ratios', () => {
  it.each([
    ['ink', 'surface'], ['ink-2', 'surface'], ['ink-3', 'surface'], ['info', 'surface'],
    ['primary-ink', 'primary'], ['positive', 'positive-soft'], ['negative', 'negative-soft'],
    ['warning', 'warning-soft'], ['nav-ink', 'nav'], ['nav-muted', 'nav'], ['gold', 'nav'],
  ])('%s text against %s meets 4.5:1', (foreground, background) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5)
  })
  it('uses a visible focus outline that meets 3:1 against the form surface', () => {
    expect(contrast('gold-ink', 'surface')).toBeGreaterThanOrEqual(3)
  })
})
