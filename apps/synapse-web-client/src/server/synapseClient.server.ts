import { SynapseClient } from '@sage-bionetworks/synapse-client'
import type { EndpointObject } from 'synapse-react-client/utils/functions/getEndpoint'

/** A client for the `stack`'s repository that sends the access token, when there is one, with every call */
export function createServerSynapseClient(
  stack: EndpointObject,
  accessToken?: string,
): SynapseClient {
  return new SynapseClient({
    basePath: stack.REPO,
    // The spec leaves auth off some operations that honour it, e.g. a private project's alias
    headers: accessToken
      ? { Authorization: `Bearer ${accessToken}` }
      : undefined,
  })
}
