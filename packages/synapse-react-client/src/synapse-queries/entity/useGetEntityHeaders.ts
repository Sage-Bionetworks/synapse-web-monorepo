import SynapseClient from '@/synapse-client'
import { SynapseClientError, useSynapseContext } from '@/utils'
import { normalizeSynPrefix } from '@/utils/functions/EntityTypeUtils'
import {
  EntityHeader,
  PaginatedResults,
  Reference,
  ReferenceList,
} from '@sage-bionetworks/synapse-types'
import {
  QueryClient,
  queryOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'
import { KeyFactory } from '@/synapse-queries/KeyFactory'

/**
 * The query of a batch of entity headers, for {@link useGetEntityHeaders} and for those that fetch them through the
 * query client. Its result also fills the cache of each header in the batch.
 */
export function getEntityHeadersQueryOptions(
  queryClient: QueryClient,
  keyFactory: KeyFactory,
  accessToken: string | undefined,
  references: ReferenceList,
) {
  references = references.map(ref => ({
    ...ref,
    targetId: normalizeSynPrefix(ref.targetId),
  }))

  const queryFn = async () => {
    const response = await SynapseClient.getEntityHeaders(
      references,
      accessToken,
    )

    // Update the cache with the individual header, in case this was a batch
    response.results.forEach(header => {
      const requestedItem = references.find(ref => {
        if (ref.targetVersionNumber) {
          return (
            ref.targetId === header.id &&
            ref.targetVersionNumber === header.versionNumber
          )
        } else {
          return ref.targetId === header.id
        }
      })
      if (requestedItem) {
        queryClient.setQueryData<PaginatedResults<EntityHeader>>(
          keyFactory.getEntityHeadersQueryKey([requestedItem]),
          { results: [header], totalNumberOfResults: 1 },
        )

        queryClient.setQueryData(
          keyFactory.getEntityHeaderQueryKey(
            requestedItem.targetId,
            requestedItem.targetVersionNumber,
          ),
          header,
        )
        // If the request item had a version and was the latest version, we can also hydrate the cache
        // for the 'unversioned' request
        if (requestedItem.targetVersionNumber && header.isLatestVersion) {
          const requestWithoutVersionNumber: Reference = { targetId: header.id }
          queryClient.setQueryData<PaginatedResults<EntityHeader>>(
            keyFactory.getEntityHeadersQueryKey([requestWithoutVersionNumber]),
            { results: [header], totalNumberOfResults: 1 },
          )

          queryClient.setQueryData(
            keyFactory.getEntityHeaderQueryKey(requestedItem.targetId),
            header,
          )
        }
      }
    })

    return response
  }

  return queryOptions<PaginatedResults<EntityHeader>, SynapseClientError>({
    queryKey: keyFactory.getEntityHeadersQueryKey(references),
    queryFn,
  })
}

export function useGetEntityHeaders(
  references: ReferenceList,
  options?: Partial<
    UseQueryOptions<PaginatedResults<EntityHeader>, SynapseClientError>
  >,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()
  return useQuery({
    ...options,
    ...getEntityHeadersQueryOptions(
      queryClient,
      keyFactory,
      accessToken,
      references,
    ),
  })
}

export function useGetEntityHeader(
  entityId: string = '',
  versionNumber?: number,
  options?: Partial<
    UseQueryOptions<EntityHeader | undefined, SynapseClientError>
  >,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  if (entityId) {
    entityId = normalizeSynPrefix(entityId)
  }

  return useQuery({
    enabled: Boolean(entityId),
    ...options,
    queryKey: keyFactory.getEntityHeaderQueryKey(entityId, versionNumber),
    queryFn: () =>
      SynapseClient.getEntityHeader(entityId, versionNumber, accessToken),
  })
}
