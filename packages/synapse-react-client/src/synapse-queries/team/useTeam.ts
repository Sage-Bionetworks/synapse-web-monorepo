import SynapseClient from '@/synapse-client'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  PaginatedResultsOfTeam,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'
import { CreateTeamRequest, Team } from '@sage-bionetworks/synapse-types'
import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
  useMutation,
  UseMutationOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'
import { getNextOffsetPageParam } from './getNextOffsetPageParam'

/** The number of teams on a page of team search results */
export const TEAM_SEARCH_PAGE_SIZE = 30

export function useGetTeam(
  teamId: string,
  options?: Partial<UseQueryOptions<Team, SynapseClientError>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()

  return useQuery<Team, SynapseClientError>({
    ...options,
    queryKey: keyFactory.getTeamQueryKey(teamId),
    queryFn: () => SynapseClient.getTeam(teamId, accessToken),
  })
}

export function useCreateTeam(
  options?: Partial<
    UseMutationOptions<Team, SynapseClientError, CreateTeamRequest>
  >,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()
  return useMutation<Team, SynapseClientError, CreateTeamRequest>({
    ...options,
    mutationFn: team => SynapseClient.createTeam(team, accessToken),
    onSuccess: async (data, variables, context, ...rest) => {
      if (options?.onSuccess) {
        options.onSuccess(data, variables, context, ...rest)
      }
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getAllUserTeamsQueryKey(),
      })
    },
  })
}

/**
 * The teams whose name matches the fragment (every team for an empty fragment), a page of
 * {@link TEAM_SEARCH_PAGE_SIZE} at a time from offset `start`. A short page is the last one.
 */
export function useSearchTeamsInfinite(
  fragment: string,
  start: number = 0,
  options?: Partial<
    UseInfiniteQueryOptions<
      PaginatedResultsOfTeam,
      SynapseClientError,
      InfiniteData<PaginatedResultsOfTeam>,
      QueryKey,
      number
    >
  >,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  const queryClient = useQueryClient()
  return useInfiniteQuery<
    PaginatedResultsOfTeam,
    SynapseClientError,
    InfiniteData<PaginatedResultsOfTeam>,
    QueryKey,
    number
  >({
    ...options,
    queryKey: keyFactory.getTeamSearchQueryKey(fragment, start),
    initialPageParam: start,
    queryFn: async ({ pageParam }) => {
      const page = await synapseClient.teamServicesClient.getRepoV1Teams({
        fragment: fragment || undefined,
        limit: TEAM_SEARCH_PAGE_SIZE,
        offset: pageParam,
      })
      // Each result shows the team's icon, which reads the team from its own query
      page.results?.forEach(team =>
        queryClient.setQueryData(keyFactory.getTeamQueryKey(team.id!), team),
      )
      return page
    },
    getNextPageParam: getNextOffsetPageParam(TEAM_SEARCH_PAGE_SIZE),
  })
}
