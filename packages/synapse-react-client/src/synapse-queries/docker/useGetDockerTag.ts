import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  PaginatedResultsOfDockerCommit,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'
import { useQuery, UseQueryOptions } from '@tanstack/react-query'

export type GetDockerTagsParams = {
  /** ID of the Docker repository */
  entityId: string
  offset?: number
  limit?: number
  /** The field the tags are sorted by */
  sort?: 'CREATED_ON' | 'TAG'
  /** Defaults to newest first */
  ascending?: boolean
}

/** A page of a Docker repository's tags, each with the latest commit of that tag */
export function useGetDockerTags(
  {
    entityId,
    offset = 0,
    limit = 20,
    sort = 'CREATED_ON',
    ascending = false,
  }: GetDockerTagsParams,
  options?: Partial<
    UseQueryOptions<PaginatedResultsOfDockerCommit, SynapseClientError>
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getPaginatedDockerTagQueryKey(entityId, {
      offset,
      limit,
      sort,
      ascending,
    }),
    queryFn: () =>
      synapseClient.dockerCommitServicesClient.getRepoV1EntityIdDockerTag({
        id: entityId,
        offset,
        limit,
        sort,
        ascending,
      }),
  })
}
