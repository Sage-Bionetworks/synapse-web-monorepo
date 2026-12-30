import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ProjectList } from '@/components/ProjectList/ProjectList'
import { Team } from '@sage-bionetworks/synapse-client'

export const getTeamProjectsTitle = (teamName: string) => `${teamName} Projects`

export type TeamProjectsDialogProps = {
  team: Team
  open: boolean
  onClose: () => void
}

/** The projects a team can access that the signed-in user can see; following a project closes the dialog */
export default function TeamProjectsDialog({
  team,
  open,
  onClose,
}: TeamProjectsDialogProps) {
  return (
    <ConfirmationDialog
      open={open}
      title={getTeamProjectsTitle(team.name ?? '')}
      content={
        open && (
          <ProjectList
            filter="TEAM"
            teamId={team.id}
            onProjectClick={onClose}
          />
        )
      }
      hasCancelButton={false}
      confirmButtonProps={{ children: 'Close' }}
      onConfirm={onClose}
      onCancel={onClose}
      maxWidth="md"
    />
  )
}
