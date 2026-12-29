import { useGetSignedInUserProfile } from '@/synapse-queries/user/useUserBundle'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'

export type WidgetPrincipalId = {
  /** The signed-in user's principal ID, when the widget names them and it has loaded */
  principalId: string | undefined
  /** Whether the widget names the user and is still waiting for their principal ID */
  isPending: boolean
  error: SynapseClientError | null
}

/**
 * The principal ID a widget names the signed-in user with when its `includePrincipalId` parameter is `true`, as
 * SynapseWebClient's buttonlink and iframe widgets do. A signed-out visitor is never named.
 *
 * @param includePrincipalId the widget's `includePrincipalId` parameter
 * @param enabled false when the widget won't use the principal ID, so it isn't fetched
 */
export function useWidgetPrincipalId(
  includePrincipalId: string | undefined,
  enabled = true,
): WidgetPrincipalId {
  const { data, isPending, error } = useGetSignedInUserProfile({
    enabled: enabled && includePrincipalId?.toLowerCase() === 'true',
  })
  return { principalId: data?.ownerId, isPending, error }
}
