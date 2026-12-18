import { AsyncLocalStorage } from 'node:async_hooks'
import type { ServerInstrumentation } from 'react-router'
import {
  type EndpointObject,
  setEndpointConfigResolver,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { getRequestSynapseStack } from './synapseStack.server'

const requestSynapseStack = new AsyncLocalStorage<EndpointObject>()

/**
 * Points synapse-react-client's `getEndpoint` on the server at the stack of the request whose work is running. One
 * process serves every stack and requests for different hosts run concurrently, so no global can name the stack.
 * Outside a request `getEndpoint` keeps its default, production. Call once, before the server handles requests.
 */
export function installSynapseStackEndpointResolver(): void {
  setEndpointConfigResolver(() => requestSynapseStack.getStore())
}

/**
 * Runs each request, its loaders and actions, and its render (including what streams after the shell) with the
 * request's stack as the one {@link installSynapseStackEndpointResolver} gives synapse-react-client. Exported from
 * entry.server as one of its `instrumentations`.
 */
export const synapseStackInstrumentation: ServerInstrumentation = {
  handler(handler) {
    handler.instrument({
      async request(handleRequest, { request }) {
        await requestSynapseStack.run(
          getRequestSynapseStack(request),
          handleRequest,
        )
      },
    })
  },
}
