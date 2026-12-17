import type { components } from "../schema";
import type { BoardTask } from "../../types/board";
type S = components["schemas"];
export function createSeed() {
  const members: S["Member"][] = [
    { id: "ali", name: "Ali Hammoud", avatarUrl: null },
    { id: "maya", name: "Maya Khoury", avatarUrl: null },
    { id: "omar", name: "Omar Haddad", avatarUrl: null },
  ];
  const projects: Omit<S["Project"], "openTaskCount" | "progress">[] = [
    {
      id: "website-redesign",
      workspaceId: "atlas-studio",
      name: "Website redesign",
      key: "WEB",
      color: "#6965db",
      description:
        "Redesign the Atlas Studio portfolio and improve the client enquiry experience.",
      members,
      archived: false,
    },
  ];
  const columns: S["Column"][] = [
    "Backlog",
    "In progress",
    "Review",
    "Done",
  ].map((name, position) => ({
    id: `column-${position}`,
    projectId: projects[0].id,
    name,
    position,
    isDone: position === 3,
  }));
  const tasks: (S["Task"] & Partial<BoardTask>)[] = [
    "Audit existing pages",
    "Interview clients",
    "Map navigation",
    "Design homepage",
    "Build design tokens",
    "Create project gallery",
    "Write studio story",
    "Build enquiry form",
    "Check accessibility",
    "Review mobile layouts",
    "Optimize images",
    "Launch website",
  ].map((title, i) => ({
    id: `task-${i + 1}`,
    projectId: projects[0].id,
    title,
    description: `${title} for the Atlas Studio website launch.`,
    columnId: columns[Math.floor(i / 3)].id,
    assigneeId: members[i % 3].id,
    dueDate: `2026-12-${String(i + 1).padStart(2, "0")}`,
    completedAt:
      i >= 9
        ? new Date(Date.now() - (i - 8) * 24 * 60 * 60 * 1000).toISOString()
        : null,
    reference: `WEB-${18 + i}`,
    priority: (["HIGH", "MEDIUM", "LOW", "HIGHEST", "LOWEST"] as const)[
      i % 5
    ],
    labels: [i % 2 ? "Frontend" : "Design"],
    assigneeIds: [members[i % 3].id],
    checklist:
      i % 3 === 0
        ? [
            { id: `check-${i}-1`, text: "Prepare", done: true },
            { id: `check-${i}-2`, text: "Review", done: false },
          ]
        : [],
  }));
  return {
    attachments: [
      {
        id: "attachment-seed",
        taskId: "task-1",
        name: "brief.pdf",
        mimeType: "application/pdf",
        size: 8,
        createdById: "maya",
        createdAt: "2026-11-27T10:00:00Z",
      },
    ] as S["TaskAttachment"][],
    attachmentFiles: new Map<string, { bytes: number[]; mimeType: string }>([
      [
        "attachment-seed",
        {
          bytes: Array.from(new TextEncoder().encode("%PDF-1.7")),
          mimeType: "application/pdf",
        },
      ],
    ]),
    activity: [
      {
        id: "activity-1",
        taskId: "task-1",
        actorId: "ali",
        message: "Created the task.",
        createdAt: "2026-11-26T09:00:00Z",
      },
    ] as S["TaskActivity"][],
    labels: [
      { id: "label-design", name: "Design" },
      { id: "label-frontend", name: "Frontend" },
      { id: "label-bug", name: "Bug" },
    ] as S["WorkspaceLabel"][],
    session: {
      active: true,
      userId: "ali",
      role: (["Owner", "Admin", "Member", "Viewer"].includes(import.meta.env.VITE_MOCK_ROLE)
        ? import.meta.env.VITE_MOCK_ROLE : "Member") as "Owner" | "Admin" | "Member" | "Viewer",
    },
    comments: [
      {
        id: "comment-1",
        taskId: "task-1",
        authorId: "maya",
        body: "The page inventory is ready for review.",
        createdAt: "2026-11-27T09:00:00Z",
      },
    ] as S["Comment"][],
    // The signed-in user is OWNER of Atlas Studio and a plain MEMBER of
    // Nimbus Field, so both sides of the role-gated settings UI are reachable.
    workspaces: [
      { id: "atlas-studio", name: "Atlas Studio", role: "OWNER" },
      { id: "nimbus-field", name: "Nimbus Field", role: "MEMBER" },
    ] as S["Workspace"][],
    invitations: [] as {
      workspaceId: string;
      email: string;
      role: S["WorkspaceRole"];
    }[],
    members,
    projects,
    columns,
    tasks,
    budgets: [
      {
        id: "budget-1",
        projectId: projects[0].id,
        amount: 1500000,
        currency: "USD",
      },
    ] as S["Budget"][],
    receiptFiles: new Map<string, { bytes: Uint8Array; mimeType: string }>(),
    // Mock-only audit data for CSV; seeded approvals have no known reviewer.
    expenseApprovers: {} as Record<string, string>,
    expenses: [
      {
        id: "expense-1",
        projectId: projects[0].id,
        note: "User research incentives",
        amountCents: 45000,
        spentOn: "2026-11-25",
        category: "OTHER",
        status: "PENDING",
        createdById: "ali",
        currency: "USD",
        receipt: null,
      },
      {
        id: "expense-2",
        projectId: projects[0].id,
        note: "Font license",
        amountCents: 12000,
        spentOn: "2026-11-26",
        category: "SOFTWARE",
        status: "APPROVED",
        createdById: "maya",
        currency: "USD",
        receipt: null,
      },
      {
        id: "expense-3",
        projectId: projects[0].id,
        note: "Client meeting travel",
        amountCents: 2700,
        spentOn: "2026-12-02",
        category: "TRAVEL",
        status: "PENDING",
        createdById: "maya",
        currency: "USD",
        receipt: null,
      },
      {
        id: "expense-4",
        projectId: projects[0].id,
        note: "Duplicate subscription",
        amountCents: 999,
        spentOn: "2026-12-03",
        category: "SOFTWARE",
        status: "REJECTED",
        createdById: "ali",
        currency: "USD",
        receipt: null,
      },
      {
        id: "expense-5",
        projectId: projects[0].id,
        note: "Equipment supplies",
        amountCents: 5000,
        spentOn: "2026-12-04",
        category: "HARDWARE",
        status: "APPROVED",
        createdById: "ali",
        currency: "USD",
        receipt: null,
      },
    ] as S["Expense"][],
  };
}
