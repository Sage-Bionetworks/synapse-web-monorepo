import SynapseClient from '@/synapse-client'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { ChallengeWithProjectHeader } from '@sage-bionetworks/synapse-types'
import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
} from '@tanstack/react-query'

/** The number of a user's challenges requested per page */
export const USER_CHALLENGES_PAGE_SIZE = 20

/** A page of a user's challenges, and the offset of the next page if there is one */
export type UserChallengesPage = {
  results: ChallengeWithProjectHeader[]
  nextOffset?: number
}

/**
 * The challenges a user is registered for, each with the header of its project, a page of
 * {@link USER_CHALLENGES_PAGE_SIZE} at a time. A page shorter than that is the last. A challenge whose project the
 * caller can't read is left out, as there is nothing to show for it.
 */
export function useGetUserChallengesInfinite<
  TData = InfiniteData<UserChallengesPage>,
>(
  userId: string,
  options?: Partial<
    UseInfiniteQueryOptions<
      UserChallengesPage,
      SynapseClientError,
      TData,
      QueryKey,
      number | undefined
    >
  >,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useInfiniteQuery<
    UserChallengesPage,
    SynapseClientError,
    TData,
    QueryKey,
    number | undefined
  >({
    ...options,
    initialPageParam: undefined,
    queryKey: keyFactory.getUserChallengesQueryKey(userId),
    queryFn: async ({ pageParam = 0 }) => {
      const { results: challenges } = await SynapseClient.getUserChallenges(
        accessToken,
        userId,
        pageParam,
        USER_CHALLENGES_PAGE_SIZE,
      )
      const nextOffset =
        challenges.length < USER_CHALLENGES_PAGE_SIZE
          ? undefined
          : pageParam + challenges.length
      if (challenges.length === 0) {
        return { results: [], nextOffset }
      }
      // Entity headers leave out the entities the caller can't read, so they can't be paired by position
      const { results: projectHeaders } =
        await SynapseClient.getEntityHeadersByIds(
          challenges.map(challenge => challenge.projectId),
          accessToken,
        )
      const projectHeadersById = new Map(
        projectHeaders.map(header => [header.id, header]),
      )
      const results = challenges.flatMap(challenge => {
        const projectHeader = projectHeadersById.get(challenge.projectId)
        return projectHeader ? [{ challenge, projectHeader }] : []
      })
      return { results, nextOffset }
    },
    getNextPageParam: page => page.nextOffset,
  })
}
