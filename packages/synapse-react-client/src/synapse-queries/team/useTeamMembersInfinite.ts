import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  PaginatedResultsOfTeamMember,
  SynapseClientError,
  TeamMemberTypeFilterOptions,
} from '@sage-bionetworks/synapse-client'
import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
} from '@tanstack/react-query'
import { getNextOffsetPageParam } from './getNextOffsetPageParam'

/** The number of members on a page of a team's members */
export const TEAM_MEMBERS_PAGE_SIZE = 24

export type TeamMembersParams = {
  memberType: TeamMemberTypeFilterOptions
  /** Only members whose name starts with this text */
  fragment?: string
}

/** A team's members of one type, a page of {@link TEAM_MEMBERS_PAGE_SIZE} at a time; a short page is the last one */
export function useGetTeamMembersInfinite(
  teamId: string,
  params: TeamMembersParams,
  options?: Partial<
    UseInfiniteQueryOptions<
      PaginatedResultsOfTeamMember,
      SynapseClientError,
      InfiniteData<PaginatedResultsOfTeamMember>,
      QueryKey,
      number
    >
  >,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  return useInfiniteQuery<
    PaginatedResultsOfTeamMember,
    SynapseClientError,
    InfiniteData<PaginatedResultsOfTeamMember>,
    QueryKey,
    number
  >({
    ...options,
    queryKey: keyFactory.getTeamMembersInfiniteQueryKey(teamId, params),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      synapseClient.teamServicesClient.getRepoV1TeamMembersId({
        id: teamId,
        memberType: params.memberType,
        fragment: params.fragment || undefined,
        limit: TEAM_MEMBERS_PAGE_SIZE,
        offset: pageParam,
      }),
    getNextPageParam: getNextOffsetPageParam(TEAM_MEMBERS_PAGE_SIZE),
  })
}
