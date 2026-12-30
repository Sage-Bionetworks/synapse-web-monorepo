import AvailableEvaluationQueueList from '@/components/ChallengeSubmission/AvailableEvaluationQueueList'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import UserOrTeamBadge from '@/components/UserOrTeamBadge/UserOrTeamBadge'
import { useGetEntityEvaluations } from '@/synapse-queries/entity/useEntity'
import { useGetEntityChallenge } from '@/synapse-queries/entity/useGetEntityChallenge'
import { Box, Typography } from '@mui/material'
import { EntityAreaProps } from './EntityAreaProps'
import styles from './EntityAreas.module.scss'
import ProjectAreaMenu from './ProjectAreaMenu'

export const CHALLENGE_PARTICIPANTS_TITLE = 'Challenge Participants'
export const EVALUATION_QUEUES_TITLE = 'Evaluation Queues'

/** The Challenge tab: the tab's menu, the team of the project's challenge, if it has one, and its evaluation queues */
export default function ChallengeArea({ target }: EntityAreaProps) {
  const projectId = target.project.id
  // A project without a challenge answers 404: the tab then shows only its evaluation queues
  const { data: challenge } = useGetEntityChallenge(projectId)
  const evaluations = useGetEntityEvaluations(projectId)

  let evaluationQueues
  if (evaluations.error) {
    evaluationQueues = <ErrorBanner error={evaluations.error} />
  } else if (evaluations.isLoading) {
    evaluationQueues = <SynapseSpinner />
  } else {
    evaluationQueues = (
      <AvailableEvaluationQueueList
        evaluations={evaluations.data ?? []}
        isSelectable={false}
      />
    )
  }

  return (
    <Box className={styles.area}>
      <ProjectAreaMenu projectId={projectId} area="challenge" />
      {challenge?.participantTeamId && (
        <section className={styles.section}>
          <Typography variant="headline3" component="h4">
            {CHALLENGE_PARTICIPANTS_TITLE}
          </Typography>
          <UserOrTeamBadge principalId={challenge.participantTeamId} />
        </section>
      )}
      <section className={styles.section}>
        <Typography variant="headline3" component="h4">
          {EVALUATION_QUEUES_TITLE}
        </Typography>
        {evaluationQueues}
      </section>
    </Box>
  )
}
