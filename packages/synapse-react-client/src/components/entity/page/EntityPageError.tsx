import { ErrorBanner } from '@/components/error/ErrorBanner'
import ErrorPage, { SynapseErrorType } from '@/components/error/ErrorPage'
import OpenInvitationsToUserCard from '@/features/team/invitation/components/OpenInvitationsToUserCard'
import { useGetAllOpenMembershipInvitations } from '@/synapse-queries/team/useTeamMembers'
import { useGetCurrentUserProfile } from '@/synapse-queries/user/useUserBundle'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { SynapsePlace } from '@/utils/places/SynapsePlaceToken'
import { Box, Typography } from '@mui/material'
import { DoiObjectType } from '@sage-bionetworks/synapse-client/generated/models/DoiObjectType'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'

export const TEAM_INVITATIONS_ACCESS_TEXT =
  'Access could be dependent upon membership in one of the following Teams'

/** The signed-in user's team invitations, which may grant access to the entity they cannot see */
function AccessDeniedTeamInvitations({ entityId }: { entityId: string }) {
  const { keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()
  const { data: currentUser } = useGetCurrentUserProfile()
  const { data: openInvitations } = useGetAllOpenMembershipInvitations(
    currentUser?.ownerId!,
    { enabled: Boolean(currentUser?.ownerId) },
  )
  if (!openInvitations || openInvitations.length === 0) {
    return null
  }
  return (
    <Box sx={{ mt: 4 }}>
      <Typography variant="headline3" component="h4" gutterBottom>
        {TEAM_INVITATIONS_ACCESS_TEXT}
      </Typography>
      <OpenInvitationsToUserCard
        cardProps={{ sx: { p: 4 } }}
        onJoinedTeam={() => {
          void queryClient.invalidateQueries({
            queryKey: keyFactory.getEntityQueryKey(entityId),
          })
        }}
      />
    </Box>
  )
}

/** The entity page's error: not found or access denied (with the user's team invitations), else the error */
export default function EntityPageError({
  error,
  place,
}: {
  error: SynapseClientError | Error
  place: SynapsePlace
}) {
  const navigate = useNavigate()
  const { isAuthenticated } = useSynapseContext()
  if (
    error instanceof SynapseClientError &&
    (error.status === 404 || error.status === 403)
  ) {
    return (
      <>
        <ErrorPage
          type={
            error.status === 404
              ? SynapseErrorType.NOT_FOUND
              : SynapseErrorType.ACCESS_DENIED
          }
          id={place.entityId}
          version={place.versionNumber}
          objectType={DoiObjectType.ENTITY}
          gotoPlace={path => void navigate(path)}
        />
        {error.status === 403 && isAuthenticated && (
          <AccessDeniedTeamInvitations entityId={place.entityId} />
        )}
      </>
    )
  }
  return <ErrorBanner error={error} />
}
