import { useGetEntityChallenge } from '@/synapse-queries/entity/useGetEntityChallenge'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { ACCESS_TYPE } from '@sage-bionetworks/synapse-client'
import { useQuery } from '@tanstack/react-query'

/**
 * Whether the user manages a challenge in the project: the project has a challenge and the user can edit the project
 * (`canEditProject`, from the project's permissions), or, when the project has no challenge, the user can change the
 * permissions of an evaluation whose content source is the project.
 */
export function useIsChallengeManager(
  projectId: string,
  canEditProject: boolean,
) {
  const { synapseClient, keyFactory } = useSynapseContext()

  const challengeQuery = useGetEntityChallenge(projectId)
  // Requested alongside the challenge rather than after it fails, since most projects have no challenge
  const shareableEvaluationsQuery = useQuery({
    queryKey: keyFactory.getEntityShareableEvaluationsQueryKey(projectId),
    queryFn: () =>
      synapseClient.evaluationServicesClient.getRepoV1EntityIdEvaluation({
        id: projectId,
        accessType: ACCESS_TYPE.CHANGE_PERMISSIONS,
        limit: 1,
      }),
  })

  if (challengeQuery.isLoading) {
    return { isChallengeManager: false, isLoading: true }
  }
  if (challengeQuery.isError) {
    return {
      isChallengeManager:
        (shareableEvaluationsQuery.data?.results?.length ?? 0) > 0,
      isLoading: shareableEvaluationsQuery.isLoading,
    }
  }
  return { isChallengeManager: canEditProject, isLoading: false }
}
