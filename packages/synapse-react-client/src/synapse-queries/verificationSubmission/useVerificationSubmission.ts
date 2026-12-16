import { updateVerificationSubmissionState } from '@/synapse-client'
import { SynapseClientError, useSynapseContext } from '@/utils'
import { ProfileValidationFilters } from '@/utils/places/ActPlaceToken'
import { VerificationPagedResults } from '@sage-bionetworks/synapse-client'
import { VerificationState } from '@sage-bionetworks/synapse-types'
import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
  useMutation,
  UseMutationOptions,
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

export function useUpdateVerificationSubmission(
  options?: Partial<
    UseMutationOptions<
      void,
      SynapseClientError,
      UseUpdateVerificationSubmissionArgs
    >
  >,
) {
  const { accessToken } = useSynapseContext()
  return useMutation<
    void,
    SynapseClientError,
    UseUpdateVerificationSubmissionArgs
  >({
    ...options,
    mutationFn: ({ id, verificationState }) =>
      updateVerificationSubmissionState(id, verificationState, accessToken!),
  })
}
