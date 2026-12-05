import { createApiClient } from "./client";
// Compile-time assertions: these must remain errors after regenerating the contract.
function contractChecks() {
  const api = createApiClient();
  // @ts-expect-error An endpoint outside the contract cannot be called.
  void api.request("/api/v1/unknown", "get", {});
  // @ts-expect-error Required path parameters cannot be omitted.
  void api.request("/api/v1/projects/{projectId}", "get", {});
  void api.request("/api/v1/projects/{projectId}/budget", "put", {
    params: { projectId: "website-redesign" },
    // @ts-expect-error A budget amount must be a number.
    body: { amount: "wrong", currency: "USD" },
  });
  void api.request("/api/v1/workspaces/{workspaceId}/projects", "get", {
    params: { workspaceId: "atlas-studio" },
    query: { page: 1, archived: false },
  });
  void api.request("/api/v1/workspaces/{workspaceId}/projects", "get", {
    params: { workspaceId: "atlas-studio" },
    // @ts-expect-error Page must be a number.
    query: { page: "2" },
  });
  void api.request("/api/v1/workspaces/{workspaceId}/projects", "get", {
    params: { workspaceId: "atlas-studio" },
    // @ts-expect-error Unknown filter is not in the contract.
    query: { unknownFilter: true },
  });
  // @ts-expect-error Single-resource endpoints do not accept list queries.
  void api.request("/api/v1/me", "get", { query: { page: 1 } });
  void api.request("/api/v1/workspaces/{workspaceId}/projects", "delete", {
    // @ts-expect-error Project collections do not accept DELETE.
    params: { workspaceId: "atlas-studio" },
  });
}
void contractChecks;
