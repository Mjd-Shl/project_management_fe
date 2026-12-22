import { z } from "zod";
import { roleLabel } from "../../services/workspaces/workspaceRoles";
import type { MockRole } from "../../types/api/mocks";
import { workspaceRoles } from "../workspaces/workspaceSchema";

const mockRoles = workspaceRoles.map(roleLabel) as MockRole[];
export const mockRoleSchema = z.enum(mockRoles).catch("Member");
