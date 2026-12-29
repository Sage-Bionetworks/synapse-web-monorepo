import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { SynapseClient } from '@sage-bionetworks/synapse-client'

/**
 * A client that sends no session, for calls a signed token authorizes on its own: a stored session that Synapse
 * rejects (e.g. because it expired) must not stop them.
 */
export function createAnonymousSynapseClient(): SynapseClient {
  return new SynapseClient({
    basePath: getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
  })
}
