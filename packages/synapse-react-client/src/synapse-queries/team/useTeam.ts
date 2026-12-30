import SynapseClient from '@/synapse-client'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  AccessControlList,
  PaginatedResultsOfTeam,
  SynapseClientError,
  Team as TeamGenerated,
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

/** The team's access control list; only the team's admins may read it */
export function useGetTeamAcl(
  teamId: string,
  options?: Partial<UseQueryOptions<AccessControlList, SynapseClientError>>,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getTeamAclQueryKey(teamId),
    queryFn: () =>
      synapseClient.teamServicesClient.getRepoV1TeamIdAcl({ id: teamId }),
  })
}

export type UpdateTeamVariables = {
  team: TeamGenerated
  /** The team's new access control list, if it changes */
  acl?: AccessControlList
}

/** Saves a team, and its access control list when given; resolves to the saved team */
export function useUpdateTeam(
  options?: Partial<
    UseMutationOptions<TeamGenerated, SynapseClientError, UpdateTeamVariables>
  >,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  const queryClient = useQueryClient()
  return useMutation<TeamGenerated, SynapseClientError, UpdateTeamVariables>({
    ...options,
    mutationFn: async ({ team, acl }) => {
      // The ACL is saved first so a rejected ACL leaves the team as it was
      if (acl) {
        await synapseClient.teamServicesClient.putRepoV1TeamAcl({
          accessControlList: acl,
        })
      }
      return synapseClient.teamServicesClient.putRepoV1Team({ team })
    },
    onSuccess: async (data, variables, ...rest) => {
      await Promise.all([
        // Only the team itself changed, not its members, requests or invitations under the same key prefix
        queryClient.invalidateQueries({
          queryKey: keyFactory.getTeamQueryKey(data.id!),
          exact: true,
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getAllUserTeamsQueryKey(),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getAllTeamSearchQueryKey(),
        }),
      ])
      await options?.onSuccess?.(data, variables, ...rest)
    },
    onSettled: async (data, error, variables, ...rest) => {
      // A saved ACL has a new etag even when saving the team then fails, so the cached ACL is refreshed either way
      if (variables.acl) {
        await queryClient.invalidateQueries({
          queryKey: keyFactory.getTeamAclQueryKey(variables.team.id!),
        })
      }
      await options?.onSettled?.(data, error, variables, ...rest)
    },
  })
}

export function useDeleteTeam(
  options?: Partial<
    UseMutationOptions<void, SynapseClientError, { teamId: string }>
  >,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  const queryClient = useQueryClient()
  return useMutation<void, SynapseClientError, { teamId: string }>({
    ...options,
    mutationFn: ({ teamId }) =>
      synapseClient.teamServicesClient.deleteRepoV1TeamId({ id: teamId }),
    onSuccess: async (data, variables, ...rest) => {
      // Refetching would fail with 404, so the deleted team's data is dropped instead
      queryClient.removeQueries({
        queryKey: keyFactory.getTeamQueryKey(variables.teamId),
      })
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: keyFactory.getAllUserTeamsQueryKey(),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getAllTeamSearchQueryKey(),
        }),
      ])
      await options?.onSuccess?.(data, variables, ...rest)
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
