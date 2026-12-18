import { ErrorBanner } from '@/components/error/ErrorBanner'
import PlacePageLayout from '@/components/layout/PlacePageLayout'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useAcceptEmailInvitation } from '@/synapse-queries/team/useAcceptEmailInvitation'
import { useGetTeam } from '@/synapse-queries/team/useTeam'
import {
  useGetCurrentUserProfile,
  useGetUserProfile,
} from '@/synapse-queries/user/useUserBundle'
import { storeRedirectURLForOneSageLoginAndGotoURL } from '@/utils/AppUtils/AppUtils'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { getPrincipalDisplayName } from '@/utils/functions/getPrincipalDisplayName'
import { useOneSageURL } from '@/utils/hooks/useOneSageURL'
import { getPlacePath } from '@/utils/places/PlaceUrl'
import { decodeSignedToken } from '@/utils/places/SignedTokenPlaceToken'
import { Box, Button, Link, Typography } from '@mui/material'
import {
  MembershipInvitation,
  MembershipInvtnSignedToken,
} from '@sage-bionetworks/synapse-client'
import { useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router'

export type EmailInvitationPageProps = {
  /** The hex-encoded MembershipInvtnSignedToken, as in the URL */
  signedToken: string
}

export const REGISTER_TEXT = 'Register for an account'
export const ALREADY_HAVE_ACCOUNT_TEXT = 'Already have an account?'
export const SIGN_IN_TEXT = 'Sign in'
export const INVALID_INVITATION_TEXT = 'The invitation link is not valid.'

export const getInvitationTitle = (
  teamName?: string,
  inviterDisplayName?: string,
) =>
  `You have been invited to join ${teamName ? `the team ${teamName}` : 'a team'}${inviterDisplayName ? ` by ${inviterDisplayName}` : ''}`
/**
 * The page an email invitation to a team links to. A signed-in user joins the team (or is sent where they can);
 * anyone else is asked to register or sign in.
 */
export default function EmailInvitationPage({
  signedToken,
}: EmailInvitationPageProps) {
  const token = useMemo(() => {
    try {
      return decodeSignedToken<MembershipInvtnSignedToken>(signedToken)
    } catch {
      return undefined
    }
  }, [signedToken])
  const { accessToken } = useSynapseContext()
  const isSignedIn = Boolean(accessToken)
  const navigate = useNavigate()
  const { data: me, error: meError } = useGetCurrentUserProfile({
    enabled: isSignedIn,
  })
  const visit = useAcceptEmailInvitation({
    onSuccess: ({ outcome }) => {
      if (outcome) {
        if (outcome.toast) {
          displayToast(outcome.toast.text, outcome.toast.variant)
        }
        void navigate(outcome.path, { replace: true })
      }
    },
  })

  // The visit runs once, after the signed-in user is known, though React may mount the page twice
  const hasStarted = useRef(false)
  const myId = me?.ownerId
  const { mutate } = visit
  useEffect(() => {
    if (token && !hasStarted.current && (!isSignedIn || myId)) {
      hasStarted.current = true
      mutate({ token, myId })
    }
  }, [token, isSignedIn, myId, mutate])

  const error = token ? (visit.error ?? meError) : INVALID_INVITATION_TEXT
  if (error) {
    return (
      <PlacePageLayout>
        <ErrorBanner error={error} />
      </PlacePageLayout>
    )
  }
  const invitation = visit.data?.invitation
  // A signed-in user only ever sees the spinner before being sent on
  if (isSignedIn || !invitation) {
    return (
      <PlacePageLayout>
        <SynapseSpinner />
      </PlacePageLayout>
    )
  }
  return (
    <PlacePageLayout>
      <InvitationToRegister invitation={invitation} signedToken={signedToken} />
    </PlacePageLayout>
  )
}

function InvitationToRegister({
  invitation,
  signedToken,
}: {
  invitation: MembershipInvitation
  signedToken: string
}) {
  const { data: team } = useGetTeam(invitation.teamId!)
  const { data: inviter } = useGetUserProfile(invitation.createdBy!, {
    enabled: Boolean(invitation.createdBy),
  })
  const signInUrl = useOneSageURL()
  const registerPath = getPlacePath(
    'RegisterAccount',
    `membershipInvtnSignedToken=${signedToken}&email=${encodeURIComponent(invitation.inviteeEmail ?? '')}`,
  )
  return (
    <Box sx={{ maxWidth: '800px', mx: 'auto' }}>
      <Typography variant="headline3" component="h1">
        {getInvitationTitle(
          team?.name,
          inviter?.userName
            ? getPrincipalDisplayName(
                { ...inviter, userName: inviter.userName },
                { showFullName: true },
              )
            : undefined,
        )}
      </Typography>
      {invitation.message && (
        <Box
          component="blockquote"
          sx={{ borderLeft: 4, borderColor: 'grey.400', pl: 2, my: 2 }}
        >
          <Typography variant="body1">{invitation.message}</Typography>
        </Box>
      )}
      <Button
        variant="contained"
        color="success"
        size="large"
        fullWidth
        href={registerPath}
        sx={{ my: 2 }}
      >
        {REGISTER_TEXT}
      </Button>
      <Box sx={{ bgcolor: 'grey.200', p: 2, textAlign: 'center' }}>
        <Typography variant="body1">
          {ALREADY_HAVE_ACCOUNT_TEXT}{' '}
          <Link
            component="button"
            onClick={() =>
              storeRedirectURLForOneSageLoginAndGotoURL(signInUrl.toString())
            }
          >
            {SIGN_IN_TEXT}
          </Link>
        </Typography>
      </Box>
    </Box>
  )
}
