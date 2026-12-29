import { useGetTeamList } from '@/synapse-queries/team/useTeamList'
import { useGetUserSubmissionTeams } from '@/synapse-queries/user/useGetUserTeams'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { SynapseClientError, Team } from '@sage-bionetworks/synapse-client'
import { useQuery, UseQueryOptions } from '@tanstack/react-query'

/** A challenge's teams are listed in a single page of this size */
export const CHALLENGE_TEAMS_PAGE_LIMIT = 1000

/**
 * The teams the caller belongs to that are registered for a challenge, and so may submit to its
 * evaluation queues.
 */
export function useGetChallengeSubmissionTeams(
  challengeId: string,
  enabled: boolean,
) {
  const {
    data: teamIdPage,
    isLoading: isTeamIdsLoading,
    error: teamIdsError,
  } = useGetUserSubmissionTeams(challengeId, CHALLENGE_TEAMS_PAGE_LIMIT, 0, {
    enabled,
  })
  const teamIds = teamIdPage?.results ?? []
  const {
    data: teamList,
    isLoading: isTeamListLoading,
    error: teamListError,
  } = useGetTeamList(teamIds, { enabled: enabled && teamIds.length > 0 })
  const teams: Team[] | undefined =
    teamIdPage && (teamIds.length === 0 ? [] : teamList?.list)
  return {
    teams,
    isLoading: isTeamIdsLoading || isTeamListLoading,
    error: teamIdsError ?? teamListError,
  }
}

/**
 * The teams the caller administers that may still be registered for a challenge.
 */
export function useGetChallengeRegistratableTeams(
  challengeId: string,
  options?: Partial<UseQueryOptions<Team[], SynapseClientError>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getChallengeRegistratableTeamsQueryKey(challengeId),
    queryFn: async () => {
      const { results: teamIds = [] } =
        await synapseClient.challengeServicesClient.getRepoV1ChallengeChallengeIdRegistratableTeam(
          {
            challengeId: Number(challengeId),
            limit: CHALLENGE_TEAMS_PAGE_LIMIT,
            offset: 0,
          },
        )
      if (teamIds.length === 0) {
        return []
      }
      const { list = [] } =
        await synapseClient.teamServicesClient.postRepoV1TeamList({
          idList: { list: teamIds.map(Number) },
        })
      return list
    },
  })
}
