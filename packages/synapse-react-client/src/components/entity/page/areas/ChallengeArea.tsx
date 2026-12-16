import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import SubmitToChallengeDialog from '@/components/entity/actions/challenge/SubmitToChallengeDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import EvaluationCard, {
  ExistingEvaluation,
} from '@/components/Evaluation/EvaluationCard'
import { EvaluationAclEditorDialog } from '@/components/Evaluation/EvaluationAclEditorDialog'
import EvaluationEditorPage from '@/components/Evaluation/EvaluationEditorPage'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { useGetShareableEvaluations } from '@/synapse-queries/entity/useGetShareableEvaluations'
import { useGlobalIsEditingContext } from '@/utils/context/GlobalIsEditingContext'
import {
  ChallengeAreaLocation,
  getChallengeAreaPath,
  parseChallengeToken,
} from '@/utils/places/ChallengePlaceToken'
import ArrowBack from '@mui/icons-material/ArrowBack'
import { Box, Link } from '@mui/material'
import { Evaluation } from '@sage-bionetworks/synapse-client'
import noop from 'lodash-es/noop'
import { useMemo, useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router'
import styles from './ChallengeArea.module.scss'
import ChallengePanel from './ChallengePanel'
import { EntityAreaProps } from './EntityAreaProps'
import areaStyles from './EntityAreas.module.scss'
import ProjectAreaMenu from './ProjectAreaMenu'

export const BACK_TO_CHALLENGE_TEXT = 'Back to Challenge'
const NEW_EVALUATION_EDITOR_KEY = 'newEvaluation'

/**
 * The Challenge tab: the project's challenge and the evaluation queues the user administers, or, as the URL names,
 * the editor of one of those queues or of a new one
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
  const { project } = target
  const projectId = project.id
  const navigate = useNavigate()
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

  return (
    <Box className={areaStyles.area}>
      <ProjectAreaMenu
        projectId={projectId}
        area="challenge"
        hostActions={hostActions}
      />
      <ChallengePanel
        projectId={projectId}
        projectName={project.name}
        canEditProject={project.bundle?.permissions.canEdit ?? false}
      />
      <ShareableEvaluationList projectId={projectId} />
    </Box>
  )
}

/** The evaluation queues of the project whose permissions the user may change, each with what the user may do to it */
function ShareableEvaluationList({ projectId }: { projectId: string }) {
  const navigate = useNavigate()
  // The editor saves through its own requests, so the queues are reloaded each time the list is shown again
  const {
    data: evaluations,
    isLoading,
    error,
  } = useGetShareableEvaluations(projectId, { refetchOnMount: 'always' })
  const [sharedEvaluation, setSharedEvaluation] = useState<Evaluation>()
  const [submittedEvaluationId, setSubmittedEvaluationId] = useState<string>()

  if (error) {
    return <ErrorBanner error={error} />
  }
  if (isLoading || !evaluations) {
    return <SynapseSpinner />
  }

  return (
    <>
      {evaluations.map(evaluation => (
        <EvaluationCard
          key={evaluation.id}
          // A stored queue always has these
          evaluation={evaluation as ExistingEvaluation}
          onEdit={() =>
            void navigate(
              getChallengeAreaPath(projectId, {
                view: 'editEvaluation',
                evaluationId: evaluation.id!,
              }),
            )
          }
          onModifyAccess={() => setSharedEvaluation(evaluation)}
          onSubmit={() => setSubmittedEvaluationId(evaluation.id)}
          // Deleting a queue refreshes the project's queue lists, this one included
          onDeleteSuccess={noop}
        />
      ))}
      {sharedEvaluation && (
        <EvaluationAclEditorDialog
          open
          evaluation={sharedEvaluation}
          onClose={() => setSharedEvaluation(undefined)}
        />
      )}
      {submittedEvaluationId && (
        <SubmitToChallengeDialog
          open
          onClose={() => setSubmittedEvaluationId(undefined)}
          evaluationIds={[submittedEvaluationId]}
        />
      )}
    </>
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
