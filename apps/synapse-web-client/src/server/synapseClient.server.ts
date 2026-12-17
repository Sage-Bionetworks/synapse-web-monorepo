import { SynapseClient } from '@sage-bionetworks/synapse-client'
import { SYNAPSE_STACK } from '../synapseStack'

/** A client for the build's Synapse stack that sends the access token, when there is one, with every call */
export function createServerSynapseClient(accessToken?: string): SynapseClient {
  return new SynapseClient({
    basePath: SYNAPSE_STACK.REPO,
    // The spec leaves auth off some operations that honour it, e.g. a private project's alias
    headers: accessToken
      ? { Authorization: `Bearer ${accessToken}` }
      : undefined,
  })
}
