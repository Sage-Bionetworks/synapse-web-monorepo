import type { SynapseClient } from '@sage-bionetworks/synapse-client'
import {
  getProfilePageTitle,
  getUserDisplayName,
  type UserNames,
} from 'synapse-react-client/components/profile/profilePageTitle'
import { getPlacePath } from 'synapse-react-client/utils/places/PlaceUrl'
import {
  isCurrentUserProfileId,
  isOAuthBoundProfileId,
  parseProfilePlaceToken,
} from 'synapse-react-client/utils/places/ProfilePlaceToken'
import type { PlaceSummaryLink } from '../../placeMetadata'
import { withinBudget } from './crawlerBudget.server'
import type { PlaceMetadataLoader } from './PlaceMetadataLoader.server'

/** A link to a user's profile, named as page titles name them */
export function getUserProfileLink(
  user: UserNames & { ownerId?: string },
  description?: string,
): PlaceSummaryLink {
  return {
    href: getPlacePath('Profile', user.ownerId ?? ''),
    label: getUserDisplayName(user),
    description,
  }
}

/** A link to the profile of who created something, or none when no user is named or it can't be read in time */
export async function getCreatorLinks(
  userId: string | undefined,
  synapse: SynapseClient,
  signal: AbortSignal,
): Promise<PlaceSummaryLink[]> {
  return userId
    ? withinBudget(
        signal,
        async () => [
          getUserProfileLink(
            await synapse.userProfileServicesClient.getRepoV1UserProfileProfileId(
              { profileId: userId },
              { signal },
            ),
            'Created by',
          ),
        ],
        [],
      )
    : []
}

/**
 * A `Profile:` place showing a user's profile, titled as its view is, by the user's name and username, and described by
 * their summary. A crawler also gets the profile's other fields. The signed-in user's pages and the other profile areas
 * keep the app's defaults.
 */
export const getProfileMetadata: PlaceMetadataLoader = async (
  token,
  { synapse, signal, isBot },
) => {
  const { userId, area } = parseProfilePlaceToken(token)
  if (
    area !== 'profile' ||
    isCurrentUserProfileId(userId) ||
    isOAuthBoundProfileId(userId)
  ) {
    return null
  }
  const profile =
    await synapse.userProfileServicesClient.getRepoV1UserProfileProfileId(
      { profileId: userId },
      { signal },
    )
  const title = getProfilePageTitle(profile, area)
  if (!isBot) {
    return { title, description: profile.summary }
  }
  return {
    title,
    description: profile.summary,
    profile: {
      firstName: profile.firstName,
      lastName: profile.lastName,
      username: profile.userName,
    },
    summary: {
      heading: title,
      text: profile.summary,
      details: [
        profile.location,
        profile.position,
        profile.industry,
        profile.company,
      ].flatMap(detail => (detail ? [detail] : [])),
    },
  }
}
