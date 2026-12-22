import { z } from 'zod'

export const PROJECT_NAME_MAX_LENGTH = 100
export const PROJECT_KEY_MAX_LENGTH = 6
export const PROJECT_DESCRIPTION_MAX_LENGTH = 300

const projectKeyMessage = `Use 2–${PROJECT_KEY_MAX_LENGTH} uppercase English letters.`

export const projectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Enter at least 2 characters.')
    .max(PROJECT_NAME_MAX_LENGTH, `Project names must be ${PROJECT_NAME_MAX_LENGTH} characters or fewer.`),
  key: z.string().regex(new RegExp(`^[A-Z]{2,${PROJECT_KEY_MAX_LENGTH}}$`), projectKeyMessage),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Choose a project color.'),
  description: z.string().max(
    PROJECT_DESCRIPTION_MAX_LENGTH,
    `Description must be ${PROJECT_DESCRIPTION_MAX_LENGTH} characters or fewer.`,
  ),
  memberIds: z.array(z.string()),
})

export const projectEditSchema = projectSchema.extend({ key: z.string() })

export function suggestProjectKey(value: string): string {
  return value.replace(/[^a-z]/gi, '').toUpperCase().slice(0, PROJECT_KEY_MAX_LENGTH)
}
