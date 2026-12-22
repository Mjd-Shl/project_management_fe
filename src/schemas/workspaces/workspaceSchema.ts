import { z } from "zod";
import { emailSchema } from "../common/emailSchema";
import type { WorkspaceRole } from "../../types/api/apiTypes";

export const WORKSPACE_NAME_MAX_LENGTH = 80;
export const WORKSPACE_INVITATION_MAX_COUNT = 20;

export const workspaceNameSchema = z.string().trim()
  .min(1, "Give your workspace a name.")
  .max(WORKSPACE_NAME_MAX_LENGTH, `Use at most ${WORKSPACE_NAME_MAX_LENGTH} characters.`);
export const workspaceInputSchema = z.object({ name: workspaceNameSchema });

export function matchesWorkspaceName(input: string, workspaceName: string) {
  return input.trim() === workspaceName;
}

export const workspaceRoles = ["OWNER", "ADMIN", "MEMBER", "VIEWER"] as const satisfies readonly WorkspaceRole[];
export const invitationEmailSchema = emailSchema.transform((email) => email.toLowerCase());
export const invitationListSchema = z.array(z.string().trim()).transform((emails, context) => {
  const valid = new Set<string>();
  const invalid: string[] = [];
  for (const email of emails) {
    if (!email) continue;
    const result = invitationEmailSchema.safeParse(email);
    if (result.success) valid.add(result.data);
    else invalid.push(email);
  }
  if (invalid.length) {
    context.addIssue({
      code: "custom",
      message: `Check ${invalid.length === 1 ? "this address" : "these addresses"}: ${invalid.join(", ")}`,
    });
    return z.NEVER;
  }
  return [...valid];
});

export const invitationInputSchema = z.object({
  email: invitationEmailSchema,
  role: z.enum(workspaceRoles),
});
