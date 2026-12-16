import { DropdownMenu, DropdownMenuItem } from '@/components/menu/DropdownMenu'
import { getAccessRequirementsPath } from '@/utils/places/AccessRequirementPlaceToken'
import { RestrictableObjectType, Team } from '@sage-bionetworks/synapse-client'
import { useNavigate } from 'react-router'

export const TEAM_ACTIONS_TEXT = 'Team Actions'
export const INVITE_USER_TEXT = 'Invite User'
export const EDIT_TEAM_TEXT = 'Edit Team'
export const DELETE_TEAM_TEXT = 'Delete Team'
export const LEAVE_TEAM_TEXT = 'Leave Team'
export const MANAGE_ACCESS_REQUIREMENTS_TEXT =
  '(ACT) Manage Access Requirements'
export const VIEW_ASSOCIATED_PROJECTS_TEXT = 'View Associated Projects'

export type TeamActionsMenuProps = {
  team: Team
  isMember: boolean
  isAdmin: boolean
  isACT: boolean
  onInvite: () => void
  onEdit: () => void
  onDelete: () => void
  onLeave: () => void
  onShowProjects: () => void
}

/** The "Team Actions" menu of the Team page; renders nothing for a viewer with no actions */
export default function TeamActionsMenu({
  team,
  isMember,
  isAdmin,
  isACT,
  onInvite,
  onEdit,
  onDelete,
  onLeave,
  onShowProjects,
}: TeamActionsMenuProps) {
  const navigate = useNavigate()
  const items: DropdownMenuItem[] = []
  if (isAdmin) {
    items.push(
      { text: INVITE_USER_TEXT, onClick: onInvite },
      { text: EDIT_TEAM_TEXT, onClick: onEdit },
      { text: DELETE_TEAM_TEXT, onClick: onDelete },
    )
  }
  if (isMember) {
    items.push({ text: LEAVE_TEAM_TEXT, onClick: onLeave })
  }
  if (isACT) {
    items.push({
      text: MANAGE_ACCESS_REQUIREMENTS_TEXT,
      onClick: () => {
        void navigate(
          getAccessRequirementsPath({
            id: team.id!,
            type: RestrictableObjectType.TEAM,
          }),
        )
      },
    })
  }
  if (isMember || isAdmin) {
    items.push({ text: VIEW_ASSOCIATED_PROJECTS_TEXT, onClick: onShowProjects })
  }
  if (items.length === 0) {
    return null
  }
  return (
    <DropdownMenu
      dropdownButtonText={TEAM_ACTIONS_TEXT}
      items={[items]}
      convertSingleItemToButton={false}
    />
  )
}
