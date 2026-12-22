import type { MockRole } from "../../types/api/mocks";

export const MOCK_ACCESS_TOKEN = "atlas-access-token";
export const canWrite = (role: MockRole) => role !== "Viewer";
export const canReviewExpenses = (role: MockRole) => role === "Owner" || role === "Admin";
