import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  SynapseClientError,
  Team,
  TeamSortOrder,
} from '@sage-bionetworks/synapse-client'
import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
  useQueryClient,
} from '@tanstack/react-query'

/** A page of a user's teams, and the token of the next page if there is one */
export type UserTeamsPage = {
  teams: Team[]
  nextPageToken?: string
}

/**
 * The teams a user belongs to, sorted by name as SynapseWebClient lists them, a page of team IDs at a time.
 * The query is under `getAllUserTeamsQueryKey`, so creating a team refreshes it. Each team is also cached as
 * `useGetTeam` would fetch it.
 */
export function useGetUserTeamsByNameInfinite(
  userId: string,
  options?: Partial<
    UseInfiniteQueryOptions<
      UserTeamsPage,
      SynapseClientError,
      InfiniteData<UserTeamsPage>,
      QueryKey,
      string | undefined
    >
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()
  return useInfiniteQuery({
    ...options,
    queryKey: keyFactory.getUserTeamsByNameQueryKey(userId),
    queryFn: async ({ pageParam }): Promise<UserTeamsPage> => {
      const { teamIds = [], nextPageToken } =
        await synapseClient.teamServicesClient.getRepoV1UserIdTeamId({
          id: userId,
          sort: TeamSortOrder.TEAM_NAME,
          ascending: true,
          nextPageToken: pageParam,
        })
      if (teamIds.length === 0) {
        return { teams: [], nextPageToken }
      }
      const { list = [] } =
        await synapseClient.teamServicesClient.postRepoV1TeamList({
          idList: { list: teamIds.map(Number) },
        })
      // The team list isn't guaranteed to keep the order of the IDs, which are sorted by name
      const teamsById = new Map(list.map(team => [team.id, team]))
      const teams = teamIds.flatMap(id => teamsById.get(id) ?? [])
      for (const team of teams) {
        queryClient.setQueryData(keyFactory.getTeamQueryKey(team.id!), team)
      }
      return { teams, nextPageToken }
    },
    initialPageParam: undefined,
    getNextPageParam: page => page.nextPageToken,
  })
}
