import { TextField } from '@/components/TextField'
import { useGetTaskExecutor } from '@/synapse-queries/curation/executor/useTaskExecutor'
import { Alert, AlertTitle, Chip, Skeleton, Stack } from '@mui/material'
import { useDebouncedState } from '@react-hookz/web'
import { useState } from 'react'
import {
  getTaskExecutorNotFoundMessage,
  TASK_EXECUTOR_SCOPES_LABEL,
} from '../utils/constants'

export const TASK_EXECUTOR_LOOKUP_DEBOUNCE_MS = 500

export type TaskExecutorInput = ReturnType<typeof useTaskExecutorInput>

/**
 * The state of an executor ID input, and the registration it names. The registration is looked up
 * once typing pauses, and is only reported for the ID currently entered.
 */
export function useTaskExecutorInput(initialExecutorId: string) {
  const [executorId, setExecutorId] = useState(initialExecutorId)
  const [lookupId, setLookupId] = useDebouncedState(
    initialExecutorId.trim(),
    TASK_EXECUTOR_LOOKUP_DEBOUNCE_MS,
  )
  // The consent text quotes the registration's scopes, so it is fetched afresh, not read from the cache
  const lookup = useGetTaskExecutor(lookupId, {
    enabled: lookupId !== '',
    staleTime: 0,
  })
  const isLookupCurrent = lookupId === executorId.trim()

  function updateExecutorId(value: string) {
    setExecutorId(value)
    setLookupId(value.trim())
  }

  return {
    executorId,
    setExecutorId: updateExecutorId,
    executor: isLookupCurrent ? lookup.data : undefined,
    isLoading:
      executorId.trim() !== '' && (!isLookupCurrent || lookup.isLoading),
    error: isLookupCurrent ? lookup.error : null,
  }
}

export type TaskExecutorFieldProps = {
  label: string
  description: string
  input: TaskExecutorInput
}

/** A required executor ID field with a preview of the registration it names. */
export default function TaskExecutorField(props: TaskExecutorFieldProps) {
  const { label, description, input } = props
  const { executorId, setExecutorId, executor, isLoading, error } = input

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
        <Alert severity="info" icon={false}>
          <AlertTitle>{executor.description ?? executor.executorId}</AlertTitle>
          <Stack
            direction="row"
            sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}
          >
            {TASK_EXECUTOR_SCOPES_LABEL}
            {executor.scopes?.map(scope => (
              <Chip key={scope} size="small" label={scope} />
            ))}
          </Stack>
        </Alert>
      )}
    </Stack>
  )
}
