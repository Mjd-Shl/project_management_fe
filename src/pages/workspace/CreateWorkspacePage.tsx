import {
  WORKSPACE_INVITATION_MAX_COUNT,
  WORKSPACE_NAME_MAX_LENGTH,
  invitationListSchema,
  workspaceNameSchema,
} from "../../schemas/workspaces/workspaceSchema";
import { ArrowLeft, Plus, X } from "../../assets/icons";
import type { FormEvent } from "react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ApiError } from "../../apis/client";
import { createWorkspace, inviteToWorkspace } from "../../apis/workspaces/workspacesApi";
import logo from "../../assets/taskline-logo.svg";
import { Button } from "../../components/ui/Button";
import { IconButton } from "../../components/ui/IconButton";
import { Input } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { useWorkspaces } from "../../hooks/workspaces/useWorkspaces";


function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export default function CreateWorkspacePage() {
  const { workspaces, loaded, reload } = useWorkspaces();
  const navigate = useNavigate();
  const firstRun = loaded && workspaces.length === 0;

  const [name, setName] = useState("");
  const [nameError, setNameError] = useState("");
  const [emails, setEmails] = useState<string[]>([""]);
  const [inviteError, setInviteError] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function setEmail(index: number, value: string) {
    setEmails((current) => current.map((email, i) => (i === index ? value : email)));
  }
  function removeEmail(index: number) {
    setEmails((current) => (current.length === 1 ? [""] : current.filter((_, i) => i !== index)));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsedName = workspaceNameSchema.safeParse(name);
    const invitations = invitationListSchema.safeParse(emails);
    setNameError(parsedName.success ? "" : parsedName.error.issues[0].message);
    setInviteError(invitations.success ? "" : invitations.error.issues[0].message);
    setFormError("");
    if (!parsedName.success || !invitations.success) return;

    setSubmitting(true);
    try {
      const created = await createWorkspace(parsedName.data);
      if (invitations.data.length) {
        const result = await inviteToWorkspace(created.id, invitations.data);
        if (result.invited > 0) {
          toast.success(
            result.invited === 1
              ? "Invited 1 person as a member."
              : `Invited ${result.invited} people as members.`,
          );
        }
        if (result.failed.length) {
          toast.error(`${created.name} was created, but these invitations failed: ${result.failed.join(", ")}`);
        }
      }
      await reload();
      toast.success(`${created.name} is ready.`);
      await navigate(`/w/${encodeURIComponent(created.id)}`, { replace: true });
    } catch (caught) {
      if (caught instanceof ApiError && caught.fields?.name?.length) {
        setNameError(caught.fields.name[0]);
      } else {
        setFormError(errorMessage(caught));
      }
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center bg-canvas px-4 py-10 sm:justify-center sm:py-12">
      <main className="w-full max-w-120">
        {loaded && !firstRun && (
          <Link
            to="/"
            className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            Back to my workspace
          </Link>
        )}

        <div className="rounded-dialog border border-line bg-surface p-6 shadow-card sm:p-8">
          <img src={logo} alt="" width={36} height={36} />
          {loaded ? (
            <h1 className="mt-4 text-title font-semibold tracking-[-.02em]">
              {firstRun ? "Create your first workspace" : "Create a workspace"}
            </h1>
          ) : (
            // Hold the heading until the list arrives: only then do we know
            // whether this is the user's first workspace.
            <Skeleton className="mt-4 h-8 w-3/5" />
          )}
          <p className="mt-1 text-sm text-ink-3">
            A workspace holds your team’s projects, boards and budgets.
          </p>

          <form onSubmit={(event) => void submit(event)} noValidate className="mt-6 flex flex-col gap-5">
            <Input
              label="Workspace name"
              placeholder="e.g. Atlas Studio"
              value={name}
              onChange={(event) => setName(event.target.value)}
              error={nameError}
              maxLength={WORKSPACE_NAME_MAX_LENGTH}
              autoFocus
            />

            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-medium text-ink-2">
                Invite teammates <span className="font-normal text-ink-3">(optional)</span>
              </legend>
              <p className="text-cap text-ink-3">They’ll join this workspace as members.</p>
              {emails.map((email, index) => (
                <div key={index} className="flex items-center gap-2">
                  <div className="flex-1">
                    <Input
                      type="email"
                      placeholder="name@company.com"
                      value={email}
                      onChange={(event) => setEmail(index, event.target.value)}
                      aria-label={`Teammate email ${index + 1}`}
                    />
                  </div>
                  {(emails.length > 1 || email) && (
                    <IconButton
                      icon={<X size={15} />}
                      label={`Remove email ${index + 1}`}
                      onClick={() => removeEmail(index)}
                    />
                  )}
                </div>
              ))}
              {inviteError && (
                <p className="text-cap font-medium text-negative" role="alert">{inviteError}</p>
              )}
              {emails.length < WORKSPACE_INVITATION_MAX_COUNT && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="self-start"
                  onClick={() => setEmails((current) => [...current, ""])}
                >
                  <Plus size={15} aria-hidden="true" />
                  Add another
                </Button>
              )}
            </fieldset>

            {formError && (
              <p role="alert" className="rounded-control bg-negative-soft px-3 py-2.5 text-sm text-negative">
                {formError}
              </p>
            )}

            <Button type="submit" size="lg" loading={submitting} className="w-full">
              Create workspace
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
