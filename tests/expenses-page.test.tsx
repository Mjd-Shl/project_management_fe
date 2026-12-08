// @vitest-environment jsdom
import { File as NativeFile, Blob as NativeBlob } from "node:buffer";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import ExpensesPage from "../src/pages/project/ExpensesPage";
import { TooltipProvider } from "../src/components/ui/Tooltip";
import { Toast } from "../src/components/ui/Toast";
function App() {
  return (
    <BrowserRouter>
      <TooltipProvider>
        <Routes>
          <Route
            path="/projects/:projectId/expenses"
            element={<ExpensesPage />}
          />
        </Routes>
        <Toast />
      </TooltipProvider>
    </BrowserRouter>
  );
}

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
let writes: {
  method: string;
  path: string;
  body: Record<string, unknown> | null;
}[] = [];
beforeAll(async () => {
  const nativeForm = await new Request("http://localhost", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "",
  }).formData();
  vi.stubGlobal("FormData", nativeForm.constructor);
  vi.stubGlobal("File", NativeFile);
  vi.stubGlobal("Blob", NativeBlob);

  let blobSequence = 0;
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: vi.fn(() => `blob:receipt-${++blobSequence}`),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });

  server.listen({ onUnhandledFrame: "error" });
  server.events.on("request:start", async ({ request }) => {
    if (request.method !== "GET")
      writes.push({
        method: request.method,
        path: new URL(request.url).pathname,
        body:
          request.method === "DELETE"
            ? null
            : request.headers
                  .get("Content-Type")
                  ?.startsWith("multipart/form-data")
              ? { file: (await request.clone().formData()).get("file") }
              : await request.clone().json(),
      });
  });
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
});
afterAll(() => server.close());
beforeEach(() => {
  resetDb();
  writes = [];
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
  const result = render(<App />);
  await screen.findByRole("region", { name: "Expense list" });
  await waitFor(() =>
    expect(
      screen.queryByRole("status", { name: "Loading expenses" }),
    ).toBeNull(),
  );
  return { user: userEvent.setup(), ...result };
}
const budget = () =>
  within(screen.getByRole("region", { name: "Budget summary" }));
async function openForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Log expense" }));
  return within(screen.getByRole("dialog", { name: "Log expense" }));
}
async function fill(
  form: ReturnType<typeof within>,
  user: ReturnType<typeof userEvent.setup>,
  note = "Team lunch",
) {
  await user.type(form.getByLabelText("Amount (USD)"), "12.34");
  await user.selectOptions(form.getByLabelText("Category"), "CONTRACTORS");
  fireEvent.change(form.getByLabelText("Date"), {
    target: { value: "2026-12-05" },
  });
  await user.type(form.getByLabelText("Note"), note);
}
describe("TL-141 expenses page", () => {
  it("renders the project tabs, expenses and unfiltered budget totals", async () => {
    await show();
    expect(
      screen
        .getByRole("link", { name: "Expenses" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(screen.getAllByRole("article")).toHaveLength(5);
    for (const value of ["$15,000.00", "$170.00", "$477.00", "$14,353.00"])
      expect(budget().getByText(value)).toBeTruthy();
    expect(
      screen
        .getByRole("progressbar", { name: "Budget committed" })
        .getAttribute("aria-valuetext"),
    ).toContain("$647.00");
  });
  it("round trips all URL filters without changing the budget summary", async () => {
    await show(
      "?status=PENDING&category=OTHER&from=2026-11-01&to=2026-12-31&loggedBy=ali",
    );
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(
      screen.getByRole("article", { name: "User research incentives" }),
    ).toBeTruthy();
    expect(budget().getByText("$14,353.00")).toBeTruthy();
    expect((screen.getByLabelText("Status") as HTMLSelectElement).value).toBe(
      "PENDING",
    );
    expect((screen.getByLabelText("Category") as HTMLSelectElement).value).toBe(
      "OTHER",
    );
    expect((screen.getByLabelText("From date") as HTMLInputElement).value).toBe(
      "2026-11-01",
    );
    expect((screen.getByLabelText("To date") as HTMLInputElement).value).toBe(
      "2026-12-31",
    );
    expect(
      (screen.getByLabelText("Logged by") as HTMLSelectElement).value,
    ).toBe("ali");
  });
  it("changes filters in the URL and supports clearing them", async () => {
    const { user } = await show("?unrelated=keep");
    await user.selectOptions(screen.getByLabelText("Status"), "REJECTED");
    await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(1));
    expect(window.location.search).toContain("status=REJECTED");
    expect(window.location.search).toContain("unrelated=keep");
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(5));
    expect(window.location.search).toBe("?unrelated=keep");
  });
  it("handles malformed URL dates without querying bad filters", async () => {
    const { user } = await show("?from=2026-12-31&to=2026-12-01");
    expect(await screen.findByText("Check expense filters")).toBeTruthy();
    expect(writes).toHaveLength(0);
    await user.click(
      screen.getAllByRole("button", { name: "Clear filters" }).at(-1)!,
    );
    await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(5));
  });
  it("logs integer cents in the project currency, then refreshes the list and summary", async () => {
    const { user } = await show();
    const form = await openForm(user);
    await fill(form, user);
    await user.click(form.getByRole("button", { name: "Save expense" }));
    expect(
      await screen.findByRole("article", { name: "Team lunch" }),
    ).toBeTruthy();
    expect(
      db.expenses.find((item) => item.note === "Team lunch"),
    ).toMatchObject({
      amountCents: 1234,
      currency: "USD",
      status: "PENDING",
      createdById: "ali",
      category: "CONTRACTORS",
    });
    expect(writes.find((item) => item.method === "POST")?.body).toMatchObject({
      amountCents: 1234,
    });
    expect(budget().getByText("$14,340.66")).toBeTruthy();
  });
  it("uses a non-USD project currency", async () => {
    db.budgets[0].currency = "EUR";
    db.expenses.forEach((item) => {
      item.currency = "EUR";
    });
    const { user } = await show();
    const form = await openForm(user);
    expect(form.getByLabelText("Amount (EUR)")).toBeTruthy();
  });
  it("validates amounts and required notes before sending a request", async () => {
    const { user } = await show();
    const form = await openForm(user);
    await user.type(form.getByLabelText("Amount (USD)"), "1.234");
    await user.click(form.getByRole("button", { name: "Save expense" }));
    expect(
      await form.findByText(
        "Enter a positive amount with up to 2 decimal places.",
      ),
    ).toBeTruthy();
    expect(await form.findByText("Enter a note.")).toBeTruthy();
    expect(writes).toHaveLength(0);
  });
  it("shows server field errors next to the right input", async () => {
    server.use(
      http.post("*/api/v1/projects/:projectId/expenses", () =>
        HttpResponse.json(
          {
            error: {
              code: "VALIDATION",
              message: "Fix amountCents",
              fields: { amountCents: "Amount is too large." },
            },
          },
          { status: 400 },
        ),
      ),
    );
    const { user } = await show();
    const form = await openForm(user);
    await fill(form, user);
    await user.click(form.getByRole("button", { name: "Save expense" }));
    expect(await form.findByText("Amount is too large.")).toBeTruthy();
  });
  it("edits only an owned pending expense", async () => {
    const { user } = await show();
    expect(
      screen.queryByRole("button", { name: "Edit Client meeting travel" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Edit Equipment supplies" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Edit Duplicate subscription" }),
    ).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "Edit User research incentives" }),
    );
    const form = within(screen.getByRole("dialog", { name: "Edit expense" }));
    expect(
      (form.getByLabelText("Amount (USD)") as HTMLInputElement).value,
    ).toBe("450.00");
    await user.clear(form.getByLabelText("Amount (USD)"));
    await user.type(form.getByLabelText("Amount (USD)"), "8.25");
    await user.click(form.getByRole("button", { name: "Save expense" }));
    await waitFor(() =>
      expect(
        db.expenses.find((item) => item.id === "expense-1")?.amountCents,
      ).toBe(825),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
  it("confirms deletion and preserves the record when cancelled", async () => {
    const { user } = await show();
    await user.click(
      screen.getByRole("button", { name: "Delete User research incentives" }),
    );
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Cancel",
      }),
    );
    expect(db.expenses.some((item) => item.id === "expense-1")).toBe(true);
    expect(writes).toHaveLength(0);
    await user.click(
      screen.getByRole("button", { name: "Delete User research incentives" }),
    );
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Delete expense",
      }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("article", { name: "User research incentives" }),
      ).toBeNull(),
    );
    expect(db.expenses.some((item) => item.id === "expense-1")).toBe(false);
  });
  it("keeps the delete dialog retryable on failure", async () => {
    server.use(
      http.delete("*/api/v1/expenses/:expenseId", () =>
        HttpResponse.json(
          { error: { code: "FAIL", message: "Could not delete." } },
          { status: 500 },
        ),
      ),
    );
    const { user } = await show();
    await user.click(
      screen.getByRole("button", { name: "Delete User research incentives" }),
    );
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Delete expense",
      }),
    );
    expect(await screen.findByText("Could not delete.")).toBeTruthy();
    expect(db.expenses.some((item) => item.id === "expense-1")).toBe(true);
  });
  it("renders Viewer expenses without write controls", async () => {
    db.session.role = "Viewer";
    await show();
    expect(screen.queryByRole("button", { name: "Log expense" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: /^(Edit|Delete) / }),
    ).toBeNull();
    expect(writes).toHaveLength(0);
  });
  it("handles an empty list and keeps a zero budget safe", async () => {
    db.expenses = [];
    db.budgets[0].amount = 0;
    await show();
    expect(await screen.findByText("No expenses found")).toBeTruthy();
    expect(
      screen
        .getByRole("progressbar", { name: "Budget committed" })
        .getAttribute("aria-valuenow"),
    ).toBe("0");
  });
  it("handles missing project currency without assuming USD", async () => {
    db.budgets = [];
    await show();
    expect(await screen.findByText(/No budget is configured/)).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Log expense" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
  it("handles list errors and retries", async () => {
    server.use(
      http.get("*/api/v1/projects/:projectId/expenses", () =>
        HttpResponse.json(
          { error: { code: "FAIL", message: "List unavailable." } },
          { status: 500 },
        ),
      ),
    );
    const { user } = await show();
    expect(await screen.findByText("List unavailable.")).toBeTruthy();
    server.resetHandlers();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("article", { name: "User research incentives" });
  });
  it("keeps the phone list in its own bounded scrolling container", async () => {
    await show();
    expect(screen.getByTestId("expense-scroll").className).toContain(
      "overflow-auto",
    );
    expect(screen.getByTestId("expense-scroll").className).toContain("min-h-0");
    expect(screen.getByTestId("board-shell").className).toContain(
      "overflow-hidden",
    );
  });
  it("refuses wrong and oversized receipts before upload", async () => {
    const { user } = await show();
    const form = await openForm(user);
    const input = form.getByLabelText("Receipt (optional)");
    fireEvent.change(input, {
      target: {
        files: [
          new File(["bad"], "bad.exe", { type: "application/octet-stream" }),
        ],
      },
    });
    expect(
      await form.findByText("Choose a JPEG, PNG, WebP image or PDF."),
    ).toBeTruthy();
    expect(writes).toHaveLength(0);
    const large = new File(["%PDF-1.7"], "large.pdf", {
      type: "application/pdf",
    });
    Object.defineProperty(large, "size", { value: 10485761 });
    fireEvent.change(input, { target: { files: [large] } });
    expect(
      await form.findByText("Choose a nonempty file up to 10 MB."),
    ).toBeTruthy();
    expect(writes).toHaveLength(0);
  });
  it("uploads a PDF with the expense and shows its icon and download link", async () => {
    const { user } = await show();
    const form = await openForm(user);
    await fill(form, user, "PDF purchase");
    await user.upload(
      form.getByLabelText("Receipt (optional)"),
      new File(["%PDF-1.7\nreceipt"], "receipt.pdf", {
        type: "application/pdf",
      }),
    );
    await form.findByRole("link", { name: "Download receipt.pdf" });
    await user.click(form.getByRole("button", { name: "Save expense" }));
    const card = await screen.findByRole("article", { name: "PDF purchase" });
    expect(
      await within(card).findByRole("link", { name: "Download receipt.pdf" }),
    ).toBeTruthy();
    expect(await within(card).findByText("PDF receipt")).toBeTruthy();
    expect(
      db.expenses.find((item) => item.note === "PDF purchase")?.receipt
        ?.mimeType,
    ).toBe("application/pdf");
  });
  it("shows a PNG thumbnail and removes it before submitting", async () => {
    const { user } = await show();
    const form = await openForm(user);
    await fill(form, user, "Image purchase");
    const bytes = Uint8Array.from(
      atob(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWQ0AAAAASUVORK5CYII=",
      ),
      (char) => char.charCodeAt(0),
    );
    await user.upload(
      form.getByLabelText("Receipt (optional)"),
      new File([bytes], "receipt.png", { type: "image/png" }),
    );
    expect(
      await form.findByRole("img", { name: "Receipt receipt.png" }),
    ).toBeTruthy();
    await user.click(form.getByRole("button", { name: "Remove receipt" }));
    expect(form.queryByRole("img")).toBeNull();
    await user.click(form.getByRole("button", { name: "Save expense" }));
    await screen.findByRole("article", { name: "Image purchase" });
    expect(
      db.expenses.find((item) => item.note === "Image purchase")?.receipt,
    ).toBeNull();
  });
});

describe("expense async state and receipts", () => {
  it("shows loading until a delayed list resolves", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get("*/api/v1/projects/:projectId/expenses", async () => {
        await gate;
        return undefined;
      }),
    );
    render(<App />);
    expect(
      await screen.findByRole("status", { name: "Loading expenses" }),
    ).toBeTruthy();
    release();
    expect(
      await screen.findByRole("article", { name: "User research incentives" }),
    ).toBeTruthy();
  });
  it("does not replace a newer filter with a slower old response", async () => {
    const { user } = await show();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get("*/api/v1/projects/:projectId/expenses", async ({ request }) => {
        if (new URL(request.url).searchParams.get("status") === "PENDING")
          await gate;
        return undefined;
      }),
    );
    await user.selectOptions(screen.getByLabelText("Status"), "PENDING");
    await screen.findByRole("status", { name: "Loading expenses" });
    await user.selectOptions(screen.getByLabelText("Status"), "APPROVED");
    await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(2));
    release();
    await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(2));
    expect(
      screen.queryByRole("article", { name: "User research incentives" }),
    ).toBeNull();
    expect(window.location.search).toContain("status=APPROVED");
  });
  it("sends only one request for simultaneous submissions", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.post("*/api/v1/projects/:projectId/expenses", async () => {
        await gate;
        return undefined;
      }),
    );
    const { user } = await show();
    const form = await openForm(user);
    await fill(form, user);
    fireEvent.submit(document.getElementById("expense-form")!);
    fireEvent.submit(document.getElementById("expense-form")!);
    await waitFor(() =>
      expect(writes.filter((item) => item.method === "POST")).toHaveLength(1),
    );
    release();
    await screen.findByRole("article", { name: "Team lunch" });
    expect(
      db.expenses.filter((item) => item.note === "Team lunch"),
    ).toHaveLength(1);
  });
  it("retains an uploaded image as a list thumbnail", async () => {
    const { user } = await show();
    const form = await openForm(user);
    await fill(form, user, "Receipt image");
    const bytes = Uint8Array.from(
      atob(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWQ0AAAAASUVORK5CYII=",
      ),
      (char) => char.charCodeAt(0),
    );
    await user.upload(
      form.getByLabelText("Receipt (optional)"),
      new File([bytes], "image.png", { type: "image/png" }),
    );
    await form.findByRole("img", { name: "Receipt image.png" });
    await user.click(form.getByRole("button", { name: "Save expense" }));
    const card = await screen.findByRole("article", { name: "Receipt image" });
    expect(
      (
        await within(card).findByRole("img", { name: "Receipt image.png" })
      ).getAttribute("src"),
    ).toContain("blob:receipt-");
  });
  it("shows over-budget remaining values without a broken progress bar", async () => {
    db.budgets[0].amount = 100;
    await show();
    expect(budget().getByText("-$646.00")).toBeTruthy();
    expect(
      screen
        .getByRole("progressbar", { name: "Budget committed" })
        .getAttribute("aria-valuenow"),
    ).toBe("100");
  });
});

describe("separate receipt save lifecycle", () => {
  const pdf = () =>
    new File(["%PDF-1.7\nreceipt"], "receipt.pdf", { type: "application/pdf" });
  it("retries a failed upload without creating a second expense", async () => {
    let attempts = 0;
    server.use(
      http.post("*/api/v1/expenses/:expenseId/receipt", async ({ request }) => {
        attempts++;
        if (attempts === 1) await request.formData();
        return attempts === 1
          ? HttpResponse.json(
              { error: { code: "FAIL", message: "Upload unavailable." } },
              { status: 503 },
            )
          : undefined;
      }),
    );
    const { user } = await show();
    const form = await openForm(user);
    await fill(form, user, "Retry receipt");
    await user.upload(form.getByLabelText("Receipt (optional)"), pdf());
    await form.findByRole("link", { name: "Download receipt.pdf" });
    await user.click(form.getByRole("button", { name: "Save expense" }));
    expect(
      await form.findByText(/Expense saved. The receipt could not be uploaded/),
    ).toBeTruthy();
    expect(
      db.expenses.filter((item) => item.note === "Retry receipt"),
    ).toHaveLength(1);
    await user.click(form.getByRole("button", { name: "Save expense" }));
    const card = await screen.findByRole("article", { name: "Retry receipt" });
    await within(card).findByRole("link", { name: "Download receipt.pdf" });
    expect(
      db.expenses.filter((item) => item.note === "Retry receipt"),
    ).toHaveLength(1);
    expect(attempts).toBe(2);
    expect(
      writes.filter(
        (item) => item.method === "POST" && item.path.endsWith("/expenses"),
      ),
    ).toHaveLength(1);
  });
  it("revokes local and downloaded object URLs on unmount", async () => {
    const { user, unmount } = await show();
    const form = await openForm(user);
    await fill(form, user, "Cleanup receipt");
    await user.upload(form.getByLabelText("Receipt (optional)"), pdf());
    const preview = await form.findByRole("link", {
      name: "Download receipt.pdf",
    });
    const local = preview.getAttribute("href");
    await user.click(form.getByRole("button", { name: "Save expense" }));
    const card = await screen.findByRole("article", {
      name: "Cleanup receipt",
    });
    const link = await within(card).findByRole("link", {
      name: "Download receipt.pdf",
    });
    const remote = link.getAttribute("href");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(local);
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(remote);
  });
  it("retains saved receipt metadata when editing fields without a replacement", async () => {
    const { user } = await show();
    const form = await openForm(user);
    await fill(form, user, "Retain receipt");
    await user.upload(form.getByLabelText("Receipt (optional)"), pdf());
    await form.findByRole("link", { name: "Download receipt.pdf" });
    await user.click(form.getByRole("button", { name: "Save expense" }));
    await screen.findByRole("article", { name: "Retain receipt" });
    await user.click(
      screen.getByRole("button", { name: "Edit Retain receipt" }),
    );
    const edit = within(screen.getByRole("dialog", { name: "Edit expense" }));
    await edit.findByRole("link", { name: "Download receipt.pdf" });
    await user.clear(edit.getByLabelText("Note"));
    await user.type(edit.getByLabelText("Note"), "Edited receipt");
    await user.click(edit.getByRole("button", { name: "Save expense" }));
    const card = await screen.findByRole("article", { name: "Edited receipt" });
    await within(card).findByRole("link", { name: "Download receipt.pdf" });
    expect(
      writes.filter((item) => item.path.endsWith("/receipt")),
    ).toHaveLength(1);
  });
});
