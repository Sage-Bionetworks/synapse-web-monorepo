import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { UserCard } from '@/components/UserCard/UserCard'
import { MenuAction } from '@/components/UserCard/UserCardContextMenu'
import { useDeleteTeamMembership } from '@/synapse-queries/team/useTeamMembers'
import { useSetTeamMemberIsAdmin } from '@/synapse-queries/team/useSetTeamMemberIsAdmin'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { getPrincipalDisplayName } from '@/utils/functions/getPrincipalDisplayName'
import { getProfilePlacePath } from '@/utils/places/ProfilePlaceToken'
import { MEDIUM_USER_CARD } from '@/utils/SynapseConstants'
import { TeamMember } from '@sage-bionetworks/synapse-client'
import { UserProfile } from '@sage-bionetworks/synapse-types'
import { useState } from 'react'

export const MAKE_TEAM_MANAGER_TEXT = 'Make Team Manager'
export const MAKE_TEAM_MEMBER_TEXT = 'Make Team Member'
export const REMOVE_MEMBER_TEXT = 'Remove'
export const REMOVE_MEMBER_TITLE = 'Remove Member?'
export const getRemoveMemberPrompt = (displayName: string) =>
  `${displayName} will lose access to resources shared with the team.  Are you sure?`
export const MEMBER_UPDATED_TEXT = 'Successfully updated the team member'
export const MEMBER_REMOVED_TEXT = 'Successfully removed the member'

export type TeamMemberCardProps = {
  teamId: string
  teamMember: TeamMember
  /** The member's profile, with its picture's `clientPreSignedURL` when it has one */
  userProfile: UserProfile
  /** Whether the viewer manages the team, so may change or remove the member */
  isViewerAdmin: boolean
}

/** A team member's card, without the member's email for anonymous viewers; a team manager can make the member a manager or member, or remove them */
export default function TeamMemberCard({
  teamId,
  teamMember,
  userProfile,
  isViewerAdmin,
}: TeamMemberCardProps) {
  const { isAuthenticated } = useSynapseContext()
  const principalId = userProfile.ownerId
  const [isConfirmingRemove, setIsConfirmingRemove] = useState(false)
  const { mutate: setIsAdmin } = useSetTeamMemberIsAdmin({
    onSuccess: () => displayToast(MEMBER_UPDATED_TEXT, 'success'),
    onError: error => displayToast(error.reason, 'danger'),
  })
  const { mutate: removeMember, isPending: isRemoving } =
    useDeleteTeamMembership({
      onSuccess: () => {
        setIsConfirmingRemove(false)
        displayToast(MEMBER_REMOVED_TEXT, 'success')
      },
      onError: error => displayToast(error.reason, 'danger'),
    })

  const menuActions: MenuAction[] | undefined = isViewerAdmin
    ? [
        {
          field: teamMember.isAdmin
            ? MAKE_TEAM_MEMBER_TEXT
            : MAKE_TEAM_MANAGER_TEXT,
          callback: () =>
            setIsAdmin({ teamId, principalId, isAdmin: !teamMember.isAdmin }),
        },
        {
          field: REMOVE_MEMBER_TEXT,
          callback: () => setIsConfirmingRemove(true),
        },
      ]
    : undefined

  return (
    <>
      <UserCard
        userProfile={userProfile}
        preSignedURL={userProfile.clientPreSignedURL}
        size={MEDIUM_USER_CARD}
        hideEmail={!isAuthenticated}
        link={getProfilePlacePath({ userId: principalId })}
        menuActions={menuActions}
      />
      <ConfirmationDialog
        open={isConfirmingRemove}
        title={REMOVE_MEMBER_TITLE}
        content={getRemoveMemberPrompt(
          getPrincipalDisplayName(
            { ...userProfile, userName: userProfile.userName ?? '' },
            { showFullName: true, showUsername: false },
          ),
        )}
        onCancel={() => setIsConfirmingRemove(false)}
        onConfirm={() => removeMember({ teamId, userId: principalId })}
        confirmButtonProps={{
          children: REMOVE_MEMBER_TEXT,
          disabled: isRemoving,
        }}
      />
    </>
  )
}
