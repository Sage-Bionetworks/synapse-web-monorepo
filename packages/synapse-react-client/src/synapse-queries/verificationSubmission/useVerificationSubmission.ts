import { SynapseClientError, useSynapseContext } from '@/utils'
import { ProfileValidationFilters } from '@/utils/places/ActPlaceToken'
import { getSignedTokenEndpoint } from '@/utils/places/SignedTokenPlaceToken'
import {
  VerificationPagedResults,
  VerificationStateStateEnum,
} from '@sage-bionetworks/synapse-client'
import { VerificationState } from '@sage-bionetworks/synapse-types'
import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query'
import { useMemo } from 'react'

export const VERIFICATION_SUBMISSIONS_PAGE_SIZE = 30

/** Profile validation submissions matching the filters, a page of {@link VERIFICATION_SUBMISSIONS_PAGE_SIZE} at a time */
export function useListVerificationSubmissionsInfinite(
  filters: ProfileValidationFilters,
  options?: Partial<
    UseInfiniteQueryOptions<
      VerificationPagedResults,
      SynapseClientError,
      InfiniteData<VerificationPagedResults>,
      QueryKey,
      number
    >
  >,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  const { state, submitterId } = filters
  const request = useMemo(
    () => ({
      currentVerificationState: state,
      verifiedUserId: submitterId == null ? undefined : Number(submitterId),
    }),
    [state, submitterId],
  )
  return useInfiniteQuery({
    ...options,
    queryKey: keyFactory.getVerificationSubmissionsQueryKey(request),
    queryFn: context =>
      synapseClient.verificationServicesClient.getRepoV1VerificationSubmission({
        ...request,
        limit: VERIFICATION_SUBMISSIONS_PAGE_SIZE,
        offset: context.pageParam,
      }),
    initialPageParam: 0,
    // A short page is the last one, which saves requesting an empty page
    getNextPageParam: (page, _allPages, lastOffset) =>
      (page.results?.length ?? 0) < VERIFICATION_SUBMISSIONS_PAGE_SIZE
        ? undefined
        : lastOffset + VERIFICATION_SUBMISSIONS_PAGE_SIZE,
  })
}

type UseUpdateVerificationSubmissionArgs = {
  id: string
  verificationState: Pick<VerificationState, 'state' | 'reason' | 'notes'>
}

/** Sets a profile validation submission's state; its email's unsubscribe link goes to this app's SignedToken place */
export function useUpdateVerificationSubmission(
  options?: Partial<
    UseMutationOptions<
      void,
      SynapseClientError,
      UseUpdateVerificationSubmissionArgs
    >
  >,
) {
  const queryClient = useQueryClient()
  const { keyFactory, synapseClient } = useSynapseContext()
  return useMutation<
    void,
    SynapseClientError,
    UseUpdateVerificationSubmissionArgs
  >({
    ...options,
    mutationFn: ({ id, verificationState }) =>
      synapseClient.verificationServicesClient.postRepoV1VerificationSubmissionIdState(
        {
          id: Number(id),
          verificationState: {
            ...verificationState,
            // The legacy and generated enums have the same values
            state: verificationState.state as VerificationStateStateEnum,
          },
          notificationUnsubscribeEndpoint: getSignedTokenEndpoint(),
        },
      ),
    onSuccess: async (data, variables, ...rest) => {
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getAllVerificationSubmissionsQueryKey(),
      })
      await options?.onSuccess?.(data, variables, ...rest)
    },
  })
}
