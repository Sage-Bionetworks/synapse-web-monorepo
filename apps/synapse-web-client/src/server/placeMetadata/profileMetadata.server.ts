import { getProfilePageTitle } from 'synapse-react-client/components/profile/profilePageTitle'
import {
  isCurrentUserProfileId,
  isOAuthBoundProfileId,
  parseProfilePlaceToken,
} from 'synapse-react-client/utils/places/ProfilePlaceToken'
import type { PlaceMetadataLoader } from './PlaceMetadataLoader.server'

/**
 * A `Profile:` place showing a user's profile, titled as its view is, by the user's name and username, and described by
 * their summary. The signed-in user's pages and the other profile areas keep the app's defaults.
 */
export const getProfileMetadata: PlaceMetadataLoader = async (
  token,
  { synapse, signal },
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
  return {
    title: getProfilePageTitle(profile, area),
    description: profile.summary,
  }
}
