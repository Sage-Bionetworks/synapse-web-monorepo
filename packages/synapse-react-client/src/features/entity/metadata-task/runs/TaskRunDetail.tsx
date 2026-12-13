import { EntityLink } from '@/components/EntityLink'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import UserOrTeamChip from '@/features/curator/dashboard/components/UserOrTeamChip'
import { useGetTaskExecutor } from '@/synapse-queries/curation/executor/useTaskExecutor'
import { useGetCurationTaskRun } from '@/synapse-queries/curation/task/useTaskRun'
import { useGetFeatureFlag } from '@/synapse-queries/featureflags/useGetFeatureFlag'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import { formatOptionalDate } from '@/utils/functions/DateFormatter'
import ArrowBack from '@mui/icons-material/ArrowBack'
import { Box, Button, Link, Paper, Stack, Typography } from '@mui/material'
import {
  CurationTask,
  instanceOfExternalExecutionTaskProperties,
  TaskRun,
} from '@sage-bionetworks/synapse-client'
import { ReactNode } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router'
import {
  BACK_TO_RUNS_LABEL,
  RUN_AS_LABEL,
  TASK_RUN_FIELD_LABELS,
  TASK_RUN_TRIGGER_LABELS,
} from '../utils/constants'
import TaskRunEventTimeline from './TaskRunEventTimeline'
import { getTaskRunPath, getTaskRunsPath } from './taskRunPaths'
import { TaskRunProgress, TaskRunStateChips } from './TaskRunStatus'
import { getTraceId, getTraceUrl } from './traceContext'

function getInputRun(task: CurationTask | undefined) {
  const properties = task?.taskProperties
  if (
    properties == null ||
    !instanceOfExternalExecutionTaskProperties(properties) ||
    properties.inputTaskId == null
  ) {
    return undefined
  }
  return { taskId: properties.inputTaskId, runId: properties.inputRunId }
}

function Field(props: { label: string; children: ReactNode }) {
  return (
    <>
      <Typography variant="label" component="dt">
        {props.label}
      </Typography>
      <Box component="dd" sx={{ m: 0 }}>
        {props.children}
      </Box>
    </>
  )
}

/** The run's trace ID, linked to its executor's view of the trace when the executor has a trace URL template. */
function TraceField(props: { run: TaskRun }) {
  const { traceparent, executorId } = props.run
  const traceId = getTraceId(traceparent)
  const { data: executor } = useGetTaskExecutor(executorId ?? '', {
    enabled: traceId != null && executorId != null,
  })
  if (traceId == null) {
    return null
  }
  const traceUrl = getTraceUrl(executor?.traceUrlTemplate, traceparent)
  return (
    <Field label={TASK_RUN_FIELD_LABELS.traceparent}>
      {traceUrl ? (
        <Link href={traceUrl} target="_blank" rel="noopener noreferrer">
          {traceId}
        </Link>
      ) : (
        traceId
      )}
    </Field>
  )
}

export type TaskRunDetailProps = {
  taskId: number
  runId: number
}

/**
 * One run of a task: its state, outcome, progress, provenance, trace and events. It refreshes until
 * the run is COMPLETED or NEEDS_ATTENTION. A run started by a submission links to the stored
 * sidecar; a run of a chained task links to the run whose output is its input.
 */
export function TaskRunDetail(props: TaskRunDetailProps) {
  const { taskId, runId } = props
  const navigate = useNavigate()
  const { data, error } = useGetCurationTaskRun(taskId, runId)
  const showEvents = useGetFeatureFlag(FeatureFlagEnum.CURATION_TASK_EXECUTORS)

  if (error) {
    return <ErrorBanner error={error} />
  }
  if (!data?.run) {
    return <SynapseSpinner size={50} />
  }

  const { run, task } = data
  const inputRun = getInputRun(task)

  return (
    <Stack sx={{ gap: 3 }}>
      <Button
        variant="text"
        startIcon={<ArrowBack />}
        onClick={() => void navigate(getTaskRunsPath(taskId))}
        sx={{ alignSelf: 'flex-start' }}
      >
        {BACK_TO_RUNS_LABEL}
      </Button>
      <Paper sx={{ p: 3 }}>
        <Stack sx={{ gap: 2 }}>
          <Stack
            direction="row"
            sx={{ gap: 2, alignItems: 'center', flexWrap: 'wrap' }}
          >
            <Typography variant="headline2" component="h1">
              Run {run.runId}
            </Typography>
            <TaskRunStateChips run={run} />
          </Stack>
          <Typography variant="body1">{task?.dataType}</Typography>
          <TaskRunProgress run={run} />
          <Box
            component="dl"
            sx={{
              display: 'grid',
              gridTemplateColumns: 'max-content 1fr',
              columnGap: 3,
              rowGap: 1.5,
              alignItems: 'center',
              m: 0,
            }}
          >
            {run.trigger && (
              <Field label={TASK_RUN_FIELD_LABELS.trigger}>
                {TASK_RUN_TRIGGER_LABELS[run.trigger]}
              </Field>
            )}
            {run.submittedBy && (
              <Field label={TASK_RUN_FIELD_LABELS.submittedBy}>
                <UserOrTeamChip principalId={run.submittedBy} />
              </Field>
            )}
            {run.runAs && (
              <Field label={RUN_AS_LABEL}>
                <UserOrTeamChip principalId={run.runAs} />
              </Field>
            )}
            <Field label={TASK_RUN_FIELD_LABELS.executorId}>
              {run.executorId}
            </Field>
            {run.batchId && (
              <Field label={TASK_RUN_FIELD_LABELS.batchId}>{run.batchId}</Field>
            )}
            {run.submissionEntityId && (
              <Field label="Sidecar">
                <EntityLink
                  entity={run.submissionEntityId}
                  versionNumber={run.submissionVersionNumber}
                />
              </Field>
            )}
            {run.attestationTextVersion && (
              <Field label={TASK_RUN_FIELD_LABELS.attestationTextVersion}>
                {run.attestationTextVersion}
              </Field>
            )}
            {inputRun && (
              <Field label="Input">
                <Stack direction="row" sx={{ gap: 2 }}>
                  <Link
                    component={RouterLink}
                    to={getTaskRunsPath(inputRun.taskId)}
                  >
                    Task {inputRun.taskId}
                  </Link>
                  {inputRun.runId != null && (
                    <Link
                      component={RouterLink}
                      to={getTaskRunPath(inputRun.taskId, inputRun.runId)}
                    >
                      Run {inputRun.runId}
                    </Link>
                  )}
                </Stack>
              </Field>
            )}
            <Field label={TASK_RUN_FIELD_LABELS.createdOn}>
              {formatOptionalDate(run.createdOn)}
            </Field>
            <Field label={TASK_RUN_FIELD_LABELS.modifiedOn}>
              {formatOptionalDate(run.modifiedOn)}
            </Field>
            <TraceField run={run} />
          </Box>
        </Stack>
      </Paper>
      {showEvents && (
        <Paper sx={{ p: 3 }}>
          {/* Remounting when the run changes refetches its events, so the event that changed it shows */}
          <TaskRunEventTimeline key={run.modifiedOn} run={run} />
        </Paper>
      )}
    </Stack>
  )
}

export default TaskRunDetail
