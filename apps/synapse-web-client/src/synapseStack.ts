import type { EndpointObject } from 'synapse-react-client/utils/functions/getEndpoint'

/** The Synapse stack this build calls, from the build's `VITE_SYNAPSE_*` variables. */
export const SYNAPSE_STACK: EndpointObject = {
  REPO: import.meta.env.VITE_SYNAPSE_REPO_ENDPOINT,
  PORTAL: import.meta.env.VITE_SYNAPSE_PORTAL_ENDPOINT,
}
