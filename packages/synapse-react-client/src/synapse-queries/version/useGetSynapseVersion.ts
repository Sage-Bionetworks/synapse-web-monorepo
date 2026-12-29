import { getVersion } from '@/synapse-client/SynapseClient'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { SynapseVersionInfo } from '@sage-bionetworks/synapse-client/generated/models/SynapseVersionInfo'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { useQuery, UseQueryOptions } from '@tanstack/react-query'

/**
 * The version of the Synapse repository services that the app talks to.
 * @see https://rest-docs.synapse.org/rest/GET/version.html
 */
export function useGetSynapseVersion(
  options?: Partial<UseQueryOptions<SynapseVersionInfo, SynapseClientError>>,
) {
  const { keyFactory } = useSynapseContext()

  return useQuery<SynapseVersionInfo, SynapseClientError>({
    // The stack version changes only on a release, which reloading the app picks up
    staleTime: Infinity,
    ...options,
    queryKey: keyFactory.getSynapseVersionQueryKey(),
    queryFn: () => getVersion(),
  })
}
