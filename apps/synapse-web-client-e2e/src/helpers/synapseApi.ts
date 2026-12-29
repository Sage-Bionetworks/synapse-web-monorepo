import { SynapseClient } from '@sage-bionetworks/synapse-client'
import { DEV_REPO_ENDPOINT } from './origins'

/**
 * The generated Synapse client for the dev stack, signed in as the user whose access token (or PAT) is given, or
 * anonymous without one. A non-2xx response rejects with a `SynapseClientError`.
 */
export function createSynapseClient(accessToken?: string) {
  return new SynapseClient({ basePath: DEV_REPO_ENDPOINT, accessToken })
}
