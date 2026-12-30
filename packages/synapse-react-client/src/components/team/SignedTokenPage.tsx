import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import PlacePageLayout from '@/components/layout/PlacePageLayout'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { UserBadge } from '@/components/UserCard/UserBadge'
import { useJoinTeamWithSignedToken } from '@/synapse-queries/team/useJoinTeamWithSignedToken'
import { useUnsubscribeWithSignedToken } from '@/synapse-queries/team/useUnsubscribeWithSignedToken'
import { getPlacePath } from '@/utils/places/PlaceUrl'
import {
  decodeSignedToken,
  isNumericId,
} from '@/utils/places/SignedTokenPlaceToken'
import { Alert, Box, Button, Typography } from '@mui/material'
import {
  instanceOfJoinTeamSignedToken,
  instanceOfMembershipInvtnSignedToken,
  instanceOfNewUserSignedToken,
  instanceOfNotificationSettingsSignedToken,
  JoinTeamSignedToken,
  NotificationSettingsSignedToken,
} from '@sage-bionetworks/synapse-client'
import { useEffect, useMemo, useRef } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'

export type SignedTokenPageProps = {
  /** The hex-encoded signed token of the place, or undefined when the place's token has no valid shape */
  signedToken: string | undefined
}

export const UNSUBSCRIBE_TITLE =
  'Are you sure you want to stop receiving messages from Synapse?'
export const UNSUBSCRIBE_MISSED_TEXT = 'You’ll miss out on:'
export const UNSUBSCRIBE_MISSED_ITEMS: readonly string[] = [
  'emails and private messages',
  'invitations to join a team',
  'requests to join your team',
  'invitations to access data',
  'requests to view your projects',
  'user verification status notifications',
  'discussion forum notifications',
  'challenge submission notifications',
]
export const NOT_YET_IMPLEMENTED_TEXT = 'Not yet implemented'
export const INVALID_TOKEN_TEXT = 'The link is not a valid signed token.'
export const getTokenNotSupportedText = (concreteType: string) =>
  `token not supported: ${concreteType.split('.').pop()}`

const HOME_PATH = getPlacePath('Home', '0')

type DecodedToken = { token: object } | { error: string }

function decode(hex: string | undefined): DecodedToken {
  if (hex === undefined) {
    return { error: INVALID_TOKEN_TEXT }
  }
  try {
    return { token: decodeSignedToken<object>(hex) }
  } catch {
    return { error: INVALID_TOKEN_TEXT }
  }
}

/** Where a signed link from a Synapse email goes: unsubscribe from notifications, join a team, or accept an invitation */
export default function SignedTokenPage({ signedToken }: SignedTokenPageProps) {
  const decoded = useMemo(() => decode(signedToken), [signedToken])

  if ('error' in decoded) {
    return <SignedTokenResult error={decoded.error} />
  }
  const { token } = decoded
  if (instanceOfMembershipInvtnSignedToken(token)) {
    return (
      <Navigate replace to={getPlacePath('EmailInvitation', signedToken!)} />
    )
  }
  if (instanceOfNotificationSettingsSignedToken(token)) {
    return <UnsubscribeConfirmation token={token} />
  }
  if (instanceOfJoinTeamSignedToken(token)) {
    // The token is not verified until the server reads it, so its IDs must be real IDs before they are used
    return isNumericId(token.teamId) && isNumericId(token.memberId) ? (
      <JoinTeamWithToken token={token} teamId={token.teamId} />
    ) : (
      <SignedTokenResult error={INVALID_TOKEN_TEXT} />
    )
  }
  if (instanceOfNewUserSignedToken(token)) {
    return <SignedTokenResult error={NOT_YET_IMPLEMENTED_TEXT} />
  }
  const concreteType =
    'concreteType' in token ? String(token.concreteType) : 'unknown'
  return <SignedTokenResult error={getTokenNotSupportedText(concreteType)} />
}

type SignedTokenResultProps = {
  successMessage?: string
  error?: string | Error | null
}

function SignedTokenResult({ successMessage, error }: SignedTokenResultProps) {
  return (
    <PlacePageLayout>
      {successMessage && (
        <Alert severity="success">
          <Typography variant="headline3">{successMessage}</Typography>
        </Alert>
      )}
      <ErrorBanner error={error} />
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
        <Button
          variant="contained"
          size="large"
          component={Link}
          to={HOME_PATH}
        >
          Continue
        </Button>
      </Box>
    </PlacePageLayout>
  )
}

function UnsubscribeConfirmation({
  token,
}: {
  token: NotificationSettingsSignedToken
}) {
  const navigate = useNavigate()
  const unsubscribe = useUnsubscribeWithSignedToken()

  if (unsubscribe.isSuccess || unsubscribe.isError) {
    return (
      <SignedTokenResult
        successMessage={unsubscribe.data?.message}
        error={unsubscribe.error}
      />
    )
  }
  return (
    <ConfirmationDialog
      open
      title={UNSUBSCRIBE_TITLE}
      content={
        <>
          {isNumericId(token.userId) && (
            <UserBadge userId={token.userId} withAvatar />
          )}
          <Typography sx={{ mt: 2 }}>{UNSUBSCRIBE_MISSED_TEXT}</Typography>
          <ul>
            {UNSUBSCRIBE_MISSED_ITEMS.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </>
      }
      confirmButtonProps={{
        children: 'Unsubscribe',
        loading: unsubscribe.isPending,
      }}
      onConfirm={() => unsubscribe.mutate(token)}
      onCancel={() => void navigate(HOME_PATH)}
    />
  )
}

function JoinTeamWithToken({
  token,
  teamId,
}: {
  token: JoinTeamSignedToken
  teamId: string
}) {
  const navigate = useNavigate()
  const join = useJoinTeamWithSignedToken({
    onSuccess: result => {
      // A team with access requirements is joined from its page, where the user can meet them
      if ('joined' in result && result.joined.message) {
        displayToast(result.joined.message, 'success')
      }
      void navigate(getPlacePath('Team', teamId), { replace: true })
    },
  })

  // The join runs once per visit, though React may mount the page twice
  const hasStarted = useRef(false)
  const { mutate } = join
  useEffect(() => {
    if (!hasStarted.current) {
      hasStarted.current = true
      mutate(token)
    }
  }, [mutate, token])

  if (join.isError) {
    return <SignedTokenResult error={join.error} />
  }
  return (
    <PlacePageLayout>
      <SynapseSpinner />
    </PlacePageLayout>
  )
}
