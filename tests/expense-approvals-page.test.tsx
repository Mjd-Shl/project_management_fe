// @vitest-environment jsdom
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from "vitest";
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import App from "../src/App";
import { handlers } from "../src/apis/mocks/handlers";
import { db, resetDb } from "../src/apis/mocks/db";
vi.mock("../src/apis", async () => {
  const { createApiClient } = await import("../src/apis/client");
  return {
    api: createApiClient({
      baseUrl: "http://localhost",
      fetch: (input, init) => globalThis.fetch(input, init),
    }),
    workspaceId: "atlas-studio",
  };
});
const server = setupServer(...handlers);
const requests: Request[] = [];
const files: Blob[] = [];
const downloads: string[] = [];
const originalClick = HTMLAnchorElement.prototype.click;
beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
  server.events.on("request:start", ({ request }) => requests.push(request));
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: vi.fn((blob: Blob) => {
      files.push(blob);
      return "blob:csv-test";
    }),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
  HTMLAnchorElement.prototype.click = function () {
    downloads.push(this.download);
  };
});
afterAll(() => {
  server.close();
  HTMLAnchorElement.prototype.click = originalClick;
});
beforeEach(() => {
  resetDb();
  db.session.role = "Owner";
  requests.length = 0;
  files.length = 0;
  downloads.length = 0;
  window.history.replaceState({}, "", "/projects/website-redesign/expenses");
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
async function show(query = "") {
  window.history.replaceState(
    {},
    "",
    "/projects/website-redesign/expenses" + query,
  );
  render(<App />);
  await screen.findByRole("region", { name: "Expense list" });
  await waitFor(() =>
    expect(
      screen.queryByRole("status", { name: "Loading expenses" }),
    ).toBeNull(),
  );
  return userEvent.setup();
}
const row = () =>
  within(screen.getByRole("article", { name: "User research incentives" }));
const summary = () =>
  within(screen.getByRole("region", { name: "Budget summary" }));
function gate() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

it.each(["Member", "Viewer"] as const)(
  "never shows review or export controls for %s",
  async (role) => {
    db.session.role = role;
    await show();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reject" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Export CSV" })).toBeNull();
  },
);
it.each(["Owner", "Admin"] as const)(
  "shows %s review actions on pending expenses only",
  async (role) => {
    db.session.role = role;
    await show();
    expect(screen.getAllByRole("button", { name: "Approve" })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Reject" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Export CSV" })).toBeTruthy();
    expect(
      within(screen.getByRole("article", { name: "Font license" })).queryByRole(
        "button",
        { name: "Approve" },
      ),
    ).toBeNull();
  },
);
it("fails closed when an older backend omits review permissions", async () => {
  server.use(
    http.get("*/api/v1/projects/:projectId/expenses", () =>
      HttpResponse.json({
        data: db.expenses,
        meta: {
          page: 1,
          perPage: 100,
          totalPages: 1,
          total: 5,
          summary: { approved: 17000, pending: 47700 },
        },
      }),
    ),
  );
  await show();
  expect(screen.queryByRole("button", { name: "Export CSV" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
});
it("approves from Waiting for approval and updates the budget without a page reload", async () => {
  const user = await show();
  await user.click(
    screen.getByRole("button", { name: "Waiting for approval" }),
  );
  await screen.findByRole("article", { name: "User research incentives" });
  await user.click(row().getByRole("button", { name: "Approve" }));
  await waitFor(() => expect(summary().getByText("$620.00")).toBeTruthy());
  expect(summary().getByText("$27.00")).toBeTruthy();
  expect(
    screen.queryByRole("article", { name: "User research incentives" }),
  ).toBeNull();
  expect(window.location.search).toBe("?status=PENDING");
  expect(db.expenses[0].status).toBe("APPROVED");
});
it("requires an in-page reason, then rejects and updates the remaining budget", async () => {
  const prompt = vi.spyOn(window, "prompt");
  const user = await show();
  await user.click(row().getByRole("button", { name: "Reject" }));
  const form = within(
    screen.getByRole("form", { name: "Reject User research incentives" }),
  );
  await user.type(form.getByLabelText("Rejection reason"), "   ");
  await user.click(form.getByRole("button", { name: "Confirm rejection" }));
  expect(await form.findByRole("alert")).toBeTruthy();
  expect(requests.some((request) => request.url.endsWith("/reject"))).toBe(
    false,
  );
  await user.clear(form.getByLabelText("Rejection reason"));
  await user.type(
    form.getByLabelText("Rejection reason"),
    "Not in the approved scope",
  );
  await user.click(form.getByRole("button", { name: "Confirm rejection" }));
  await waitFor(() => expect(summary().getByText("$14,803.00")).toBeTruthy());
  expect(row().getByText("Not in the approved scope")).toBeTruthy();
  expect(db.expenses[0]).toMatchObject({
    status: "REJECTED",
    rejectionReason: "Not in the approved scope",
  });
  expect(prompt).not.toHaveBeenCalled();
});
it("preserves the rejection draft after an API failure and allows retry", async () => {
  server.use(
    http.post("*/api/v1/expenses/:expenseId/reject", () =>
      HttpResponse.json(
        {
          error: { code: "UNAVAILABLE", message: "Please retry this review." },
        },
        { status: 503 },
      ),
    ),
  );
  const user = await show();
  await user.click(row().getByRole("button", { name: "Reject" }));
  await user.type(screen.getByLabelText("Rejection reason"), "Duplicate item");
  await user.click(screen.getByRole("button", { name: "Confirm rejection" }));
  expect(await screen.findByText("Please retry this review.")).toBeTruthy();
  expect(
    (screen.getByLabelText("Rejection reason") as HTMLTextAreaElement).value,
  ).toBe("Duplicate item");
  expect(db.expenses[0].status).toBe("PENDING");
  server.resetHandlers();
  await user.click(screen.getByRole("button", { name: "Confirm rejection" }));
  await waitFor(() => expect(db.expenses[0].status).toBe("REJECTED"));
});
it("prevents duplicate decisions while a review is pending", async () => {
  const delayed = gate();
  server.use(
    http.post("*/api/v1/expenses/:expenseId/approve", async () => {
      await delayed.promise;
      return undefined;
    }),
  );
  const user = await show();
  const approve = row().getByRole("button", { name: "Approve" });
  await user.click(approve);
  await user.click(approve);
  expect((approve as HTMLButtonElement).disabled).toBe(true);
  expect(
    requests.filter((request) => request.url.endsWith("/approve")),
  ).toHaveLength(1);
  delayed.release();
  await waitFor(() => expect(db.expenses[0].status).toBe("APPROVED"));
});
it("downloads the API CSV using exactly the filters shown on screen", async () => {
  const query =
    "?status=PENDING&category=OTHER&from=2026-11-01&to=2026-12-01&loggedBy=ali&unrelated=keep";
  const user = await show(query);
  await user.click(screen.getByRole("button", { name: "Export CSV" }));
  await waitFor(() =>
    expect(downloads).toEqual(["expenses-website-redesign.csv"]),
  );
  const exported = new URL(
    requests.find((request) => request.url.includes("/expenses/export"))!.url,
  );
  expect(Object.fromEntries(exported.searchParams)).toEqual({
    status: "PENDING",
    category: "OTHER",
    from: "2026-11-01",
    to: "2026-12-01",
    loggedBy: "ali",
  });
  expect(await files[0].text()).toContain("User research incentives");
  expect(await files[0].text()).not.toContain("Font license");
});
it("shows export failures without downloading an error body", async () => {
  server.use(
    http.get("*/api/v1/projects/:projectId/expenses/export", () =>
      HttpResponse.json(
        { error: { code: "UNAVAILABLE", message: "CSV unavailable." } },
        { status: 503 },
      ),
    ),
  );
  const user = await show();
  await user.click(screen.getByRole("button", { name: "Export CSV" }));
  expect(await screen.findByText("CSV unavailable.")).toBeTruthy();
  expect(downloads).toEqual([]);
  server.resetHandlers();
  await user.click(screen.getByRole("button", { name: "Export CSV" }));
  await waitFor(() => expect(downloads).toHaveLength(1));
});
it("refuses a success response containing JSON instead of CSV", async () => {
  server.use(
    http.get("*/api/v1/projects/:projectId/expenses/export", () =>
      HttpResponse.json({ error: "Export was not generated" }),
    ),
  );
  const user = await show();
  await user.click(screen.getByRole("button", { name: "Export CSV" }));
  expect(
    await screen.findByText(
      "The server did not return a CSV file. Try exporting again.",
    ),
  ).toBeTruthy();
  expect(downloads).toEqual([]);
});
it("cancels an export if the visible filters change before it completes", async () => {
  const delayed = gate(),
    started = gate();
  server.use(
    http.get("*/api/v1/projects/:projectId/expenses/export", async () => {
      started.release();
      await delayed.promise;
      return undefined;
    }),
  );
  const user = await show();
  await user.click(screen.getByRole("button", { name: "Export CSV" }));
  await started.promise;
  await user.selectOptions(screen.getByLabelText("Status"), "REJECTED");
  await screen.findByRole("article", { name: "Duplicate subscription" });
  await act(async () => delayed.release());
  expect(downloads).toEqual([]);
});
it("shows budget alerts with ordinary notifications and marks them as read", async () => {
  db.budgets[0].amount = 70000;
  const user = await show();
  await user.click(row().getByRole("button", { name: "Approve" }));
  await waitFor(() => expect(summary().getByText("$620.00")).toBeTruthy());
  await user.click(screen.getByRole("button", { name: "Notifications" }));
  const feed = within(screen.getByRole("dialog", { name: "Notifications" }));
  expect(
    await feed.findByText(
      "Approved expenses reached 80% of the project budget.",
    ),
  ).toBeTruthy();
  expect(feed.getByText("Welcome to Taskline")).toBeTruthy();
  await user.click(
    feed.getByRole("button", { name: /Mark as read.*Budget alert/ }),
  );
  await waitFor(() =>
    expect(
      feed.queryByRole("button", { name: /Mark as read.*Budget alert/ }),
    ).toBeNull(),
  );
  expect(
    db.notifications.find((item) => item.title.startsWith("Budget alert:"))
      ?.readAt,
  ).toBeTruthy();
});
