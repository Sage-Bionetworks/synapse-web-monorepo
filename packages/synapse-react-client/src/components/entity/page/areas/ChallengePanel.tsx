import EditChallengeTeamDialog from '@/components/entity/actions/challenge/EditChallengeTeamDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import UserOrTeamBadge from '@/components/UserOrTeamBadge/UserOrTeamBadge'
import { useGetEntityChallenge } from '@/synapse-queries/entity/useGetEntityChallenge'
import { Link, Paper, Typography } from '@mui/material'
import { useId, useState } from 'react'
import styles from './ChallengePanel.module.scss'

export const CHALLENGE_PANEL_TITLE = 'Challenge'
export const CHALLENGE_NAME_LABEL = 'Challenge Name'
export const CHALLENGE_ID_LABEL = 'Challenge ID'
export const TEAM_LABEL = 'Team'
export const REGISTERED_TEAM_TEXT = "Registered participant's team"
export const EDIT_TEAM_TEXT = 'Edit Team'

export type ChallengePanelProps = {
  projectId: string
  /** A challenge has no name of its own: it is shown under its project's */
  projectName: string
  /** Whether the user may edit the project, and so replace the challenge's participant team */
  canEditProject: boolean
}

/** The challenge associated with a project and its participant team; nothing when the project has no challenge */
export default function ChallengePanel(props: ChallengePanelProps) {
  const { projectId, projectName, canEditProject } = props
  const [isEditingTeam, setIsEditingTeam] = useState(false)
  const titleId = useId()
  const { data: challenge, isLoading, error } = useGetEntityChallenge(projectId)

  if (isLoading) {
    return <SynapseSpinner />
  }
  if (error) {
    return error.status === 404 ? null : <ErrorBanner error={error} />
  }
  if (!challenge) {
    return null
  }

  return (
    <Paper
      variant="outlined"
      component="section"
      aria-labelledby={titleId}
      className={styles.panel}
    >
      <Typography id={titleId} variant="headline3" component="h4">
        {CHALLENGE_PANEL_TITLE}
      </Typography>
      <dl className={styles.properties}>
        <dt className={styles.propertyName}>{CHALLENGE_NAME_LABEL}</dt>
        <dd className={styles.propertyValue}>{projectName}</dd>
        <dt className={styles.propertyName}>{CHALLENGE_ID_LABEL}</dt>
        <dd className={styles.propertyValue}>{challenge.id}</dd>
        <dt className={styles.propertyName}>{TEAM_LABEL}</dt>
        <dd className={styles.propertyValue}>
          <div className={styles.teamHeader}>
            <span>{REGISTERED_TEAM_TEXT}</span>
            {canEditProject && (
              <Link
                component="button"
                type="button"
                onClick={() => setIsEditingTeam(true)}
              >
                {EDIT_TEAM_TEXT}
              </Link>
            )}
          </div>
          {challenge.participantTeamId && (
            <UserOrTeamBadge principalId={challenge.participantTeamId} />
          )}
        </dd>
      </dl>
      {canEditProject && (
        <EditChallengeTeamDialog
          open={isEditingTeam}
          onClose={() => setIsEditingTeam(false)}
          challenge={challenge}
        />
      )}
    </Paper>
  )
}
