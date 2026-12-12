import {
  getSubmitToTaskPath,
  getTaskRunsPath,
} from '@/features/entity/metadata-task/runs/taskRunPaths'
import {
  SUBMIT_BATCH_LABEL,
  VIEW_RUNS_LABEL,
} from '@/features/entity/metadata-task/utils/constants'
import { TaskRunStateChips } from '@/features/entity/metadata-task/runs/TaskRunStatus'
import { useGetLatestCurationTaskRun } from '@/synapse-queries/curation/task/useTaskRun'
import { useGetIsPrincipalIdUserOrMemberOfTeam } from '@/synapse-queries/team/useTeamMembers'
import { useGetCurrentUserProfile } from '@/synapse-queries/user/useUserBundle'
import {
  instanceOfUploadTaskProperties,
  TaskBundle,
} from '@sage-bionetworks/synapse-client'
import { useNavigate } from 'react-router'
import CurationTaskCardLayout, {
  deriveCardFields,
} from './CurationTaskCardLayout'
import NextStepButton from './NextStepButton'
import styles from './CurationTaskCard.module.scss'

export type ExecutorTaskCardProps = {
  taskBundle: TaskBundle
  taskType: string
}

/** Whether the current user is the task's assignee, or a member of the team assigned to it. */
function useIsAssignee(assigneePrincipalId: string | undefined) {
  const { data: currentUserProfile } = useGetCurrentUserProfile()
  const { data: isAssignee } = useGetIsPrincipalIdUserOrMemberOfTeam(
    currentUserProfile?.ownerId ?? '',
    assigneePrincipalId ?? '',
    { enabled: !!currentUserProfile?.ownerId && !!assigneePrincipalId },
  )
  return Boolean(isAssignee)
}

/**
 * Card for a task that a registered executor runs. The assignee of an Upload Task submits a batch
 * from it; for anyone else, and for any other task, the action button opens the task's runs. The card
 * shows the latest run's state, since a run does not change its task's status.
 */
export default function ExecutorTaskCard(props: ExecutorTaskCardProps) {
  const { taskBundle, taskType } = props
  const navigate = useNavigate()
  const task = taskBundle.task!
  const { title, description, principalIds } = deriveCardFields(task)
  const isAssignee = useIsAssignee(task.assigneePrincipalId)
  const { data: latestRun } = useGetLatestCurationTaskRun(task.taskId!)
  const canSubmit =
    isAssignee &&
    task.taskProperties != null &&
    instanceOfUploadTaskProperties(task.taskProperties)

  return (
    <CurationTaskCardLayout
      taskBundle={taskBundle}
      title={title}
      description={description}
      taskType={taskType}
      principalIds={principalIds}
      renderStatus={
        latestRun ? () => <TaskRunStateChips run={latestRun} /> : undefined
      }
      renderActionButton={({ expanded }) => (
        <NextStepButton
          className={styles.cardButton}
          buttonText={canSubmit ? SUBMIT_BATCH_LABEL : VIEW_RUNS_LABEL}
          onClick={() =>
            void navigate(
              canSubmit
                ? getSubmitToTaskPath(task.taskId!)
                : getTaskRunsPath(task.taskId!),
            )
          }
          expanded={expanded}
        />
      )}
    />
  )
}
