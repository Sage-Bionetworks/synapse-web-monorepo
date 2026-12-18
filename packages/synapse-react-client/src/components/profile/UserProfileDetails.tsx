import {
  ACCOUNT_LEVEL_BADGES_BUNDLE_MASK,
  AccountLevelBadges,
} from '@/components/AccountLevelBadges/AccountLevelBadges'
import { Avatar } from '@/components/UserCard/Avatar'
import UserProfileLinks from '@/components/UserProfileLinks/UserProfileLinks'
import {
  ErrorBanner,
  SynapseErrorBoundary,
} from '@/components/error/ErrorBanner'
import { useGetProfileImage } from '@/synapse-queries/file/useFiles'
import {
  useGetNotificationEmail,
  useGetUserBundle,
} from '@/synapse-queries/user/useUserBundle'
import { useOneSageURL } from '@/utils/hooks/useOneSageURL'
import { useCreateUrlForData } from '@/utils/hooks/usePreFetchResource'
import { ONE_SAGE_ACCOUNT_SETTINGS_PATH } from '@/utils/SynapseConstants'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Grid from '@mui/material/Grid'
import Link from '@mui/material/Link'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { ReactNode } from 'react'

export const CHANGE_PASSWORD_HASH = 'ChangePassword'

export type UserProfileDetailsProps = {
  userId: string
  /** Whether the signed-in user is viewing their own profile */
  isOwner: boolean
}

/** Orders the emails as SynapseWebClient did: the owner's notification email first, then the rest as returned */
export function orderProfileEmails(
  emails: string[],
  notificationEmail?: string,
): string[] {
  if (!notificationEmail || !emails.includes(notificationEmail)) {
    return emails
  }
  return [notificationEmail, ...emails.filter(e => e !== notificationEmail)]
}

function renderField(label: string, value: ReactNode, md = 6) {
  return (
    <Grid size={{ xs: 12, md }} key={label}>
      <Typography variant="body1" sx={{ fontWeight: 700 }}>
        {label}
      </Typography>
      <Box sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
        {value}
      </Box>
    </Grid>
  )
}

/** The read-only details of a user's profile, with the owner's commands and the user's items beside them */
export function UserProfileDetails({
  userId,
  isOwner,
}: UserProfileDetailsProps) {
  const {
    data: bundle,
    isLoading,
    error,
  } = useGetUserBundle(userId, ACCOUNT_LEVEL_BADGES_BUNDLE_MASK)
  const { data: notificationEmail } = useGetNotificationEmail({
    enabled: isOwner,
  })
  const { data: avatarBlob, isLoading: isLoadingAvatar } =
    useGetProfileImage(userId)
  const avatarUrl = useCreateUrlForData(avatarBlob)
  const accountSettingsUrl = useOneSageURL(ONE_SAGE_ACCOUNT_SETTINGS_PATH)
  const changePasswordUrl = useOneSageURL(
    ONE_SAGE_ACCOUNT_SETTINGS_PATH,
    undefined,
    CHANGE_PASSWORD_HASH,
  )

  if (error) {
    return <ErrorBanner error={error} />
  }
  const profile = bundle?.userProfile
  if (isLoading || !profile) {
    return <Skeleton variant="rectangular" height={300} />
  }

  const notificationAddress = isOwner ? notificationEmail?.email : undefined
  const emails = orderProfileEmails(profile.emails ?? [], notificationAddress)

  return (
    <Box
      sx={{
        display: 'grid',
        gap: 3,
        gridTemplateColumns: { xs: '1fr', md: 'auto 1fr 1fr' },
        alignItems: 'start',
      }}
    >
      <Avatar
        userProfile={profile}
        imageURL={avatarUrl}
        isLoadingAvatar={isLoadingAvatar}
        avatarSize="LARGE"
      />
      <Stack spacing={2}>
        <Grid container spacing={2}>
          {renderField('First Name', profile.firstName)}
          {renderField('Last Name', profile.lastName)}
          {renderField('Current Position', profile.position)}
          {renderField('Current Affiliation', profile.company)}
          {renderField('Bio', profile.summary, 12)}
          {renderField('Username', profile.userName)}
          {renderField(
            'Website',
            profile.url && (
              <Link
                href={profile.url}
                target="_blank"
                rel="noreferrer noopener"
              >
                {profile.url}
              </Link>
            ),
          )}
          {renderField('Industry/Discipline', profile.industry)}
          {renderField('City, Country', profile.location)}
          {emails.length > 0 &&
            renderField(
              'Email Address',
              emails.map(email => (
                <Typography
                  key={email}
                  sx={{
                    fontWeight: email === notificationAddress ? 700 : undefined,
                  }}
                >
                  {email}
                </Typography>
              )),
              12,
            )}
          {bundle.ORCID &&
            renderField(
              'ORCID',
              <Link
                href={bundle.ORCID}
                target="_blank"
                rel="noreferrer noopener"
              >
                {bundle.ORCID}
              </Link>,
              12,
            )}
          {(bundle.isCertified || bundle.isVerified) &&
            renderField(
              'Account Type',
              <AccountLevelBadges userId={userId} />,
              12,
            )}
        </Grid>
        {isOwner && (
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <Button
              variant="contained"
              href={accountSettingsUrl.toString()}
              target="_blank"
              rel="noopener noreferrer"
            >
              Edit Profile
            </Button>
            <Link
              href={changePasswordUrl.toString()}
              target="_blank"
              rel="noopener noreferrer"
            >
              Change password
            </Link>
          </Stack>
        )}
      </Stack>
      <SynapseErrorBoundary>
        <UserProfileLinks userId={userId} />
      </SynapseErrorBoundary>
    </Box>
  )
}

export default UserProfileDetails
