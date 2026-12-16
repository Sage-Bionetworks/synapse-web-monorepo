import {
  Chip,
  ChipProps,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material'
import { TaskRun, TaskRunState } from '@sage-bionetworks/synapse-client'
import {
  TASK_RUN_OUTCOME_CONFIG,
  TASK_RUN_STATE_CONFIG,
} from '../utils/constants'

type ChipConfig = { label: string; color: ChipProps['color'] }

// A state or outcome that a newer server added is shown by its name
function getChipConfig<K extends string>(
  configs: Record<K, ChipConfig>,
  key: K | undefined,
): ChipConfig | undefined {
  if (key == null) {
    return undefined
  }
  return (
    (configs as Partial<Record<K, ChipConfig>>)[key] ?? {
      label: key,
      color: 'default',
    }
  )
}

/** A run's state and, once it has completed, its outcome. */
export function TaskRunStateChips(props: { run: TaskRun }) {
  const { state, outcome } = props.run
  const stateConfig = getChipConfig(TASK_RUN_STATE_CONFIG, state)
  const outcomeConfig = getChipConfig(TASK_RUN_OUTCOME_CONFIG, outcome)
  return (
    <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
      {stateConfig && (
        <Chip
          size="small"
          sx={{ fontWeight: 600 }}
          color={stateConfig.color}
          label={stateConfig.label}
          data-testid="task-run-state"
        />
      )}
      {outcomeConfig && (
        <Chip
          size="small"
          variant="outlined"
          sx={{ fontWeight: 600 }}
          color={outcomeConfig.color}
          label={outcomeConfig.label}
          data-testid="task-run-outcome"
        />
      )}
    </Stack>
  )
}

/** The progress and latest message an executor reported for a run; a completed run reads as complete. */
export function TaskRunProgress(props: { run: TaskRun }) {
  const { state, message } = props.run
  const progress =
    state === TaskRunState.COMPLETED ? 100 : (props.run.progress ?? 0)
  return (
    <Stack sx={{ gap: 0.5, minWidth: 160 }}>
      <LinearProgress
        variant="determinate"
        value={progress}
        aria-label={`${progress}% complete`}
      />
      <Typography variant="smallText1" sx={{ color: 'text.secondary' }}>
        {progress}%{message ? ` · ${message}` : ''}
      </Typography>
    </Stack>
  )
}
