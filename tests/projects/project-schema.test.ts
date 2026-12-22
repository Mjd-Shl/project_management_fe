import { describe, expect, it } from 'vitest'
import { projectEditSchema, projectSchema, suggestProjectKey } from '../../src/schemas/projects/projectSchema'

const validProject = {
  name: 'Client portal',
  key: 'PORT',
  color: '#6965db',
  description: '',
  memberIds: [],
}

describe('projectSchema', () => {
  it('accepts project keys with 2–6 uppercase English letters', () => {
    expect(projectSchema.safeParse({ ...validProject, key: 'AB' }).success).toBe(true)
    expect(projectSchema.safeParse({ ...validProject, key: 'LAUNCH' }).success).toBe(true)
  })

  it.each(['A', 'ABCDEFG', 'AB2', 'ab', 'A-B', 'ÄB', ' AB '])(
    'rejects invalid creation key %s',
    (key) => {
      expect(projectSchema.safeParse({ ...validProject, key }).success).toBe(false)
    },
  )

  it('limits project names to 100 characters', () => {
    expect(
      projectSchema.safeParse({
        ...validProject,
        name: 'P'.repeat(101),
      }).success,
    ).toBe(false)
  })

  it('accepts up to 300 description characters', () => {
    expect(projectSchema.safeParse({ ...validProject, description: 'x'.repeat(300) }).success).toBe(true)
    expect(projectSchema.safeParse({ ...validProject, description: 'x'.repeat(301) }).success).toBe(false)
  })

  it('allows an existing legacy key to pass edit validation', () => {
    expect(
      projectEditSchema.safeParse({
        ...validProject,
        key: 'old_123',
      }).success,
    ).toBe(true)
  })
})

describe('suggestProjectKey', () => {
  it('uses only letters and caps the suggestion at six uppercase characters', () => {
    expect(suggestProjectKey('Q4 Launch! 2026')).toBe('QLAUNC')
    expect(suggestProjectKey('a-b_c.d')).toBe('ABCD')
    expect(suggestProjectKey('ßab')).toBe('AB')
  })
})
