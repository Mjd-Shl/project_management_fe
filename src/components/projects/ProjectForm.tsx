import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ApiError } from '../../apis/client';
import {
  PROJECT_DESCRIPTION_MAX_LENGTH,
  PROJECT_KEY_MAX_LENGTH,
  PROJECT_NAME_MAX_LENGTH,
  projectEditSchema,
  projectSchema,
  suggestProjectKey,
} from '../../schemas/projects/projectSchema';
import type { ProjectFormProps, ProjectFormValues } from "../../types/projects";
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';

const projectFields = projectSchema.keyof().options

const defaultValues: ProjectFormValues = {
  name: '',
  key: '',
  color: '#1f72a8',
  description: '',
  memberIds: [],
}

export function ProjectForm({ project, members, onSubmit, onCancel, onSubmittingChange }: ProjectFormProps) {
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(project ? projectEditSchema : projectSchema),
    defaultValues: project
      ? {
          name: project.name,
          key: project.key,
          color: project.color,
          description: project.description,
          memberIds: project.members.map((member) => member.id),
        }
      : defaultValues,
  })
  const name = useWatch({ control, name: 'name' })
  const description = useWatch({ control, name: 'description' })
  const color = useWatch({ control, name: 'color' })
  const manuallyEditedKey = useRef(Boolean(project))
  const keyRegistration = register('key')

  useEffect(() => {
    if (!project && !manuallyEditedKey.current) {
      setValue('key', suggestProjectKey(name ?? ''), { shouldValidate: true })
    }
  }, [name, project, setValue])

  async function submit(values: ProjectFormValues) {
    onSubmittingChange(true)
    let succeeded = false
    try {
      await onSubmit({
        ...values,
        key: project ? project.key : values.key,
      })
      succeeded = true
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        for (const name of projectFields) {
          const messages = error.fields[name]
          if (messages?.length) setError(name, { message: messages.join(' ') })
        }
      }
      setError('root.server', {
        message: error instanceof Error ? error.message : 'The project could not be saved.',
      })
    } finally {
      if (!succeeded) onSubmittingChange(false)
    }
  }

  return (
    <form className="project-form" onSubmit={handleSubmit(submit)} noValidate>
      {errors.root?.server?.message && (
        <div className="form-alert" role="alert">{errors.root.server.message}</div>
      )}

      <label className="field">
        <span>Project name <span className="required">*</span></span>
        <input
          autoFocus
          placeholder="e.g. Product launch"
          maxLength={PROJECT_NAME_MAX_LENGTH}
          {...register('name')}
          aria-invalid={Boolean(errors.name)}
        />
        {errors.name && <span className="field-error">{errors.name.message}</span>}
      </label>

      <div className="field-row">
        <label className="field">
          <span>Project key <span className="required">*</span></span>
          <input
            placeholder="e.g. LAUNCH"
            maxLength={PROJECT_KEY_MAX_LENGTH}
            readOnly={Boolean(project)}
            {...keyRegistration}
            onChange={(event) => {
              manuallyEditedKey.current = true
              setValue(
                'key',
                suggestProjectKey(event.currentTarget.value),
                { shouldDirty: true, shouldValidate: true },
              )
            }}
            aria-invalid={Boolean(errors.key)}
          />
          <span className="field-hint">
            {project ? 'Project keys can’t be changed.' : 'Suggested from the project name.'}
          </span>
          {errors.key && <span className="field-error">{errors.key.message}</span>}
        </label>

        <label className="field color-field">
          <span>Project color <span className="required">*</span></span>
          <span className="color-control">
            <input type="color" aria-label="Choose project color" {...register('color')} />
            <span>{color?.toUpperCase()}</span>
          </span>
          {errors.color && <span className="field-error">{errors.color.message}</span>}
        </label>
      </div>

      <label className="field">
        <span>Description</span>
        <textarea
          rows={3}
          maxLength={PROJECT_DESCRIPTION_MAX_LENGTH}
          placeholder="What is this project about?"
          {...register('description')}
          aria-invalid={Boolean(errors.description)}
        />
        <span className="field-hint align-right">
          {description?.length ?? 0}/{PROJECT_DESCRIPTION_MAX_LENGTH}
        </span>
        {errors.description && (
          <span className="field-error">{errors.description.message}</span>
        )}
      </label>

      <fieldset className="member-picker">
        <legend>Project members</legend>
        {members.length === 0 ? (
          <p className="field-hint">No workspace members were returned by the API.</p>
        ) : (
          <div className="member-options">
            {members.map((member) => (
              <label className="member-option" key={member.id}>
                <input type="checkbox" value={member.id} {...register('memberIds')} />
                <Avatar name={member.name} src={member.avatarUrl ?? undefined} size="md" />
                <span>{member.name}</span>
              </label>
            ))}
          </div>
        )}
        {errors.memberIds && (
          <span className="field-error">{errors.memberIds.message}</span>
        )}
      </fieldset>

      <div className="dialog-actions">
        <Button
          variant="secondary"
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting} loadingLabel="Saving…">
          {project ? 'Save changes' : 'Create project'}
        </Button>
      </div>
    </form>
  )
}
