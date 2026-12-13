import {
  useCreateTaskExecutor,
  useGetTaskExecutor,
  useUpdateTaskExecutor,
} from '@/synapse-queries/curation/executor/useTaskExecutor'
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  FormControl,
  FormControlLabel,
  FormLabel,
  Link as MuiLink,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import {
  CirroLaunch,
  TaskExecutorRegistration,
  TaskExecutorRegistrationScopesEnum,
} from '@sage-bionetworks/synapse-client'
import { useGlobalIsEditingContext } from '@/utils/context/GlobalIsEditingContext'
import isEqual from 'lodash-es/isEqual'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ErrorBanner } from '../error/ErrorBanner'
import {
  getTaskPropertiesTypeLabel,
  NEW_TASK_EXECUTOR_SEGMENT,
  REGISTER_TASK_EXECUTOR_LABEL,
  TASK_EXECUTORS_PATH,
  TASK_PROPERTIES_TYPES,
} from './TaskExecutorTable'

/** The scopes an executor may be granted. The server rejects any other. */
export const TASK_EXECUTOR_SCOPE_OPTIONS = [
  TaskExecutorRegistrationScopesEnum.view,
  TaskExecutorRegistrationScopesEnum.download,
  TaskExecutorRegistrationScopesEnum.modify,
]

export const RESERVED_EXECUTOR_ID_MESSAGE = `"${NEW_TASK_EXECUTOR_SEGMENT}" is reserved and cannot be an executor ID.`

export const TRACE_URL_TEMPLATE_LABEL = 'Trace URL Template'
export const TRACE_URL_TEMPLATE_DESCRIPTION =
  "Optional. An https URL of the executor's trace view, where {traceId} is replaced with a run's W3C trace ID and {xrayTraceId} with the same ID in AWS X-Ray's form."

export const CIRRO_LAUNCH_URL_ONLY_NOTE =
  'Synapse uses only the launch URL today. It stores the other Cirro settings for a later sign-in to Cirro.'

type LaunchType = 'https' | 'cirro'

const CIRRO_FIELDS: {
  field: keyof CirroLaunch
  label: string
  required?: boolean
}[] = [
  { field: 'launchUrl', label: 'Launch URL', required: true },
  { field: 'cirroClientId', label: 'Cirro Client ID' },
  { field: 'loginUrl', label: 'Login URL' },
  { field: 'redirectUri', label: 'Redirect URI' },
  { field: 'projectId', label: 'Cirro Project ID' },
  { field: 'pipelineId', label: 'Pipeline ID' },
]

function renderChips(labels: string[]) {
  return (
    <Stack direction="row" sx={{ gap: 0.5 }}>
      {labels.map(label => (
        <Chip key={label} size="small" label={label} />
      ))}
    </Stack>
  )
}

function renderScopeChips(selected: unknown) {
  return renderChips(selected as string[])
}

function renderTaskTypeChips(selected: unknown) {
  return renderChips((selected as string[]).map(getTaskPropertiesTypeLabel))
}

type Draft = {
  executorId: string
  oauthClientId: string
  description: string
  launchType: LaunchType
  endpointUrl: string
  launch: Record<keyof CirroLaunch, string>
  scopes: TaskExecutorRegistrationScopesEnum[]
  supportedTaskProperties: string[]
  traceUrlTemplate: string
}

function toDraft(executor: TaskExecutorRegistration | undefined): Draft {
  const launch = executor?.launch
  return {
    executorId: executor?.executorId ?? '',
    oauthClientId: executor?.oauthClientId ?? '',
    description: executor?.description ?? '',
    launchType: launch ? 'cirro' : 'https',
    endpointUrl: executor?.endpointUrl ?? '',
    launch: {
      launchUrl: launch?.launchUrl ?? '',
      cirroClientId: launch?.cirroClientId ?? '',
      loginUrl: launch?.loginUrl ?? '',
      redirectUri: launch?.redirectUri ?? '',
      projectId: launch?.projectId ?? '',
      pipelineId: launch?.pipelineId ?? '',
    },
    scopes: executor?.scopes ?? [],
    supportedTaskProperties: executor?.supportedTaskProperties ?? [],
    traceUrlTemplate: executor?.traceUrlTemplate ?? '',
  }
}

function trimToUndefined(value: string) {
  return value.trim() || undefined
}

function toRegistration(draft: Draft): TaskExecutorRegistration {
  const isCirro = draft.launchType === 'cirro'
  return {
    executorId: draft.executorId.trim(),
    oauthClientId: draft.oauthClientId.trim(),
    description: trimToUndefined(draft.description),
    endpointUrl: isCirro ? undefined : draft.endpointUrl.trim(),
    launch: isCirro
      ? (Object.fromEntries(
          Object.entries(draft.launch).map(([field, value]) => [
            field,
            trimToUndefined(value),
          ]),
        ) as CirroLaunch)
      : undefined,
    scopes: draft.scopes,
    supportedTaskProperties: draft.supportedTaskProperties,
    traceUrlTemplate: trimToUndefined(draft.traceUrlTemplate),
  }
}

function isReservedExecutorId(executorId: string) {
  return executorId.trim() === NEW_TASK_EXECUTOR_SEGMENT
}

function isDraftValid(draft: Draft) {
  const url =
    draft.launchType === 'cirro' ? draft.launch.launchUrl : draft.endpointUrl
  return (
    !!draft.executorId.trim() &&
    !isReservedExecutorId(draft.executorId) &&
    !!draft.oauthClientId.trim() &&
    !!url.trim() &&
    draft.scopes.length > 0 &&
    draft.supportedTaskProperties.length > 0
  )
}

export type TaskExecutorEditorFormProps = {
  /** The registration to edit. Omit it to register a new executor. */
  executor?: TaskExecutorRegistration
  onSaved: (executor: TaskExecutorRegistration) => void
  onCancel: () => void
}

/**
 * The form that registers an executor or edits a registration. An executor is invoked at an https
 * endpoint, or launched on Cirro. A registration's executor ID and OAuth client cannot change.
 */
export function TaskExecutorEditorForm(props: TaskExecutorEditorFormProps) {
  const { executor, onSaved, onCancel } = props
  const isEditMode = executor != null
  const savedDraft = useMemo(() => toDraft(executor), [executor])
  const [draft, setDraft] = useState(savedDraft)
  // While the draft differs from the registration, the host asks before any navigation that would
  // discard it, including Cancel.
  const isDirty = !isEqual(draft, savedDraft)
  const { setIsEditing } = useGlobalIsEditingContext()
  useEffect(() => {
    setIsEditing(isDirty)
    return () => setIsEditing(false)
  }, [isDirty, setIsEditing])
  function handleSaved(saved: TaskExecutorRegistration) {
    // The host reads the editing state when the navigation starts, before this re-renders.
    setIsEditing(false)
    onSaved(saved)
  }
  const create = useCreateTaskExecutor({ onSuccess: handleSaved })
  const update = useUpdateTaskExecutor({ onSuccess: handleSaved })
  const { mutate: save, isPending, error } = isEditMode ? update : create

  function updateDraft(change: Partial<Draft>) {
    setDraft(current => ({ ...current, ...change }))
  }

  function updateLaunch(field: keyof CirroLaunch, value: string) {
    setDraft(current => ({
      ...current,
      launch: { ...current.launch, [field]: value },
    }))
  }

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" gutterBottom>
        {isEditMode ? 'Edit Task Executor' : 'Register Task Executor'}
      </Typography>
      <Divider sx={{ mb: 2 }} />
      <Stack sx={{ gap: 2 }}>
        <TextField
          label="Executor ID"
          value={draft.executorId}
          onChange={e => updateDraft({ executorId: e.target.value })}
          disabled={isEditMode}
          required
          size="small"
          fullWidth
          error={isReservedExecutorId(draft.executorId)}
          helperText={
            isReservedExecutorId(draft.executorId)
              ? RESERVED_EXECUTOR_ID_MESSAGE
              : undefined
          }
        />
        <TextField
          label="OAuth Client ID"
          value={draft.oauthClientId}
          onChange={e => updateDraft({ oauthClientId: e.target.value })}
          disabled={isEditMode}
          required
          size="small"
          fullWidth
          helperText="The verified OAuth client the executor exchanges a run's token with. It cannot be changed."
        />
        <TextField
          label="Description"
          value={draft.description}
          onChange={e => updateDraft({ description: e.target.value })}
          size="small"
          fullWidth
        />
        <FormControl>
          <FormLabel id="task-executor-launch-type">Launch Type</FormLabel>
          <RadioGroup
            row
            aria-labelledby="task-executor-launch-type"
            value={draft.launchType}
            onChange={e =>
              updateDraft({ launchType: e.target.value as LaunchType })
            }
          >
            <FormControlLabel
              value="https"
              control={<Radio />}
              label="https endpoint"
            />
            <FormControlLabel
              value="cirro"
              control={<Radio />}
              label="Cirro launch"
            />
          </RadioGroup>
        </FormControl>
        {draft.launchType === 'https' ? (
          <TextField
            label="Endpoint URL"
            value={draft.endpointUrl}
            onChange={e => updateDraft({ endpointUrl: e.target.value })}
            required
            size="small"
            fullWidth
            helperText="Synapse POSTs each run's task ID, run ID and subject token here."
          />
        ) : (
          <>
            <Alert severity="info">{CIRRO_LAUNCH_URL_ONLY_NOTE}</Alert>
            {CIRRO_FIELDS.map(({ field, label, required }) => (
              <TextField
                key={field}
                label={label}
                value={draft.launch[field]}
                onChange={e => updateLaunch(field, e.target.value)}
                required={required}
                size="small"
                fullWidth
              />
            ))}
          </>
        )}
        <TextField
          select
          label="Scopes"
          value={draft.scopes}
          onChange={e =>
            updateDraft({
              scopes: e.target
                .value as unknown as TaskExecutorRegistrationScopesEnum[],
            })
          }
          required
          size="small"
          fullWidth
          helperText="What the executor may do as a task's run-as user."
          slotProps={{
            select: {
              multiple: true,
              renderValue: renderScopeChips,
            },
          }}
        >
          {TASK_EXECUTOR_SCOPE_OPTIONS.map(scope => (
            <MenuItem key={scope} value={scope}>
              {scope}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Supported Task Types"
          value={draft.supportedTaskProperties}
          onChange={e =>
            updateDraft({
              supportedTaskProperties: e.target.value as unknown as string[],
            })
          }
          required
          size="small"
          fullWidth
          slotProps={{
            select: {
              multiple: true,
              renderValue: renderTaskTypeChips,
            },
          }}
        >
          {TASK_PROPERTIES_TYPES.map(({ concreteType, label }) => (
            <MenuItem key={concreteType} value={concreteType}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label={TRACE_URL_TEMPLATE_LABEL}
          value={draft.traceUrlTemplate}
          onChange={e => updateDraft({ traceUrlTemplate: e.target.value })}
          size="small"
          fullWidth
          helperText={TRACE_URL_TEMPLATE_DESCRIPTION}
        />
        {error && <Alert severity="error">{error.reason}</Alert>}
      </Stack>
      <Divider sx={{ my: 2 }} />
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
        <Button variant="outlined" onClick={onCancel} disabled={isPending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => save(toRegistration(draft))}
          disabled={!isDraftValid(draft)}
          loading={isPending}
        >
          {isEditMode ? 'Save Changes' : REGISTER_TASK_EXECUTOR_LABEL}
        </Button>
      </Box>
    </Paper>
  )
}

export type TaskExecutorEditorProps = Omit<
  TaskExecutorEditorFormProps,
  'executor'
> & {
  /** The ID of the registration to edit. Omit it to register a new executor. */
  executorId?: string
}

/** Loads the registration to edit, if any, and renders {@link TaskExecutorEditorForm}. */
export function TaskExecutorEditor(props: TaskExecutorEditorProps) {
  const { executorId, ...formProps } = props
  const { data: executor, error } = useGetTaskExecutor(executorId ?? '', {
    enabled: executorId != null,
  })
  if (executorId == null) {
    return <TaskExecutorEditorForm {...formProps} />
  }
  if (error) {
    return <ErrorBanner error={error} />
  }
  if (!executor) {
    return <Skeleton variant="rectangular" height={400} />
  }
  return <TaskExecutorEditorForm {...formProps} executor={executor} />
}

/**
 * Route element for registering an executor (no `executorId` param) or editing a registration.
 * Saving or cancelling returns to the executor list.
 */
export function TaskExecutorEditorRoute() {
  const { executorId } = useParams<{ executorId: string }>()
  const navigate = useNavigate()
  const goToList = () => void navigate(TASK_EXECUTORS_PATH)

  return (
    <>
      <MuiLink
        component={Link}
        to={TASK_EXECUTORS_PATH}
        sx={{ display: 'block', mb: 2 }}
      >
        Task Executors
      </MuiLink>
      <TaskExecutorEditor
        key={executorId ?? 'new'}
        executorId={executorId}
        onSaved={goToList}
        onCancel={goToList}
      />
    </>
  )
}

export default TaskExecutorEditorRoute
