import { getAllOfPaginatedService } from '@/synapse-client/SynapseClient'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  Evaluation,
  ModelSubmission,
  SynapseClientError,
  TeamSubmissionEligibility,
} from '@sage-bionetworks/synapse-client'
import {
  useMutation,
  UseMutationOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'

const AVAILABLE_EVALUATIONS_PAGE_LIMIT = 100

export type SubmitToEvaluationInput = {
  submission: ModelSubmission & { entityId: string; evaluationId: string }
  /** Required for a team submission: the hash of the team eligibility the contributors were taken from */
  submissionEligibilityHash?: number
}

/**
 * The active evaluation queues the caller may submit to.
 * @param evaluationIds limits the result to these queues; undefined for every queue
 */
export function useGetAvailableEvaluations(
  evaluationIds?: string[],
  options?: Partial<UseQueryOptions<Evaluation[], SynapseClientError>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getAvailableEvaluationsQueryKey(evaluationIds),
    queryFn: () =>
      getAllOfPaginatedService(
        (limit, offset) =>
          synapseClient.evaluationServicesClient
            .getRepoV1EvaluationAvailable({
              activeOnly: true,
              evaluationIds: evaluationIds?.join(','),
              limit,
              offset,
            })
            .then(({ results = [], totalNumberOfResults = 0 }) => ({
              results,
              totalNumberOfResults,
            })),
        AVAILABLE_EVALUATIONS_PAGE_LIMIT,
      ),
  })
}

/**
 * Whether a team, and each of its members, may submit to an evaluation queue.
 */
export function useGetTeamSubmissionEligibility(
  evaluationId: string,
  teamId: string,
  options?: Partial<
    UseQueryOptions<TeamSubmissionEligibility, SynapseClientError>
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    // The hash must match the team's current eligibility, or the repository rejects the submission
    staleTime: 0,
    ...options,
    queryKey: keyFactory.getTeamSubmissionEligibilityQueryKey(
      evaluationId,
      teamId,
    ),
    queryFn: () =>
      synapseClient.evaluationServicesClient.getRepoV1EvaluationEvalIdTeamIdSubmissionEligibility(
        { evalId: evaluationId, id: teamId },
      ),
  })
}

/**
 * Submits an entity to an evaluation queue, as an individual or (with a `teamId`) as a team.
 * The entity's current etag is looked up first; without a `versionNumber`, its current version is
 * submitted.
 */
export function useSubmitToEvaluation(
  options?: UseMutationOptions<
    ModelSubmission,
    SynapseClientError,
    SubmitToEvaluationInput
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation<
    ModelSubmission,
    SynapseClientError,
    SubmitToEvaluationInput
  >({
    ...options,
    mutationFn: async ({ submission, submissionEligibilityHash }) => {
      const entity = await synapseClient.entityServicesClient.getRepoV1EntityId(
        { id: submission.entityId },
      )
      const currentVersion =
        'versionNumber' in entity ? entity.versionNumber : undefined
      const portalEndpoint = getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)
      return synapseClient.evaluationServicesClient.postRepoV1EvaluationSubmission(
        {
          modelSubmission: {
            ...submission,
            // The repository rejects a submission without a version; it takes 1 for an unversioned entity
            versionNumber: submission.versionNumber ?? currentVersion ?? 1,
          },
          etag: entity.etag,
          submissionEligibilityHash: submissionEligibilityHash?.toString(),
          challengeEndpoint: `${portalEndpoint}Synapse:`,
          notificationUnsubscribeEndpoint: `${portalEndpoint}SignedToken:`,
        },
      )
    },
    onSuccess: async (data, input, ...rest) => {
      // A submission counts towards each contributor's quota
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getTeamSubmissionEligibilityQueryKey(
          input.submission.evaluationId,
        ),
      })
      await options?.onSuccess?.(data, input, ...rest)
    },
  })
}
