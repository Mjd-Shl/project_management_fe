import { z } from 'zod'

export const projectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Enter at least 2 characters.')
    .max(100, 'Project names must be 100 characters or fewer.'),
  key: z.string().regex(/^[A-Z]{2,5}$/, 'Use 2–5 uppercase English letters.'),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Choose a project color.'),
  description: z.string().max(300, 'Description must be 300 characters or fewer.'),
  memberIds: z.array(z.string()),
})

export const projectEditSchema = projectSchema.extend({ key: z.string() })

export type ProjectFormValues = z.infer<typeof projectSchema>

export function suggestProjectKey(name: string): string {
  return name.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5)
}
