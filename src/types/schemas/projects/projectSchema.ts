import type { z } from "zod";
import type { projectSchema } from "../../../projectSchema";

export type ProjectFormValues = z.infer<typeof projectSchema>
