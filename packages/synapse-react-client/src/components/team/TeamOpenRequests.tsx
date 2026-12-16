import { ErrorBanner } from '@/components/error/ErrorBanner'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { UserCard } from '@/components/UserCard/UserCard'
import {
  useDeleteMembershipRequest,
  useGetTeamOpenRequests,
} from '@/synapse-queries/team/useTeamRequestsAndInvitations'
import { useAddMemberToTeam } from '@/synapse-queries/team/useTeamMembers'
import { useGetUserProfilesWithProfilePicAttached } from '@/synapse-queries/user/useUserBundle'
import { getPrincipalDisplayName } from '@/utils/functions/getPrincipalDisplayName'
import { getProfilePlacePath } from '@/utils/places/ProfilePlaceToken'
import { AVATAR } from '@/utils/SynapseConstants'
import { Box, Button, Link, Skeleton, Stack, Typography } from '@mui/material'
import { MembershipRequest } from '@sage-bionetworks/synapse-client'
import { UserProfile } from '@sage-bionetworks/synapse-types'
import { keepPreviousData } from '@tanstack/react-query'
import { keyBy } from 'lodash-es'
import { useMemo } from 'react'
import PendingTeamItemRow from './PendingTeamItemRow'

export const PENDING_JOIN_REQUESTS_TITLE = 'Pending Join Requests'
export const ACCEPT_REQUEST_TEXT = 'Accept Request'
export const DENY_REQUEST_TEXT = 'Deny Request'
export const REQUEST_ACCEPTED_TEXT = 'Accepted request'
export const REQUEST_REMOVED_TEXT = 'Request removed'

export type TeamOpenRequestsProps = {
  teamId: string
}

function Requester({ userProfile }: { userProfile?: UserProfile }) {
  if (!userProfile) {
    return <Skeleton width={150} />
  }
  return (
    <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
      <UserCard
        size={AVATAR}
        avatarSize="SMALL"
        userProfile={userProfile}
        preSignedURL={userProfile.clientPreSignedURL}
      />
      <Link href={getProfilePlacePath({ userId: userProfile.ownerId })}>
        {getPrincipalDisplayName({
          ...userProfile,
          userName: userProfile.userName ?? '',
        })}
      </Link>
    </Stack>
  )
}

function OpenRequestRow({
  request,
  userProfile,
}: {
  request: MembershipRequest
  userProfile?: UserProfile
}) {
  const { mutate: accept, isPending: isAccepting } = useAddMemberToTeam({
    onSuccess: () => displayToast(REQUEST_ACCEPTED_TEXT, 'success'),
    onError: error => displayToast(error.reason, 'danger'),
  })
  const { mutate: deny, isPending: isDenying } = useDeleteMembershipRequest({
    onSuccess: () => displayToast(REQUEST_REMOVED_TEXT, 'success'),
    onError: error => displayToast(error.reason, 'danger'),
  })
  const userId = request.userId!
  const isPending = isAccepting || isDenying
  return (
    <PendingTeamItemRow
      who={<Requester userProfile={userProfile} />}
      message={request.message}
      createdOn={request.createdOn}
      actions={
        <>
          <Button
            variant="contained"
            disabled={isPending}
            onClick={() => accept({ teamId: request.teamId!, userId })}
          >
            {ACCEPT_REQUEST_TEXT}
          </Button>
          <Button
            variant="outlined"
            disabled={isPending}
            onClick={() => deny({ membershipRequest: request })}
          >
            {DENY_REQUEST_TEXT}
          </Button>
        </>
      }
    />
  )
}

/** A team manager's list of open requests to join the team; renders nothing when there are none */
export default function TeamOpenRequests({ teamId }: TeamOpenRequestsProps) {
  const { data: requests } = useGetTeamOpenRequests(teamId)
  const requesterIds = useMemo(
    () => requests?.map(request => request.userId!) ?? [],
    [requests],
  )
  // One request for every requester's profile; while a refetch after Accept or Deny runs, the rows keep the profiles they have
  const { data: profiles, error: profilesError } =
    useGetUserProfilesWithProfilePicAttached(requesterIds, {
      placeholderData: keepPreviousData,
    })
  const profilesById = useMemo(
    () => keyBy(profiles?.list ?? [], profile => profile.ownerId),
    [profiles],
  )
  if (!requests || requests.length === 0) {
    return null
  }
  return (
    <Box component="section">
      <Typography variant="headline3" component="h3">
        {PENDING_JOIN_REQUESTS_TITLE}
      </Typography>
      <ErrorBanner error={profilesError} />
      {requests.map(request => (
        <OpenRequestRow
          key={request.id}
          request={request}
          userProfile={profilesById[request.userId!]}
        />
      ))}
    </Box>
  )
}
