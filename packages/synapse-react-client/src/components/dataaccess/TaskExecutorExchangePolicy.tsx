import {
  useDeleteOAuthClientExchangePolicy,
  useGetOAuthClientExchangePolicy,
  useUpdateOAuthClientExchangePolicy,
} from '@/synapse-queries/oauth/useOAuthClient'
import { useGlobalIsEditingContext } from '@/utils/context/GlobalIsEditingContext'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  Link as MuiLink,
  MenuItem,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import {
  OAuthClientTokenExchangePolicy,
  OAuthClientTokenExchangePolicyMaxScopesEnum,
} from '@sage-bionetworks/synapse-client'
import isEqual from 'lodash-es/isEqual'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ConfirmationDialog } from '../ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '../error/ErrorBanner'
import {
  EXCHANGE_POLICY_LIFETIMES,
  getLifetimeError,
  getNewPolicy,
  isPolicyDraftValid,
  LIFETIME_FIELDS,
  PolicyDraft,
  TASK_EXECUTOR_SCOPE_OPTIONS,
  toDraft,
  toPolicy,
} from './exchangePolicyDraft'
import { renderChips } from './TaskExecutorEditor'
import { TASK_EXECUTORS_PATH } from './TaskExecutorTable'

export const NO_EXCHANGE_POLICY_MESSAGE =
  "No policy: this client's runs need attention and it can't exchange tokens."
export const CREATE_EXCHANGE_POLICY_LABEL = 'Create Policy'
export const DELETE_EXCHANGE_POLICY_LABEL = 'Delete Policy'
export const MAX_SCOPES_LABEL = 'Scopes'
export const ALLOW_REFRESH_LABEL =
  'Return a refresh token with each access token'
export const ALLOW_EXECUTION_CONSENT_LABEL =
  "Let data managers consent to the client's runs acting as them"
export const EXCHANGE_POLICY_CONFLICT_MESSAGE =
  'Someone changed this policy since you opened it. Reload it to see their changes; yours here are discarded.'
export const RELOAD_EXCHANGE_POLICY_LABEL = 'Reload'

export function getExchangePolicyTitle(clientId: string) {
  return `Exchange Policy of OAuth Client ${clientId}`
}

function renderScopeChips(selected: unknown) {
  return renderChips(selected as string[])
}

export type ExchangePolicyFormProps = {
  /** The saved policy, or a new one to create. */
  policy: OAuthClientTokenExchangePolicy
  /** Whether `policy` is saved, so it can be deleted and is replaced by its etag. */
  isSaved: boolean
  onSaved: () => void
  onCancel: () => void
  /** Reads the saved policy again, after someone else changed it. */
  onReload: () => void
}

/** The form that writes an OAuth client's token exchange policy, or deletes it. */
export function ExchangePolicyForm(props: ExchangePolicyFormProps) {
  const { policy, isSaved, onSaved, onCancel, onReload } = props
  const savedDraft = useMemo(() => toDraft(policy), [policy])
  const [draft, setDraft] = useState(savedDraft)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  // While the draft differs from the saved policy, the host asks before any navigation that would
  // discard it, including Cancel.
  const isDirty = !isSaved || !isEqual(draft, savedDraft)
  const { setIsEditing } = useGlobalIsEditingContext()
  useEffect(() => {
    setIsEditing(isDirty)
    return () => setIsEditing(false)
  }, [isDirty, setIsEditing])
  const {
    mutate: save,
    isPending,
    error,
  } = useUpdateOAuthClientExchangePolicy({
    onSuccess: () => {
      // The host reads the editing state when the navigation starts, before this re-renders.
      setIsEditing(false)
      onSaved()
    },
  })
  const {
    mutate: deletePolicy,
    isPending: isDeletePending,
    error: deleteError,
    reset: resetDelete,
  } = useDeleteOAuthClientExchangePolicy({
    onSuccess: () => setIsConfirmingDelete(false),
  })

  function updateDraft(change: Partial<PolicyDraft>) {
    setDraft(current => ({ ...current, ...change }))
  }

  return (
    <Paper sx={{ p: 3 }}>
      <Stack sx={{ gap: 2 }}>
        <TextField
          select
          label={MAX_SCOPES_LABEL}
          value={draft.maxScopes}
          onChange={e =>
            updateDraft({
              maxScopes: e.target
                .value as unknown as OAuthClientTokenExchangePolicyMaxScopesEnum[],
            })
          }
          required
          size="small"
          fullWidth
          helperText="What the client's executors may do as a task's run-as user. Changing them withdraws data managers' consent to its runs."
          slotProps={{
            select: { multiple: true, renderValue: renderScopeChips },
          }}
        >
          {TASK_EXECUTOR_SCOPE_OPTIONS.map(scope => (
            <MenuItem key={scope} value={scope}>
              {scope}
            </MenuItem>
          ))}
        </TextField>
        {LIFETIME_FIELDS.map(field => {
          const { label, min, max, description } =
            EXCHANGE_POLICY_LIFETIMES[field]
          const lifetimeError = getLifetimeError(draft, field)
          return (
            <TextField
              key={field}
              type="number"
              label={label}
              value={draft[field]}
              onChange={e => updateDraft({ [field]: e.target.value })}
              required
              size="small"
              fullWidth
              error={lifetimeError != null}
              helperText={lifetimeError ?? description}
              slotProps={{ htmlInput: { min, max, step: 1 } }}
            />
          )
        })}
        <FormControlLabel
          control={
            <Checkbox
              checked={draft.allowRefresh}
              onChange={e => updateDraft({ allowRefresh: e.target.checked })}
            />
          }
          label={ALLOW_REFRESH_LABEL}
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={draft.allowExecutionConsent}
              onChange={e =>
                updateDraft({ allowExecutionConsent: e.target.checked })
              }
            />
          }
          label={ALLOW_EXECUTION_CONSENT_LABEL}
        />
        {error?.status === 409 ? (
          <Alert
            severity="warning"
            action={
              <Button color="inherit" onClick={onReload}>
                {RELOAD_EXCHANGE_POLICY_LABEL}
              </Button>
            }
          >
            {EXCHANGE_POLICY_CONFLICT_MESSAGE}
          </Alert>
        ) : (
          error && <Alert severity="error">{error.reason}</Alert>
        )}
      </Stack>
      <Divider sx={{ my: 2 }} />
      <Box sx={{ display: 'flex', gap: 1 }}>
        {isSaved && (
          <Button
            variant="outlined"
            color="error"
            onClick={() => {
              resetDelete()
              setIsConfirmingDelete(true)
            }}
          >
            {DELETE_EXCHANGE_POLICY_LABEL}
          </Button>
        )}
        <Box sx={{ flexGrow: 1 }} />
        <Button variant="outlined" onClick={onCancel} disabled={isPending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => save(toPolicy(draft, policy))}
          disabled={!isPolicyDraftValid(draft)}
          loading={isPending}
        >
          {isSaved ? 'Save Changes' : CREATE_EXCHANGE_POLICY_LABEL}
        </Button>
      </Box>
      <ConfirmationDialog
        open={isConfirmingDelete}
        title="Delete exchange policy"
        content={
          <Stack sx={{ gap: 2 }}>
            <Typography variant="body1">
              Delete the exchange policy of the OAuth client{' '}
              <strong>{policy.clientId}</strong>? Synapse then invokes none of
              its runs, and refuses its token exchange.
            </Typography>
            {deleteError && (
              <Alert severity="error">{deleteError.reason}</Alert>
            )}
          </Stack>
        }
        confirmButtonProps={{
          children: 'Delete',
          color: 'error',
          loading: isDeletePending,
        }}
        onConfirm={() => deletePolicy(policy.clientId!)}
        onCancel={() => setIsConfirmingDelete(false)}
      />
    </Paper>
  )
}

export type TaskExecutorExchangePolicyProps = Pick<
  ExchangePolicyFormProps,
  'onSaved' | 'onCancel'
> & {
  /** The ID of the OAuth client whose policy this is. */
  clientId: string
}

/**
 * The token exchange policy of an executor's OAuth client. A client with no policy takes part in
 * nothing, and its executors can't be registered, so this offers to create one.
 */
export function TaskExecutorExchangePolicy(
  props: TaskExecutorExchangePolicyProps,
) {
  const { clientId, ...formProps } = props
  const [isCreating, setIsCreating] = useState(false)
  const {
    data: policy,
    error,
    refetch,
  } = useGetOAuthClientExchangePolicy(clientId)

  if (error) {
    return <ErrorBanner error={error} />
  }
  if (policy === undefined) {
    return <Skeleton variant="rectangular" height={400} />
  }
  return (
    <Stack sx={{ gap: 2 }}>
      <Typography variant="h6" component="h2">
        {getExchangePolicyTitle(clientId)}
      </Typography>
      {policy || isCreating ? (
        <ExchangePolicyForm
          {...formProps}
          // A policy read again after a conflict starts a new draft
          key={policy?.etag}
          policy={policy ?? getNewPolicy(clientId)}
          isSaved={policy != null}
          onReload={() => void refetch()}
        />
      ) : (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" onClick={() => setIsCreating(true)}>
              {CREATE_EXCHANGE_POLICY_LABEL}
            </Button>
          }
        >
          {NO_EXCHANGE_POLICY_MESSAGE}
        </Alert>
      )}
    </Stack>
  )
}

/** Route element for an OAuth client's exchange policy. Saving or cancelling returns to the executor list. */
export function TaskExecutorExchangePolicyRoute() {
  const { clientId } = useParams<{ clientId: string }>()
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
      <TaskExecutorExchangePolicy
        key={clientId}
        clientId={clientId!}
        onSaved={goToList}
        onCancel={goToList}
      />
    </>
  )
}

export default TaskExecutorExchangePolicyRoute
