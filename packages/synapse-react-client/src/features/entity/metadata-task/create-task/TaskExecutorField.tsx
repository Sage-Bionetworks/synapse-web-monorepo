import { TextField } from '@/components/TextField'
import { useGetTaskExecutor } from '@/synapse-queries/curation/executor/useTaskExecutor'
import { useGetOAuthClientExchangePolicy } from '@/synapse-queries/oauth/useOAuthClient'
import { Alert, AlertTitle, Chip, Skeleton, Stack } from '@mui/material'
import { useDebouncedState } from '@react-hookz/web'
import { useState } from 'react'
import {
  getTaskExecutorNotFoundMessage,
  TASK_EXECUTOR_NO_EXCHANGE_POLICY_MESSAGE,
  TASK_EXECUTOR_SCOPES_LABEL,
} from '../utils/constants'

export const TASK_EXECUTOR_LOOKUP_DEBOUNCE_MS = 500

export type TaskExecutorInput = ReturnType<typeof useTaskExecutorInput>

/**
 * The state of an executor ID input, the registration it names, and the exchange policy of that
 * registration's OAuth client, which holds the executor's scopes. The registration is looked up once
 * typing pauses, and is only reported for the ID currently entered, together with its policy, or null
 * when its client has none.
 */
export function useTaskExecutorInput(initialExecutorId: string) {
  const [executorId, setExecutorId] = useState(initialExecutorId)
  const [lookupId, setLookupId] = useDebouncedState(
    initialExecutorId.trim(),
    TASK_EXECUTOR_LOOKUP_DEBOUNCE_MS,
  )
  // The consent text quotes the registration and its client's scopes, so both are fetched afresh, not read from the cache
  const lookup = useGetTaskExecutor(lookupId, {
    enabled: lookupId !== '',
    staleTime: 0,
  })
  const isLookupCurrent = lookupId === executorId.trim()
  const registration = isLookupCurrent ? lookup.data : undefined
  const policyLookup = useGetOAuthClientExchangePolicy(
    registration?.oauthClientId ?? '',
    { enabled: registration?.oauthClientId != null, staleTime: 0 },
  )
  const policy = registration ? policyLookup.data : undefined

  function updateExecutorId(value: string) {
    setExecutorId(value)
    setLookupId(value.trim())
  }

  return {
    executorId,
    setExecutorId: updateExecutorId,
    executor: policy !== undefined ? registration : undefined,
    policy,
    isLoading:
      executorId.trim() !== '' &&
      (!isLookupCurrent || lookup.isLoading || policyLookup.isLoading),
    error: isLookupCurrent ? (lookup.error ?? policyLookup.error) : null,
  }
}

export type TaskExecutorFieldProps = {
  label: string
  description: string
  input: TaskExecutorInput
}

/** A required executor ID field with a preview of the registration it names and its scopes. */
export default function TaskExecutorField(props: TaskExecutorFieldProps) {
  const { label, description, input } = props
  const { executorId, setExecutorId, executor, policy, isLoading, error } =
    input

  return (
    <Stack sx={{ gap: 1 }}>
      <TextField
        label={label}
        description={description}
        fullWidth
        required
        value={executorId}
        onChange={e => setExecutorId(e.target.value)}
      />
      {isLoading && <Skeleton variant="rounded" height={64} />}
      {error?.status === 404 && (
        <Alert severity="warning">
          {getTaskExecutorNotFoundMessage(executorId.trim())}
        </Alert>
      )}
      {error && error.status !== 404 && (
        <Alert severity="error">{error.reason}</Alert>
      )}
      {executor && (
        <Alert severity={policy ? 'info' : 'warning'} icon={false}>
          <AlertTitle>{executor.description ?? executor.executorId}</AlertTitle>
          {policy ? (
            <Stack
              direction="row"
              sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}
            >
              {TASK_EXECUTOR_SCOPES_LABEL}
              {policy.maxScopes?.map(scope => (
                <Chip key={scope} size="small" label={scope} />
              ))}
            </Stack>
          ) : (
            TASK_EXECUTOR_NO_EXCHANGE_POLICY_MESSAGE
          )}
        </Alert>
      )}
    </Stack>
  )
}
