import { ErrorBanner } from '@/components/error/ErrorBanner'
import FavoritesPage from '@/components/favorites/FavoritesPage'
import PlacePageLayout from '@/components/layout/PlacePageLayout'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import {
  useGetCurrentUserProfile,
  useGetPrincipalIdForAlias,
  useGetUserProfile,
} from '@/synapse-queries/user/useUserBundle'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { getPrincipalDisplayName } from '@/utils/functions/getPrincipalDisplayName'
import {
  ProfileArea,
  ProfilePlace,
  resolveProfilePlace,
  ShownProfileArea,
} from '@/utils/places/ProfilePlaceToken'
import { Alert } from '@mui/material'
import { AliasType, UserProfile } from '@sage-bionetworks/synapse-types'
import { ReactNode, useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import ProfileChallengesArea from './ProfileChallengesArea'
import ProfileProjectsArea from './ProfileProjectsArea'
import ProfileTeamsArea from './ProfileTeamsArea'
import UserProfileDetails from './UserProfileDetails'

export type ProfilePageProps = { place: ProfilePlace }

export const PLEASE_LOGIN_TEXT = 'Please login to access this resource.'
export const OAUTH_BOUND_TEXT =
  'Successfully linked the external account to your Synapse profile.'

/** The page header of each area the owner sees */
export const PROFILE_AREA_TITLES: Record<ShownProfileArea, string> = {
  profile: 'Your Profile',
  projects: 'Your Projects',
  teams: 'Your Teams',
  challenges: 'Your Challenges',
  favorites: 'Your Favorites',
}

/** The page header of another user's profile */
export const getOtherUserProfileTitle = (displayName: string) =>
  `${displayName}'s Profile`

export const getProfilePageTitle = (userName: string, area: ProfileArea) =>
  area === 'profile' ? userName : `${userName} - ${area}`

/** How the page names a user: "First Last (@username)" */
export function getProfileDisplayName(profile: UserProfile) {
  // Every user has a username; the type leaves it optional
  return getPrincipalDisplayName(
    { ...profile, userName: profile.userName ?? '' },
    { showFullName: true },
  )
}

type ResolvedProfileProps = {
  place: ProfilePlace
  userId: string
  area: ShownProfileArea
  /** The owner's profile, which the page already has; another user's profile is loaded */
  ownerProfile?: UserProfile
}

function ResolvedProfile({
  place,
  userId,
  area,
  ownerProfile,
}: ResolvedProfileProps) {
  const isOwner = Boolean(ownerProfile)
  const { data: otherProfile, error } = useGetUserProfile(userId, {
    enabled: !isOwner,
  })
  const profile = ownerProfile ?? otherProfile
  const displayName = profile ? getProfileDisplayName(profile) : ''
  const [teamSearchText, setTeamSearchText] = useState('')
  useDocumentMetadata({
    title: profile
      ? getProfilePageTitle(profile.userName ?? '', area)
      : undefined,
  })

  let content: ReactNode
  switch (area) {
    case 'profile':
      content = <UserProfileDetails userId={userId} isOwner={isOwner} />
      break
    case 'projects':
      content = (
        <ProfileProjectsArea
          userId={userId}
          projectFilter={place.projectFilter}
          teamId={place.teamId}
        />
      )
      break
    case 'teams':
      content = (
        <ProfileTeamsArea
          userId={userId}
          searchText={teamSearchText}
          onSearchTextChange={setTeamSearchText}
        />
      )
      break
    case 'challenges':
      content = (
        <ProfileChallengesArea userId={userId} displayName={displayName} />
      )
      break
    case 'favorites':
      content = <FavoritesPage />
      break
  }

  // Only another user's profile header waits for their profile: the areas load meanwhile
  const title = isOwner
    ? PROFILE_AREA_TITLES[area]
    : getOtherUserProfileTitle(displayName)
  return (
    <PlacePageLayout header={{ title: profile ? title : '' }}>
      {error ? <ErrorBanner error={error} /> : content}
    </PlacePageLayout>
  )
}

/** Tells the user their external account is linked, then goes to `path` */
function OAuthBoundRedirect({ path }: { path: string }) {
  const navigate = useNavigate()
  useEffect(() => {
    displayToast(OAUTH_BOUND_TEXT, 'success')
    void navigate(path, { replace: true })
  }, [navigate, path])
  return null
}

/**
 * A user's profile page at a `Profile:` place. `v` means the signed-in user and a non-numeric user ID is a username; both
 * are replaced by the user's ID. Only the owner sees areas other than the profile.
 */
export default function ProfilePage({ place }: ProfilePageProps) {
  const { accessToken } = useSynapseContext()
  const isSignedIn = Boolean(accessToken)
  const { data: currentUser, error: currentUserError } =
    useGetCurrentUserProfile({ enabled: isSignedIn })
  const viewer = { currentUserId: currentUser?.ownerId }
  const beforeLookup = resolveProfilePlace(place, viewer)
  const isLookingUpAlias = beforeLookup.kind === 'lookupAlias'
  const { data: aliasUserId, error: aliasError } = useGetPrincipalIdForAlias(
    {
      alias: isLookingUpAlias ? beforeLookup.alias : '',
      type: AliasType.USER_NAME,
    },
    { enabled: isLookingUpAlias },
  )

  if (currentUserError) {
    return <ErrorBanner error={currentUserError} />
  }
  if (isSignedIn && !currentUser) {
    return <SynapseSpinner />
  }
  if (isLookingUpAlias && aliasError) {
    return <ErrorBanner error={aliasError} />
  }
  const resolution =
    isLookingUpAlias && aliasUserId !== undefined
      ? resolveProfilePlace(place, {
          ...viewer,
          aliasUserId: String(aliasUserId),
        })
      : beforeLookup

  switch (resolution.kind) {
    case 'login':
      return <Alert severity="info">{PLEASE_LOGIN_TEXT}</Alert>
    case 'lookupAlias':
      return <SynapseSpinner />
    case 'oauthBound':
      return <OAuthBoundRedirect path={resolution.path} />
    case 'redirect':
      return <Navigate replace to={resolution.path} />
    case 'show':
      return (
        <ResolvedProfile
          key={resolution.userId}
          place={place}
          userId={resolution.userId}
          area={resolution.area}
          ownerProfile={resolution.isOwner ? currentUser : undefined}
        />
      )
  }
}
