import SynapseClient from '@/synapse-client'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { getUserProfileWithProfilePicAttached } from '@/utils/functions/getUserData'
import {
  USER_BUNDLE_MASK_IS_ACT_MEMBER,
  USER_BUNDLE_MASK_IS_AR_REVIEWER,
  USER_BUNDLE_MASK_IS_CERTIFIED,
  USER_BUNDLE_MASK_IS_VERIFIED,
  USER_BUNDLE_MASK_ORCID,
  USER_BUNDLE_MASK_USER_PROFILE,
  USER_BUNDLE_MASK_VERIFICATION_SUBMISSION,
} from '@/utils/SynapseConstants'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import {
  NotificationEmail,
  PrincipalAliasRequest,
  PrincipalAliasResponse,
  UserBundle,
  UserProfile,
} from '@sage-bionetworks/synapse-types'
import {
  queryOptions,
  useQuery,
  UseQueryOptions,
  useSuspenseQuery,
} from '@tanstack/react-query'
import type { SynapseQueriesContext } from '../types'

export type UserProfileWithProfilePicList = {
  list: UserProfile[]
}

export function useGetNotificationEmail(
  options?: Partial<UseQueryOptions<NotificationEmail, SynapseClientError>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getNotificationEmailQueryKey(),
    queryFn: () => SynapseClient.getNotificationEmail(accessToken),
  })
}

function useGetCurrentUserProfileQueryOptions() {
  const { accessToken, keyFactory } = useSynapseContext()
  const queryKey = keyFactory.getCurrentUserProfileQueryKey()
  return {
    queryKey: queryKey,
    queryFn: () => SynapseClient.getUserProfile(accessToken),
  }
}

export function useGetCurrentUserProfile(
  options?: Partial<UseQueryOptions<UserProfile, SynapseClientError>>,
) {
  const queryOptions = useGetCurrentUserProfileQueryOptions()
  return useQuery({
    ...options,
    ...queryOptions,
  })
}

/**
 * The signed-in user's profile and the error of getting it. `data` is undefined while the profile loads and for a
 * signed-out viewer, whatever the cache holds: a signed-out viewer's cache may hold the anonymous user's profile.
 * `isPending` is true only while a signed-in user's profile loads.
 *
 * @param options.enabled false when the caller won't use the profile, so it isn't fetched and none is given
 */
export function useGetSignedInUserProfile(
  options: { enabled?: boolean } = {},
): {
  data: UserProfile | undefined
  isPending: boolean
  error: SynapseClientError | null
} {
  const { isAuthenticated } = useSynapseContext()
  const enabled = isAuthenticated && (options.enabled ?? true)
  const { data, isPending, error } = useGetCurrentUserProfile({ enabled })
  return enabled
    ? { data, isPending, error }
    : { data: undefined, isPending: false, error: null }
}

export function useSuspenseGetCurrentUserProfile(
  options?: Partial<UseQueryOptions<UserProfile, SynapseClientError>>,
) {
  const queryOptions = useGetCurrentUserProfileQueryOptions()

  return useSuspenseQuery({
    ...options,
    ...queryOptions,
  })
}

const ALL_USER_BUNDLE_FIELDS =
  USER_BUNDLE_MASK_USER_PROFILE |
  USER_BUNDLE_MASK_ORCID |
  USER_BUNDLE_MASK_VERIFICATION_SUBMISSION |
  USER_BUNDLE_MASK_IS_CERTIFIED |
  USER_BUNDLE_MASK_IS_VERIFIED |
  USER_BUNDLE_MASK_IS_ACT_MEMBER |
  USER_BUNDLE_MASK_IS_AR_REVIEWER

export function useGetUserBundle(
  userId: string,
  mask: number = ALL_USER_BUNDLE_FIELDS,
  options?: Partial<UseQueryOptions<UserBundle, SynapseClientError>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  const queryKey = keyFactory.getUserBundleQueryKey(userId, mask)

  return useQuery({
    ...options,
    queryKey: queryKey,
    queryFn: () => SynapseClient.getUserBundle(userId, mask, accessToken),
  })
}

export function useGetCurrentUserBundle<TData = UserBundle>(
  mask: number = ALL_USER_BUNDLE_FIELDS,
  options?: Partial<UseQueryOptions<UserBundle, SynapseClientError, TData>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()

  const queryKey = keyFactory.getUserBundleQueryKey('current', mask)

  return useQuery({
    ...options,
    queryKey: queryKey,
    queryFn: () => SynapseClient.getMyUserBundle(mask, accessToken),
  })
}

export function getUserProfileQuery(
  principalId: string,
  context: Pick<SynapseQueriesContext, 'accessToken' | 'keyFactory'>,
) {
  const { accessToken, keyFactory } = context
  return queryOptions<UserProfile, SynapseClientError>({
    queryKey: keyFactory.getUserProfileQueryKey(principalId),
    queryFn: () => SynapseClient.getUserProfileById(principalId, accessToken),
  })
}

export function useGetUserProfile(
  principalId: string,
  options?: Partial<UseQueryOptions<UserProfile, SynapseClientError>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  // We store the profile in a session storage cache used by SWC
  const sessionStorageCacheKey = `${principalId}_USER_PROFILE`

  return useQuery({
    ...options,
    ...getUserProfileQuery(principalId, { accessToken, keyFactory }),
    queryFn: async () => {
      const userProfile = await SynapseClient.getUserProfileById(
        principalId,
        accessToken,
      )
      // If the profile is re-fetched, save it to sessionStorage
      sessionStorage.setItem(
        sessionStorageCacheKey,
        JSON.stringify(userProfile),
      )
      return userProfile
    },
  })
}

export function getUserProfilesWithProfilePicAttachedQueryOptions(
  principalIds: string[],
  context: Pick<SynapseQueriesContext, 'keyFactory'>,
) {
  return queryOptions<UserProfileWithProfilePicList, SynapseClientError>({
    queryKey:
      context.keyFactory.getUserProfilesWithProfilePicAttachedQueryKey(
        principalIds,
      ),
    queryFn: () => getUserProfileWithProfilePicAttached(principalIds),
  })
}

export function useGetUserProfilesWithProfilePicAttached(
  principalIds: string[],
  options?: Partial<
    UseQueryOptions<UserProfileWithProfilePicList, SynapseClientError>
  >,
) {
  const { keyFactory } = useSynapseContext()
  return useQuery({
    ...getUserProfilesWithProfilePicAttachedQueryOptions(principalIds, {
      keyFactory,
    }),
    enabled: principalIds.length > 0,
    ...options,
  })
}

export function useGetPrincipalIdForAlias(
  request: PrincipalAliasRequest,
  options?: Partial<
    UseQueryOptions<PrincipalAliasResponse['principalId'], SynapseClientError>
  >,
) {
  const { accessToken, keyFactory } = useSynapseContext()

  const queryKey = keyFactory.getPrincipalAliasQueryKey(request)

  return useQuery({
    ...options,
    queryKey: queryKey,
    queryFn: async () => {
      return (
        await SynapseClient.getPrincipalAliasRequest(accessToken, request)
      ).principalId
    },
  })
}

export function useIsCurrentUserACTMember(
  options?: Partial<UseQueryOptions<UserBundle, SynapseClientError, boolean>>,
) {
  return useGetCurrentUserBundle<boolean>(undefined, {
    ...options,
    select: data => data.isACTMember!,
  })
}
