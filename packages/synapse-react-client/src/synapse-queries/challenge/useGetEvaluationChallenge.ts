import { useGetEntityChallenge } from '@/synapse-queries/entity/useGetEntityChallenge'
import {
  Challenge,
  Evaluation,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'

export type EvaluationChallenge = {
  /** null when the queue belongs to no challenge the caller can read; undefined until known */
  challenge: Challenge | null | undefined
  error: SynapseClientError | null
}

export type EvaluationChallengeResult = EvaluationChallenge & {
  /** true while the challenge is first looked up, or looked up again after an error */
  isLoading: boolean
  /** Looks the challenge up again, resolving to the new result */
  refetch: () => Promise<EvaluationChallenge>
}

function toEvaluationChallenge(
  projectId: string | undefined,
  data: Challenge | undefined,
  error: SynapseClientError | null,
): EvaluationChallenge {
  // The project has no challenge (404), or the caller cannot read the project (403)
  if (!projectId || error?.status === 404 || error?.status === 403) {
    return { challenge: null, error: null }
  }
  return { challenge: data, error }
}

/**
 * The challenge an evaluation queue belongs to: the challenge of the project that is the queue's
 * content source. It shares the cache of {@link useGetEntityChallenge}.
 */
export function useGetEvaluationChallenge(
  evaluation: Evaluation | null,
): EvaluationChallengeResult {
  const projectId = evaluation?.contentSource
  const { data, isLoading, isFetching, error, refetch } = useGetEntityChallenge(
    projectId ?? '',
    { enabled: !!projectId },
  )
  if (!evaluation) {
    return {
      challenge: undefined,
      isLoading: false,
      error: null,
      refetch: () => Promise.resolve({ challenge: undefined, error: null }),
    }
  }
  const result = toEvaluationChallenge(projectId, data, error)
  return {
    ...result,
    isLoading: isLoading || (!!result.error && isFetching),
    refetch: async () => {
      const refetched = await refetch()
      return toEvaluationChallenge(projectId, refetched.data, refetched.error)
    },
  }
}
