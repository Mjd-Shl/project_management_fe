import { describe, expect, it } from 'vitest'
import cn from '../src/utils/tailwindHelpers'

describe('cn', () => {
  it('combines strings, nested arrays, and conditional objects', () => {
    expect(cn('flex', ['items-center', ['gap-2']], { hidden: false, 'font-bold': true }, false, null, undefined))
      .toBe('flex items-center gap-2 font-bold')
  })

  it('lets later conflicting utilities override earlier ones', () => {
    expect(cn('p-4 bg-red-500', 'p-6 bg-blue-500')).toBe('p-6 bg-blue-500')
  })

  it('preserves independent responsive and state variants', () => {
    expect(cn('p-4 md:p-6 hover:bg-red-500', 'md:p-8 hover:bg-blue-500'))
      .toBe('p-4 md:p-8 hover:bg-blue-500')
  })

  it('resolves arbitrary values and preserves custom classes', () => {
    expect(cn('project-card w-[120px]', 'w-[240px]')).toBe('project-card w-[240px]')
  })

  it('returns an empty string when no classes are provided', () => {
    expect(cn()).toBe('')
    expect(cn(false, null, undefined, '')).toBe('')
  })
})
