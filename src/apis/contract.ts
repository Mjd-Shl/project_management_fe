import type { paths as BackendPaths } from "./schema";
import type { paths as PrototypePaths } from "./prototype-schema";

// The backend contract uses server-relative paths (server URL ends in /api/v1).
export type BackendApiPaths = {
  [P in keyof BackendPaths as `/api/v1${P}`]: BackendPaths[P];
};
type AuthPath = Extract<
  keyof BackendApiPaths,
  `/api/v1/auth/${string}` | "/api/v1/me"
>;
// Product screens still use the explicitly provisional TL-105 prototype models.
// Do not interpret their typed calls as verified backend integration.
export type paths = Pick<BackendApiPaths, AuthPath> &
  Omit<PrototypePaths, `/api/v1/auth/${string}` | "/api/v1/me">;
