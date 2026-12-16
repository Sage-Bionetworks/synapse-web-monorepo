import AvailableEvaluationQueueList from '@/components/ChallengeSubmission/AvailableEvaluationQueueList'
import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import EvaluationEditorPage from '@/components/Evaluation/EvaluationEditorPage'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import UserOrTeamBadge from '@/components/UserOrTeamBadge/UserOrTeamBadge'
import { useGetEntityEvaluations } from '@/synapse-queries/entity/useEntity'
import { useGetEntityChallenge } from '@/synapse-queries/entity/useGetEntityChallenge'
import { useGlobalIsEditingContext } from '@/utils/context/GlobalIsEditingContext'
import {
  ChallengeAreaLocation,
  getChallengeAreaPath,
  parseChallengeToken,
} from '@/utils/places/ChallengePlaceToken'
import ArrowBack from '@mui/icons-material/ArrowBack'
import { Box, Link, Typography } from '@mui/material'
import { useMemo, useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router'
import styles from './ChallengeArea.module.scss'
import { EntityAreaProps } from './EntityAreaProps'
import areaStyles from './EntityAreas.module.scss'
import ProjectAreaMenu from './ProjectAreaMenu'

export const BACK_TO_CHALLENGE_TEXT = 'Back to Challenge'
export const CHALLENGE_PARTICIPANTS_TITLE = 'Challenge Participants'
export const EVALUATION_QUEUES_TITLE = 'Evaluation Queues'
const NEW_EVALUATION_EDITOR_KEY = 'newEvaluation'

/**
 * The Challenge tab: the team of the project's challenge, if it has one, and its evaluation queues, or, as the URL
 * names, the editor of one of those queues or of a new one
 */
export default function ChallengeArea({ target }: EntityAreaProps) {
  const projectId = target.project.id
  const location = parseChallengeToken(target.areaToken)
  if (location.view === 'challenge') {
    return <ChallengeOverview target={target} />
  }
  return <ChallengeEvaluationEditor projectId={projectId} location={location} />
}

function ChallengeOverview({ target }: EntityAreaProps) {
  const projectId = target.project.id
  const navigate = useNavigate()
  // A project without a challenge answers 404: the tab then shows only its evaluation queues
  const { data: challenge } = useGetEntityChallenge(projectId)
  const evaluations = useGetEntityEvaluations(projectId)
  const hostActions = useMemo<EntityActionConfigurationMap>(
    () => ({
      ADD_EVALUATION_QUEUE: {
        onClick: () =>
          void navigate(
            getChallengeAreaPath(projectId, { view: 'createEvaluation' }),
          ),
      },
    }),
    [navigate, projectId],
  )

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
    <Box className={areaStyles.area}>
      <ProjectAreaMenu
        projectId={projectId}
        area="challenge"
        hostActions={hostActions}
      />
      {challenge?.participantTeamId && (
        <section className={areaStyles.section}>
          <Typography variant="headline3" component="h4">
            {CHALLENGE_PARTICIPANTS_TITLE}
          </Typography>
          <UserOrTeamBadge principalId={challenge.participantTeamId} />
        </section>
      )}
      <section className={areaStyles.section}>
        <Typography variant="headline3" component="h4">
          {EVALUATION_QUEUES_TITLE}
        </Typography>
        {evaluationQueues}
      </section>
    </Box>
  )
}

type ChallengeEvaluationEditorProps = {
  projectId: string
  location: Exclude<ChallengeAreaLocation, { view: 'challenge' }>
}

/** The editor of one of the project's queues, or of a new one, with the way back to the tab */
function ChallengeEvaluationEditor(props: ChallengeEvaluationEditorProps) {
  const { projectId, location } = props
  const navigate = useNavigate()
  const { setIsEditing } = useGlobalIsEditingContext()
  const challengePath = getChallengeAreaPath(projectId)
  const evaluationId =
    location.view === 'editEvaluation' ? location.evaluationId : undefined
  // The queue created in this editor, which the URL names once it is saved
  const [createdEvaluationId, setCreatedEvaluationId] = useState<string>()
  // Each queue gets its own editor, which starts from the queue; a new queue keeps its editor (and its saved
  // message) once the URL names it
  const editorKey =
    evaluationId && evaluationId !== createdEvaluationId
      ? evaluationId
      : NEW_EVALUATION_EDITOR_KEY

  return (
    <Box className={areaStyles.area}>
      <Link
        component={RouterLink}
        to={challengePath}
        className={styles.backLink}
      >
        <ArrowBack fontSize="small" />
        {BACK_TO_CHALLENGE_TEXT}
      </Link>
      <EvaluationEditorPage
        key={editorKey}
        evaluationId={evaluationId}
        entityId={evaluationId ? undefined : projectId}
        onSaveSuccess={savedEvaluationId => {
          if (!evaluationId) {
            setCreatedEvaluationId(savedEvaluationId)
            // The editor clears its unsaved changes only once it renders again, after the URL has changed
            setIsEditing(false)
            void navigate(
              getChallengeAreaPath(projectId, {
                view: 'editEvaluation',
                evaluationId: savedEvaluationId,
              }),
              { replace: true },
            )
          }
        }}
        onDeleteSuccess={() => {
          // The deleted queue's unsaved changes are gone with it
          setIsEditing(false)
          void navigate(challengePath)
        }}
      />
    </Box>
  )
}
