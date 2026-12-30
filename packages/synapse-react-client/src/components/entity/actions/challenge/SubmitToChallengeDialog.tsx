import AvailableEvaluationQueueList from '@/components/ChallengeSubmission/AvailableEvaluationQueueList'
import SubmissionCommitList from '@/components/ChallengeSubmission/SubmissionCommitList'
import { ConfirmationButtons } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { DialogBase } from '@/components/DialogBase'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { useGetChallengeSubmissionTeams } from '@/synapse-queries/challenge/useChallengeTeams'
import { useGetEvaluationChallenge } from '@/synapse-queries/challenge/useGetEvaluationChallenge'
import { useGetDockerTags } from '@/synapse-queries/docker/useGetDockerTag'
import {
  useGetAvailableEvaluations,
  useGetTeamSubmissionEligibility,
  useSubmitToEvaluation,
} from '@/synapse-queries/evaluation/useEvaluationSubmission'
import { useGetCurrentUserProfile } from '@/synapse-queries/user/useUserBundle'
import { isVersionableEntity } from '@/utils/functions/EntityTypeUtils'
import { isDockerRepository } from '@/utils/types/IsType'
import {
  Alert,
  Button,
  FormLabel,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import {
  Evaluation,
  SynapseClientError,
  TeamSubmissionEligibility,
} from '@sage-bionetworks/synapse-client'
import {
  Direction,
  DockerCommit,
  Entity,
  SortBy,
} from '@sage-bionetworks/synapse-types'
import { ReactNode, useState } from 'react'
import RegisterChallengeTeamDialog from './RegisterChallengeTeamDialog'
import TeamSubmissionFields, {
  getEligibleContributorIds,
} from './TeamSubmissionFields'

export const SUBMIT_TO_CHALLENGE_TITLE = 'Submit to Challenge'
export const SELECT_COMMIT_PROMPT =
  'Select the commit below that you would like to submit:'
export const NO_COMMITS_SELECTED_MESSAGE = 'Please select a commit to submit.'
export const ZERO_COMMITS_ERROR =
  'This repository has no commits.  You must add at least one commit before submitting it to a challenge.'
export const SELECT_EVALUATIONS_LABEL =
  'Select the challenge(s) below that you would like to submit to'
export const SINGLE_EVALUATION_LABEL = 'Submitting to the following challenge'
export const SUBMISSION_NAME_LABEL = 'Submission name (optional)'
export const NOT_PARTICIPATING_MESSAGE =
  'You are not currently participating in an Evaluation/Challenge. Please join one and try again.'
export const NO_EVALUATION_SELECTED_MESSAGE =
  'Please select an evaluation and try again.'
export const getChallengeLookupErrorMessage = (message: string) =>
  `Error querying for associated challenge: ${message}`
export const PLEASE_SELECT_A_TEAM_MESSAGE = 'Please select a team.'
export const NO_ELIGIBLE_CONTRIBUTORS_MESSAGE =
  'No eligible contributors on the selected team.'
export const THANK_YOU_FOR_SUBMISSION_TITLE = 'Thank you for your submission!'
export const DEFAULT_SUBMISSION_RECEIPT_MESSAGE =
  'Your submission will be scored and results posted to the challenge leaderboard.'
export const NEXT_BUTTON_TEXT = 'Next'
export const SUBMIT_BUTTON_TEXT = 'Submit'
export const OK_BUTTON_TEXT = 'OK'

type SubmitStep =
  | { id: 'commit' }
  | { id: 'evaluation' }
  /** The evaluation queue belongs to a challenge, so the user may submit as a team */
  | { id: 'team'; evaluation: Evaluation; challengeId: string }
  | { id: 'submitted'; receiptMessage: string }

type TeamSubmission = {
  teamId: string
  eligibility: TeamSubmissionEligibility
}

/** An evaluation queue's own receipt message, unless it is missing or empty */
function getReceiptMessage(evaluation: Evaluation): string {
  if (!evaluation.submissionReceiptMessage) {
    return DEFAULT_SUBMISSION_RECEIPT_MESSAGE
  }
  return evaluation.submissionReceiptMessage
}

export type SubmitToChallengeDialogProps = {
  open: boolean
  onClose: () => void
  /** The file, record set or Docker repository to submit, at the version being shown */
  entity: Entity
}

/**
 * Submits an entity to one of the evaluation queues the user may submit to. A Docker repository
 * submission first picks a commit; a queue that belongs to a challenge lets the user submit with
 * one of their registered teams.
 */
export default function SubmitToChallengeDialog(
  props: SubmitToChallengeDialogProps,
) {
  const { open, onClose, entity } = props
  const dockerRepository = isDockerRepository(entity) ? entity : undefined
  const initialStep: SubmitStep = dockerRepository
    ? { id: 'commit' }
    : { id: 'evaluation' }

  const [step, setStep] = useState<SubmitStep>(initialStep)
  const [selectedCommit, setSelectedCommit] = useState<DockerCommit>()
  const [selectedEvaluation, setSelectedEvaluation] =
    useState<Evaluation | null>(null)
  const [submissionName, setSubmissionName] = useState('')
  // undefined until the user chooses: a team submission when they have a registered team
  const [submitAsTeamChoice, setSubmitAsTeamChoice] = useState<boolean>()
  // undefined until the user picks a team: their first registered team is preselected
  const [pickedTeamId, setPickedTeamId] = useState<string>()
  const [validationMessage, setValidationMessage] = useState<string>()
  const [isRegisteringTeam, setIsRegisteringTeam] = useState(false)

  const {
    data: currentUserProfile,
    isLoading: isProfileLoading,
    error: profileError,
  } = useGetCurrentUserProfile()

  const { data: firstCommitPage, error: commitsError } = useGetDockerTags(
    entity.id ?? '',
    0,
    1,
    SortBy.CREATED_ON,
    Direction.DESC,
    { enabled: open && !!dockerRepository },
  )
  const hasNoCommits = firstCommitPage?.results.length === 0

  const {
    data: evaluations,
    isLoading: isEvaluationsLoading,
    error: evaluationsError,
  } = useGetAvailableEvaluations(undefined, {
    enabled: open && step.id === 'evaluation',
  })

  // Looked up as soon as a queue is selected, so Next knows whether to ask for a team
  const {
    challenge,
    isLoading: isChallengeLoading,
    error: challengeError,
    refetch: refetchChallenge,
  } = useGetEvaluationChallenge(
    step.id === 'evaluation' ? selectedEvaluation : null,
  )

  const isTeamStep = step.id === 'team'
  const {
    teams,
    isLoading: isTeamsLoading,
    error: teamsError,
  } = useGetChallengeSubmissionTeams(
    isTeamStep ? step.challengeId : '',
    isTeamStep,
  )
  const submitAsTeam = submitAsTeamChoice ?? (!!teams && teams.length > 0)
  const selectedTeam =
    teams?.find(team => team.id === pickedTeamId) ?? teams?.[0]

  const teamStepEvaluationId = isTeamStep ? (step.evaluation.id ?? '') : ''
  const {
    data: eligibility,
    isLoading: isEligibilityLoading,
    error: eligibilityError,
  } = useGetTeamSubmissionEligibility(
    teamStepEvaluationId,
    selectedTeam?.id ?? '',
    {
      enabled:
        isTeamStep && submitAsTeam && !!selectedTeam && !!teamStepEvaluationId,
    },
  )

  const {
    mutate: submitToEvaluation,
    isPending: isSubmitting,
    error: submitError,
    reset: resetSubmission,
  } = useSubmitToEvaluation()

  // A sent submission cannot be withdrawn, so the dialog stays open until it settles
  function close() {
    if (isSubmitting) {
      return
    }
    setStep(initialStep)
    setSelectedCommit(undefined)
    setSelectedEvaluation(null)
    setSubmissionName('')
    setSubmitAsTeamChoice(undefined)
    setPickedTeamId(undefined)
    setValidationMessage(undefined)
    resetSubmission()
    onClose()
  }

  function submit(evaluation: Evaluation, teamSubmission?: TeamSubmission) {
    submitToEvaluation(
      {
        submission: {
          entityId: entity.id!,
          evaluationId: evaluation.id!,
          userId: currentUserProfile?.ownerId,
          versionNumber: isVersionableEntity(entity)
            ? entity.versionNumber
            : undefined,
          name: submissionName.trim() ? submissionName : undefined,
          dockerDigest: selectedCommit?.digest,
          teamId: teamSubmission?.teamId,
          contributors: teamSubmission
            ? new Set(
                getEligibleContributorIds(teamSubmission.eligibility).map(
                  principalId => ({ principalId }),
                ),
              )
            : undefined,
        },
        submissionEligibilityHash:
          teamSubmission?.eligibility.eligibilityStateHash,
      },
      {
        onSuccess: () =>
          setStep({
            id: 'submitted',
            receiptMessage: getReceiptMessage(evaluation),
          }),
      },
    )
  }

  function onCommitNext() {
    if (!selectedCommit) {
      setValidationMessage(NO_COMMITS_SELECTED_MESSAGE)
      return
    }
    setValidationMessage(undefined)
    setStep({ id: 'evaluation' })
  }

  async function onEvaluationNext() {
    if (!selectedEvaluation) {
      setValidationMessage(NO_EVALUATION_SELECTED_MESSAGE)
      return
    }
    setValidationMessage(undefined)
    // A failed lookup is not retried on its own, so Next looks the challenge up again
    const lookup = challengeError
      ? await refetchChallenge()
      : { challenge, error: null }
    if (lookup.error) {
      setValidationMessage(getChallengeLookupErrorMessage(lookup.error.message))
      return
    }
    if (lookup.challenge?.id) {
      setStep({
        id: 'team',
        evaluation: selectedEvaluation,
        challengeId: lookup.challenge.id,
      })
    } else if (lookup.challenge === null) {
      // Not a challenge's queue: there is no team to submit with
      submit(selectedEvaluation)
    }
  }

  function onTeamStepSubmit(evaluation: Evaluation) {
    setValidationMessage(undefined)
    if (!submitAsTeam) {
      submit(evaluation)
      return
    }
    if (!selectedTeam?.id) {
      setValidationMessage(PLEASE_SELECT_A_TEAM_MESSAGE)
      return
    }
    if (!eligibility || getEligibleContributorIds(eligibility).length === 0) {
      setValidationMessage(NO_ELIGIBLE_CONTRIBUTORS_MESSAGE)
      return
    }
    submit(evaluation, { teamId: selectedTeam.id, eligibility })
  }

  let content: ReactNode
  let actions: ReactNode
  switch (step.id) {
    case 'commit':
      content = (
        <>
          {commitsError && <ErrorBanner error={commitsError} />}
          {hasNoCommits ? (
            <Alert severity="error">{ZERO_COMMITS_ERROR}</Alert>
          ) : (
            <Stack spacing={2}>
              <Typography variant="body1">{SELECT_COMMIT_PROMPT}</Typography>
              {dockerRepository && (
                <SubmissionCommitList
                  repository={dockerRepository}
                  selectedCommit={selectedCommit}
                  onCommitChanged={commit => {
                    setSelectedCommit(commit)
                    setValidationMessage(undefined)
                  }}
                />
              )}
            </Stack>
          )}
        </>
      )
      actions = (
        <ConfirmationButtons
          onCancel={close}
          onConfirm={onCommitNext}
          confirmButtonProps={{
            children: NEXT_BUTTON_TEXT,
            disabled: hasNoCommits,
          }}
        />
      )
      break
    case 'evaluation': {
      // Next may submit at once, which needs the user's ID
      const isBusy = isChallengeLoading || isProfileLoading || isSubmitting
      content = (
        <EvaluationStepContent
          evaluations={evaluations}
          isLoading={isEvaluationsLoading}
          error={evaluationsError}
          // Stable, because the list reports its only queue as selected whenever this changes
          onSelectedEvaluationChange={setSelectedEvaluation}
          submissionName={submissionName}
          onSubmissionNameChange={setSubmissionName}
          onEnter={() => {
            if (!isBusy) {
              void onEvaluationNext()
            }
          }}
        />
      )
      actions = (
        <ConfirmationButtons
          onCancel={close}
          onConfirm={() => void onEvaluationNext()}
          cancelButtonProps={{ disabled: isSubmitting }}
          confirmButtonProps={{
            children: NEXT_BUTTON_TEXT,
            disabled: !evaluations || evaluations.length === 0,
            loading: isBusy,
          }}
        />
      )
      break
    }
    case 'team':
      content = (
        <>
          {isTeamsLoading && <SynapseSpinner />}
          {teamsError && <ErrorBanner error={teamsError} />}
          {teams && (
            <TeamSubmissionFields
              teams={teams}
              submitAsTeam={submitAsTeam}
              onSubmitAsTeamChange={choice => {
                setSubmitAsTeamChoice(choice)
                setValidationMessage(undefined)
              }}
              selectedTeam={selectedTeam}
              onSelectedTeamChange={teamId => {
                setPickedTeamId(teamId)
                setValidationMessage(undefined)
              }}
              eligibility={eligibility}
              isEligibilityLoading={isEligibilityLoading}
              eligibilityError={eligibilityError}
              onRegisterTeam={() => setIsRegisteringTeam(true)}
            />
          )}
        </>
      )
      actions = (
        <ConfirmationButtons
          onCancel={close}
          onConfirm={() => onTeamStepSubmit(step.evaluation)}
          cancelButtonProps={{ disabled: isSubmitting }}
          confirmButtonProps={{
            children: SUBMIT_BUTTON_TEXT,
            disabled:
              !teams ||
              isProfileLoading ||
              (submitAsTeam && isEligibilityLoading),
            loading: isSubmitting,
          }}
        />
      )
      break
    case 'submitted':
      content = <Typography variant="body1">{step.receiptMessage}</Typography>
      actions = (
        <Button variant="contained" onClick={close}>
          {OK_BUTTON_TEXT}
        </Button>
      )
      break
  }

  return (
    <>
      <DialogBase
        open={open}
        title={
          step.id === 'submitted'
            ? THANK_YOU_FOR_SUBMISSION_TITLE
            : SUBMIT_TO_CHALLENGE_TITLE
        }
        maxWidth={step.id === 'commit' ? 'md' : 'sm'}
        onCancel={close}
        content={
          <Stack spacing={2}>
            {content}
            {validationMessage && (
              <Alert severity="error">{validationMessage}</Alert>
            )}
            {profileError && <ErrorBanner error={profileError} />}
            {submitError && <ErrorBanner error={submitError} />}
          </Stack>
        }
        actions={actions}
      />
      {step.id === 'team' && (
        <RegisterChallengeTeamDialog
          open={isRegisteringTeam}
          onClose={() => setIsRegisteringTeam(false)}
          challengeId={step.challengeId}
        />
      )}
    </>
  )
}

type EvaluationStepContentProps = {
  evaluations?: Evaluation[]
  isLoading: boolean
  error: SynapseClientError | null
  onSelectedEvaluationChange: (evaluation: Evaluation | null) => void
  submissionName: string
  onSubmissionNameChange: (name: string) => void
  /** The user pressed Enter in the submission name */
  onEnter: () => void
}

function EvaluationStepContent(props: EvaluationStepContentProps) {
  const {
    evaluations,
    isLoading,
    error,
    onSelectedEvaluationChange,
    submissionName,
    onSubmissionNameChange,
    onEnter,
  } = props
  if (isLoading) {
    return <SynapseSpinner />
  }
  if (error) {
    return <ErrorBanner error={error} />
  }
  if (!evaluations || evaluations.length === 0) {
    return <Alert severity="info">{NOT_PARTICIPATING_MESSAGE}</Alert>
  }
  return (
    <Stack spacing={2}>
      <FormLabel>
        {evaluations.length > 1
          ? SELECT_EVALUATIONS_LABEL
          : SINGLE_EVALUATION_LABEL}
      </FormLabel>
      <AvailableEvaluationQueueList
        evaluations={evaluations}
        isSelectable
        onChangeSelectedEvaluation={onSelectedEvaluationChange}
      />
      <TextField
        label={SUBMISSION_NAME_LABEL}
        value={submissionName}
        onChange={e => onSubmissionNameChange(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            onEnter()
          }
        }}
        fullWidth
      />
    </Stack>
  )
}
